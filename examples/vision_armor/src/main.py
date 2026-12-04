"""ONNX infantry detector benchmark and video preview for PerfPilot."""

from __future__ import annotations

import argparse
import ast
import hashlib
import json
import sys
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import onnxruntime as ort


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MODEL = ROOT / "model" / "Infantry-v8n-fp16-20260726-D1.8w-B16.onnx"
DEFAULT_VIDEO = ROOT / "media" / "test.mp4"
Detection = tuple[int, float, int, int, int, int, tuple[tuple[int, int], ...]]


def arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run ONNX infantry detection on a video.")
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--video", type=Path, default=DEFAULT_VIDEO)
    parser.add_argument("--device", choices=("cpu", "cuda", "auto"), default="cpu")
    parser.add_argument("--mode", choices=("benchmark", "preview"), default="benchmark")
    parser.add_argument("--max-frames", type=int, default=300, help="0 means process the full video")
    parser.add_argument("--max-seconds", type=float, default=0, help="0 means process the full video")
    parser.add_argument("--sample-every", type=int, default=1, help="Decode all frames, infer every Nth frame")
    parser.add_argument("--batch-size", type=int, default=0, help="0 uses the model's fixed batch size")
    parser.add_argument("--confidence", type=float, default=0.25)
    parser.add_argument("--iou", type=float, default=0.45)
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts" / "vision-preview.mp4")
    parser.add_argument("--preview-every", type=int, default=1, help="In preview mode, write every Nth inferred frame")
    parser.add_argument("--verify-frames", type=int, default=8, help="GPU mode checks this many leading frames against CPU")
    return parser.parse_args()


def create_session(model_path: Path, device: str) -> tuple[ort.InferenceSession, str, int, int, np.dtype[Any], dict[str, str]]:
    if not model_path.is_file():
        raise FileNotFoundError(f"ONNX model not found: {model_path}")
    available = ort.get_available_providers()
    if device == "cuda" and "CUDAExecutionProvider" not in available:
        raise RuntimeError("CUDAExecutionProvider is unavailable. Install the CUDA-enabled onnxruntime-gpu package and matching CUDA/cuDNN runtime.")
    selected = "cuda" if device == "cuda" or (device == "auto" and "CUDAExecutionProvider" in available) else "cpu"
    # A GPU route must fail closed instead of silently assigning unsupported graph nodes to CPU.
    providers = ["CUDAExecutionProvider"] if selected == "cuda" else ["CPUExecutionProvider"]
    if selected == "cuda" and hasattr(ort, "preload_dlls"):
        ort.preload_dlls()
    options = ort.SessionOptions()
    if selected == "cuda":
        options.add_session_config_entry("session.disable_cpu_ep_fallback", "1")
    options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    options.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    session = ort.InferenceSession(str(model_path), sess_options=options, providers=providers)
    if selected == "cuda":
        session.disable_fallback()
    input_meta = session.get_inputs()[0]
    shape = input_meta.shape
    batch = int(shape[0]) if isinstance(shape[0], int) and shape[0] > 0 else 1
    height = int(shape[2]) if isinstance(shape[2], int) and shape[2] > 0 else 640
    width = int(shape[3]) if isinstance(shape[3], int) and shape[3] > 0 else 640
    dtype = np.float16 if "float16" in input_meta.type else np.float32
    names: dict[str, str] = {}
    try:
        raw_names = ast.literal_eval(session.get_modelmeta().custom_metadata_map.get("names", "{}"))
        names = {str(key): str(value) for key, value in raw_names.items()}
    except (json.JSONDecodeError, AttributeError, TypeError):
        pass
    try:
        keypoints = ast.literal_eval(session.get_modelmeta().custom_metadata_map.get("kpt_shape", "[0, 2]"))
        keypoint_channels = int(keypoints[0]) * int(keypoints[1])
    except (ValueError, SyntaxError, TypeError, IndexError):
        keypoint_channels = 0
    return session, selected, batch, width, dtype, {**names, "__height__": str(height), "__keypoint_channels__": str(keypoint_channels)}


def letterbox(frame: np.ndarray, width: int, height: int) -> tuple[np.ndarray, tuple[float, int, int]]:
    source_h, source_w = frame.shape[:2]
    scale = min(width / source_w, height / source_h)
    resized_w, resized_h = int(round(source_w * scale)), int(round(source_h * scale))
    resized = cv2.resize(frame, (resized_w, resized_h), interpolation=cv2.INTER_LINEAR)
    pad_x, pad_y = (width - resized_w) // 2, (height - resized_h) // 2
    canvas = np.full((height, width, 3), 114, dtype=np.uint8)
    canvas[pad_y:pad_y + resized_h, pad_x:pad_x + resized_w] = resized
    return canvas, (scale, pad_x, pad_y)


def prepare_batch(frames: list[np.ndarray], width: int, height: int, dtype: np.dtype[Any]) -> tuple[np.ndarray, list[tuple[float, int, int]]]:
    tensors: list[np.ndarray] = []
    transforms: list[tuple[float, int, int]] = []
    for frame in frames:
        boxed, transform = letterbox(frame, width, height)
        rgb = cv2.cvtColor(boxed, cv2.COLOR_BGR2RGB)
        tensors.append(np.transpose(rgb, (2, 0, 1)))
        transforms.append(transform)
    batch = np.stack(tensors).astype(dtype, copy=False)
    batch *= np.array(1.0 / 255.0, dtype=dtype)
    return np.ascontiguousarray(batch), transforms


def decode_detections(output: np.ndarray, transform: tuple[float, int, int], frame_shape: tuple[int, ...],
                      confidence: float, iou: float, keypoint_channels: int = 0) -> list[Detection]:
    prediction = np.asarray(output)
    if prediction.ndim == 3:
        prediction = prediction[0]
    if prediction.ndim != 2:
        return []
    if prediction.shape[0] < prediction.shape[1] and prediction.shape[0] <= 512:
        prediction = prediction.T
    if prediction.shape[1] < 6:
        return []

    source_h, source_w = frame_shape[:2]
    scale, pad_x, pad_y = transform
    class_count = prediction.shape[1] - 4 - keypoint_channels
    if class_count < 1:
        return []
    class_scores = prediction[:, 4:4 + class_count]
    raw_keypoints = prediction[:, 4 + class_count:4 + class_count + keypoint_channels]
    class_ids = np.argmax(class_scores, axis=1)
    scores = class_scores[np.arange(len(class_ids)), class_ids]
    keep = scores >= confidence
    if not np.any(keep):
        return []
    selected = prediction[keep, :4].astype(np.float32, copy=True)
    selected_scores = scores[keep].astype(float)
    selected_classes = class_ids[keep]
    selected_keypoints = raw_keypoints[keep].astype(np.float32, copy=False).reshape(-1, keypoint_channels // 2, 2) if keypoint_channels else np.empty((len(selected), 0, 2), dtype=np.float32)
    center_x, center_y, box_w, box_h = selected.T
    x1 = (center_x - box_w / 2 - pad_x) / scale
    y1 = (center_y - box_h / 2 - pad_y) / scale
    boxes = np.stack([x1, y1, box_w / scale, box_h / scale], axis=1)
    boxes[:, 0] = np.clip(boxes[:, 0], 0, source_w - 1)
    boxes[:, 1] = np.clip(boxes[:, 1], 0, source_h - 1)
    boxes[:, 2] = np.clip(boxes[:, 2], 0, source_w - boxes[:, 0])
    boxes[:, 3] = np.clip(boxes[:, 3], 0, source_h - boxes[:, 1])
    if keypoint_channels:
        selected_keypoints[:, :, 0] = (selected_keypoints[:, :, 0] - pad_x) / scale
        selected_keypoints[:, :, 1] = (selected_keypoints[:, :, 1] - pad_y) / scale
        selected_keypoints[:, :, 0] = np.clip(selected_keypoints[:, :, 0], 0, source_w - 1)
        selected_keypoints[:, :, 1] = np.clip(selected_keypoints[:, :, 1], 0, source_h - 1)
        boxes[:, 0] = selected_keypoints[:, :, 0].min(axis=1)
        boxes[:, 1] = selected_keypoints[:, :, 1].min(axis=1)
        boxes[:, 2] = selected_keypoints[:, :, 0].max(axis=1) - boxes[:, 0]
        boxes[:, 3] = selected_keypoints[:, :, 1].max(axis=1) - boxes[:, 1]

    detections: list[Detection] = []
    for class_id in np.unique(selected_classes):
        indices = np.flatnonzero(selected_classes == class_id)
        local_boxes = boxes[indices].tolist()
        local_scores = selected_scores[indices].tolist()
        kept = cv2.dnn.NMSBoxes(local_boxes, local_scores, confidence, iou)
        for local_index in np.asarray(kept).reshape(-1):
            row_index = indices[int(local_index)]
            points = tuple((int(round(point_x)), int(round(point_y)))
                           for point_x, point_y in selected_keypoints[row_index])
            if points:
                x = min(point[0] for point in points)
                y = min(point[1] for point in points)
                right = max(point[0] for point in points)
                bottom = max(point[1] for point in points)
            else:
                x, y, w, h = boxes[row_index]
                right, bottom = x + w, y + h
            detections.append((int(class_id), float(selected_scores[indices[int(local_index)]]),
                               int(round(x)), int(round(y)), int(round(right)), int(round(bottom)), points))
    return detections


def paint(frame: np.ndarray, detections: list[tuple[int, float, int, int, int, int]], names: dict[str, str]) -> np.ndarray:
    for class_id, score, x1, y1, x2, y2, points in detections:
        color = (87, 215, 167) if class_id % 2 == 0 else (255, 184, 81)
        label = f"{names.get(str(class_id), f'class {class_id}')} {score:.2f}"
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2, cv2.LINE_AA)
        label_y = max(20, y1 - 6)
        cv2.putText(frame, label, (x1, label_y), cv2.FONT_HERSHEY_SIMPLEX, 0.58, color, 2, cv2.LINE_AA)
        if len(points) > 1:
            for index, point in enumerate(points):
                cv2.line(frame, point, points[(index + 1) % len(points)], color, 2, cv2.LINE_AA)
                cv2.circle(frame, point, 4, (245, 245, 245), -1, cv2.LINE_AA)
    return frame


def box_iou(left: Detection, right: Detection) -> float:
    _, _, ax1, ay1, ax2, ay2, _ = left
    _, _, bx1, by1, bx2, by2, _ = right
    intersection = max(0, min(ax2, bx2) - max(ax1, bx1)) * max(0, min(ay2, by2) - max(ay1, by1))
    area_a = max(0, ax2 - ax1) * max(0, ay2 - ay1)
    area_b = max(0, bx2 - bx1) * max(0, by2 - by1)
    return intersection / max(area_a + area_b - intersection, 1)


def compare_detections(reference: list[Detection], candidate: list[Detection], minimum_iou: float = 0.90) -> bool:
    if len(reference) != len(candidate):
        return False
    unmatched = list(candidate)
    for expected in reference:
        options = [(box_iou(expected, item), index) for index, item in enumerate(unmatched) if item[0] == expected[0]]
        if not options:
            return False
        score, index = max(options)
        if score < minimum_iou:
            return False
        unmatched.pop(index)
    return not unmatched


def main() -> int:
    args = arguments()
    if args.max_frames < 0 or args.max_seconds < 0 or args.sample_every < 1 or args.preview_every < 1:
        raise ValueError("frame/time limits must be >= 0 and sampling intervals must be >= 1")
    elapsed_started = time.perf_counter()
    stage_ms = {"session_init_ms": 0.0, "video_read_ms": 0.0, "preprocess_ms": 0.0,
                "inference_ms": 0.0, "postprocess_ms": 0.0, "preview_render_ms": 0.0,
                "verification_ms": 0.0}
    stage_started = time.perf_counter()
    session, selected_device, model_batch, width, dtype, metadata = create_session(args.model, args.device)
    stage_ms["session_init_ms"] += (time.perf_counter() - stage_started) * 1000
    height = int(metadata.pop("__height__"))
    keypoint_channels = int(metadata.pop("__keypoint_channels__"))
    batch_size = args.batch_size or model_batch
    input_shape = session.get_inputs()[0].shape
    if isinstance(input_shape[0], int) and input_shape[0] > 0:
        batch_size = int(input_shape[0])
    if batch_size < 1:
        raise ValueError("batch-size must be positive")

    capture = cv2.VideoCapture(str(args.video))
    if not capture.isOpened():
        raise RuntimeError(f"Cannot open video: {args.video}")
    fps = capture.get(cv2.CAP_PROP_FPS)
    if not np.isfinite(fps) or fps <= 0:
        fps = 30.0
    max_source_frames = round(fps * args.max_seconds) if args.max_seconds else 0
    frame_width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH))
    frame_height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
    frames: list[np.ndarray] = []
    source_indices: list[int] = []
    decoded = 0
    inference_count = 0
    total_detections = 0
    parity_detections: list[list[Detection]] = []
    parity_frames: list[np.ndarray] = []
    writer: cv2.VideoWriter | None = None
    args.output.parent.mkdir(parents=True, exist_ok=True)

    def infer(frames_batch: list[np.ndarray], indices: list[int]) -> None:
        nonlocal inference_count, total_detections, writer
        stage_started = time.perf_counter()
        tensors, transforms = prepare_batch(frames_batch, width, height, dtype)
        if len(frames_batch) < batch_size:
            pad_count = batch_size - len(frames_batch)
            tensors = np.concatenate([tensors, np.repeat(tensors[-1:], pad_count, axis=0)], axis=0)
        stage_ms["preprocess_ms"] += (time.perf_counter() - stage_started) * 1000
        stage_started = time.perf_counter()
        output = session.run(None, {session.get_inputs()[0].name: tensors})[0]
        stage_ms["inference_ms"] += (time.perf_counter() - stage_started) * 1000
        for index, frame in enumerate(frames_batch):
            stage_started = time.perf_counter()
            frame_output = output[index:index + 1]
            detections = decode_detections(frame_output, transforms[index], frame.shape, args.confidence, args.iou, keypoint_channels)
            if len(parity_detections) < args.verify_frames:
                parity_detections.append(detections)
                parity_frames.append(frame.copy())
            total_detections += len(detections)
            inference_count += 1
            stage_ms["postprocess_ms"] += (time.perf_counter() - stage_started) * 1000
            if args.mode == "preview" and (inference_count - 1) % args.preview_every == 0:
                stage_started = time.perf_counter()
                annotated = paint(frame.copy(), detections, metadata)
                cv2.putText(annotated, f"{selected_device.upper()} | frame {indices[index]}", (16, 30),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.8, (245, 245, 245), 2, cv2.LINE_AA)
                if writer is None:
                    height_out, width_out = annotated.shape[:2]
                    codec = cv2.VideoWriter_fourcc(*"mp4v")
                    writer = cv2.VideoWriter(str(args.output), codec, max(1.0, fps / args.preview_every), (width_out, height_out))
                    if not writer.isOpened():
                        raise RuntimeError("OpenCV could not create an MP4 preview. Check the bundled video codec support.")
                writer.write(annotated)
                stage_ms["preview_render_ms"] += (time.perf_counter() - stage_started) * 1000

    while True:
        stage_started = time.perf_counter()
        ok, frame = capture.read()
        stage_ms["video_read_ms"] += (time.perf_counter() - stage_started) * 1000
        if not ok:
            break
        frame_index = decoded
        decoded += 1
        if max_source_frames and frame_index >= max_source_frames:
            break
        if frame_index % args.sample_every != 0:
            continue
        frames.append(frame)
        source_indices.append(frame_index)
        if len(frames) == batch_size:
            infer(frames, source_indices)
            frames, source_indices = [], []
        if args.max_frames and inference_count + len(frames) >= args.max_frames:
            break
    if frames:
        infer(frames, source_indices)
    elapsed = max(time.perf_counter() - elapsed_started, 1e-9)
    capture.release()
    if writer is not None:
        writer.release()
    if inference_count == 0:
        raise RuntimeError("No video frames were selected for inference.")
    if args.verify_frames < 0:
        raise ValueError("verify-frames must be >= 0")
    parity_ok = True
    if selected_device == "cuda" and parity_frames:
        stage_started = time.perf_counter()
        cpu_session, _, _, _, cpu_dtype, _ = create_session(args.model, "cpu")
        reference_detections: list[list[Detection]] = []
        for frame in parity_frames:
            tensor, transforms = prepare_batch([frame], width, height, cpu_dtype)
            cpu_output = cpu_session.run(None, {cpu_session.get_inputs()[0].name: tensor})[0]
            reference_detections.append(decode_detections(cpu_output[0:1], transforms[0], frame.shape, args.confidence, args.iou, keypoint_channels))
        parity_ok = all(compare_detections(reference, actual) for reference, actual in zip(reference_detections, parity_detections))
        stage_ms["verification_ms"] += (time.perf_counter() - stage_started) * 1000
    if not parity_ok:
        raise RuntimeError(f"GPU/CPU detection parity failed on {len(parity_frames)} sampled frames (class match + IoU ≥ 0.90).")
    print(f"verification=PASS;frames={inference_count};cpu_parity_frames={len(parity_frames)}")
    print("vision_stages=" + json.dumps({"stages_ms": {key: round(value, 3) for key, value in stage_ms.items()},
                                       "frames": inference_count, "timing_scope": "target_program_instrumentation"},
                                      separators=(",", ":")))
    print(f"{inference_count / elapsed:.6f}")
    fallback_state = "disabled" if selected_device == "cuda" else "enabled"
    print(f"device={selected_device}; providers={','.join(session.get_providers())}; cpu_ep_fallback={fallback_state}", file=sys.stderr)
    if args.mode == "preview":
        print(f"preview={args.output.as_posix()}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"vision_armor: {error}", file=sys.stderr)
        raise SystemExit(2)

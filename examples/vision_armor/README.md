# Vision Armor · ONNX 视频检测

这个示例用给定的 Infantry ONNX 模型识别 `media/test.mp4` 中的装甲目标，并绘制类别框和模型输出的四个关键点。核心代码在 `src/main.py`；项目不依赖 Ultralytics/PyTorch，推理由 ONNX Runtime 执行，视频解码和叠加由 OpenCV 完成。

## 环境

- Python 3.10 或更新版本
- NVIDIA GPU 与可用的 NVIDIA 驱动
- Windows 上需要 Microsoft Visual C++ Runtime
- GPU 推理依赖 ONNX Runtime CUDA Execution Provider。`requirements.txt` 使用 CUDA 13/cuDNN 9 运行时 extra；匹配的运行库会由 pip 包提供。CUDA provider 不可用时，`--device cuda` 会直接报错，不会悄悄退回 CPU。

### 模型与视频素材

公开仓库不附带 `model/*.onnx` 和 `media/*`：模型的再分发许可需要由使用者核对，演示视频素材也仅保留在本地。请将你有权使用的 ONNX 模型放到 `model/`，将测试视频放到 `media/test.mp4`。当前代码会默认读取上述路径；没有素材时需要先添加文件再运行。

在 PerfPilot 当前 Python 环境安装：

```powershell
python -m pip install -r examples/vision_armor/requirements.txt
```

## 直接运行

在 `examples/vision_armor` 目录：

```powershell
# CPU 基线：处理前 300 帧，末行输出 FPS
python src/main.py --device cpu --max-frames 300

# CUDA 候选：相同帧、相同正确性检查
python src/main.py --device cuda --max-frames 300

# 完整视频，处理 6299 帧
python src/main.py --device cuda --max-frames 0

# 每隔两帧采样一次，降低长视频处理时间（会跳过一半输入帧）
python src/main.py --device cuda --max-frames 0 --sample-every 2

# 快速生成带检测框与关键点的 MP4 预览
python src/main.py --device cuda --mode preview --max-frames 120 --output artifacts/preview.mp4
```

模型输入尺寸和数据类型从 ONNX 元数据读取，当前模型为 `1×3×480×640`。代码会保持图像纵横比 letterbox，按模型输出通道和 `kpt_shape` 拆分类别分数、关键点，并对候选框做 NMS。GPU 路线用 CUDA Execution Provider；前 8 帧额外与 CPU 输出比较类别、框 IoU（至少 0.90），不通过时进程失败。

性能行是处理帧数除以模型初始化、视频读取、预处理、推理和后处理的墙钟时间；它不包含 UI 预览编码。程序另输出 `vision_stages=` JSON，分别记录模型初始化、视频读取/解码、预处理、推理、后处理、预览绘制/编码和 CPU 正确性校验耗时。PerfPilot 只对检测到该内置视觉项目的运行解析这些分阶段数据，并展示多次运行的中位数；它们是目标程序的阶段计时，不是 GPU 独占时间，也不替代完整端到端 FPS。基准两边使用相同帧数并都输出 `verification=PASS`，可直接用 PerfPilot 的 `stdout_numeric` + `maximize` + `match_baseline_output` 配置。完整视频会处理全部帧；`--sample-every` 是明确的抽帧速度/覆盖率折衷，不应把抽帧结果描述成逐帧等价。

在当前 RTX 4060、CUDA 13.2 环境中，300 帧单次运行得到 CPU **47.79 FPS**、CUDA **61.02 FPS**（约 **27.7%** 提升）；两边都通过前 8 帧关键点/类别与 IoU ≥ 0.90 校验。这是单次演示数据，工作台将用 5 次测量的中位数决定候选是否胜出。

## 在 PerfPilot 中运行

1. 在项目导入窗口选择 `examples/vision_armor` 文件夹。
2. 新建目标，例如：`使用 CUDA 加速这个 ONNX 装甲检测视频流程，尽量提高 FPS；候选必须保持 CPU/GPU 检测一致，先对相同的 300 帧做 5 次测量，保留最快且验证通过的版本。`
3. 完成 Agent 需求确认并进入工作台。PerfPilot 会识别 `model/*.onnx`、`media/*` 和 `src/main.py`，预设 CPU 基线、CUDA 候选、FPS 最大化、5 次测量，并把优化目标设为 GPU / CUDA。
4. 勾选“批准本机执行”，运行自动优化。Runner 在隔离项目副本中执行；它不会改动 `examples/vision_armor` 中的原始代码。
5. 右侧“实验视觉窗口”用当前版本在隔离副本中处理前 120 帧并输出带标注视频。预览与性能基准分开，基准不承担视频编码开销。

基准命令：

```json
["python", "src/main.py", "--device", "cpu", "--max-frames", "300"]
["python", "src/main.py", "--device", "cuda", "--max-frames", "300"]
```

如果从 README 自动推断运行入口，CPU 命令是基线，候选命令应使用 CUDA。CUDA 路线会真实加载 CUDA Execution Provider，并在 UI 中显示当前设备；没有 CUDA provider 时会给出失败原因，而不会把 CPU 结果冒充 GPU 加速。

## 目录

```text
vision_armor/
├─ media/test.mp4
├─ model/Infantry-v8n-fp16-20260726-D1.8w-B16.onnx
├─ src/main.py
├─ requirements.txt
└─ README.md
```

模型 ONNX 元数据标注了 AGPL-3.0；使用或再分发模型前，请核对模型来源和对应许可。视频素材保留在本地示例目录。

# Sobel Edge Detection Sample

演示类别：**CPU 算法优化**。

A dependency-free grayscale image processing project for exercising PerfPilot's project scan, Python entrypoint detection, baseline/candidate runner, output verification, and CPU profiling.

## Input and output

- Input: `samples/checkerboard.pgm`, a deterministic 256×256 PGM P5 grayscale image.
- Algorithm: 3×3 Sobel gradient magnitude thresholding.
- Output: a binary edge-mask PGM plus a stable JSON summary with the edge-pixel count and output checksum.

If the PGM fixture needs to be restored, run python generate_fixture.py from this directory.

## Run

```powershell
python main.py samples/checkerboard.pgm --output artifacts/edges.pgm
```

PerfPilot baseline and candidate command:

```json
["python", "main.py", "samples/checkerboard.pgm", "--output", "artifacts/edges.pgm"]
```

No third-party packages or model API are needed to run the algorithm.

## PerfPilot demo prompt

> 优化 Sobel 边缘检测的端到端运行时间。先运行基线并用 `output_sha256` 校验结果，再定位热点；每次候选都必须保持输出哈希一致，并报告真实测量值。

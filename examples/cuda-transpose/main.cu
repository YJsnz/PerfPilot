#include <cuda_runtime.h>

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>

#include "transpose_tiled.h"

// Change this default to 1 to try the tiled implementation in the same workload.
#ifndef TRANSPOSE_TILED
#define TRANSPOSE_TILED 0
#endif

namespace {
constexpr int kTile = 32;
constexpr int kBlockRows = 8;

__global__ void transpose_naive(const float* input, float* output, int rows, int cols) {
    const int x = blockIdx.x * kTile + threadIdx.x;
    const int y = blockIdx.y * kTile + threadIdx.y;
    for (int j = 0; j < kTile; j += kBlockRows) {
        if (x < cols && y + j < rows) output[x * rows + y + j] = input[(y + j) * cols + x];
    }
}

bool cuda_ok(cudaError_t result, const char* operation) {
    if (result == cudaSuccess) return true;
    std::fprintf(stderr, "%s: %s\n", operation, cudaGetErrorString(result));
    return false;
}

bool parse_positive(const char* value, int limit, int& result) {
    char* end = nullptr;
    const long number = std::strtol(value, &end, 10);
    if (!value[0] || *end || number < 1 || number > limit) return false;
    result = static_cast<int>(number);
    return true;
}
}  // namespace

int main(int argc, char** argv) {
    int rows = 4096, cols = 4096, repeats = 1000;
    bool timing = false;
    for (int i = 1; i < argc; ++i) {
        if (std::strcmp(argv[i], "--timing") == 0) { timing = true; continue; }
        int* destination = nullptr;
        int limit = 8192;
        if (std::strcmp(argv[i], "--rows") == 0) destination = &rows;
        else if (std::strcmp(argv[i], "--cols") == 0) destination = &cols;
        else if (std::strcmp(argv[i], "--repeats") == 0) { destination = &repeats; limit = 2000; }
        if (!destination || ++i >= argc || !parse_positive(argv[i], limit, *destination)) {
            std::fprintf(stderr, "Usage: transpose [--rows 1..8192] [--cols 1..8192] [--repeats 1..2000] [--timing]\n");
            return 1;
        }
    }

    const size_t count = static_cast<size_t>(rows) * cols;
    const size_t bytes = count * sizeof(float);
    std::vector<float> input(count), output(count);
    for (size_t i = 0; i < count; ++i) input[i] = static_cast<float>((i * 17 + 23) % 65521);

    float *device_input = nullptr, *device_output = nullptr;
    cudaEvent_t start = nullptr, stop = nullptr;
    bool ok = cuda_ok(cudaMalloc(reinterpret_cast<void**>(&device_input), bytes), "allocate input") &&
              cuda_ok(cudaMalloc(reinterpret_cast<void**>(&device_output), bytes), "allocate output") &&
              cuda_ok(cudaMemcpy(device_input, input.data(), bytes, cudaMemcpyHostToDevice), "copy input");
    if (ok && timing) ok = cuda_ok(cudaEventCreate(&start), "create start event") && cuda_ok(cudaEventCreate(&stop), "create stop event");
    if (ok) {
        const dim3 block(kTile, kBlockRows);
        const dim3 grid((cols + kTile - 1) / kTile, (rows + kTile - 1) / kTile);
        auto launch = [&]() {
#if TRANSPOSE_TILED
            transpose_tiled<<<grid, block>>>(device_input, device_output, rows, cols);
#else
            transpose_naive<<<grid, block>>>(device_input, device_output, rows, cols);
#endif
        };
        launch();
        ok = cuda_ok(cudaGetLastError(), "warmup launch") && cuda_ok(cudaDeviceSynchronize(), "warmup synchronize");
        if (ok && timing) ok = cuda_ok(cudaEventRecord(start), "record start");
        if (ok) {
            for (int i = 0; i < repeats; ++i) launch();
            ok = cuda_ok(cudaGetLastError(), "launch");
            if (ok && timing) ok = cuda_ok(cudaEventRecord(stop), "record stop") && cuda_ok(cudaEventSynchronize(stop), "wait stop");
            else if (ok) ok = cuda_ok(cudaDeviceSynchronize(), "synchronize");
        }
        if (ok && timing) {
            float elapsed = 0;
            ok = cuda_ok(cudaEventElapsedTime(&elapsed, start, stop), "elapsed time");
            if (ok) std::fprintf(stderr, "kernel_total_ms=%.3f repeats=%d\n", elapsed, repeats);
        }
        if (ok) ok = cuda_ok(cudaMemcpy(output.data(), device_output, bytes, cudaMemcpyDeviceToHost), "copy output");
    }
    if (start) cudaEventDestroy(start);
    if (stop) cudaEventDestroy(stop);
    if (device_input) cudaFree(device_input);
    if (device_output) cudaFree(device_output);
    if (!ok) return 2;

    std::uint64_t checksum = 1469598103934665603ULL;
    for (int col = 0; col < cols; ++col) {
        for (int row = 0; row < rows; ++row) {
            const float value = output[static_cast<size_t>(col) * rows + row];
            if (value != input[static_cast<size_t>(row) * cols + col]) {
                std::fprintf(stderr, "Mismatch at row=%d col=%d\n", row, col);
                return 3;
            }
            checksum = (checksum ^ static_cast<std::uint32_t>(value)) * 1099511628211ULL;
        }
    }
    std::printf("{\"status\":\"PASS\",\"rows\":%d,\"cols\":%d,\"repeats\":%d,\"checksum\":%llu}\n",
                rows, cols, repeats, static_cast<unsigned long long>(checksum));
    return 0;
}

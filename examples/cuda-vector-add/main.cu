#include <cuda_runtime.h>

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>

namespace {
constexpr int kCount = 1 << 20;

__global__ void vector_add(const float* a, const float* b, float* output, int count) {
    const int index = blockIdx.x * blockDim.x + threadIdx.x;
    if (index < count) output[index] = a[index] + b[index];
}

bool check_cuda(cudaError_t error, const char* operation) {
    if (error == cudaSuccess) return true;
    std::fprintf(stderr, "%s: %s\n", operation, cudaGetErrorString(error));
    return false;
}
}  // namespace

int main() {
    std::vector<float> a(kCount), b(kCount), expected(kCount), output(kCount);
    for (int i = 0; i < kCount; ++i) {
        a[i] = static_cast<float>((i * 17) % 1009) / 1009.0f;
        b[i] = static_cast<float>((i * 29) % 1013) / 1013.0f;
        expected[i] = a[i] + b[i];
    }

    float *device_a = nullptr, *device_b = nullptr, *device_output = nullptr;
    if (!check_cuda(cudaMalloc(reinterpret_cast<void**>(&device_a), kCount * sizeof(float)), "cudaMalloc(a)")) return 1;
    if (!check_cuda(cudaMalloc(reinterpret_cast<void**>(&device_b), kCount * sizeof(float)), "cudaMalloc(b)")) return 1;
    if (!check_cuda(cudaMalloc(reinterpret_cast<void**>(&device_output), kCount * sizeof(float)), "cudaMalloc(output)")) return 1;

    bool ok = check_cuda(cudaMemcpy(device_a, a.data(), kCount * sizeof(float), cudaMemcpyHostToDevice), "copy(a)") &&
              check_cuda(cudaMemcpy(device_b, b.data(), kCount * sizeof(float), cudaMemcpyHostToDevice), "copy(b)");
    if (ok) {
        constexpr int threads = 256;
        vector_add<<<(kCount + threads - 1) / threads, threads>>>(device_a, device_b, device_output, kCount);
        ok = check_cuda(cudaGetLastError(), "kernel launch") &&
             check_cuda(cudaDeviceSynchronize(), "kernel synchronize") &&
             check_cuda(cudaMemcpy(output.data(), device_output, kCount * sizeof(float), cudaMemcpyDeviceToHost), "copy(output)");
    }

    std::uint64_t checksum = 1469598103934665603ULL;
    if (ok) {
        for (int i = 0; i < kCount; ++i) {
            if (output[i] != expected[i]) { ok = false; break; }
            const auto quantized = static_cast<std::uint32_t>(output[i] * 1000000.0f);
            checksum = (checksum ^ quantized) * 1099511628211ULL;
        }
    }

    cudaFree(device_a);
    cudaFree(device_b);
    cudaFree(device_output);
    if (!ok) return 2;
    std::printf("{\"status\":\"PASS\",\"elements\":%d,\"checksum\":%llu}\n", kCount,
                static_cast<unsigned long long>(checksum));
    return 0;
}

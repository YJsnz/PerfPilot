#include <cuda_runtime.h>

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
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

int main(int argc, char** argv) {
    int batches = 32;
    if (argc != 1) {
        char* end = nullptr;
        const long value = argc == 3 ? std::strtol(argv[2], &end, 10) : 0;
        if (argc != 3 || std::strcmp(argv[1], "--batches") != 0 ||
            !argv[2][0] || *end || value < 1 || value > 256) {
            std::fprintf(stderr, "Usage: vector_add [--batches 1..256]\n");
            return 1;
        }
        batches = static_cast<int>(value);
    }
    std::vector<float> a(kCount), b(kCount), expected(kCount), output(kCount);
    float *device_a = nullptr, *device_b = nullptr, *device_output = nullptr;
    bool ok = check_cuda(cudaMalloc(reinterpret_cast<void**>(&device_a), kCount * sizeof(float)), "cudaMalloc(a)") &&
              check_cuda(cudaMalloc(reinterpret_cast<void**>(&device_b), kCount * sizeof(float)), "cudaMalloc(b)") &&
              check_cuda(cudaMalloc(reinterpret_cast<void**>(&device_output), kCount * sizeof(float)), "cudaMalloc(output)");
    std::uint64_t checksum = 1469598103934665603ULL;
    for (int batch = 0; ok && batch < batches; ++batch) {
        for (int i = 0; i < kCount; ++i) {
            a[i] = static_cast<float>((i * 17 + batch * 37) % 1009) / 1009.0f;
            b[i] = static_cast<float>((i * 29 + batch * 43) % 1013) / 1013.0f;
            expected[i] = a[i] + b[i];
        }
        ok = check_cuda(cudaMemcpy(device_a, a.data(), kCount * sizeof(float), cudaMemcpyHostToDevice), "copy(a)") &&
             check_cuda(cudaMemcpy(device_b, b.data(), kCount * sizeof(float), cudaMemcpyHostToDevice), "copy(b)");
        if (!ok) break;
        constexpr int threads = 256;
        vector_add<<<(kCount + threads - 1) / threads, threads>>>(device_a, device_b, device_output, kCount);
        ok = check_cuda(cudaGetLastError(), "kernel launch") &&
             check_cuda(cudaMemcpy(output.data(), device_output, kCount * sizeof(float), cudaMemcpyDeviceToHost), "copy(output)");
        if (!ok) break;
        for (int i = 0; i < kCount; ++i) {
            if (output[i] != expected[i]) { ok = false; break; }
            const auto quantized = static_cast<std::uint32_t>(output[i] * 1000000.0f);
            checksum = (checksum ^ quantized) * 1099511628211ULL;
        }
    }

    if (device_a) cudaFree(device_a);
    if (device_b) cudaFree(device_b);
    if (device_output) cudaFree(device_output);
    if (!ok) return 2;
    std::printf("{\"status\":\"PASS\",\"elements\":%d,\"batches\":%d,\"checksum\":%llu}\n", kCount, batches,
                static_cast<unsigned long long>(checksum));
    return 0;
}

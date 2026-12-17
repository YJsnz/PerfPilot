#pragma once

// Reference implementation. Padding avoids the usual shared-memory bank conflict.
// Launch with block=(32,8) and grid=(ceil(cols/32),ceil(rows/32)).
__global__ void transpose_tiled(const float* input, float* output, int rows, int cols) {
    __shared__ float tile[32][33];
    const int input_x = blockIdx.x * 32 + threadIdx.x;
    const int input_y = blockIdx.y * 32 + threadIdx.y;
    for (int j = 0; j < 32; j += 8) {
        if (input_x < cols && input_y + j < rows)
            tile[threadIdx.y + j][threadIdx.x] = input[(input_y + j) * cols + input_x];
    }
    __syncthreads();
    const int output_x = blockIdx.y * 32 + threadIdx.x;
    const int output_y = blockIdx.x * 32 + threadIdx.y;
    for (int j = 0; j < 32; j += 8) {
        if (output_x < rows && output_y + j < cols)
            output[(output_y + j) * rows + output_x] = tile[threadIdx.x][threadIdx.y + j];
    }
}

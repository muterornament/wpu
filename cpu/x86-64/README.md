# AMD64 / Intel 64

Era: 2000s–present. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

16 64-bit integer registers, RIP and arithmetic RFLAGS, REX and operand-size prefixes, ModR/M and SIB including RIP-relative addressing, 8/16/32/64-bit operands and 32-bit zero extension, register/memory arithmetic/logic, multiply/divide, shifts, stack, CALL/RET, conditional branches and a subset of two-byte opcodes.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

2 MiB flat little-endian RAM, WPU UART at 0x00fff000, static ELF64 EM_X86_64 or raw at 0x1000.

## Limits

Starts in a synthetic flat long-mode environment; no BIOS, real-to-long mode boot transition, segmentation, page tables, SIMD/AVX, full interrupt system, SYSCALL ABI or production CPU microarchitecture. It cannot boot 64-bit Windows/Linux. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://intel.github.io/SDM/instruction/MOV.html)

## Run the compiled C example

The bundled [arithmetic.elf](examples/arithmetic.elf) was compiled from [arithmetic.c](examples/arithmetic.c) using GCC. Select Static ELF executable and upload it, or download it from this folder. Output: `Compiled C on WPU x86-64: 6 * 7 = 42`. No host-side JS computes the guest result. Rebuild on an x86-64 GCC toolchain from cpu/:

```sh
gcc -O1 -nostdlib -ffreestanding -fno-stack-protector -fno-pie -no-pie -Wl,--build-id=none,-T,x86-64/examples/board.ld x86-64/examples/arithmetic.c -o x86-64/examples/arithmetic.elf
```

# RISC-V RV64IM

Era: 2010s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

32 64-bit GPRs (x0 hardwired), BigInt architectural width, signed/unsigned comparisons, RV64I immediate/register operations and W instructions, M extension multiply/high multiply, division/remainder, conditional branch, JAL/JALR, aligned byte/half/word/dword load/store.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

2 MiB flat little-endian RAM, WPU UART at 0x00fff000, compatible static ELF64 EM_RISCV or raw at 0x1000.

## Limits

No compressed instructions, floating point, vectors, atomics, MMU/privileges, CSRs, or real trap execution. EBREAK stops the WPU workbench. For genuine xv6 boot use the separate ../riscv/ full-system upstream engine. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://docs.riscv.org/reference/isa/unpriv/rv64.html)

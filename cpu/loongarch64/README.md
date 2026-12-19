# LoongArch LA64

Era: 2020s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

32 64-bit general registers (r0 hardwired), fixed 32-bit encodings, W/D integer arithmetic, shifts, immediate construction, multiplication/division, signed/unsigned branches, JIRL, aligned byte/half/word/dword load/store.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

2 MiB flat little-endian RAM; WPU UART at 0x00fff000. Raw or static ELF64 EM_LOONGARCH at 0x1000.

## Limits

No complete privileged mode/CSR/MMU, LSX/LASX vectors, interrupts, or production Loongson chipset. Division by zero deliberately faults; no stock OS boot. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://loongson.github.io/LoongArch-Documentation/LoongArch-Vol1-EN.html)

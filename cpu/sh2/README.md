# Hitachi SuperH SH-2

Era: 1990s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

32-bit registers, T in SR, PR, GBR/VBR, MACL/MACH; 16-bit encodings, byte/word/long loads and stores, PC-relative literals, comparisons, arithmetic with carry/overflow, shifts, BSR/JSR/RTS and branch delay slots.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

2 MiB big-endian flat RAM, UART at 0x00fff000; compatible raw/ELF32 EM_SH with entry at 0x1000.

## Limits

No Saturn/Dreamcast board, MMU, DMA, interrupt model, or full MAC unit; PC-relative instructions inside delay slots fault deliberately. Not an SH-4 model. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://www.bitsavers.org/components/hitachi/superH/1995_SH1_SH2_Programming_Manual_3rd_Edition.pdf)

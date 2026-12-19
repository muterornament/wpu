# SPARC V8

Era: late 1980s–1990s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

32-bit global and overlapping register windows; current window pointer, integer condition codes, Y and PC/nPC; SAVE/RESTORE, SETHI, arithmetic/shift/multiply, big-endian load/store, delayed branches with annul, CALL and JMPL.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

2 MiB flat big-endian RAM, WPU UART at 0x00fff000. Static ELF32 EM_SPARC or aligned raw image at 0x1000.

## Limits

Window overflow/underflow traps, WIM, MMU, privileged registers, FPU and SPARC workstation devices are not modeled. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://download.gaisler.com/technical_notes/external/sparc_manuals/sparcv8.pdf)

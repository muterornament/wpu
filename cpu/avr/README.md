# Atmel AVR 8-bit

Era: 1990s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

32 GPRs, SREG, SP, X/Y/Z register-pair pointers, arithmetic, flags, loads/stores, LPM, IN/OUT, relative control flow, skips, PUSH/POP and calls/returns.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

64 KiB byte-addressed flash image (instructions are 16-bit words); separate 64 KiB simplified data space. I/O ports 0 data, 1 ready, 2 halt. SREG and SP mapped to classic I/O addresses.

## Limits

Generic classic AVR subset, not ATmega328P or another specific MCU. No timers, interrupts, fuse/EEPROM, accurate cycle timing, self-programming or full peripheral model. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://onlinedocs.microchip.com/oxy/GUID-0B644D8F-67E7-49E6-82C9-1B2B9ABE6A0D-en-US-23/index.html)

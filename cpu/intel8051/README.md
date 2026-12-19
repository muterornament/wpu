# Intel 8051 / MCS-51

Era: 1980s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

A/B, DPTR, SP, PSW, four R0–R7 banks, direct and indirect addressing, bit-addressable RAM/SFR, MOV/MOVC/MOVX, arithmetic, logic, jumps/calls, DJNZ/CJNE and MUL/DIV AB.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

Separate 64 KiB code image, 128 B internal RAM, SFR latches and 64 KiB external data. SBUF 0x99 serial data; SCON bit 0 receive ready; P1 bit 0 clear halts.

## Limits

Not an exact 8051 board: timers, serial timing, external signals, interrupt priorities and full SFR semantics are not modeled. Some instructions are unsupported. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://www.microchip.com/content/dam/mchp/documents/OTH/ProductDocuments/UserGuides/doc4316.pdf)

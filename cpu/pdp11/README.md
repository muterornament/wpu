# DEC PDP-11

Era: 1970s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

16-bit R0–R7 (R6 SP and R7 PC); NZVC; eight addressing modes including autoincrement/decrement, deferred and indexed; MOV/MOVB, CMP, BIT, BIC, BIS, ADD/SUB, single-operand arithmetic/rotates, branches, JSR/RTS and SOB.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

64 KiB flat little-endian RAM with WPU byte UART at 0xff00. Start address 0x1000.

## Limits

The full UNIBUS, traps/interrupt controllers, MMU, EIS floating point, and model-specific devices are not implemented; this is not an RT-11 or UNIX machine. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://bitsavers.trailing-edge.com/pdf/dec/pdp11/handbooks/EB-19402-20_PDP-11_Processor_Handbook_1981.pdf)

## Full-system operating systems

The separate [PDP-11/45 and PDP-11/70 full-system workbench](../pdp11-system/) boots genuine UNIX V5 and 2.9BSD via an attributed full-system JavaScript engine. It has been tested to the real guest shell and file operations. This small native instruction core remains an independent development/debugging board.

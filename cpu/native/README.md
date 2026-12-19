# Native multi-ISA workbenches

Each architecture has an independent CPU implementation or attributed interpreter in its own folder. The shared bus, validated ELF loader, worker scheduler and debugger are here. All built-in monitor output and keyboard echo execute as actual machine instructions; there is no JavaScript pretend OS.

| Processor | Raw origin | RAM | Executable formats | Implementation scope |
|---|---:|---:|---|---|
| MIPS32 | 0x1000 | 2 MiB | raw, little-endian ELF32 (EM_MIPS) | integer arithmetic, branches and delay slots, HI/LO, common loads/stores |
| AArch64 | 0x1000 | 2 MiB | raw, little-endian ELF64 (EM_AARCH64) | 64-bit integer registers, immediate/register operations, load/store and branches |
| PowerPC32 | 0x1000 | 2 MiB | raw, big-endian ELF32 (EM_PPC) | common integer operations and branch/condition registers, loads/stores |
| Motorola 68000 | 0x1000 | 2 MiB | raw, big-endian ELF32 (EM_68K) | MOVE/MOVEA/MOVEQ, Bcc, common EA modes, calls, compare, quick arithmetic |
| MOS 6502 | 0x8000 | 64 KiB | raw | common NMOS integer, stack, branches, zero-page and indexed operations; decimal ADC/SBC fault |
| [WDC 65C02](../w65c02/) | 0x8000 | 64 KiB | raw | CMOS instructions, valid BCD arithmetic, interrupts, WAI/STP |
| Zilog Z80 | 0x0000 | 64 KiB | raw, hosted COM | Upstream Z80.js interpreter with WPU I/O and limited hosted BDOS |
| Zilog Z180 | 0x0000 | 1 MiB physical RAM | raw | Z80-compatible base, extended instructions, bank/common MMU translation |
| Intel 4004 | 0x0000 | 4 KiB ROM + logical nibble RAM | raw | 4-bit ALU, banked RAM, stack and ROM/RAM I/O |
| DEC PDP-11 | 0x1000 | 64 KiB | raw | 8 addressing modes, condition codes, stack, branches |
| Intel 8080 | 0x0000 | 64 KiB | raw | 8080 decoder, flags, stack and port I/O |
| Intel 8085 | 0x0000 | 64 KiB | raw | 8080-compatible instruction decoder, RIM/SIM, serial and interrupt pins |
| Intel 8051 | 0x0000 | 64 KiB code + IRAM/SFR/XRAM | raw | Harvard memory, bit instructions and banked registers |
| Atmel AVR | 0x0000 | 64 KiB flash + 64 KiB data | raw | 32 registers, SREG, Z/X/Y, LPM, branch and I/O |
| SPARC V8 | 0x1000 | 2 MiB | raw, ELF32 big-endian | register windows, ICC and delayed branches |
| SuperH SH-2 | 0x1000 | 2 MiB | raw, ELF32 big-endian | 16-bit encodings, T bit, PR and branch delay slots |
| RISC-V RV64IM | 0x1000 | 2 MiB | raw, ELF64 little-endian | 64-bit integer and M, W results sign extended |
| AMD64 / Intel 64 | 0x1000 | 2 MiB | raw, ELF64 little-endian | REX/ModR/M/SIB, 64-bit integer, FLAGS |
| LoongArch LA64 | 0x1000 | 2 MiB | raw, ELF64 little-endian | LA64 integer operations and fixed 32-bit instruction encodings |

A raw file is loaded into RAM and executed from the selected address. Static ELF PT_LOAD segments must fit flat physical RAM with no relocations or dynamic interpreter, and entry must point to an executable segment. ELF loading is not a Linux process loader. For all native subsets, unsupported instructions fault; absence of MMU, interrupts or complete platform peripherals means these should not be used to boot conventional Linux, Windows, Mac OS or other stock OS images. Instruction counts do not represent time or hardware cycles.

## WPU board ABI

32-bit and 64-bit flat boards: byte UART register base 0x00fff000. On MOS 6502, WDC 65C02 and PDP-11 the base is 0xff00. Base + 0 is polling receive-ready (1 or 0); base + 1 consumes a byte on read and emits a byte on write; base + 2 halts on write. For Z80, Z180, Intel 8080, Intel 8085, and AVR, I/O ports 0 = data, 1 = receive-ready, 2 = halt. 8051 uses SBUF/SCON and a P1 halt bit; 4004 uses a nibble-packing ROM port bridge. See each architecture README for its exact ABI. The Harvard processors offer a separate address-space selector in the memory inspector. No production machine is implied.

Z80 COM mode loads at 0x0100, provides a return-to-zero stack and intercepts CALL 5 for BDOS functions 0, 1, 2, 6, 9, 11 and 12. This is a hosted console ABI, not CP/M itself; disk calls and other services deliberately fault. For the real guest OS, use [CP/M 2.2 full-system board](../cpm/) with an 8080, 8085, Z80 or Z180 CPU. Use independently obtained compatible programs.

## Example

Choose a processor from the main page. Most built-in monitors print a banner and wait for keyboard input; characters echo and q halts. The 4004 runs a finite ROM demonstration and stops. Pause and Step operate on instruction boundaries. Reset reloads the original image. The memory inspector reads underlying RAM without consuming UART data. To run custom firmware, assemble for the corresponding ISA and link for the origin in the table, then implement serial output using the board ABI.

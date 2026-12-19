# Native multi-ISA workbenches

Each architecture has an independent CPU implementation or attributed interpreter in its own folder. The shared bus, validated ELF loader, worker scheduler and debugger are here. All built-in monitor output and keyboard echo execute as actual machine instructions; there is no JavaScript pretend OS.

| Processor | Raw origin | RAM | Executable formats | Implementation scope |
|---|---:|---:|---|---|
| MIPS32 | 0x1000 | 2 MiB | raw, little-endian ELF32 (EM_MIPS) | integer arithmetic, branches and delay slots, HI/LO, common loads/stores |
| AArch64 | 0x1000 | 2 MiB | raw, little-endian ELF64 (EM_AARCH64) | 64-bit integer registers, immediate/register operations, load/store and branches |
| PowerPC32 | 0x1000 | 2 MiB | raw, big-endian ELF32 (EM_PPC) | common integer operations and branch/condition registers, loads/stores |
| Motorola 68000 | 0x1000 | 2 MiB | raw, big-endian ELF32 (EM_68K) | MOVE/MOVEA/MOVEQ, Bcc, common EA modes, calls, compare, quick arithmetic |
| MOS 6502 | 0x8000 | 64 KiB | raw | common NMOS integer, stack, branches, zero-page and indexed operations; decimal ADC/SBC fault |
| Zilog Z80 | 0x0000 | 64 KiB | raw, hosted COM | Upstream Z80.js interpreter with WPU I/O and limited hosted BDOS |

A raw file is loaded into RAM and executed from the selected address. Static ELF PT_LOAD segments must fit flat physical RAM with no relocations or dynamic interpreter, and entry must point to an executable segment. ELF loading is not a Linux process loader. For all native subsets, unsupported instructions fault; absence of MMU, interrupts or complete platform peripherals means these should not be used to boot conventional Linux, Windows, Mac OS or other stock OS images. Instruction counts do not represent time or hardware cycles.

## WPU board ABI

32-bit and 64-bit flat boards: byte UART register base 0x00fff000. On MOS 6502 the base is 0xff00. Base + 0 is polling receive-ready (1 or 0); base + 1 consumes a byte on read and emits a byte on write; base + 2 halts on write. For Z80, I/O ports 0 = data, 1 = receive-ready, 2 = halt. No production machine is implied.

Z80 COM mode loads at 0x0100, provides a return-to-zero stack and intercepts CALL 5 for BDOS functions 0, 1, 2, 6, 9, 11 and 12. This is a hosted console ABI, not CP/M itself; disk calls and other services deliberately fault. Use independently obtained compatible programs.

## Example

Choose a processor from the main page. Its built-in monitor prints a banner and waits for keyboard input; characters echo; q halts. Pause and Step operate on instruction boundaries. Reset reloads the original image. The memory inspector reads underlying RAM without consuming UART data. To run custom firmware, assemble for the corresponding ISA and link for the origin in the table, then implement serial output using the board ABI.

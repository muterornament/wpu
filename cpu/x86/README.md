# Native x86 real mode

The CPU executes original 16-bit x86 machine instructions in JavaScript. It models a 20-bit physical address bus, eight general registers, segment registers, IP, FLAGS and a subset of instruction decoding, ModR/M addressing, arithmetic, stack/control flow, string operations, conditionals and BIOS services. The CPU is compatible with a documented subset of the 8086 instruction set; it is not an Intel or AMD proprietary microarchitecture replica.

Run the built-in boot sector from `/x86/`. It is loaded at 0000:7C00, prints over INT 10h, accepts INT 16h keyboard input and halts on q. A guest boot image must be sector-aligned with a 55 AA boot signature. The interpreter supports BIOS INT 13h basic floppy CHS reads, INT 12h, a limited INT 10h/16h and guest-managed interrupt vectors. A tiny COM program is loaded at 1000:0100 with limited DOS INT 20h and INT 21h (AH=02h, 09h, 4Ch) services. It is **not** a DOS implementation; most existing DOS applications need the separate full-system v86 backend.

This CPU does not implement x86 protected mode, long mode, interrupts from real hardware, FPU, GPU or all 8086 instructions. Unsupported behavior stops with a fault instead of pretending to execute. Use the full x86 PC tab for existing compatible operating systems. Intel and AMD share the x86 architecture; the same engine is used for both profiles.

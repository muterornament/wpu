# Motorola 6809 / Multicomp09
New 8-bit Motorola 6809 processor family with 16-bit index and stack registers, condition code register, direct page, opcode interpreter, maskable interrupts, 512 KiB banked RAM, 64 KiB logical address space, ROM overlay, 6850 serial devices, timer IRQ and sector I/O.

## Verified versus experimental
- Real 6809 CamelForth ROM boots and executes Forth arithmetic. Enter `2 3 + .` and the guest calculates 5.
- Real NitrOS-9 Level 1 kernel boot loads disk sectors and displays the kernel banner, but currently stalls before its interactive shell (PC 0xec20 in the tested image). **This is not a completed OS boot.** Kernel and driver behavior still need work.
- No cycle-accuracy guarantee; instruction interpreter does not yet have full interrupt/wait-state or opcode conformance. Virtual SD writes are volatile and reset clears the overlay.

## Run
`npm run setup:m6809` fetches the pinned public upstream 8 KiB Multicomp ROM and 720 KiB NitrOS-9 disk and checks exact blob hashes. Alternatively: `node tools/setup-retro.mjs m6809 /path/to/nitros9-basic09-starter-kit`. Then `npm start` and open http://127.0.0.1:8080/m6809/. Use `npm run test:m6809` to verify real Forth arithmetic and the experimental kernel banner.

## Source
- [machine.js](machine.js): WPU's Multicomp09 virtual hardware, adapted from the public MIT-licensed [rs6809 implementation](https://github.com/jl1nie/rs6809), [license](vendor/LICENSE-rs6809).
- [vendor/6809.js](vendor/6809.js): Martin Maly's [6809js](https://github.com/maly/6809js/tree/2b310a6e8f2fc3992b247836bf945b6efc36e847), MIT, adapted to an ES-module factory, single stepping and full-frame IRQ, SWI2/SWI3 mask handling. Original [license](vendor/LICENSE).
- [manifest.json](manifest.json): external ROM/disk from the pinned starter kit. These upstream guest assets are not redistributed by WPU.

# CP/M 2.2 full system
Boot a real Digital Research CP/M 2.2 guest using original WPU 8080/8085 decoders or the existing Z80 interpreter / WPU Z180 extension. The included two system tracks contain the DigitalRerun cold-start loader, CP/M command processor (CCP), BDOS and BIOS. The first sector executes at address 0 and reads the rest of the OS through virtual disk ports. There is deliberately **no JavaScript CP/M shell or hosted BDOS call interception** in this board.

## Run
From the cpu directory run `npm start`, then open http://127.0.0.1:8080/cpm/. Select Intel 8080, Intel 8085, Zilog Z80 or Zilog Z180 and boot the bundled disk. No setup/download is required. Input commands individually at the A> prompt:

- `DIR`: list three demo files
- `TYPE README.TXT`: read the virtual disk file
- `HELLO`: load and execute a COM program through the actual CCP/BDOS
- `COUNT`: run machine code that adds 1 through 9 and prints 45
- `MUL180`: Z180-only guest COM program using its native MLT instruction (6 × 7 = 42)
- `SAVE 1 WORK.BIN`: save one page of guest memory to disk; `DIR` shows the new file
- `ERA WORK.BIN`: delete the file

The virtual drive supports one raw 77-track, 26-sector-per-track, 128-byte-sector image, including its boot and system tracks. After guest writes, export the current image using Download current disk. Reset preserves disk state; a fresh boot replaces the disk. Imported bootable disks must use the same BIOS I/O map; generic CP/M disk formats and drives B:–P: are not supported.

## Implementation
- [machine.js](machine.js): RAM, system-track boot, port I/O, floppy DMA, disk-image construction and original example machine code.
- [8080](../intel8080/cpu.js), [8085](../intel8085/cpu.js), [Z80](../z80/cpu.js): CPU instruction interpreters.
- [worker.js](worker.js): bounded CPU slices, terminal input, reset and disk export.
- [CP/M regression tests](../tests/cpm.test.mjs): verified boot, command execution, guest disk write, reset persistence and erase on all four profiles.

## Attribution
Bundled `assets/cpm22.bin` is the two system tracks (boot + CCP/BDOS/BIOS) from [DigitalRerun](https://github.com/cstroie/digital-rerun/tree/a62d0cf92783ce24daa128897a501b4944a9de70), Git blob SHA-1 f1c9b4d5fe2a4ccf11d08cf416118d012caaecad. The upstream [CCP/BDOS source](https://github.com/cstroie/digital-rerun/tree/a62d0cf92783ce24daa128897a501b4944a9de70/system/cpm22) is Digital Research's CP/M redistributed under the [2022 permission](assets/LICENSE-CPM.txt); see [license notice](assets/LICENSE-DRI.txt). Boot loader and BIOS copyright Costin Stroie, MIT; [boot source](assets/boot.asm), [BIOS source](assets/bios.asm), [license](assets/LICENSE-BIOS.txt). Original demo COM programs and disk builder are WPU code.

Use **Build and boot with selected files** to create a fresh boot disk with local .COM, .TXT or other valid 8.3 files. Existing disk writes are discarded when a new disk is booted; export first. Guest programs execute in the selected CPU. Z180 uses the WPU preconfigured flat 64 KiB window on a 1 MiB physical RAM profile.

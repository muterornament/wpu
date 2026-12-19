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

Four virtual drives (A:–D:) support the raw 77-track, 26-sector-per-track, 128-byte-sector format. A: contains the boot and system tracks; mount a data disk, create an empty disk or eject a disk using the secondary drive controls. Mount/eject performs a cold guest reboot to avoid stale BDOS allocation state. Reset preserves all attached disks; a fresh boot replaces them. Imported bootable A: disks must use the same BIOS I/O map. Other geometries and the BIOS's optional hard disk are not supported.

Try choosing B: and creating a blank data disk, then enter:
```text
DIR B:
SAVE 1 B:WORK.BIN
DIR B:
```
Wait for the guest prompt after disk operations. Select B: in the browser and choose **Inspect guest files** to list the actual directory entries (including user numbers), then **Extract** to download the records of a selected file. The read-only host inspector handles multi-extent files and rejects corrupt allocations; it is not a replacement for guest BDOS. CP/M records are 128 bytes, so extracted files retain final record padding. Download entire disk images to preserve work between browser sessions.

## Implementation
- [machine.js](machine.js): RAM, system-track boot, port I/O, floppy DMA, disk-image construction and original example machine code.
- [8080](../intel8080/cpu.js), [8085](../intel8085/cpu.js), [Z80](../z80/cpu.js): CPU instruction interpreters.
- [worker.js](worker.js): bounded CPU slices, terminal input, reset, drive management and file/disk export.
- [filesystem.js](filesystem.js): read-only directory and extent inspection of the current virtual floppy.
- [CP/M regression tests](../tests/cpm.test.mjs): verified boot, command execution, guest disk write, reset persistence and erase on all four profiles. [Multi-drive tests](../tests/cpm-drives.test.mjs) additionally verify secondary drive reads and writes, extraction, disk preservation and invalid allocation rejection.

## Attribution
Bundled `assets/cpm22.bin` is the two system tracks (boot + CCP/BDOS/BIOS) from [DigitalRerun](https://github.com/cstroie/digital-rerun/tree/a62d0cf92783ce24daa128897a501b4944a9de70), Git blob SHA-1 f1c9b4d5fe2a4ccf11d08cf416118d012caaecad. The upstream [CCP/BDOS source](https://github.com/cstroie/digital-rerun/tree/a62d0cf92783ce24daa128897a501b4944a9de70/system/cpm22) is Digital Research's CP/M redistributed under the [2022 permission](assets/LICENSE-CPM.txt); see [license notice](assets/LICENSE-DRI.txt). Boot loader and BIOS copyright Costin Stroie, MIT; [boot source](assets/boot.asm), [BIOS source](assets/bios.asm), [license](assets/LICENSE-BIOS.txt). Original demo COM programs and disk builder are WPU code.

Use **Build and boot with selected files** to create a fresh boot disk with local .COM, .TXT or other valid 8.3 files. Existing disk writes are discarded when a new disk is booted; export first. Guest programs execute in the selected CPU. Z180 uses the WPU preconfigured flat 64 KiB window on a 1 MiB physical RAM profile.

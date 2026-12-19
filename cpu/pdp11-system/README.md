# DEC PDP-11 full-system JavaScript workbench

WPU integrates Paul Nankervis's attributed full-system PDP-11/45 and PDP-11/70 JavaScript instruction interpreter. It uses actual guest machine instructions, MMU page registers, kernel/user modes, traps, interrupts, FPP, line clock, RK05 and RL disk controllers and DMA. WPU's [adapter](adapter.js) connects the real emulated console and disk cache to local browser media; it does not implement UNIX shell commands or translate them to host operations.

## Setup

From `cpu/`, with Node.js **22.15 or newer** (Zstandard support):

```sh
npm run setup:pdp11
npm start
```

Open http://127.0.0.1:8080/pdp11-system/. Setup downloads the pinned source and historical guest disk images, validates every upstream Git blob SHA-1, extracts the images and checks exact decompressed SHA-256 and byte lengths. The pinned UNIX V5 image has one pre-existing free-list conflict: block 3538 is both allocated to /etc/utmp and the top free block. Setup removes that single erroneous free entry on a copy, then checks the prepared image SHA-256. The original compressed image remains unchanged. This prevents the first newly allocated file from sharing a login-record sector. Custom uploaded disks are never patched. For an offline upstream checkout use `node tools/setup-retro.mjs pdp11-system /path/to/pdp11-js`. The running emulator does not access the network except to load its local static files. No proprietary disk image is redistributed in this repository; obtain and use disk images under the applicable historical software permissions.

## Boot UNIX V5 (1974)

Select PDP-11/45 or PDP-11/70 and RK05 UNIX V5, then click Boot selected machine. Type each command **after the matching prompt**:
- `Boot>`: `boot rk0`
- `@`: `unix`
- `login:`: `root`
- `#`: `ls -l /`, `echo hello > /wpu.txt`, `cat /wpu.txt`

The historical shell uses `chdir` rather than `cd`. Try compiling with the original guest C compiler:

```sh
chdir /tmp
echo 'main(){printf("Result: %d\n",6*7);}' > wpu.c
cc wpu.c
./a.out
```

## Boot 2.9BSD (1983)

Select PDP-11/70 and RL02 2.9BSD. At `Boot>` enter `boot rl0`. At the `70Boot` prompt (`:`) enter `rl(0,0)rlunix`. Wait for hardware configuration to complete; on a slower device this may take a minute or more. The verified guest reaches the single-user `#` shell. Run `echo hello > /tmp/wpu.txt` and `cat /tmp/wpu.txt`.

The machine runs in a dedicated Web Worker. You can pause, resume and inspect registers in octal. Disk writes are cached and the original selected disk file is never modified. Run `sync` in the guest and wait several seconds for disk writes before exporting the current disk; remount the exported file using its original geometry. Cold boot discards volatile changes. Only one disk is mounted in the browser workbench. Other devices may be probed by the guest. VT11 graphical rendering, additional terminals/printer display, networking and cycle-accurate behavior are outside this WPU serial integration.

## Verification

`npm run test:pdp11` runs the engine and same adapter in Node with a headless console. It verifies real UNIX V5 boot/login, guest filesystem writes and reads on both PDP-11 profiles; guest C compilation and execution on the 11/70; exported disk remount persistence; and real 2.9BSD boot and shell utilities with read/write/export on the 11/70. The separate worker smoke test exercises the actual classic worker entrypoint, guest boot output, pause, step, resume and disk export messages. Timing depends on host speed.

## Source and credits

- [Upstream JavaScript CPU, FPP and I/O controller source](https://github.com/paulnank/pdp11-js/tree/605cc23eada3d831be54e537fe94307f1b80a85b). The upstream files carry Paul Nankervis's permission and attribution; installed copies are unmodified. See upstream README and ExampleBoots.
- [WPU adapter](adapter.js), [worker](worker.js), [manifest](manifest.json) and [disk hashes](disks.json).
- Historical UNIX / Berkeley software disk assets are downloaded only by the optional setup; refer to upstream media README and [The Unix Heritage Society](https://www.tuhs.org/).

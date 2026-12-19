# WPU CPU Workbench v0.7

WPU is a multi-architecture browser-hosted virtual computer. All emulation runs on the browser device; the local server serves static files only.

## Processor workbenches

| Folder | Engine | Guest support |
|---|---|---|
| [pdp11-system/](pdp11-system/) | JavaScript PDP-11/45 and 11/70 full-system | **UNIX V5 and 2.9BSD** verified real guest shell, file operations; UNIX V5 guest C compilation and disk export/remount |
| [z180/](z180/) | WPU Z180 extension + Z80 interpreter, 20-bit MMU | Native machine code and real CP/M 2.2, verified |
| [cpm/](cpm/) | Native JS 8080 / 8085 / Z80 / Z180 + floppy | **Bundled genuine CP/M 2.2**; guest filesystem, COM programs and four-drive disk writes/extraction tested on all four |
| [atarist/](atarist/) | EstyJS full-system Motorola 68000 | **EmuTOS 1.4 graphical desktop**; real FAT12 files and GEMDOS program tested (optional setup) |
| [intel8085/](intel8085/) | WPU native JS Intel 8085 | Native firmware and real CP/M 2.2; RIM/SIM, serial and interrupt pins |
| [m6809/](m6809/) | 6809js + Multicomp09 hardware | Real CamelForth arithmetic; **experimental NitrOS-9** kernel banner, no shell yet |
| [src/](src/) | WPU native JavaScript RV32IM | Built-in Monitor OS and compatible bare-metal RV32 ELF |
| [riscv/](riscv/) | riscv-rust full-system WASM | **Bundled xv6** (tested to actual shell and user program); compatible RISC-V Linux firmware/disk upload |
| [x86/](x86/) | WPU native JavaScript 8086 subset | Built-in boot-sector monitor, compatible boot sectors, tiny COM executables |
| [intel/](intel/) | Generic IA-32 v86 WASM profile | **FreeDOS** shell, commands and file write/read verified; compatible 32-bit PC images after setup |
| [amd/](amd/) | Same IA-32 v86 WASM engine | **FreeDOS** shell, commands and file write/read verified; compatible 32-bit PC images after setup |
| [arm/](arm/) | arm-js ARMv7-A JavaScript | Upstream Linux 3.10.29 (tested to shell and command with locally installed assets) |
| [nvidia/](nvidia/) | ARMv7 compatibility profile | Generic ARMv7 guest only; not NVIDIA silicon, ARM64 or CUDA/GPU |
| [openrisc/](openrisc/) | jor1k JavaScript full-system | **Linux 5.8 / BusyBox** (tested to real shell and command) |
| [mips/](mips/) | WPU MIPS32 little-endian integer subset | Native monitor, compatible flat raw/static ELF32 binaries |
| [arm64/](arm64/) | WPU AArch64 integer subset | Native monitor, compatible flat raw/static ELF64 binaries |
| [powerpc/](powerpc/) | WPU PowerPC 32-bit big-endian integer subset | Native monitor, compatible flat raw/static ELF32 binaries |
| [m68k/](m68k/) | WPU Motorola 68000 integer subset | Native monitor, compatible flat raw/static ELF32 binaries |
| [mos6502/](mos6502/) | WPU MOS 6502 subset | Native monitor and compatible raw firmware |
| [w65c02/](w65c02/) | WPU WDC CMOS 65C02 subset | Native BCD, extended instructions, IRQ/NMI and monitor; compatible raw firmware |
| [z80/](z80/) | Z80.js MIT interpreter | Native monitor, raw binary, limited hosted CP/M console COM |
| [intel4004/](intel4004/) | WPU native JS: Intel 4004 | Compatible raw firmware |
| [pdp11/](pdp11/) | WPU native JS: DEC PDP-11 | Compatible raw firmware |
| [intel8080/](intel8080/) | WPU native JS: Intel 8080 | Compatible raw firmware |
| [intel8051/](intel8051/) | WPU native JS: Intel 8051 / MCS-51 | Compatible raw firmware |
| [avr/](avr/) | WPU native JS: Atmel AVR 8-bit | Compatible raw firmware |
| [sparc/](sparc/) | WPU native JS: SPARC V8 | Compatible raw firmware / static ELF |
| [sh2/](sh2/) | WPU native JS: Hitachi SuperH SH-2 | Compatible raw firmware / static ELF |
| [rv64/](rv64/) | WPU native JS: RISC-V RV64IM | Compatible raw firmware / static ELF |
| [x86-64/](x86-64/) | WPU native JS: AMD64 / Intel 64 | Compatible raw firmware / static ELF |
| [loongarch64/](loongarch64/) | WPU native JS: LoongArch LA64 | Compatible raw firmware / static ELF |

The native workbenches execute actual guest instructions locally and expose a serial console, register debugger and memory inspector. They use defined WPU memory and I/O boards, **not** a complete historical computer or production SoC. See [native board ABI and limitations](native/README.md). Only the full-system backends can run their supported unmodified operating-system images.

### Quick start

```sh
git clone https://github.com/muterornament/wpu.git
cd wpu/cpu
npm start
```

Open http://127.0.0.1:8080. The original native RISC-V monitor, native x86 monitor, real bundled xv6 and real bundled CP/M 2.2 require no external assets. Open CP/M to choose an 8080, 8085, Z80 or Z180 and try DIR, TYPE README.TXT, HELLO, COUNT and SAVE 1 WORK.BIN. Open **RISC-V OS → Boot bundled xv6** to boot the real teaching operating system and execute programs.

Optional system engines (one-time Internet setup, local execution afterwards):

```sh
npm run setup:pc
npm run setup:pc-demo  # optional pinned FreeDOS image
npm run setup:arm
npm run setup:openrisc
npm run setup:atarist
npm run setup:m6809
npm run setup:pdp11  # Node.js 22.15+ for Zstandard disk extraction
```

The Intel/AMD PC profiles share a generic x86-32 engine rather than simulating different vendor microarchitectures. The ARM backend models an ARMv7 VExpress machine and is not a specific NVIDIA or Raspberry Pi board.

Tests: `npm test` verifies CP/M boot/COM execution/persistent virtual disk changes on all four profiles, 8085 pin semantics and covers the native cores, their instruction semantics, real GCC-compiled x86-64 C ELF execution, the native RV32 core, x86 subset, real xv6 shell boot, guest executable loading, worker and server. After downloading ARM assets, `npm run test:arm` runs an independent ARM Linux shell smoke test. The optional v86 integration has a headless real FreeDOS boot/command and file write/read test: run the PC and PC-demo setup commands then `npm run test:pc`. Other operating systems require individual verification. OpenRISC has a separate real-boot test: `npm run test:openrisc`. AArch64 now has a native instruction subset, not a full ARM64 Linux machine. The new native x86-64, RV64IM and LA64 models execute real integer instructions but do not boot stock 64-bit operating systems. No NVIDIA GPU or CUDA emulator is implemented. `npm run test:atarist` verifies the EmuTOS desktop, FAT12 directory, actual GEMDOS program, and keyboard return to desktop. `npm run test:m6809` verifies CamelForth arithmetic and NitrOS-9 kernel banner, but does not claim boot to a usable NitrOS-9 shell. The optional retro boards require pinned assets installed first. The GitHub Actions workflow runs native tests, the FreeDOS PC test and the PDP-11 system test separately. `npm run test:pdp11` verifies both PDP-11 profiles and actual UNIX V5/2.9BSD boot, guest tasks, native guest C compilation and exported disk persistence. CP/M also supports building a boot disk from local 8.3 files, mounting drives B:–D:, and extracting individual guest files.

---

## Original native RISC-V workbench

A browser-hosted virtual computer with a **native, pure JavaScript RV32IM CPU**. WPU executes genuine RISC-V machine instructions and loads standard ELF32 binaries. No WebAssembly or external emulator is used by the native processor.

The optional x86 PC tab is a separate integration with the upstream v86 emulator for compatible existing PC operating systems. It uses WebAssembly and requires local v86/BIOS files; see [PC asset setup](pc-assets/README.md).

## Run on Windows, Linux or macOS

Install Node.js 18+ and then:

```sh
git clone https://github.com/muterornament/wpu.git
cd wpu/cpu
npm start
```

Open **http://127.0.0.1:8080**. No npm install, compiler, backend, or network connection is required for native mode. The HTTP server simply serves static assets. Alternatively use any static web server pointed at `cpu/`; do not open `index.html` as a file URL because browsers restrict module workers.

The prebuilt Monitor OS kernel starts automatically. Enter these commands in the UART console:

| Command | Guest behavior |
|---|---|
| `help` | Display guest commands |
| `info` | Print guest platform information |
| `run` | Switch to user mode and execute the loaded ELF application |
| `halt` | Power off through the guest control register |

The built-in independent ELF application prints a message, performs integer multiplication and division, outputs **6 x 7 = 42**, then requests exit via ECALL. No host-side shell command parser is involved.

You can pause, single-step, reset, examine all 32 integer registers, see PC/counters and inspect physical RAM. Use **Boot kernel ELF** for a standalone RV32IM bare-metal OS or firmware. Use **Load app ELF** to reset the Monitor OS and install a compatible user-mode app. **Restore Monitor OS** resets to the bundled kernel and application.

## Architecture

```
Browser UI / UART terminal / debugger
             │ messages
             ▼
     Web Worker / execution slices
             │
       RV32IM interpreter
      registers / CSRs / traps
             │
        physical memory bus
        ├─ RAM / ELF segments
        ├─ polling UART
        ├─ CLINT-like timer and software interrupt
        └─ app-entry and power control registers
```

The CPU implements 32-bit integer control flow, arithmetic, logical operations, aligned loads/stores, M extension multiplication/division and remainders, machine/user privilege modes, selected machine CSRs, ECALL/EBREAK/MRET/WFI, software and timer interrupts, and basic instruction/data/access fault handling. FENCE is a no-op on this single-hart interpreter. Binary execution happens in a worker in bounded slices so the UI stays responsive.

### Native memory map

| Physical address | Function |
|---|---|
| `0x80000000` | RAM base / Monitor kernel entry (16 MiB default) |
| `0x8003f000` | Monitor kernel stack top |
| `0x80040000..0x800dffff` | Monitor application PT_LOAD range |
| `0x800ff000` | Monitor user stack top |
| `0x10000000` | UART byte transmit/receive |
| `0x10000005` | UART line status (bit 0 RX ready, bit 5/6 TX ready) |
| `0x10001000` | Read-only 32-bit loaded app entry (0 if absent) |
| `0x10001004` | Write 32-bit `0x5555` to power off |
| `0x02000000` | Software interrupt MSIP |
| `0x02004000/04` | 64-bit timer compare, low/high |
| `0x0200bff8/fc` | 64-bit timer counter, low/high |

Timer time advances one tick per attempted execution step, not real-world nanoseconds.

## Build guest binaries

```sh
npm run build:guest
npm test
```

The dependency-free two-pass assembler builds the included assembly sources into ELF32 files in `guest/build/` and updates `src/builtin.js`, the generated browser firmware bundle. The assembler intentionally supports only the instruction and directive subset needed by the included examples. For general programs use a real RISC-V cross-toolchain.

### Run your own RV32IM program

The loader accepts little-endian RISC-V ELF32 ET_EXEC binaries with physical/virtual addresses equal; use the RV32IM/ILP32 target (no compressed instructions or hardware floating point). An executable must have a valid entry point and at least one loadable segment.

For the Monitor OS ABI, programs must fit the app address range; no libc or Linux syscalls are provided. The included [C example](guest/example.c) can be built by a RISC-V bare-metal GCC toolchain (having RV32IM support):

```sh
riscv64-unknown-elf-gcc -march=rv32im -mabi=ilp32 -O2 -ffreestanding -fno-stack-protector -fno-pic -fno-pie -msmall-data-limit=0 -nostdlib -Wl,--no-relax -T guest/app.ld guest/example.c -o example.elf
```

Upload `example.elf` using **Load app ELF** and enter `run`. The GCC example is provided for external toolchains; this repository's automated tests use the included assembler, not GCC.

Monitor ABI: set a7 to the syscall number and a0 to the argument, then issue `ecall`. Syscall 0 exits to the shell; 1 prints the low byte of a0 (returns 0); 2 blocks until a byte is received (returns byte in a0). Unknown calls return -38. Applications should terminate via syscall 0.

A standalone machine-mode kernel uses **Boot kernel ELF** and its own libraries/drivers, trap handlers and guest ABI. The harness initializes PC from ELF and SP near the end of RAM.

## Existing PC operating systems

The **x86 PC** tab loads compatible local ISO, floppy or raw hard-drive images using upstream [v86](https://github.com/copy/v86), including suitable FreeDOS and 32-bit Linux images. Follow [local asset setup](pc-assets/README.md) first. v86 is not included in the repository, and is not an implementation of the WPU RV32 CPU. Existing OS compatibility depends on upstream v86; FreeDOS is boot-tested independently with `npm run test:pc`. The browser UI is not covered by that headless test; other guests require separate compatibility testing.

## Scope and safety

This is a useful early emulator, not a production-complete PC or RISC-V platform. Native mode does **not** implement RISC-V A/C/F/D extensions, S-mode, an MMU/Sv32, PMP, PLIC, graphics, network, persistent storage, multicore, or a complete privileged ISA. It cannot directly boot ordinary Linux, Android, Windows or existing arbitrary desktop applications on the native RV32 core. The Monitor is a small freestanding demonstration OS with a shell and syscall dispatcher, not a general-purpose multi-process operating system. User-mode code is not memory-isolated from the Monitor kernel: run trusted guest code only. Browser emulation isolates the physical memory array from the host, but this project is not a security sandbox.

## Source tree

```
cpu/
  index.html             browser workbench
  style.css
  src/
    rv32.js              JavaScript instruction decoder/interpreter
    machine.js           physical bus, RAM, UART, timer
    elf.js               validated executable loader
    worker.js            CPU execution and debugger messages
    ui.js                terminal, controls, optional v86 adapter
    builtin.js           generated guest ELF images
  guest/
    kernel.S             Monitor OS kernel
    hello.S              independent RV32 application
    example.c            optional cross-compiled C application
    app.ld               app linker script
  tools/
    assemble.mjs         small guest assembler + ELF writer
    build-guests.mjs
    server.mjs           localhost static server
  tests/
    cpu.test.mjs         native emulator and guest integration tests
    worker.test.mjs      worker and HTTP server integration tests
  pc-assets/
    README.md            optional PC runtime setup
```

WPU code follows the repository's root license. External assets and guest operating systems retain their respective licenses.

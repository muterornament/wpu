# WPU

**A multi-architecture virtual computer for the web.**

[![WPU CPU tests](https://github.com/muterornament/wpu/actions/workflows/wpu-cpu.yml/badge.svg)](https://github.com/muterornament/wpu/actions/workflows/wpu-cpu.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

WPU is an open-source processor emulation workbench that brings computing architectures from different generations into the browser. It combines JavaScript CPU interpreters with full-system JavaScript and WebAssembly emulators, allowing developers to execute machine code, inspect processor state, experiment with firmware, and run supported operating systems.

Execution takes place on the user's device. The local web server serves files; it does not execute guest programs or require a remote virtual machine.

## Features

- **Multi-architecture emulation:** Explore historical 4-bit, 8-bit and 16-bit processors alongside 32-bit and 64-bit instruction sets.
- **Real guest execution:** Boot supported operating systems, run guest commands and programs, and experiment with bare-metal binaries.
- **Processor inspection:** Examine registers, memory and serial output in the native CPU workbenches.
- **Virtual storage:** Import and export supported disk images, including four CP/M floppy drives and individual guest file extraction.
- **Browser-local computing:** Run the bundled guests without additional downloads after cloning the repository. Optional system engines can be installed and used locally.
- **Extensible design:** Separate processor folders, shared native board interfaces, guest loaders and automated tests.

## Getting started

### Requirements

- Git
- Node.js 18 or newer (Node.js 24 recommended)
- A modern browser with JavaScript, Web Workers and WebAssembly support

### Run locally

```bash
git clone https://github.com/muterornament/wpu.git
cd wpu/cpu
npm start
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080), then select a processor or system from the workbench.

The bundled native monitors, CP/M 2.2 and xv6 do not require an additional dependency installation. Use the local HTTP server rather than opening the HTML files directly.

### Try a real operating system

**CP/M 2.2**

Open the CP/M workbench, select Intel 8080, Intel 8085, Z80 or Z180, and try these commands in the guest console:

```text
DIR
TYPE README.TXT
HELLO
COUNT
SAVE 1 WORK.BIN
```

These commands run inside the guest; `COUNT` produces 45, and `SAVE` creates a file on the virtual disk.

**xv6 on RISC-V**

Open the RISC-V OS workbench and select **Boot bundled xv6**. Once the shell appears, try standard guest commands such as `ls` and `echo hello`.

## Operating system support

Full-system compatibility is tracked separately from native instruction-set emulation.

| Guest system | Processor / machine | Availability and validation |
| --- | --- | --- |
| [CP/M 2.2](cpu/cpm/) | Intel 8080, 8085; Z80, Z180 | Bundled; guest command, COM program and disk-write tests |
| [xv6](cpu/riscv/) | RISC-V | Bundled; real shell and user-program tests |
| [UNIX V5](cpu/pdp11-system/) | PDP-11/45, PDP-11/70 | Optional; shell, file operations, guest C compilation and disk persistence |
| [2.9BSD](cpu/pdp11-system/) | PDP-11/70 | Optional; shell and file-operation tests |
| [Linux 3.10.29](cpu/arm/) | ARMv7-A VExpress | Optional; real shell and command test |
| [Linux 5.8 / BusyBox](cpu/openrisc/) | OpenRISC | Optional; real shell and command test |
| [EmuTOS 1.4](cpu/atarist/) | Motorola 68000 / Atari ST | Optional; graphical desktop, FAT12 files and GEMDOS application tests |
| [CamelForth](cpu/m6809/) | Motorola 6809 | Optional; interactive language and arithmetic tests (not a general-purpose OS) |
| [NitrOS-9](cpu/m6809/) | Motorola 6809 | Experimental; kernel banner reached, usable shell not yet verified |
| [FreeDOS](cpu/pc-assets/) | Generic Intel/AMD IA-32 PC | Optional; real kernel boot, DOS prompt, guest commands and file write/read test |
| Other 32-bit x86 PC images | Generic Intel/AMD IA-32 PC | Optional v86 integration; compatibility not yet verified for other guests |

### Install optional system engines

Run only the setup commands for the systems you want, from the `cpu/` directory:

```bash
npm run setup:pc
npm run setup:pc-demo  # optional FreeDOS demo disk
npm run setup:arm
npm run setup:openrisc
npm run setup:atarist
npm run setup:m6809
npm run setup:pdp11
```

These setup steps require internet access to obtain external engines or guest assets. PDP-11 setup requires Node.js 22.15 or newer for Zstandard extraction. See the linked system documentation for image formats, boot instructions and licensing requirements. Use only guest images you are entitled to run.

## Native processor workbenches

WPU's instructional CPU cores decode and execute machine instructions in JavaScript. Each core exposes appropriate registers, memory access and supported instruction semantics through the workbench.

| Family | Processor / ISA implementations |
| --- | --- |
| Early Intel | [4004](cpu/intel4004/), [8080](cpu/intel8080/), [8085](cpu/intel8085/), [8051 / MCS-51](cpu/intel8051/) |
| Classic microprocessors | [MOS 6502](cpu/mos6502/), [WDC 65C02](cpu/w65c02/), [Z80](cpu/z80/), [Z180](cpu/z180/), [Motorola 68000](cpu/m68k/), [PDP-11](cpu/pdp11/) |
| Embedded and RISC | [AVR](cpu/avr/), [MIPS32](cpu/mips/), [PowerPC](cpu/powerpc/), [SPARC V8](cpu/sparc/), [SuperH SH-2](cpu/sh2/) |
| x86 | [8086 subset](cpu/x86/), [AMD64 / Intel 64 subset](cpu/x86-64/) |
| RISC-V | [RV32IM](cpu/src/), [RV64IM](cpu/rv64/) |
| Modern 64-bit RISC | [AArch64](cpu/arm64/), [LoongArch64](cpu/loongarch64/) |

Native workbenches implement subsets of their respective architectures and can run compatible firmware, raw binaries or selected static ELF executables. Their supported instructions and memory maps vary. They are not automatically capable of booting an unmodified operating system.

The Intel and AMD PC profiles share a generic IA-32 emulator. The NVIDIA profile uses an ARMv7 compatibility backend; it does not emulate proprietary NVIDIA silicon, GPUs or CUDA.

## Repository structure

```text
wpu/
├── .github/workflows/     # Automated tests
├── cpu/
│   ├── index.html         # Browser workbench launcher
│   ├── src/               # Native RV32IM implementation
│   ├── native/            # Shared native-board infrastructure
│   ├── guest/             # Guest program sources and assets
│   ├── cpm/               # CP/M boards and virtual disks
│   ├── riscv/             # Full-system RISC-V backend
│   ├── pdp11-system/      # PDP-11 full-system backend
│   ├── arm/, openrisc/    # Additional Linux-capable backends
│   ├── atarist/, m6809/   # Retro full-system backends
│   ├── ...               # Individual processor workbenches
│   ├── tests/             # Automated regression tests
│   └── tools/             # Static server, setup and test utilities
├── LICENSE
└── README.md
```

The browser workbench connects the user interface to CPU execution, guest loading and virtual I/O. Worker-based execution keeps instruction processing separate from the main browser interface where supported. Full-system engines provide the corresponding virtual machine hardware and firmware interfaces required by their supported guests.

## Development and testing

Run the core regression suite:

```bash
cd cpu
npm test
```

The suite covers instruction semantics, guest program loading, CP/M boot and disk writes, xv6 boot, and supporting worker/server behavior. GitHub Actions runs the core suite and separate PDP-11 and FreeDOS system integration jobs.

Individual system tests are also available after completing the matching setup step:

```bash
npm run test:pc
npm run test:arm
npm run test:openrisc
npm run test:atarist
npm run test:m6809
npm run test:pdp11
```

See [CPU Workbench documentation](cpu/README.md) for processor-specific details and [native board documentation](cpu/native/README.md) for the native execution environment and ABI.

## Project direction

WPU prioritizes functional emulation, reproducible guest execution and transparent compatibility claims. Ongoing development can extend:

- Instruction coverage, exceptions, privilege modes and MMUs.
- Virtual devices, interrupts, timers and storage controllers.
- Boot compatibility for more operating systems and architectures.
- Browser integration tests, performance and debugger capabilities.

WPU is not a cycle-accurate hardware simulator or a transistor-level recreation of commercial processors. Operating-system compatibility and peripheral support depend on the selected backend.

## Contributing

Contributions are welcome through [GitHub issues](https://github.com/muterornament/wpu/issues) and pull requests.

When adding a processor or system backend, document its ISA subset, memory map, supported image formats and guest compatibility. Include tests that execute real instructions or reproduce a guest task, and identify experimental or unimplemented features. Keep third-party licenses and attribution intact.

## License

WPU is released under the [MIT License](LICENSE).

Third-party emulator engines, firmware and operating-system images retain their own licenses. WPU uses upstream projects including v86, riscv-rust, arm-js, jor1k, EstyJS, Nankervis's PDP-11 emulator and 6809js. Consult each backend's documentation for upstream attribution, distribution conditions and setup instructions.

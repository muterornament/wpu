# RISC-V full-system emulation

This is independent of WPU's original native RV32IM interpreter. The full-system backend uses the MIT-licensed [riscv-rust](https://github.com/takahirox/riscv-rust) Rust-to-WASM engine at commit `8ee69d7a5dc7ef6d8b2bda96bf86d2923f2cf176`. Its exact upstream browser glue and WASM are in `vendor/`; the upstream license is included.

The included xv6 kernel and filesystem are the test images from that same upstream revision, built from MIT's [xv6-riscv](https://github.com/mit-pdos/xv6-riscv). See `images/LICENSE` and `images/BUILD-UPSTREAM.md`. They are bundled and require no downloads.

From `cpu/`, run `npm start` and select **RISC-V OS**, or open http://127.0.0.1:8080/riscv/. It boots the actual xv6 kernel, not a JS mock. The boot can take several seconds; wait for the dollar-sign shell prompt. Run `ls`, `echo hello`, or `cat README`. Disk changes remain in memory and reset on restart.

For Linux, use a compatible OpenSBI `fw_payload.elf` or legacy BBL ELF and a matching raw root filesystem. Upstream provides [Linux images](https://github.com/takahirox/riscv-rust/tree/8ee69d7a5dc7ef6d8b2bda96bf86d2923f2cf176/resources/linux). The browser upload supports kernel/firmware ELF, disk and optional DTB. A generic ISO, Linux ELF application or arbitrary QEMU image is not guaranteed compatible. xv6 is integration-tested; Linux is supported upstream but this version's custom Linux boot path has not been tested with Linux images.

WPU uses a dedicated worker, bounded cycle slices and actual emulator CPU register snapshots. The bridge exposes run/pause/step/reset/power off, input and UART output. The serial terminal is a basic log, not a full VT100 emulator.

**Scope:** x86 binaries cannot run on RISC-V. Advanced privileged RISC-V features in this full-system backend come from upstream. WPU now also has an independent native JavaScript [RV64IM workbench](../rv64/) for flat integer firmware, not a full-system emulator.

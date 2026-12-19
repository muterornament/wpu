# NVIDIA platform profile

NVIDIA is not a second x86 architecture. Legacy ARMv7-based NVIDIA SoCs share an instruction family with the generic ARMv7-A engine in `../arm/`, but their actual peripherals, firmware and board-specific images differ. The profile routes to the compatible generic ARMv7 VExpress engine only.

Modern ARM64 NVIDIA CPUs such as Grace, specific Tegra boards, and NVIDIA GPUs/CUDA are **not emulated** by this release. A GPU or GPU-driver emulator is a distinct subsystem.

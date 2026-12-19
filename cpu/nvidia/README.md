# NVIDIA platform profile

NVIDIA is not a second x86 architecture. Legacy ARMv7-based NVIDIA SoCs share an instruction family with the generic ARMv7-A engine in `../arm/`, but their actual peripherals, firmware and board-specific images differ. The profile routes to the compatible generic ARMv7 VExpress engine only.

The [generic native ARM64 subset](../arm64/) can execute compatible flat A64 firmware, but modern NVIDIA Grace CPUs as complete SoCs, specific Tegra boards, and NVIDIA GPUs/CUDA are **not emulated**. A GPU or GPU-driver emulator is a distinct subsystem.

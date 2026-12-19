# WDC 65C02 native CPU

A separate WPU CMOS 65C02 instruction-level implementation extending the existing MOS 6502 core. Open the WDC 65C02 workbench after `npm start`.

- 8-bit A/X/Y, hardware stack, status flags, 16-bit PC and 64 KiB address space.
- CMOS decimal ADC/SBC for valid packed BCD operands, including carry, N/Z and overflow.
- Zero-page indirect addressing, STZ, BRA, INC/DEC accumulator, PHX/PLX/PHY/PLY, BIT immediate/indexed and TSB/TRB.
- RMB/SMB and BBR/BBS; indirect JMP page-crossing correction and JMP (abs,X).
- BRK, IRQ, NMI, RTI, WAI and STP. IRQ/NMI buttons inject an interrupt into a paused workbench; resume after injection. WAI stops the worker until an interrupt arrives; reset is required after STP.
- Real bundled UART firmware exercises STZ, BRA and STP; raw images can be loaded at a selected address.

The default entry is $8000. This is the WPU flat-memory board with UART status/data/halt at $FF00/$FF01/$FF02; reset loads the selected image rather than emulating a production motherboard reset sequence. IRQ/NMI are manually injected; there are no real peripherals, cycle-accurate timing, or verified stock operating systems. Undocumented and unsupported encodings are outside the implementation scope.

`npm test` covers monitor execution, all valid BCD operand/carry combinations, addressing, branch/stack semantics, WAI/IRQ/NMI/RTI and related operations.

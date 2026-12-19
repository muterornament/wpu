# Intel 8085
Original JS profile of the documented 8085 programming architecture, using the WPU 8080-compatible instruction decoder with 8085-specific RIM, SIM, SID/SOD, TRAP and RST 5.5/6.5/7.5 pin state. The inherited INTR vector helper is available. Guest execution is instruction-level, not gate-level or cycle-accurate. Undocumented 8085 instructions, electrical bus timing and a full 8085 flag-conformance suite are not implemented.
 
- [Native machine](index.html): firmware, serial console, register and memory debugger.
- [Actual CP/M operating system](../cpm/?cpu=8085): 64 KiB RAM, virtual I/O ports and disk, genuine CCP/BDOS/BIOS. Guest filesystem, arithmetic COM program and disk writes verified through the same 8085 core.
- [Source](cpu.js) and [8080 base](../intel8080/cpu.js).

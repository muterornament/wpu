# Zilog Z180
A JavaScript instruction-level Z180 profile using the existing MIT Z80 interpreter for the compatible instruction set. Original WPU code implements the 20-bit physical address translation of CBR, BBR and CBAR, a relocatable internal-I/O region, MLT, TST (register, memory, immediate), TSTIO, IN0, OUT0 and a simple SLP stop. The native debugger displays physical PC and the MMU registers, and supports inspecting either physical RAM or a mapped logical address space.

The WPU board has 1 MiB RAM and initializes the internal I/O region at C0h (instead of silicon reset at 00h) so existing serial and CP/M floppy ports remain accessible. It does not model the Z180's on-chip serial channels, timers, DMA, power-state wakeup, pins, or cycle timing. Block I/O extensions explicitly fault; not a complete silicon or opcode-conformance model. The CP/M board uses the initial flat 64 KiB logical window with its existing floppy DMA device rather than a production Z180 board.

- [Architecture and CPU code](cpu.js)
- [Native CPU workbench](index.html)
- [Boot actual CP/M 2.2](../cpm/?cpu=z180)
- [Zilog Z8018x Family MPU User Manual](https://www.zilog.com/docs/z180/z180um.pdf)
- [Instruction/MMU verification](../tests/z180.test.mjs) and [real CP/M regression](../tests/cpm.test.mjs)

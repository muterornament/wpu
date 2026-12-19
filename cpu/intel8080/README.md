# Intel 8080

Era: 1970s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

8-bit accumulator, B/C/D/E/H/L register pairs, SP, PC, flags and INTE. Register/memory instructions, immediate arithmetic, flags, conditional calls/jumps/rets, stack, RST, IN/OUT, EI/DI and a host-callable vectored interrupt API.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

64 KiB RAM; I/O ports 0 data, 1 ready and 2 halt. Start at raw load address.

## Real operating system

[CP/M 2.2 full-system board](../cpm/?cpu=8080) uses this decoder with a real boot loader, OS kernel and floppy ports. The separate bare-metal board retains its own serial-port ABI.

## Limits

External interrupt event scheduling, accurate T-states and CP/M BIOS/disk hardware are not included in the native monitor board. No verified full opcode conformance. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://bitsavers.org/components/intel/MCS80/)

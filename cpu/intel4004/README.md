# Intel 4004

Era: 1970s. This is an original JavaScript instruction-level implementation of public architectural behavior, not a transistor, timing or proprietary microarchitecture simulation.

## State and implemented operations

4-bit accumulator and carry; 16 nibble index registers; 12-bit PC; three-entry return stack; FIM/SRC, FIN/JIN, JCN/ISZ/JUN/JMS/BBL, arithmetic/rotate/DAA, RAM/status and I/O instructions.

The decoder and machine state are in [cpu.js](cpu.js). The workbench runs actual guest machine bytes in a dedicated worker; registers and memory are visible while paused.

## WPU machine

4 KiB program ROM plus separate WPU logical banked nibble data/status storage and ROM/RAM port latches. DCL chooses a logical bank; this is not the electrical CM-RAM line network. ROM port 0 packs two nibbles into a character; ROM port 1 halts.

## Limits

Program-memory writing (WPM), physical bus timing, electrical chip-select behavior and interrupt circuitry are not modeled. The built-in firmware prints and halts, rather than accepting interactive input. Unsupported instructions fault rather than pretending execution.

## Reference

[Architecture / instruction-set documentation](https://www.inf.pucrs.br/calazans/undergrad/orgcomp_EC/mat_microproc/Intel-4004_InstructionSet.pdf)

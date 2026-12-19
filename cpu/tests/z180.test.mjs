import test from 'node:test';
import assert from 'node:assert/strict';
import {CPU,config} from '../z180/cpu.js';
import {Bus} from '../native/bus.js';
test('Z180 executes multiply, immediate test, IN0/OUT0 and banked memory writes',()=>{
 const bus=new Bus(config),cpu=new CPU(bus);
 // BC=6:7, MLT BC -> 42; A=0x0f, TST 0xf0 -> Z flag.
 bus.load(Uint8Array.of(0x01,7,6,0xed,0x4c,0x3e,15,0xed,0x64,0xf0,
 // Make pages 0-3 common0, 4-E bank, F common1; BBR=0x20 (offset 128 KiB).
 0x3e,0xf4,0xed,0x39,0xfa,0x3e,0x20,0xed,0x39,0xf9,
 // LD A,(0x4000); write it to 0x4001; IN0 A,(BBR); HALT
 0x3a,0,0x40,0x32,1,0x40,0xed,0x38,0xf9,0x76),0);
 bus.mem[0x24000]=0x71;cpu.run(4);let s=cpu.engine.getState();assert.equal(s.b*256+s.c,42);assert.equal(s.a,15);assert.equal(s.flags.Z,1);
 cpu.run(20);s=cpu.engine.getState();assert.equal(s.a,0x20);assert.equal(bus.mem[0x24001],0x71);assert.equal(cpu.physical(0x4000),0x24000);assert.equal(cpu.physical(0x1000),0x1000);assert.equal(cpu.physical(0xf000),0xf000);assert.equal(cpu.fault,null);assert.equal(cpu.halted,true);
});

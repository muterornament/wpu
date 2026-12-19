import test from 'node:test';
import assert from 'node:assert/strict';
import {CPU} from '../intel8085/cpu.js';
import {Bus} from '../native/bus.js';
test('8085 RIM/SIM mask, serial pins, priority and vector interrupt',()=>{
 const bus=new Bus({size:65536,uart:0x10000});let bit;bus.serialOut=v=>bit=v;bus.load(Uint8Array.of(0x3e,0xc8,0x30,0x20,0xfb,0,0x76),0);const cpu=new CPU(bus);cpu.setPin('sid',true);cpu.setPin('rst75',true);cpu.setPin('rst65',true);
 cpu.run(2);assert.equal(cpu.mask,0);assert.equal(bit,1);cpu.run(1);assert.equal(cpu.r[7],0xe0);
 cpu.run(2);assert.equal(cpu.inte,1);cpu.step();assert.equal(cpu.pc,0x3c);assert.equal(cpu.rst75,false);assert.equal(bus.mem[cpu.sp],6);
 cpu.setPin('trap',true);cpu.step();assert.equal(cpu.pc,0x24);assert.equal(cpu.inte,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Machine,RAM_BASE,CLINT,Fault} from '../src/machine.js';
import {RV32} from '../src/rv32.js';
import {loadELF} from '../src/elf.js';
import {assemble,toELF} from '../tools/assemble.mjs';
import * as builtin from '../src/builtin.js';
function setup(source){
  const m=new Machine();const image=assemble(source,RAM_BASE);m.writeBytes(RAM_BASE,image.bytes);
  return {m,c:new RV32(m,image.entry)};
}
test('RV32IM arithmetic, x0, and division edge cases',()=>{
  const {c}=setup(`li x1, -2147483648
li x2, -1
div x3, x1, x2
rem x4, x1, x2
divu x5, x2, zero
remu x6, x2, zero
mulhu x7, x2, x2
mulh x8, x2, x2
mulhsu x9, x2, x2
srai x10, x1, 31
srli x11, x1, 31
add x0, x2, x2
slt x12, x1, x2
sltu x13, x1, x2
and x14, x1, x2
or x15, x1, x2
xor x16, x1, x2`);
  c.run(19);
  assert.deepEqual(Array.from(c.reg.slice(0,17)),[0,0x80000000,0xffffffff,0x80000000,0,0xffffffff,0xffffffff,0xfffffffe,0,0xffffffff,0xffffffff,1,1,1,0x80000000,0xffffffff,0x7fffffff]);
  assert.equal(c.fault,null);
});
test('branches, jumps, signed/unsigned loads and stores',()=>{
  const {c,m}=setup(`li t0, 0x80001000
li t1, 255
sb t1, 0(t0)
lb t2, 0(t0)
lbu t3, 0(t0)
li t1, 0x8001
sh t1, 2(t0)
lh t4, 2(t0)
lhu t5, 2(t0)
sw t1, 4(t0)
lw t6, 4(t0)
li a0, 0
li a1, 4
again:
addi a0, a0, 1
bltu a0, a1, again
call twice
j stop
twice:
add a0, a0, a0
ret
stop:
li a7, 77
j stop`);
  c.run(100);
  assert.equal(c.reg[7],0xffffffff);assert.equal(c.reg[28],255);
  assert.equal(c.reg[29],0xffff8001);assert.equal(c.reg[30],0x8001);assert.equal(c.reg[31],0x8001);
  assert.equal(c.reg[10],8);assert.equal(c.reg[17],77);assert.equal(m.load(RAM_BASE+0x1004,4),0x8001);
});
test('aligned bus access, illegal and unhandled traps',()=>{
  const {c,m}=setup('li t0, 0x80000001\nlw a0, 0(t0)');
  c.run(3);assert.equal(c.lastTrap.cause,4);assert.match(c.fault,/Unhandled trap 4/);
  assert.throws(()=>m.store(0x1000,4,1),e=>e instanceof Fault&&e.cause===7);
  const y=setup('.space 4');y.c.step();assert.equal(y.c.lastTrap.cause,2);
});
test('CSR setup, software/timer interrupt delivery and mret',()=>{
  const {c,m}=setup(`la t0, trap
csrw mtvec, t0
li t0, 128
csrw mie, t0
li t0, 8
csrw mstatus, t0
loop:
j loop
trap:
csrr a0, mcause
li t0, 0
csrw mie, t0
mret`);
  m.store(CLINT+0x4000,4,50);m.store(CLINT+0x4004,4,0);
  c.run(100);assert.equal(c.reg[10],0x80000007);assert.equal(c.lastTrap.interrupt,true);assert.equal(c.priv,3);
});
test('user mode cannot read machine CSR',()=>{
  const {c}=setup(`la t0, user
csrw mepc, t0
csrw mstatus, zero
mret
user:
csrr a0, mstatus`);
  c.run(10);assert.equal(c.lastTrap.cause,2);assert.equal(c.priv,3);
});
test('ELF loader checks bounds, architecture, overlap and zero fills BSS',()=>{
  const m=new Machine();
  const base=RAM_BASE+0x100;
  const elf=toELF(assemble('li a0, 123',base),base);
  const d=new DataView(elf.buffer);d.setUint32(72,24,true);m.ram.fill(255);
  assert.equal(loadELF(m,elf),base);assert.equal(m.load(base+16,4),0);
  assert.throws(()=>loadELF(m,elf,{start:base+4}),/outside/);
  assert.throws(()=>loadELF(m,elf.slice(0,60)),/header table/);
  const invalid=elf.slice();new DataView(invalid.buffer).setUint16(18,62,true);
  assert.throws(()=>loadELF(m,invalid),/RV32/);
  const compressed=elf.slice();new DataView(compressed.buffer).setUint32(36,1,true);
  assert.throws(()=>loadELF(m,compressed),/Compressed/);
});
test('guest kernel boots, runs application twice, then powers off',()=>{
  let out='';const m=new Machine({onOutput:b=>out+=String.fromCharCode(b)});
  const entry=loadELF(m,builtin.kernel,{end:0x8003e000});
  m.appEntry=loadELF(m,builtin.hello,{start:0x80040000,end:0x800e0000});
  const c=new RV32(m,entry);
  m.inject('help\ninfo\nrun\nrun\nhalt\n');c.run(150000);
  assert.match(out,/WPU Monitor OS/);assert.match(out,/execute loaded RV32 ELF/);
  assert.equal(out.match(/6 x 7 = 42/g).length,2);
  assert.equal(out.match(/Program exited/g).length,2);assert.match(out,/System halted/);
  assert.equal(m.stopped,true);assert.equal(c.fault,null);
});
test('kernel recovers from illegal user application and invalid commands',()=>{
  let out='';const m=new Machine({onOutput:b=>out+=String.fromCharCode(b)});
  const entry=loadELF(m,builtin.kernel,{end:0x8003e000});
  m.appEntry=loadELF(m,toELF(assemble('.space 4',0x80040000),0x80040000),{start:0x80040000,end:0x800e0000});
  const c=new RV32(m,entry);m.inject('bad\nrun\nhalt\n');c.run(50000);
  assert.match(out,/Unknown command/);assert.match(out,/Program trapped/);assert.equal(m.stopped,true);
});

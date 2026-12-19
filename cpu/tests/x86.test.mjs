import test from 'node:test';
import assert from 'node:assert/strict';
import {X86Real} from '../x86/cpu.js';
import {bootDemo} from '../x86/boot.js';
test('8086 boot sector prints through BIOS, blocks for keyboard and powers off',()=>{
  let output='';const x=new X86Real({onOutput:b=>output+=String.fromCharCode(b)});x.boot(bootDemo());x.run();
  assert.match(output,/WPU x86 real-mode monitor/);assert.equal(x.waiting,true);assert.equal(x.fault,null);
  x.input('abcq');x.run();assert.match(output,/> abc\r\nPowered off/);assert.equal(x.halted,true);assert.equal(x.fault,null);
});
test('COM application executes arithmetic, conditional branches and DOS output',()=>{
  let output='';const x=new X86Real({onOutput:b=>output+=String.fromCharCode(b)});
  // mov al,6; add al,7; cmp al,13; jne fail; mov dl,'Y'; mov ah,2; int21; int20; fail: hlt
  x.loadCOM(Uint8Array.from([0xb0,6,0x04,7,0x3c,13,0x75,8,0xb2,89,0xb4,2,0xcd,0x21,0xcd,0x20,0xf4]));
  x.run();assert.equal(output,'Y');assert.equal(x.fault,null);assert.equal(x.halted,true);
});
test('segmented addresses wrap at 20 bits and ModR/M word accesses work',()=>{
  const x=new X86Real();x.loadCOM(Uint8Array.from([0xbb,0x00,0x02,0xb8,0xab,0xcd,0x89,0x07,0x8b,0x0f,0xf4]));x.run();
  assert.equal(x.r[1],0xcdab);assert.equal(x.read(0x1000,0x200,16),0xcdab);x.write(0xffff,0x10,8,77);assert.equal(x.mem[0],77);
});
test('BIOS disk reads copy a second sector to guest memory',()=>{
  const sector=new Uint8Array(1024);sector[510]=0x55;sector[511]=0xaa;sector[512]=77;
  sector.set([0xb8,0x01,0x02,0xbb,0x00,0x80,0xb9,0x02,0x00,0xba,0,0,0xcd,0x13,0xf4]);
  const x=new X86Real();x.boot(sector);x.run();assert.equal(x.mem[0x8000],77);assert.equal(x.flags&1,0);assert.equal(x.fault,null);
});
test('bad disk and unsupported instruction fail honestly',()=>{
  const x=new X86Real();assert.throws(()=>x.boot(new Uint8Array(512)),/55 AA/);
  x.loadCOM(Uint8Array.of(0x66));x.run();assert.match(x.fault,/Unsupported opcode/);
});

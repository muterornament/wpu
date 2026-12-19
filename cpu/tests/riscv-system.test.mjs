import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initEngine,RiscvSystem,validateKernel} from '../riscv/engine.js';
test('bundled xv6 really boots and executes its user-mode echo program',{timeout:120000},async()=>{
  const root=new URL('../riscv/',import.meta.url);
  await initEngine(await readFile(new URL('vendor/riscv_emu_rust_wasm_bg.wasm',root)));
  const vm=new RiscvSystem(await readFile(new URL('images/kernel',root)),await readFile(new URL('images/fs.img',root)));
  let out='',entered=false;
  try{
    for(let i=0;i<400;i++){
      vm.run(1000000);out+=Buffer.from(vm.output()).toString();
      if(!entered&&out.includes('$ ')){vm.input('echo WPU_REAL_OS\n');entered=true;}
      if(out.includes('\nWPU_REAL_OS\n'))break;
    }
    assert.match(out,/xv6 kernel is booting/);assert.match(out,/init: starting sh/);assert.match(out,/\nWPU_REAL_OS\n/);
    assert.equal(vm.snapshot().registers.length,32);assert.equal(vm.snapshot().cycles>0,true);
  }finally{vm.close();}
});
test('full-system RISC-V rejects non-ELF program input',()=>assert.throws(()=>validateKernel(new Uint8Array(64)),/RISC-V ELF/));

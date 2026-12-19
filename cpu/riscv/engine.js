// Full-system adapter for the vendored riscv-rust WebAssembly engine.
import init, { WasmRiscv } from './vendor/riscv_emu_rust_wasm.js';
let ready;
export async function initEngine(bytes) {
  if (!ready) ready = init(bytes).catch(error => { ready = undefined; throw error; });
  await ready;
}
export function validateKernel(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 52 || bytes.length > 128*1024*1024) throw Error('Invalid kernel ELF size');
  const d = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (d.getUint32(0,true)!==0x464c457f || ![1,2].includes(bytes[4]) || bytes[5]!==1 || bytes[6]!==1 || d.getUint16(18,true)!==243 || d.getUint16(16,true)!==2) throw Error('Use a little-endian RISC-V ELF32/ELF64 executable (such as an OpenSBI firmware payload or xv6 kernel)');
  if(bytes[4]===2 && bytes.length<64)throw Error('Truncated ELF64 header');
}
export class RiscvSystem {
  constructor(kernel, disk, dtb) {
    validateKernel(kernel);
    this.vm=WasmRiscv.new();this.cycles=0;
    try {
      this.vm.setup_program(kernel);
      if(disk?.length)this.vm.setup_filesystem(disk);
      if(dtb?.length)this.vm.setup_dtb(dtb);
    } catch(e){this.close();throw e;}
  }
  run(n){if(!Number.isInteger(n)||n<1||n>1000000)throw Error('Invalid cycle budget');this.vm.run_cycles(n);this.cycles+=n;}
  input(text){for(const b of new TextEncoder().encode(text.slice(0,4096)))if(b)this.vm.put_input(b);}
  output(){const out=[];for(let n=0;n<65536;n++){const byte=this.vm.get_output();if(!byte)break;out.push(byte);}return Uint8Array.from(out);}
  snapshot(){const format=v=>'0x'+BigInt.asUintN(64,v).toString(16).padStart(16,'0');return {pc:format(this.vm.read_pc()),cycles:this.cycles,registers:Array.from({length:32},(_,i)=>format(this.vm.read_register(i)))};}
  close(){if(this.vm){this.vm.free();this.vm=null;}}
}

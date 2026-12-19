// ELF32 little-endian RISC-V ET_EXEC loader. Validate everything before modifying RAM.
export function loadELF(machine, input, {start = 0x80000000, end = 0x80000000 + machine.ram.length} = {}) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if(bytes.length < 52) throw new Error('Truncated ELF header');
  const d = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=o=>d.getUint16(o,true), u32=o=>d.getUint32(o,true);
  if(u32(0)!==0x464c457f || bytes[4]!==1 || bytes[5]!==1 || bytes[6]!==1 || u16(16)!==2 || u16(18)!==243 || u32(20)!==1)
    throw new Error('Expected little-endian RV32 ELF executable (ET_EXEC)');
  if(u32(36)&7)throw new Error('Compressed instructions or floating-point ABI not supported; use -march=rv32im -mabi=ilp32');
  const entry=u32(24), phoff=u32(28), entsize=u16(42), count=u16(44);
  if(entsize<32||!count||count>1024||phoff+entsize*count>bytes.length)throw new Error('Invalid ELF program header table');
  const segments=[];
  for(let n=0;n<count;n++){
    const p=phoff+n*entsize;
    if(u32(p)!==1)continue;
    const off=u32(p+4), vaddr=u32(p+8), paddr=u32(p+12), filesz=u32(p+16), memsz=u32(p+20), flags=u32(p+24);
    if(vaddr!==paddr)throw new Error('Virtual and physical ELF addresses must match (no MMU)');
    if(filesz>memsz||off+filesz>bytes.length||paddr<start||paddr+memsz>end||machine.offset(paddr,memsz)<0)throw new Error('ELF segment outside allowed memory or truncated');
    if(memsz===0)continue;
    if(segments.some(s=>paddr<s.paddr+s.memsz&&s.paddr<paddr+memsz))throw new Error('Overlapping ELF load segments');
    segments.push({off,paddr,filesz,memsz,flags});
  }
  if(entry%4||!segments.some(s=>(s.flags&1)&&entry>=s.paddr&&entry+4<=s.paddr+s.filesz))throw new Error('ELF entry must lie inside executable loaded bytes');
  for(const s of segments){
    machine.ram.fill(0,machine.offset(s.paddr,s.memsz),machine.offset(s.paddr,s.memsz)+s.memsz);
    machine.writeBytes(s.paddr,bytes.subarray(s.off,s.off+s.filesz));
  }
  return entry;
}

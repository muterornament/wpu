// Validated static ELF32/ELF64 load into the WPU flat RAM board.
export function loadElf(bytes,bus,config){
  if(!config.elf)throw Error('This CPU uses raw machine-code binaries, not ELF');
  if(bytes.length<52||bytes[0]!==127||bytes[1]!==69||bytes[2]!==76||bytes[3]!==70)throw Error('Not an ELF executable');
  const cls=bytes[4],le=bytes[5]===1;
  if(cls!==config.elf.bits/32||!([1,2].includes(bytes[5]))||le!==bus.le||bytes[6]!==1)throw Error('Wrong ELF class or byte order');
  if(cls===2&&bytes.length<64)throw Error('Truncated ELF64 header');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=a=>d.getUint16(a,le),u32=a=>d.getUint32(a,le);
  const num=(a)=>{const b=d.getBigUint64(a,le);if(b>0xffffffffn)throw Error('ELF address or size exceeds flat board address space');return Number(b);};
  if(u16(16)!==2||u16(18)!==config.elf.machine)throw Error('Expected a static executable for '+config.title);
  const entry=cls===1?u32(24):num(24),phoff=cls===1?u32(28):num(32),entsize=u16(cls===1?42:54),count=u16(cls===1?44:56);
  if(!count||entsize<(cls===1?32:56)||phoff+count*entsize>bytes.length)throw Error('Invalid ELF program table');
  const ranges=[];let entryValid=false;
  for(let i=0;i<count;i++){
    const p=phoff+i*entsize,type=u32(p);if(type===3||type===2)throw Error('Dynamic ELF is unsupported');if(type!==1)continue;
    const flags=cls===1?u32(p+24):u32(p+4),off=cls===1?u32(p+4):num(p+8),vaddr=cls===1?u32(p+8):num(p+16),paddr=cls===1?u32(p+12):num(p+24),filesz=cls===1?u32(p+16):num(p+32),memsz=cls===1?u32(p+20):num(p+40);
    if(vaddr!==paddr&&paddr!==0)throw Error('Virtual and physical ELF addresses must match');
    if(memsz<filesz||off+filesz>bytes.length||vaddr+memsz>bus.mem.length||vaddr<=bus.uart+2&&vaddr+memsz>bus.uart)throw Error('ELF segment outside flat RAM');
    if(ranges.some(([a,b])=>vaddr<b&&vaddr+memsz>a))throw Error('Overlapping ELF load segments');ranges.push([vaddr,vaddr+memsz]);
    bus.mem.fill(0,vaddr,vaddr+memsz);bus.load(bytes.subarray(off,off+filesz),vaddr);
    if((flags&1)&&entry>=vaddr&&entry<vaddr+memsz)entryValid=true;
  }
  if(!entryValid)throw Error('ELF entry is not inside executable memory');
  return entry;
}

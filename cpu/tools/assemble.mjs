// Minimal two-pass assembler for the bundled guest sources (not a full GNU assembler).
const aliases = ['zero','ra','sp','gp','tp','t0','t1','t2','s0','s1','a0','a1','a2','a3','a4','a5','a6','a7','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','t3','t4','t5','t6'];
const reg = s => {
  const n = /^x\d+$/.test(s) ? Number(s.slice(1)) : aliases.indexOf(s);
  if(n<0 || n>31)throw Error('Bad register: '+s); return n;
};
const CSRS={mstatus:0x300,mtvec:0x305,mscratch:0x340,mepc:0x341,mcause:0x342,mie:0x304,mip:0x344,mtval:0x343};
const R=(rd,a,b,f3,f7=0)=>((f7<<25)|(b<<20)|(a<<15)|(f3<<12)|(rd<<7)|0x33)>>>0;
const I=(op,rd,a,imm,f3)=>(((imm&4095)<<20)|(a<<15)|(f3<<12)|(rd<<7)|op)>>>0;
const S=(a,b,imm,f3)=>((((imm>>>5)&127)<<25)|(b<<20)|(a<<15)|(f3<<12)|((imm&31)<<7)|0x23)>>>0;
const B=(a,b,imm,f3)=>((((imm>>>12)&1)<<31)|(((imm>>>5)&63)<<25)|(b<<20)|(a<<15)|(f3<<12)|(((imm>>>1)&15)<<8)|(((imm>>>11)&1)<<7)|0x63)>>>0;
const J=(rd,imm)=>((((imm>>>20)&1)<<31)|(((imm>>>1)&1023)<<21)|(((imm>>>11)&1)<<20)|(((imm>>>12)&255)<<12)|(rd<<7)|0x6f)>>>0;
const U=(op,rd,imm)=>((imm&0xfffff000)|(rd<<7)|op)>>>0;
export function assemble(source, base) {
  const labels=new Map(), lines=[];
  let pc=base;
  for(const [index,raw] of source.split(/\r?\n/).entries()){
    let s=raw.trim(); if(!s||s.startsWith('#'))continue;
    const label=s.match(/^([\w.]+):\s*/);
    if(label){if(labels.has(label[1]))throw Error('Duplicate '+label[1]);labels.set(label[1],pc);s=s.slice(label[0].length);if(!s)continue;}
    const [op,...rest]=s.split(/\s+/), args=rest.join(' ');
    if(['.section','.text','.data','.global','.globl','.option'].includes(op))continue;
    let size=4, data;
    if(op==='.asciz'){data=new TextEncoder().encode(JSON.parse(args)+'\0');size=data.length;}
    else if(op==='.space'){size=Number(args);if(!Number.isInteger(size)||size<0||size>65536)throw Error('Invalid space');}
    else if(op==='.balign'){let align=Number(args);if(!Number.isInteger(align)||align<1||align>4096)throw Error('Invalid alignment');size=(align-pc%align)%align;}
    else if(op==='li'||op==='la')size=8;
    else if(op==='call')size=8; // AUIPC + JALR, same size as GNU call
    lines.push({pc,op,args,size,data,index:index+1});pc+=size;
  }
  const bytes=new Uint8Array(pc-base), view=new DataView(bytes.buffer);
  const val=s=>{if(labels.has(s))return labels.get(s);const n=Number(s);if(!Number.isInteger(n))throw Error('Unknown value '+s);return n;};
  for(const l of lines){
    const {op,args,data,pc,size,index}=l; let words=[];
    const a=args.split(',').map(s=>s.trim());
    const rr=i=>reg(a[i]), v=i=>val(a[i]);
    const offset=i=>{const m=a[i].match(/^(-?(?:0x[0-9a-f]+|\d+))\((\w+)\)$/i);if(!m)throw Error('Bad memory operand '+a[i]);return [reg(m[2]),Number(m[1])];};
    const rel=(i,min,max)=>{const n=v(i)-pc;if(n%2||n<min||n>max)throw Error('Relative target out of range');return n;};
    try {
      if(data){bytes.set(data,pc-base);continue;}
      if(op==='.space'||op==='.balign')continue;
      if(op==='li'||op==='la'){
        const n=v(1)|0, hi=(n+0x800)&~0xfff;words=[U(0x37,rr(0),hi),I(0x13,rr(0),rr(0),n-hi,0)];
      }else if(op==='call'){
        const n=v(0)-pc, hi=(n+0x800)&~0xfff;words=[U(0x17,1,hi),I(0x67,1,1,n-hi,0)];
      }else if(op==='mv')words=[I(0x13,rr(0),rr(1),0,0)];
      else if(op==='j')words=[J(0,rel(0,-1048576,1048574))];
      else if(op==='ret')words=[I(0x67,0,1,0,0)];
      else if(op==='nop')words=[I(0x13,0,0,0,0)];
      else if(op==='ecall')words=[0x73];
      else if(op==='mret')words=[0x30200073];
      else if(op==='wfi')words=[0x10500073];
      else if(op==='csrw'||op==='csrr'||op==='csrrw'){
        const c=(s)=>CSRS[s]??val(s);
        if(op==='csrw')words=[I(0x73,0,rr(1),c(a[0]),1)];
        else if(op==='csrr')words=[I(0x73,rr(0),0,c(a[1]),2)];
        else words=[I(0x73,rr(0),rr(2),c(a[1]),1)];
      }else if(['beq','bne','blt','bge','bltu','bgeu'].includes(op)){
        words=[B(rr(0),rr(1),rel(2,-4096,4094),{beq:0,bne:1,blt:4,bge:5,bltu:6,bgeu:7}[op])];
      }else if(['lb','lh','lw','lbu','lhu'].includes(op)){
        const [r,n]=offset(1);words=[I(3,rr(0),r,n,{lb:0,lh:1,lw:2,lbu:4,lhu:5}[op])];
      }else if(['sb','sh','sw'].includes(op)){
        const [r,n]=offset(1);words=[S(r,rr(0),n,{sb:0,sh:1,sw:2}[op])];
      }else if(['addi','andi','ori','xori','slti','sltiu','slli','srli','srai'].includes(op)){
        const f={addi:0,slli:1,slti:2,sltiu:3,xori:4,srli:5,srai:5,ori:6,andi:7}[op];words=[I(0x13,rr(0),rr(1),v(2)+(op==='srai'?1024:0),f)];
      }else if(['add','sub','sll','slt','sltu','xor','srl','sra','or','and','mul','mulh','mulhsu','mulhu','div','divu','rem','remu'].includes(op)){
        const m=['mul','mulh','mulhsu','mulhu','div','divu','rem','remu'];
        words=[R(rr(0),rr(1),rr(2),m.includes(op)?m.indexOf(op):{add:0,sub:0,sll:1,slt:2,sltu:3,xor:4,srl:5,sra:5,or:6,and:7}[op],m.includes(op)?1:['sub','sra'].includes(op)?32:0)];
      }else throw Error('Unsupported instruction '+op);
      if(words.length*4!==size||pc%4)throw Error('Unaligned or inconsistent instruction');
      words.forEach((w,i)=>view.setUint32(pc-base+4*i,w,true));
    }catch(e){throw Error('Assembly line '+index+': '+op+' '+args+' — '+e.message);}
  }
  return {bytes,entry:labels.get('_start')??base};
}
export function toELF({bytes,entry},base){
  const offset=0x100, elf=new Uint8Array(offset+bytes.length),d=new DataView(elf.buffer);
  const w16=(o,v)=>d.setUint16(o,v,true),w32=(o,v)=>d.setUint32(o,v,true);
  elf.set([0x7f,69,76,70,1,1,1]);
  w16(16,2);w16(18,243);w32(20,1);w32(24,entry);w32(28,52);w16(40,52);w16(42,32);w16(44,1);
  w32(52,1);w32(56,offset);w32(60,base);w32(64,base);w32(68,bytes.length);w32(72,bytes.length);w32(76,7);w32(80,0x100);
  elf.set(bytes,offset);return elf;
}

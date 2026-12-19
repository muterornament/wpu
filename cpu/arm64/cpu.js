import {Core,hex,align,words32,withText,UART32} from '../native/bus.js';
const sign=(x,b)=>BigInt.asIntN(b,BigInt(x)),u=(x,b)=>BigInt.asUintN(b,x),mask=(b)=>(1n<<BigInt(b))-1n;
export const config={id:'arm64',title:'AArch64 (ARM64)',subtitle:'Native JavaScript · A64 integer subset · no MMU',origin:0x1000,alignment:4,elf:{bits:64,machine:183},registers:[...Array.from({length:31},(_,i)=>'X'+i),'SP','NZCV']};
export class CPU extends Core{
  constructor(bus,pc=config.origin){super(bus,BigInt(pc));this.r=Array(31).fill(0n);this.sp=BigInt(bus.mem.length-16);this.nzcv=0;}
  get(n,bits=64,sp=false){return u(n===31?(sp?this.sp:0n):this.r[n],bits);}
  set(n,v,bits=64,sp=false){v=u(BigInt(v),bits);if(n===31){if(sp)this.sp=v;}else this.r[n]=v;}
  flags(a,b,res,bits,sub){const v=u(res,bits),sg=1n<<BigInt(bits-1);const n=!!(v&sg),z=v===0n,c=sub?a>=b:res>mask(bits),overflow=sub?!!((a^b)&(a^v)&sg):!!(~(a^b)&(a^v)&sg);this.nzcv=(n?8:0)|(z?4:0)|(c?2:0)|(overflow?1:0);}
  cond(c){const n=!!(this.nzcv&8),z=!!(this.nzcv&4),cy=!!(this.nzcv&2),v=!!(this.nzcv&1);const yes=[z,cy,n,v,cy&&!z,n===v,!z&&n===v,true][c>>>1];return c===15?true:c&1?!yes:yes;}
  shift(x,kind,n,bits){if(n>=bits)throw Error('Invalid shift');if(kind===0)return u(x<<BigInt(n),bits);if(kind===1)return x>>BigInt(n);if(kind===2)return u(sign(x,bits)>>BigInt(n),bits);return u((x>>BigInt(n))|(x<<BigInt(bits-n)),bits);}
  execute(){
    const p=this.pc;align(p,4);const i=this.bus.read(p,4)>>>0,bits=i>>>31?64:32,rd=i&31,rn=i>>>5&31,rm=i>>>16&31;
    this.pc=u(p+4n,64);const branch=target=>{align(target,4);this.pc=u(target,64);};
    if((i&0x1f800000)===0x12800000){const opc=i>>>29&3,hw=i>>>21&3,shift=BigInt(hw*16),imm=BigInt(i>>>5&65535)<<shift;if(hw*16>=bits||opc===1)throw Error('Invalid move-wide immediate');this.set(rd,opc===0?~imm:opc===2?imm:(this.get(rd,bits)&~(0xffffn<<shift))|imm,bits);return;}
    if((i&0x1f000000)===0x11000000){const sub=!!(i&0x40000000),s=!!(i&0x20000000),a=this.get(rn,bits,true),b=BigInt(i>>>10&4095)<<BigInt(i&0x00400000?12:0),z=sub?a-b:a+b;if(s)this.flags(a,b,z,bits,sub);this.set(rd,z,bits,!s);return;}
    if((i&0x1f200000)===0x0b000000){const sub=!!(i&0x40000000),s=!!(i&0x20000000),kind=i>>>22&3;if(kind===3)throw Error('Invalid arithmetic shift');const a=this.get(rn,bits),b=this.shift(this.get(rm,bits),kind,i>>>10&63,bits),z=sub?a-b:a+b;if(s)this.flags(a,b,z,bits,sub);this.set(rd,z,bits);return;}
    if((i&0x1f000000)===0x0a000000){const opc=i>>>29&3,a=this.get(rn,bits),b=this.shift(this.get(rm,bits),i>>>22&3,i>>>10&63,bits)^(i&0x00200000?mask(bits):0n),z=opc===1?a|b:opc===2?a^b:a&b;if(opc===3)this.nzcv=(z===0n?4:0)|(z&(1n<<BigInt(bits-1))?8:0);this.set(rd,z,bits);return;}
    if((i&0x1f000000)===0x10000000){const imm=sign(((i>>>5)&0x7ffff)*4+(i>>>29&3),21);this.set(rd,i>>>31?(p&~4095n)+(imm<<12n):p+imm,64);return;}
    if((i&0x7c000000)===0x14000000){if(i>>>31)this.set(30,p+4n);branch(p+(sign(i&0x03ffffff,26)<<2n));return;}
    if((i&0xff000010)>>>0===0x54000000){if(this.cond(i&15))branch(p+(sign(i>>>5&0x7ffff,19)<<2n));return;}
    if((i&0x7e000000)===0x34000000){if((this.get(rd,bits)===0n)!==!!(i&0x01000000))branch(p+(sign(i>>>5&0x7ffff,19)<<2n));return;}
    if((i&0xfffffc1f)>>>0===0xd61f0000||(i&0xfffffc1f)>>>0===0xd63f0000||(i&0xfffffc1f)>>>0===0xd65f0000){const target=this.get(rn);if((i&0xfffffc1f)>>>0===0xd63f0000)this.set(30,p+4n);branch(target);return;}
    if((i&0x3b000000)===0x39000000){const size=i>>>30,w=1<<size,opc=i>>>22&3,off=BigInt(i>>>10&4095)*BigInt(w),addr=this.get(rn,64,true)+off;if(opc>1)throw Error('Sign-extending load unsupported');if(opc===0)this.bus.write(addr,this.get(rd,size===3?64:32),w);else this.set(rd,BigInt(this.bus.read(addr,w)),size===3?64:32);return;}
    if((i&0x1fe08000)===0x1b000000){const ra=i>>>10&31,a=this.get(rn,bits),b=this.get(rm,bits),c=this.get(ra,bits);this.set(rd,c+a*b,bits);return;}
    if(i===0xd503201f)return;
    if((i&0xffe0001f)>>>0===0xd4400000){this.halted=true;return;}
    throw Error('Unsupported A64 instruction '+hex(i));
  }
  snapshot(){return {...this.base(),registers:[...this.r,this.sp].map(v=>hex(v,16)).concat(hex(this.nzcv,1))};}
}
export function demo(){
  const mov=(r,v,hw=0,k=false)=>((k?0xf2800000:0xd2800000)|(hw<<21)|((v&65535)<<5)|r)>>>0;
  const ldr=(r,n,off)=>0x39400000|(off<<10)|(n<<5)|r, str=(r,n,off)=>0x39000000|(off<<10)|(n<<5)|r;
  const cbz=(r,d)=>0x34000000|((d&0x7ffff)<<5)|r,b=d=>0x14000000|(d&0x03ffffff);
  const add=(r,n,v)=>0x91000000|(v<<10)|(n<<5)|r;
  const cmp=(n,v)=>0x7100001f|(v<<10)|(n<<5);
  const beq=d=>0x54000000|((d&0x7ffff)<<5);
  const p=[mov(0,UART32&65535),mov(0,UART32>>>16,1,true),0,ldr(2,1,0),cbz(2,4),str(2,0,1),add(1,1,1),b(-4),
    ldr(2,0,0),cbz(2,-1),ldr(2,0,1),cmp(2,113),beq(3),str(2,0,1),b(-6),str(31,0,2)];
  p[2]=mov(1,config.origin+p.length*4);
  return withText(words32(p),'WPU AArch64 monitor\nActual A64 instructions; type to echo, q to halt.\n> ');
}

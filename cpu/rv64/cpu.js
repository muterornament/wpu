// RV64IM integer architecture, with a flat WPU execution environment.
import {Core,UART32,hex,align,words32,withText} from '../native/bus.js';
export const config={id:'rv64',title:'RISC-V RV64IM',subtitle:'64-bit RISC-V · integer and M extension · flat memory',origin:0x1000,alignment:4,elf:{bits:64,machine:243},registers:Array.from({length:32},(_,i)=>'X'+i)};
const U=x=>BigInt.asUintN(64,x),S=x=>BigInt.asIntN(64,x),sx=(x,n)=>BigInt.asIntN(n,BigInt(x)),W=x=>U(BigInt.asIntN(32,x));
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,BigInt(pc));this.r=new BigUint64Array(32);this.r[2]=BigInt(bus.mem.length-16);}
 execute(){const at=this.pc;align(at,4);const i=this.bus.read(at,4),op=i&127,rd=i>>7&31,f=i>>12&7,a=this.r[i>>15&31],b=this.r[i>>20&31],f7=i>>>25,imm=sx(i>>>20,12),sh=b&63n;this.pc=U(at+4n);let v,addr,t;
 const write=x=>{if(rd)this.r[rd]=U(x);};
 switch(op){case 0x37:write(sx(i&0xfffff000,32));return;case 0x17:write(at+sx(i&0xfffff000,32));return;
 case 0x6f:t=sx(((i>>>31)<<20)|((i>>>21&1023)<<1)|((i>>>20&1)<<11)|(i&0xff000),21);write(this.pc);this.pc=U(at+t);return;
 case 0x67:if(f!==0)break;t=U(a+imm)&~1n;write(this.pc);this.pc=t;return;
 case 0x63:t=sx(((i>>>31)<<12)|((i>>25&63)<<5)|((i>>8&15)<<1)|((i>>7&1)<<11),13);if(![0,1,4,5,6,7].includes(f))break;if([a===b,a!==b,false,false,S(a)<S(b),S(a)>=S(b),a<b,a>=b][f])this.pc=U(at+t);return;
 case 3:{const w=[1,2,4,8,1,2,4][f];if(!w)break;addr=U(a+imm);align(addr,w);v=BigInt(this.bus.read(addr,w));write(f<4?sx(v,w*8):v);return;}
 case 0x23:{const w=[1,2,4,8][f];if(!w)break;addr=U(a+sx((i>>>25)<<5|(i>>7&31),12));align(addr,w);this.bus.write(addr,b,w);return;}
 case 0x13:switch(f){case 0:v=a+imm;break;case 2:v=S(a)<imm?1n:0n;break;case 3:v=a<U(imm)?1n:0n;break;case 4:v=a^U(imm);break;case 6:v=a|U(imm);break;case 7:v=a&U(imm);break;case 1:if(i>>>26!==0)throw Error('Illegal SLLI');v=a<<BigInt(i>>>20&63);break;case 5:if(i>>>26===0)v=a>>BigInt(i>>>20&63);else if(i>>>26===16)v=S(a)>>BigInt(i>>>20&63);else throw Error('Illegal shift immediate');break;}write(v);return;
 case 0x1b:if(f===0)v=a+imm;else if(f===1&&f7===0)v=a<<BigInt(i>>>20&31);else if(f===5&&f7===0)v=(a&0xffffffffn)>>BigInt(i>>>20&31);else if(f===5&&f7===0x20)v=sx(a,32)>>BigInt(i>>>20&31);else break;write(W(v));return;
 case 0x33:case 0x3b:{const word=op===0x3b,A=word?a&0xffffffffn:a,B=word?b&0xffffffffn:b,n=word?32:64,sa=sx(A,n),sb=sx(B,n),shift=B&BigInt(n-1);if(f7===1){
 if(word&&f>0&&f<4)break;
 switch(f){case 0:v=A*B;break;case 1:v=(sa*sb)>>64n;break;case 2:v=(sa*B)>>64n;break;case 3:v=(A*B)>>64n;break;case 4:v=B===0n?-1n:sa/sb;break;case 5:v=B===0n?-1n:A/B;break;case 6:v=B===0n?sa:sa%sb;break;case 7:v=B===0n?A:A%B;break;}
 }else if(f7===0||f7===0x20&&(f===0||f===5)){if(word&&![0,1,5].includes(f))break;switch(f){case 0:v=f7===0?A+B:A-B;break;case 1:v=A<<shift;break;case 2:v=sa<sb?1n:0n;break;case 3:v=A<B?1n:0n;break;case 4:v=A^B;break;case 5:v=f7===0?A>>shift:sa>>shift;break;case 6:v=A|B;break;case 7:v=A&B;break;}}else break;write(word?W(v):v);return;}
 case 0x0f:if(f===0||f===1)return;break;
 case 0x73:if(i===0x00100073){this.halted=true;return;}throw Error('Privileged/system instruction unsupported');
 }throw Error('Unsupported RV64 instruction '+hex(i));}
 snapshot(){return {...this.base(),registers:[...this.r].map(v=>hex(v,16))};}
}
const I=(op,rd,f,rs,imm)=>((imm&4095)<<20)|(rs<<15)|(f<<12)|(rd<<7)|op,Sb=(rs,rt,imm)=>((imm>>5&127)<<25)|(rt<<20)|(rs<<15)|((imm&31)<<7)|0x23,B=(f,a,b,off)=>((off>>12&1)<<31)|((off>>5&63)<<25)|(b<<20)|(a<<15)|(f<<12)|((off>>1&15)<<8)|((off>>11&1)<<7)|0x63;
export function demo(){const p=[UART32|0x2b7,0,0, I(3,7,4,6,0),B(0,7,0,16),Sb(5,7,1),I(0x13,6,0,6,1),B(0,0,0,-16),I(3,7,4,5,0),B(0,7,0,-4),I(3,7,4,5,1),I(0x13,8,0,0,113),B(0,7,8,12),Sb(5,7,1),B(0,0,0,-24),Sb(5,7,2)];p[1]=0x00000317;p[2]=I(0x13,6,0,6,p.length*4-4);return withText(words32(p),'WPU RISC-V RV64IM monitor\nActual instructions; type to echo, q to halt.\n> ');}

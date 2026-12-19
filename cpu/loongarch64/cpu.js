// LA64 integer instructions: public LoongArch encodings; no proprietary
// pipeline, system registers, MMU or platform chipset is modeled.
import {Core,UART32,hex,align,words32,withText} from '../native/bus.js';
export const config={id:'loongarch64',title:'LoongArch LA64',subtitle:'64-bit integer RISC · fixed 32-bit instructions',origin:0x1000,alignment:4,elf:{bits:64,machine:258},registers:Array.from({length:32},(_,i)=>'R'+i)};
const U=v=>BigInt.asUintN(64,v),S=v=>BigInt.asIntN(64,v),sx=(v,n)=>BigInt.asIntN(n,BigInt(v)),W=v=>sx(v,32);
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,BigInt(pc));this.r=new BigUint64Array(32);this.r[3]=BigInt(bus.mem.length-16);}
 execute(){const at=this.pc;align(at,4);const i=this.bus.read(at,4),d=i&31,j=i>>5&31,k=i>>10&31,a=this.r[j],b=this.r[k],base17=i>>>15,base10=i>>>22,base7=i>>>25,base6=i>>>26,imm=sx(i>>>10&4095,12),ui=BigInt(i>>>10&4095);this.pc=U(at+4n);let v;
 const put=(r,x)=>{if(r)this.r[r]=U(x);};
 switch(base17){case 0x20:v=W(a+b);break;case 0x21:v=a+b;break;case 0x22:v=W(a-b);break;case 0x23:v=a-b;break;case 0x24:v=S(a)<S(b)?1n:0n;break;case 0x25:v=a<b?1n:0n;break;
 case 0x28:v=~(a|b);break;case 0x29:v=a&b;break;case 0x2a:v=a|b;break;case 0x2b:v=a^b;break;
 case 0x2e:v=W((a&0xffffffffn)<<(b&31n));break;case 0x2f:v=W((a&0xffffffffn)>>(b&31n));break;case 0x30:v=W(W(a)>>(b&31n));break;
 case 0x31:v=a<<(b&63n);break;case 0x32:v=a>>(b&63n);break;case 0x33:v=S(a)>>(b&63n);break;
 case 0x3b:v=a*b;break;case 0x44:case 0x45:case 0x46:case 0x47:{if(!b)throw Error('Undefined LoongArch division by zero');const aa=base17<0x46?S(a):a,bb=base17<0x46?S(b):b;v=base17&1?aa%bb:aa/bb;break;}
 case 0x54:this.halted=true;return;}
 if(v!==undefined){put(d,v);return;}
 switch(i>>>16){case 0x41:put(d,a<<BigInt(i>>10&63));return;case 0x45:put(d,a>>BigInt(i>>10&63));return;case 0x49:put(d,S(a)>>BigInt(i>>10&63));return;}
 switch(base7){case 0x0a:put(d,sx(i>>>5&0xfffff,20)<<12n);return;case 0x0b:put(d,(this.r[d]&0xffffffffn)|(sx(i>>>5&0xfffff,20)<<32n));return;case 0x0c:put(d,at+(sx(i>>>5&0xfffff,20)<<2n));return;case 0x0e:put(d,at+(sx(i>>>5&0xfffff,20)<<12n));return;}
 switch(base10){case 8:v=S(a)<imm?1n:0n;break;case 9:v=a<U(imm)?1n:0n;break;case 10:v=W(a+imm);break;case 11:v=a+imm;break;case 12:v=(a&0x000fffffffffffffn)|(imm<<52n);break;case 13:v=a&ui;break;case 14:v=a|ui;break;case 15:v=a^ui;break;
 default:if(base10>=0xa0&&base10<=0xaa){const f=base10-0xa0,w=[1,2,4,8,1,2,4,8,1,2,4][f],addr=U(a+imm);align(addr,w);if(f>=4&&f<=7)this.bus.write(addr,this.r[d],w);else{v=BigInt(this.bus.read(addr,w));put(d,f<4?sx(v,w*8):v);}return;}}
 if(v!==undefined){put(d,v);return;}
 if(base6>=0x10&&base6<=0x1b){const off16=sx(i>>>10&65535,16)*4n,off21=sx((i&31)<<16|(i>>>10&65535),21)*4n,off26=sx((i&1023)<<16|(i>>>10&65535),26)*4n,bval=this.r[d];switch(base6){
 case 0x10:case 0x11:if((a===0n)===(base6===0x10))this.pc=U(at+off21);return;
 case 0x13:put(d,this.pc);this.pc=U(a+off16);return;case 0x14:case 0x15:if(base6===0x15)put(1,this.pc);this.pc=U(at+off26);return;
 case 0x16:case 0x17:case 0x18:case 0x19:case 0x1a:case 0x1b:if([a===bval,a!==bval,S(a)<S(bval),S(a)>=S(bval),a<bval,a>=bval][base6-0x16])this.pc=U(at+off16);return;}}
 throw Error('Unsupported LA64 instruction '+hex(i));}
 snapshot(){return {...this.base(),registers:[...this.r].map(v=>hex(v,16))};}
}
const I=(op,d,j,k)=>(op<<22)|((k&4095)<<10)|(j<<5)|d,L=(op,d,k)=>(op<<25)|((k&0xfffff)<<5)|d,B=(op,j,d,from,to)=>(op<<26)|(((to-from)&65535)<<10)|(j<<5)|d;
export function demo(){const p=[L(0xa,4,UART32>>>12),I(14,4,4,UART32&4095),0,I(0xa8,6,5,0),B(0x16,6,0,4,8),I(0xa4,6,4,1),I(11,5,5,1),B(0x16,0,0,7,3),I(0xa8,6,4,0),B(0x16,6,0,9,8),I(0xa8,6,4,1),I(11,7,0,113),B(0x16,6,7,12,15),I(0xa4,6,4,1),B(0x16,0,0,14,8),I(0xa4,6,4,2)];p[2]=L(0xc,5,p.length-2);return withText(words32(p),'WPU LoongArch LA64 monitor\nActual instructions; type to echo, q to halt.\n> ');}

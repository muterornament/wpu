// SH-2 instruction subset, big-endian board. Branch delay slots, T bit,
// PR, MACH/MACL, GBR/VBR and 16 general integer registers.
import {Core,UART32,hex,align,withText} from '../native/bus.js';
export const config={id:'sh2',title:'Hitachi SuperH SH-2',subtitle:'32-bit RISC · 16-bit instructions · delayed branches',origin:0x1000,alignment:2,littleEndian:false,elf:{bits:32,machine:42},registers:[...Array.from({length:16},(_,i)=>'R'+i),'SR','PR','GBR','VBR','MACH','MACL']};
const sx=(x,n)=>(x<<(32-n))>>(32-n),U=v=>v>>>0;
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,pc>>>0);this.r=new Uint32Array(16);this.r[15]=bus.mem.length-16;this.sr=0;this.pr=0;this.gbr=0;this.vbr=0;this.mach=0;this.macl=0;this.pending=null;}
 get t(){return this.sr&1;}set t(x){this.sr=(this.sr&~1)|(x?1:0);}
 read(a,w){a=U(a);align(a,w);return this.bus.read(a,w);}write(a,v,w){a=U(a);align(a,w);this.bus.write(a,v,w);}
 execute(){const at=this.pc;const o=this.read(at,2),n=o>>8&15,m=o>>4&15,l=o&15,top=o>>12,r=this.r,a=r[n],b=r[m],delay=this.pending;this.pending=null;this.pc=U(at+2);if(delay!==null&&(top===9||top===13||(o&0xff00)===0xc700))throw Error("PC-relative delay-slot instruction is not modeled");let v,addr,w;
 const transfer=(target,link=false)=>{if(delay!==null)throw Error('Illegal branch in SH-2 delay slot');if(link)this.pr=U(at+4);this.pending=U(target);};
 if(top===14)r[n]=sx(o&255,8);else if(top===7)r[n]=a+sx(o&255,8);
 else if(top===9)r[n]=sx(this.read(at+4+(o&255)*2,2),16);
 else if(top===13)r[n]=this.read(((at+4)&~3)+(o&255)*4,4);
 else if(top===10||top===11)transfer(at+4+sx(o&4095,12)*2,top===11);
 else if(top===1)this.write(a+l*4,b,4);else if(top===5)r[n]=this.read(b+l*4,4);
 else if(top===2){if(l<=2)this.write(a,b,1<<l);else if(l>=4&&l<=6){w=1<<(l-4);r[n]=a-w;this.write(r[n],b,w);}else switch(l){case 8:this.t=!(a&b);break;case 9:r[n]=a&b;break;case 10:r[n]=a^b;break;case 11:r[n]=a|b;break;case 12:this.t=[0,8,16,24].some(k=>((a>>>k)&255)===((b>>>k)&255));break;case 13:r[n]=(a<<16)|(b>>>16);break;case 14:this.macl=(a&65535)*(b&65535);break;case 15:this.macl=U(sx(a&65535,16)*sx(b&65535,16));break;default:throw Error('Unsupported SH-2 store/logic');}}
 else if(top===3){switch(l){case 0:this.t=a===b;break;case 2:this.t=a>=b;break;case 3:this.t=(a|0)>=(b|0);break;case 6:this.t=a>b;break;case 7:this.t=(a|0)>(b|0);break;case 8:r[n]=a-b;break;case 10:v=a-b-this.t;this.t=v<0;r[n]=v;break;case 11:v=a-b;this.t=!!((a^b)&(a^v)&0x80000000);r[n]=v;break;case 12:r[n]=a+b;break;case 14:v=a+b+this.t;this.t=v>0xffffffff;r[n]=v;break;case 15:v=a+b;this.t=!!(~(a^b)&(a^v)&0x80000000);r[n]=v;break;default:throw Error('Unsupported SH-2 ALU');}}
 else if(top===6){if(l===3)r[n]=b;else if(l<=2||l>=4&&l<=6){w=1<<(l&3);v=this.read(b,w);r[n]=w===4?v:sx(v,w*8);if(l>=4&&n!==m)r[m]=b+w;}else switch(l){case 7:r[n]=~b;break;case 8:r[n]=(b&0xffff0000)|((b&255)<<8)|(b>>8&255);break;case 9:r[n]=(b<<16)|(b>>>16);break;case 10:v=-b-this.t;this.t=v<0;r[n]=v;break;case 11:r[n]=-b;break;case 12:r[n]=b&255;break;case 13:r[n]=b&65535;break;case 14:r[n]=sx(b&255,8);break;case 15:r[n]=sx(b&65535,16);break;}}
 else if(top===8){const k=o>>8&15;if(k===8)this.t=r[0]===U(sx(o&255,8));else if([9,11,13,15].includes(k)){const take=!!this.t===(k===9||k===13);if(delay!==null)throw Error('Illegal conditional branch in delay slot');if(take){const target=at+4+sx(o&255,8)*2;if(k>=13)transfer(target);else this.pc=U(target);}}else if(k===0||k===1)this.write(r[m]+l*(k+1),r[0],k+1);else if(k===4||k===5)r[0]=sx(this.read(r[m]+l*(k-3),k-3),(k-3)*8);else throw Error('Unsupported SH-2 format 8');}
 else if(top===12){const k=o>>8&15,imm=o&255;if(k===7)r[0]=U(((at+4)&~3)+imm*4);else if(k<=2)this.write(this.gbr+imm*(1<<k),r[0],1<<k);else if(k>=4&&k<=6){w=1<<(k-4);v=this.read(this.gbr+imm*w,w);r[0]=w===4?v:sx(v,w*8);}else if(k===8)this.t=!(r[0]&imm);else if(k===9)r[0]&=imm;else if(k===10)r[0]^=imm;else if(k===11)r[0]|=imm;else throw Error('Unsupported SH-2 GBR/imm instruction');}
 else if(top===4){switch(o&255){case 0:case 0x20:this.t=a>>>31;r[n]=a<<1;break;case 1:this.t=a&1;r[n]=a>>>1;break;case 0x21:this.t=a&1;r[n]=(a|0)>>1;break;case 8:r[n]=a<<2;break;case 9:r[n]=a>>>2;break;case 0x18:r[n]=a<<8;break;case 0x19:r[n]=a>>>8;break;case 0x28:r[n]=a<<16;break;case 0x29:r[n]=a>>>16;break;case 0x10:r[n]=a-1;this.t=!r[n];break;case 0x11:this.t=(a|0)>=0;break;case 0x15:this.t=(a|0)>0;break;case 0x0b:transfer(a,true);break;case 0x2b:transfer(a);break;case 0x2a:this.pr=a;break;case 0x0e:this.sr=a&0x3f3;break;case 0x1e:this.gbr=a;break;case 0x2e:this.vbr=a;break;default:throw Error('Unsupported SH-2 shift/control');}}
 else if(top===0){switch(o&0xff){case 0x09:break;case 0x08:this.t=0;break;case 0x18:this.t=1;break;case 0x0b:transfer(this.pr);break;case 0x1b:this.halted=true;break;case 0x29:r[n]=this.t;break;case 0x2a:r[n]=this.pr;break;case 0x02:r[n]=this.sr;break;case 0x12:r[n]=this.gbr;break;case 0x22:r[n]=this.vbr;break;default:if(l===7)this.macl=Math.imul(a,b)>>>0;else throw Error('Unsupported SH-2 opcode '+hex(o,4));}}
 else throw Error('Unsupported SH-2 opcode '+hex(o,4));
 if(delay!==null)this.pc=delay;}
 snapshot(){return {...this.base(),registers:[...this.r,this.sr,this.pr,this.gbr,this.vbr,this.mach,this.macl].map(v=>hex(v))};}
}
const br=(op,from,to)=>op|((to-from-2)&(op===0xa000?4095:255));
export function demo(){// R1 uart, R2 string, R0 character; R3 holds UART data address.
 const p=[0,0,0x6313,0x7301,0x6024,0x8800,br(0x8900,6,11),0x2300,br(0xa000,8,4),9,9,0x6010,0x8800,br(0x8900,13,11),0x6030,0x8871,br(0x8900,16,21),0x2300,br(0xa000,18,11),9,9,0x7301,0x2300,0x001b];const lit=p.length*2;p[0]=0xd100|((lit-4)/4);p[1]=0xd200|((lit+4-4)/4);const b=new Uint8Array(lit+8),v=new DataView(b.buffer);p.forEach((w,i)=>v.setUint16(i*2,w));v.setUint32(lit,UART32);v.setUint32(lit+4,config.origin+lit+8);return withText(b,'WPU SuperH SH-2 monitor\nActual instructions; type to echo, q to halt.\n> ');}

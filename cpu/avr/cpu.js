// Classic 16-bit-word AVR instruction subset using separate flash and data SRAM.
import {Core,hex} from '../native/bus.js';
export const config={id:'avr',title:'Atmel AVR 8-bit',subtitle:'32 registers · SREG · flash/data Harvard spaces',origin:0,size:65536,uart:0x10000,alignment:2,board:'Program flash is inspected as bytes. Separate data address space: R0–R31, mapped I/O and SRAM. WPU I/O 0 data, 1 RX-ready, 2 halt. Raw AVR flash binary; no exact ATmega peripherals.',spaces:['data'],registers:[...Array.from({length:32},(_,i)=>'R'+i),'SP','SREG']};
const C=1,Z=2,N=4,V=8,S=16,H=32,T=64,I=128,sx=(x,n)=>(x<<(32-n))>>(32-n);
export class CPU extends Core{
 constructor(bus,pc=0){super(bus,pc);this.data=new Uint8Array(65536);this.r=this.data.subarray(0,32);this.sp=0xffff;this.sreg=0;}
 f(){if(this.pc&1||this.pc+2>this.bus.mem.length)throw Error('AVR fetch outside aligned flash');const v=this.bus.view.getUint16(this.pc,true);this.pc+=2;return v;}
 getptr(r){return this.r[r]|this.r[r+1]<<8;}ptr(r,v){this.r[r]=v;this.r[r+1]=v>>8;}
 rd(a){a&=65535;if(a===0x20)return this.bus.rx.shift()??0;if(a===0x21)return +!!this.bus.rx.length;if(a===0x5f)return this.sreg;if(a===0x5d)return this.sp&255;if(a===0x5e)return this.sp>>8;return this.data[a];}
 wr(a,v){a&=65535;v&=255;if(a===0x20){this.bus.onOutput(v);return;}if(a===0x22){this.bus.halted=true;return;}if(a===0x5f){this.sreg=v;return;}if(a===0x5d){this.sp=(this.sp&0xff00)|v;return;}if(a===0x5e){this.sp=(this.sp&255)|v<<8;return;}this.data[a]=v;}
 push(v){this.wr(this.sp,v);this.sp=(this.sp-1)&65535;}
 pop(){this.sp=(this.sp+1)&65535;return this.rd(this.sp);}
 call(addr){const p=this.pc>>1;this.push(p);this.push(p>>8);this.pc=addr;}
 flag(mask,value){this.sreg=value?this.sreg|mask:this.sreg&~mask;}
 nz(v,overflow=false,sticky=false){v&=255;const n=!!(v&128);this.flag(Z,v===0&&(!sticky||!!(this.sreg&Z)));this.flag(N,n);this.flag(V,overflow);this.flag(S,n!==!!overflow);}
 arithmetic(a,b,sub,c,sticky=false){const n=sub?a-b-c:a+b+c,v=n&255;this.flag(C,sub?n<0:n>255);this.flag(H,sub?(a&15)<(b&15)+c:(a&15)+(b&15)+c>15);this.nz(v,!!((sub?(a^b):~(a^b))&(a^v)&128),sticky);return v;}
 skip(){const w=this.f();if((w&0xfe0e)===0x940c||(w&0xfe0e)===0x940e||(w&0xfe0f)===0x9000||(w&0xfe0f)===0x9200)this.f();}
 execute(){const o=this.f(),d=o>>4&31,r=(o&15)|((o>>5)&16),a=this.r[d],b=this.r[r],imm=(o&15)|(o>>4&0xf0),di=16+(o>>4&15),top=o>>12,m=o&0xfc00;let v,t,p;
 if(o===0)return;
 if(top===14){this.r[di]=imm;return;}
 if(top>=3&&top<=7){v=this.r[di];if(top===3)this.arithmetic(v,imm,true,0);else if(top===4)this.r[di]=this.arithmetic(v,imm,true,this.sreg&C,true);else if(top===5)this.r[di]=this.arithmetic(v,imm,true,0);else{this.r[di]=top===6?v|imm:v&imm;this.nz(this.r[di]);}return;}
 if([0x0400,0x0800,0x0c00,0x1000,0x1400,0x1800,0x1c00,0x2000,0x2400,0x2800,0x2c00].includes(m)){
 switch(m){case 0x400:this.arithmetic(a,b,true,this.sreg&C,true);return;case 0x800:this.r[d]=this.arithmetic(a,b,true,this.sreg&C,true);return;case 0xc00:this.r[d]=this.arithmetic(a,b,false,0);return;case 0x1000:if(a===b)this.skip();return;case 0x1400:this.arithmetic(a,b,true,0);return;case 0x1800:this.r[d]=this.arithmetic(a,b,true,0);return;case 0x1c00:this.r[d]=this.arithmetic(a,b,false,this.sreg&C);return;case 0x2000:v=a&b;break;case 0x2400:v=a^b;break;case 0x2800:v=a|b;break;case 0x2c00:this.r[d]=b;return;}this.r[d]=v;this.nz(v);return;}
 if((o&0xff00)===0x0100){const j=(o>>4&15)*2,k=(o&15)*2;this.ptr(j,this.getptr(k));return;}
 if((o&0xfc00)===0x9c00){v=a*b;this.r[0]=v;this.r[1]=v>>8;this.flag(Z,!v);this.flag(C,v&0x8000);return;}
 if(top===12){this.pc+=sx(o&4095,12)*2;return;}if(top===13){this.call(this.pc+sx(o&4095,12)*2);return;}
 if((o&0xf800)===0xb000||(o&0xf800)===0xb800){t=(o&15)|((o>>5)&48);if(o&0x800)this.wr(0x20+t,a);else this.r[d]=this.rd(0x20+t);return;}
 if((o&0xfc00)===0xf000||(o&0xfc00)===0xf400){if(!!(this.sreg&(1<<(o&7)))===!(o&0x400))this.pc+=sx(o>>3&127,7)*2;return;}
 if((o&0xfe08)===0xfc00||(o&0xfe08)===0xfe00){if(!!(a&(1<<(o&7)))===!!(o&0x200))this.skip();return;}
 if((o&0xfe08)===0xf800||(o&0xfe08)===0xfa00){if(o&0x200)this.flag(T,a&(1<<(o&7)));else this.r[d]=(a&~(1<<(o&7)))|((this.sreg&T?1:0)<<(o&7));return;}
 if((o&0xff00)>=0x9800&&(o&0xff00)<=0x9b00){p=0x20+(o>>3&31);t=1<<(o&7);v=this.rd(p);switch(o>>8&3){case 0:this.wr(p,v&~t);return;case 1:if(!(v&t))this.skip();return;case 2:this.wr(p,v|t);return;case 3:if(v&t)this.skip();return;}}
 if((o&0xfe0f)===0x9000){this.r[d]=this.rd(this.f());return;}if((o&0xfe0f)===0x9200){this.wr(this.f(),a);return;}
 if((o&0xfe0f)===0x9004||(o&0xfe0f)===0x9005){p=this.getptr(30);this.r[d]=this.bus.mem[p];if(o&1)this.ptr(30,p+1);return;}
 if(o===0x95c8){this.r[0]=this.bus.mem[this.getptr(30)];return;}
 if((o&0xfe0f)===0x920f){this.push(a);return;}if((o&0xfe0f)===0x900f){this.r[d]=this.pop();return;}
 if((o&0xfc0f)===0x900c||(o&0xfc0f)===0x900d||(o&0xfc0f)===0x900e||(o&0xfc0f)===0x9001||(o&0xfc0f)===0x9002||(o&0xfc0f)===0x9009||(o&0xfc0f)===0x900a){const l=o&15,j=l>=12?26:l>=8?28:30;p=this.getptr(j);if(l===14||l===10||l===2){p=(p-1)&65535;this.ptr(j,p);}if(o&0x200)this.wr(p,a);else this.r[d]=this.rd(p);if(l===13||l===9||l===1)this.ptr(j,p+1);return;}
 if((o&0xd000)===0x8000){const q=(o&7)|(o>>7&24)|(o>>8&32);p=(this.getptr(o&8?28:30)+q)&65535;if(o&0x200)this.wr(p,a);else this.r[d]=this.rd(p);return;}
 if((o&0xff0f)===0x9408||(o&0xff0f)===0x9488){this.flag(1<<(o>>4&7),!(o&128));return;}
 if((o&0xfe0f)>=0x9400&&(o&0xfe0f)<=0x940a){switch(o&15){case 0:v=a^255;this.flag(C,true);this.nz(v);break;case 1:v=this.arithmetic(0,a,true,0);break;case 2:v=a<<4|a>>4;break;case 3:v=(a+1)&255;this.nz(v,v===128);break;case 5:case 6:case 7:t=a&1;v=a>>1|((o&15)===5?a&128:(o&15)===7&&(this.sreg&C)?128:0);this.flag(C,t);this.nz(v,!!(v&128)!==!!t);break;case 10:v=(a-1)&255;this.nz(v,v===127);break;default:throw Error('Unsupported AVR unary instruction');}this.r[d]=v;return;}
 if(o===0x9508||o===0x9518){this.pc=(this.pop()<<8|this.pop())*2;if(o===0x9518)this.sreg|=I;return;}
 if(o===0x9409){this.pc=this.getptr(30)*2;return;}if(o===0x9509){this.call(this.getptr(30)*2);return;}if(o===0x9598){this.halted=true;return;}
 if((o&0xfe0e)===0x940c||(o&0xfe0e)===0x940e){p=((o&1)<<16|(o&0x1f0)<<13|this.f())*2;if(o&2)this.call(p);else this.pc=p;return;}
 throw Error('Unsupported AVR opcode '+hex(o,4));}
 memoryRegions(){return {'data':this.data};}
 snapshot(){return {...this.base(),registers:[...this.r,this.sp,this.sreg].map(v=>hex(v,4))};}
}
const ldi=(r,k)=>0xe000|((k&240)<<4)|((r-16)<<4)|(k&15),out=(r,p)=>0xb800|((p&48)<<5)|(r<<4)|(p&15),inp=(r,p)=>out(r,p)&~0x800,cpi=(r,k)=>0x3000|((k&240)<<4)|((r-16)<<4)|(k&15),br=(from,to,clear=false)=>0xf001|(clear?0x400:0)|(((to-from-1)&127)<<3),jmp=(from,to)=>0xc000|((to-from-1)&4095);
export function demo(){const p=[0,0,0x9105,cpi(16,0),br(4,7),out(16,0),jmp(6,2),inp(16,1),cpi(16,0),br(9,7),inp(16,0),cpi(16,113),br(12,15),out(16,0),jmp(14,7),out(16,2),0x9598];p[0]=ldi(30,p.length*2);p[1]=ldi(31,0);const str=new TextEncoder().encode('WPU AVR monitor\nActual instructions; type to echo, q to halt.\n> \0'),b=new Uint8Array(p.length*2+str.length),v=new DataView(b.buffer);p.forEach((w,i)=>v.setUint16(i*2,w,true));b.set(str,p.length*2);return b;}

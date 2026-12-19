// W65C02S-style CMOS extensions to WPU's instruction-level NMOS 6502 core.
// Not a bus-cycle model; undefined opcodes deliberately fault.
import {CPU as NMOS,config as nmos} from '../mos6502/cpu.js';
import {withText} from '../native/bus.js';
export const config={...nmos,id:'w65c02',title:'WDC 65C02',interrupts:true,subtitle:'CMOS 8-bit · extended addressing, BCD and interrupts · 64 KiB',
 board:'WPU 64 KiB board: $FF00 status, $FF01 UART, $FF02 halt. Native code only; no historical machine ROM or operating system included.'};
const C=1,Z=2,I=4,D=8,B=16,U=32,V=64,N=128;
export class CPU extends NMOS {
 constructor(bus,pc=config.origin){super(bus,pc);this.waiting=false;}
 // CMOS arithmetic reports N and Z from the adjusted decimal result.
 // V follows the binary intermediate; for ADC, low-nibble correction precedes the high-nibble overflow calculation.
 adc(v,sub=false){
  if(!(this.p&D))return super.adc(v,sub);
  const a=this.a,c=this.p&C;
  if(sub){
   const r=a-v-(1-c);let low=(a&15)-(v&15)-(1-c),high=(a>>4)-(v>>4);
   if(low<0){low-=6;high--;}if(high<0)high-=6;
   this.flag(C,r>=0);this.flag(V,(a^v)&(a^r)&128);
   this.a=this.nz((high<<4)|(low&15));
  }else{
   let low=(a&15)+(v&15)+c,high=(a>>4)+(v>>4);
   if(low>9){low+=6;high++;}
   this.flag(V,~(a^v)&(a^(high<<4))&128);
   if(high>9)high+=6;
   this.flag(C,high>15);this.a=this.nz((high<<4)|(low&15));
  }
 }
 step(){if(this.waiting)return false;return super.step();}
 interrupt(nmi=false){
  if(this.halted||this.bus.halted||this.fault)return false;
  // IRQ wakes WAI even if masked; a masked IRQ does not push state/vector.
  this.waiting=false;
  if(!nmi&&(this.p&I))return false;
  this.push(this.pc>>8);this.push(this.pc);this.push((this.p&~B)|U);
  this.flag(I,true);this.flag(D,false);
  const vector=nmi?0xfffa:0xfffe;
  this.pc=this.read(vector)|this.read(vector+1)<<8;return true;
 }
 irq(){return this.interrupt(false);}
 nmi(){return this.interrupt(true);}
 execute(){
  const op=this.read(this.pc);
  // Zero-page indirect addressing, ALU and STA.
  if((op&31)===0x12){
   this.f();const address=this.zp(this.f()),alu=op>>5;
   if(alu===4){this.write(address,this.a);return;}
   const v=this.read(address);
   switch(alu){case 0:this.a=this.nz(this.a|v);break;case 1:this.a=this.nz(this.a&v);break;case 2:this.a=this.nz(this.a^v);break;case 3:this.adc(v);break;case 5:this.a=this.nz(v);break;case 6:this.cmp(this.a,v);break;case 7:this.adc(v,true);break;}return;
  }
  // Rockwell/WDC bit manipulation and branch instructions.
  if((op&15)===7){this.f();const a=this.f(),mask=1<<((op>>4)&7),v=this.read(a);this.write(a,op&128?v|mask:v&~mask);return;}
  if((op&15)===15){this.f();const v=this.read(this.f()),offset=(this.f()<<24)>>24,mask=1<<((op>>4)&7);if(Boolean(v&mask)===Boolean(op&128))this.pc=(this.pc+offset)&65535;return;}
  switch(op){
   case 0x00:super.execute();this.flag(D,false);return;
   case 0x80:{this.f();const offset=(this.f()<<24)>>24;this.pc=(this.pc+offset)&65535;return;}
   case 0x1a:this.f();this.a=this.nz(this.a+1);return;
   case 0x3a:this.f();this.a=this.nz(this.a-1);return;
   case 0x5a:this.f();this.push(this.y);return;
   case 0x7a:this.f();this.y=this.nz(this.pop());return;
   case 0xda:this.f();this.push(this.x);return;
   case 0xfa:this.f();this.x=this.nz(this.pop());return;
   case 0x64:case 0x74:case 0x9c:case 0x9e:{this.f();const a=op===0x64?this.f():op===0x74?(this.f()+this.x)&255:op===0x9c?this.w():this.w()+this.x;this.write(a,0);return;}
   case 0x04:case 0x0c:case 0x14:case 0x1c:{this.f();const a=op&8?this.w():this.f(),v=this.read(a);this.flag(Z,!(v&this.a));this.write(a,op&16?v&~this.a:v|this.a);return;}
   case 0x89:case 0x34:case 0x3c:{this.f();const v=op===0x89?this.f():this.read(op===0x34?(this.f()+this.x)&255:this.w()+this.x);this.flag(Z,!(v&this.a));if(op!==0x89){this.flag(N,v&128);this.flag(V,v&64);}return;}
   case 0x6c:case 0x7c:{this.f();const a=(this.w()+(op===0x7c?this.x:0))&65535;this.pc=this.read(a)|this.read(a+1)<<8;return;}
   case 0xcb:this.f();this.waiting=true;return;
   case 0xdb:this.f();this.halted=true;return;
   default:super.execute();
  }
 }
 snapshot(){return {...super.snapshot(),waiting:this.waiting};}
}
export function demo(){
 // STZ, BRA, and the inherited standard instructions operate a real UART.
 const code=[0x64,0x20,0xa2,0,0xbd,0,0,0xf0,6,0x8d,1,255,0xe8,0x80,0xf5,
 0xad,0,255,0xf0,0xfb,0xad,1,255,0xc9,113,0xf0,5,0x8d,1,255,0x80,0xef,0xdb];
 code[5]=(config.origin+code.length)&255;code[6]=(config.origin+code.length)>>8;
 return withText(Uint8Array.from(code),'WPU W65C02 monitor\nCMOS extensions; type to echo, q to halt.\n> ');
}

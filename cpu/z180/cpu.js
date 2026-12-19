// Z180 programming architecture, based on the attributed Z80 interpreter.
// Implements documented additional instructions and 20-bit MMU translation.
// The WPU board pre-relocates internal I/O to C0h to keep its external UART
// and CP/M floppy ports accessible. This is not a silicon-reset simulator.
import {CPU as Z80,demo as baseDemo,config as baseConfig} from '../z80/cpu.js';
import {hex} from '../native/bus.js';
export const config={...baseConfig,id:'z180',title:'Zilog Z180',subtitle:'Z80-compatible instruction engine · MLT/TST · 20-bit MMU',size:1024*1024,uart:0x100000,com:false,board:'WPU board: external ports 0 data, 1 ready, 2 halt; internal MMU ports F8h–FAh and ICR FFh, relocatable. CP/M uses a separate board.',registers:[...baseConfig.registers,'CBR','BBR','CBAR','ICR','PHYS PC']};
const names=['b','c','d','e','h','l',null,'a'];
const parity=v=>{v^=v>>4;v^=v>>2;return Number(!((v^(v>>1))&1));};
export class CPU extends Z80{
 constructor(bus,pc=0,options={}){
  if(bus.mem.length<1024*1024)throw Error('Z180 requires 1 MiB physical RAM');
  super(bus,pc,options);this.cbr=0;this.bbr=0;this.cbar=0xf0;this.icr=0xc0;
  bus.readLogical=a=>this.read(a);bus.writeLogical=(a,v)=>this.write(a,v);bus.readIO=p=>this.inPort(p);bus.writeIO=(p,v)=>this.outPort(p,v);
 }
 physical(a){a&=65535;const page=a>>>12,bank=this.cbar&15,common=this.cbar>>>4;if(bank>common)throw Error('Invalid Z180 MMU boundary');return (a+((page<bank?0:page<common?this.bbr:this.cbr)<<12))&0xfffff;}
 read(a){return this.bus.mem[this.physical(a)];}
 write(a,v){this.bus.mem[this.physical(a)]=v;}
 internal(p){return (p&0xff00)===0&&(p&0xc0)===this.icr;}
 inPort(p){if(this.internal(p)){switch(p&63){case 0x38:return this.cbr;case 0x39:return this.bbr;case 0x3a:return this.cbar;case 0x3f:return this.icr;default:throw Error('Unimplemented Z180 internal I/O register '+hex(p,2));}}return this.bus.inPort?this.bus.inPort(p&255):(p&255)===1?Number(!!this.bus.rx.length):(p&255)===0?this.bus.rx.shift()??0:255;}
 outPort(p,v){if(this.internal(p)){switch(p&63){case 0x38:this.cbr=v;return;case 0x39:this.bbr=v;return;case 0x3a:if((v&15)>(v>>>4))throw Error('Invalid Z180 MMU boundary');this.cbar=v;return;case 0x3f:this.icr=v&0xc0;return;default:throw Error('Unimplemented Z180 internal I/O register '+hex(p,2));}}if(this.bus.outPort)this.bus.outPort(p&255,v);else{if((p&255)===0)this.bus.onOutput(v);if((p&255)===2)this.bus.halted=true;}}
 execute(){
  const s=this.engine.getState(),pc=s.pc;if(this.read(pc)!==0xed){super.execute();return;}
  const op=this.read(pc+1),reg=op>>>3&7,name=names[reg];let size=2;const imm=()=>{size=3;return this.read(pc+2);};
  const flags=(value,half,carry=s.flags.C)=>{s.flags={S:value>>>7,Z:Number(value===0),Y:value>>>5&1,H:half,X:value>>>3&1,P:parity(value),N:0,C:carry};};
  if([0x4c,0x5c,0x6c,0x7c].includes(op)){
   const pair=(op>>>4)-4,hi=['b','d','h'][pair],lo=['c','e','l'][pair];
   if(pair===3)s.sp=(s.sp>>>8)*(s.sp&255);else{const value=s[hi]*s[lo];s[hi]=value>>>8;s[lo]=value&255;}
  }else if(op<0x40&&(op&7)===4){flags(s.a&(name?s[name]:this.read(s.h<<8|s.l)),1,0);}
  else if(op===0x64){flags(s.a&imm(),1,0);}
  else if(op===0x74){flags(this.inPort(s.c)&imm(),0,s.flags.C);}
  else if(op<0x40&&(op&7)===0){const value=this.inPort(imm());if(name)s[name]=value;flags(value,0,s.flags.C);}
  else if(op<0x40&&(op&7)===1){this.outPort(imm(),name?s[name]:0);}
  else if(op===0x76){s.halted=true;}
  else if([0x83,0x8b,0x93,0x9b].includes(op)){throw Error('Z180 block I/O extension not implemented');}
  else{super.execute();return;}
  s.pc=(pc+size)&65535;s.r=(s.r&128)|((s.r+2)&127);
  if(s.do_delayed_di){s.do_delayed_di=false;s.iff1=s.iff2=0;}else if(s.do_delayed_ei){s.do_delayed_ei=false;s.iff1=s.iff2=1;}
  this.engine.setState(s);this.pc=s.pc;this.halted=s.halted;
 }
 snapshot(){const state=super.snapshot();return {...state,registers:[...state.registers,...[this.cbr,this.bbr,this.cbar,this.icr].map(v=>hex(v,2)),hex(this.physical(this.pc),5)]};}
 // Debugger exposes an explicit mapped logical memory view in addition to RAM.
 memoryRegions(){const result=new Uint8Array(65536);for(let a=0;a<65536;a++)result[a]=this.read(a);return {logical:result};}
}
config.spaces=['logical'];
export function demo(){const bytes=baseDemo(),start=bytes[1]|bytes[2]<<8,text=new TextEncoder().encode('WPU Z180 monitor\nActual Z180-compatible CPU instructions; type to echo, q to halt.\n> \0');const result=new Uint8Array(start+text.length);result.set(bytes.subarray(0,start));result.set(text,start);return result;}

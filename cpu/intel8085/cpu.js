// Intel 8085 documented ISA profile. 8080-compatible general decoder,
// 8085 RIM/SIM, serial pins, maskable restart pins, and TRAP.
import {CPU as I8080,demo as baseDemo,config as baseConfig} from '../intel8080/cpu.js';
import {hex} from '../native/bus.js';
export const config={...baseConfig,id:'intel8085',title:'Intel 8085',subtitle:'8-bit accumulator CPU · RIM/SIM · restart interrupts',registers:[...baseConfig.registers,'MASK','PENDING','SID','SOD']};
export class CPU extends I8080{
 constructor(bus,pc=0){super(bus,pc);this.mask=7;this.pins={rst55:false,rst65:false,rst75:false,trap:false,sid:false};this.rst75=false;this.trapPending=false;this.sod=0;}
 setPin(pin,level){if(!Object.hasOwn(this.pins,pin))throw Error('Unknown 8085 pin');level=!!level;if(pin==='rst75'&&level&&!this.pins[pin])this.rst75=true;if(pin==='trap'&&level&&!this.pins[pin])this.trapPending=true;this.pins[pin]=level;}
 pending(){return (this.rst75?4:0)|(this.pins.rst65?2:0)|(this.pins.rst55?1:0);}
 decode(){const op=this.bus.mem[this.pc];if(op===0x20){this.f();this.r[7]=this.mask|(this.inte?8:0)|(this.pending()<<4)|(this.pins.sid?128:0);return;}if(op===0x30){this.f();const a=this.r[7];if(a&8)this.mask=a&7;if(a&16)this.rst75=false;if(a&64){this.sod=a>>7;this.bus.serialOut?.(this.sod);}return;}super.decode();}
 alu(op,v){super.alu(op,v);if(op===4)this.flags|=16;} // 8085 ANA sets auxiliary carry.
 step(){if(!this.fault&&!this.bus.halted){let vector=null;if(this.pins.trap&&this.trapPending){this.trapPending=false;vector=0x24;}else if(this.inte){const active=this.pending()&~this.mask;if(active&4){this.rst75=false;vector=0x3c;}else if(active&2)vector=0x34;else if(active&1)vector=0x2c;}
 if(vector!==null){this.inte=0;this.ei=0;this.halted=false;this.push(this.pc);this.pc=vector;this.cycles++;return true;}}return super.step();}
 snapshot(){return {...super.snapshot(),registers:[...super.snapshot().registers,...[this.mask,this.pending(),Number(this.pins.sid),this.sod].map(v=>hex(v,2))]};}
}
export function demo(){const bytes=baseDemo();const old=new TextEncoder().encode('Intel 8080'),replace=new TextEncoder().encode('Intel 8085');for(let i=0;i<=bytes.length-old.length;i++)if(old.every((b,j)=>bytes[i+j]===b)){bytes.set(replace,i);break;}return bytes;}

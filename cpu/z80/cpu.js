import {Core,hex,withText} from '../native/bus.js';
import {Z80} from './vendor/Z80.js';
export const config={id:'z80',title:'Zilog Z80',subtitle:'Z80 instruction interpreter · 64 KiB · CP/M console program mode',origin:0,size:65536,uart:0x10000,alignment:1,com:true,registers:['AF','BC','DE','HL','IX','IY','SP','I','R']};
export class CPU extends Core{
 constructor(bus,pc=config.origin,{mode='raw'}={}){super(bus,Number(pc));this.mode=mode;this.engine=new Z80({mem_read:a=>bus.readLogical?bus.readLogical(a&65535):bus.mem[a&65535],mem_write:(a,v)=>{if(bus.writeLogical)bus.writeLogical(a&65535,v);else bus.mem[a&65535]=v;},io_read:p=>bus.readIO?bus.readIO(p&65535):bus.inPort?bus.inPort(p&255):(p&255)===1?(bus.rx.length?1:0):(p&255)===0?(bus.rx.shift()??0):255,io_write:(p,v)=>{if(bus.writeIO){bus.writeIO(p&65535,v&255);return;}if(bus.outPort){bus.outPort(p&255,v&255);return;}if((p&255)===0)bus.onOutput(v&255);if((p&255)===2)bus.halted=true;}});
 const s=this.engine.getState();s.pc=this.pc;s.sp=0xfffc;this.engine.setState(s);}
 execute(){const s=this.engine.getState();if(this.mode==='com'&&s.pc===0){this.halted=true;return;}
 if(this.mode==='com'&&s.pc===5){if(s.c===0){this.halted=true;return;}const out=b=>this.bus.onOutput(b&255),rx=this.bus.rx;switch(s.c){case 1:if(!rx.length)return;s.a=rx.shift();out(s.a);break;case 2:out(s.e);break;case 6:if(s.e===255)s.a=rx.shift()??0;else out(s.e);break;case 9:{let p=s.d*256+s.e,n=0;while(this.bus.mem[p]!==36&&n++<65536){out(this.bus.mem[p]);p=(p+1)&65535;}if(n>=65536)throw Error('Unterminated BDOS string');break;}case 11:s.a=rx.length?255:0;break;case 12:s.a=0x22;s.h=0;s.l=0x22;break;default:throw Error('Unsupported hosted BDOS function '+s.c);}
 s.pc=this.bus.mem[s.sp]|this.bus.mem[(s.sp+1)&65535]<<8;s.sp=(s.sp+2)&65535;this.engine.setState(s);
 }else this.engine.run_instruction();const next=this.engine.getState();this.pc=next.pc;this.halted=next.halted;}
 snapshot(){const s=this.engine.getState(),f=['S','Z','Y','H','X','P','N','C'].reduce((v,k)=>v*2+s.flags[k],0);return {...this.base(),registers:[s.a*256+f,s.b*256+s.c,s.d*256+s.e,s.h*256+s.l,s.ix,s.iy,s.sp,s.i,s.r].map((v,i)=>hex(v,i<7?4:2))};}
}
export function demo(){const p=[0x21,0,0,0x7e,0xb7,0x28,5,0xd3,0,0x23,0x18,0xf7,0xdb,1,0xb7,0x28,0xfb,0xdb,0,0xfe,113,0x28,4,0xd3,0,0x18,0xf1,0xd3,2,0x76];p[1]=p.length;return withText(Uint8Array.from(p),'WPU Z80 monitor\nActual Z80 instructions; type to echo, q to halt.\n> ');}

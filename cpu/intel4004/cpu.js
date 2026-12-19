// Intel MCS-4 programmer-visible instruction model. Program ROM and nibble
// data memory are separate. WPU attaches a character adapter to ROM port 0.
import {Core,hex} from '../native/bus.js';
export const config={id:'intel4004',title:'Intel 4004',subtitle:'4-bit MCS-4 · 12-bit ROM PC · Harvard architecture',origin:0,size:4096,uart:0x10000,alignment:1,demoFinite:true,board:'4 KiB program ROM; separate banked 4-bit RAM. ROM port 0 emits high/low character nibbles, port 1 stops. Built-in firmware is a finite demonstration.',spaces:['data','status','rom-ports','ram-ports'],registers:['A','CY','TEST','DCL','SRC','SP',...Array.from({length:16},(_,i)=>'R'+i)]};
export class CPU extends Core{
 constructor(bus,pc=0){super(bus,pc&4095);this.r=new Uint8Array(16);this.a=0;this.cy=0;this.test=0;this.dcl=0;this.src=0;this.stack=new Uint16Array(3);this.sp=0;this.ram=new Uint8Array(8*256);this.status=new Uint8Array(8*4*4*4);this.romPorts=new Uint8Array(16);this.ramPorts=new Uint8Array(32);this.hi=null;}
 f(){const b=this.bus.mem[this.pc];this.pc=(this.pc+1)&4095;return b;}
 pair(p){return this.r[p]<<4|this.r[p+1];}
 putPair(p,v){this.r[p]=(v>>4)&15;this.r[p+1]=v&15;}
 add(v){const n=this.a+v+this.cy;this.a=n&15;this.cy=n>15?1:0;}
 sub(v){const n=this.a+(v^15)+this.cy;this.a=n&15;this.cy=n>15?1:0;}
 execute(){const o=this.f(),h=o>>4,l=o&15,p=l&14,ram=this.dcl*256+this.src,st=(this.dcl*16+(this.src>>4))*4;
 if(o===0)return;
 switch(h){case 1:{const lo=this.f(),cond=!!((l&4&&!this.a)||(l&2&&this.cy)||(l&1&&!this.test));if(cond!==!!(l&8))this.pc=(this.pc&0xf00)|lo;return;}
 case 2:if(l&1)this.src=this.pair(p);else this.putPair(p,this.f());return;
 case 3:if(l&1)this.pc=(this.pc&0xf00)|this.pair(p);else this.putPair(p,this.bus.mem[(this.pc&0xf00)|this.pair(0)]);return;
 case 4:this.pc=l*256+this.f();return;
 case 5:{const addr=l*256+this.f();this.stack[this.sp]=this.pc;this.sp=(this.sp+1)%3;this.pc=addr;return;}
 case 6:this.r[l]=(this.r[l]+1)&15;return;
 case 7:{const lo=this.f();this.r[l]=(this.r[l]+1)&15;if(this.r[l])this.pc=(this.pc&0xf00)|lo;return;}
 case 8:this.add(this.r[l]);return;case 9:this.sub(this.r[l]);return;
 case 10:this.a=this.r[l];return;case 11:[this.a,this.r[l]]=[this.r[l],this.a];return;
 case 12:this.sp=(this.sp+2)%3;this.pc=this.stack[this.sp];this.a=l;return;
 case 13:this.a=l;return;
 case 14:switch(l){case 0:this.ram[ram]=this.a;return;case 1:this.ramPorts[this.dcl*4+(this.src>>6)]=this.a;return;
 case 2:{const port=this.src>>4;this.romPorts[port]=this.a;if(port===0){if(this.hi===null)this.hi=this.a;else{this.bus.onOutput(this.hi*16+this.a);this.hi=null;}}if(port===1)this.bus.halted=true;return;}
 case 3:throw Error('WPM program-memory programming is not wired');
 case 4:case 5:case 6:case 7:this.status[st+(l&3)]=this.a;return;
 case 8:this.sub(this.ram[ram]);return;case 9:this.a=this.ram[ram];return;
 case 10:this.a=this.romPorts[this.src>>4];return;case 11:this.add(this.ram[ram]);return;
 default:this.a=this.status[st+(l&3)];return;}
 case 15:switch(l){case 0:this.a=0;this.cy=0;return;case 1:this.cy=0;return;
 case 2:{const n=this.a+1;this.a=n&15;this.cy=n>15?1:0;return;}
 case 3:this.cy^=1;return;case 4:this.a^=15;return;
 case 5:{const c=this.a>>3;this.a=(this.a<<1|this.cy)&15;this.cy=c;return;}
 case 6:{const c=this.a&1;this.a=this.a>>1|this.cy<<3;this.cy=c;return;}
 case 7:this.a=this.cy;this.cy=0;return;case 8:{const n=this.a+15;this.a=n&15;this.cy=n>15?1:0;return;}
 case 9:this.a=this.cy?10:9;this.cy=0;return;case 10:this.cy=1;return;
 case 11:if(this.a>9||this.cy){const n=this.a+6;this.a=n&15;if(n>15)this.cy=1;}return;
 case 12:this.a=[0,1,2,15,3,15,15,15,4,15,15,15,15,15,15,15][this.a];return;
 case 13:this.dcl=this.a&7;return;}}
 throw Error('Undefined 4004 opcode '+hex(o,2));}
 memoryRegions(){return {'data':this.ram,'status':this.status,'rom-ports':this.romPorts,'ram-ports':this.ramPorts};}
 snapshot(){return {...this.base(),registers:[this.a,this.cy,this.test,this.dcl,this.src,this.sp,...this.r].map(v=>hex(v,2))};}
}
export function demo(){const p=[0x20,0,0x21];for(const b of new TextEncoder().encode('WPU Intel 4004 monitor\n4-bit ROM firmware executed.\n'))p.push(0xd0|(b>>4),0xe2,0xd0|(b&15),0xe2);p.push(0x20,0x10,0x21,0xd0,0xe2);return Uint8Array.from(p);}

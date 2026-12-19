import {Core,UART32,hex,align,withText} from '../native/bus.js';
export const config={id:'m68k',title:'Motorola 68000',subtitle:'Big-endian 68k integer subset · flat board',origin:0x1000,alignment:2,littleEndian:false,elf:{bits:32,machine:4},registers:[...Array.from({length:8},(_,i)=>'D'+i),...Array.from({length:8},(_,i)=>'A'+i),'SR']};
const sx=(v,w)=>w===1?(v<<24)>>24:w===2?(v<<16)>>16:v|0,mask=w=>w===4?0xffffffff:2**(w*8)-1;
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,Number(pc));this.d=new Uint32Array(8);this.a=new Uint32Array(8);this.a[7]=bus.mem.length-16;this.sr=0x2700;}
 read(a,w){if(w>1)align(a,2);return this.bus.read(a>>>0,w);} write(a,v,w){if(w>1)align(a,2);this.bus.write(a>>>0,v,w);} f(){const v=this.read(this.pc,2);this.pc=(this.pc+2)>>>0;return v;} long(){return (this.f()*65536+this.f())>>>0;}
 ea(m,r,w){const increment=w===1&&r===7?2:w;let addr;
 if(m===0)return {get:()=> (this.d[r]&mask(w))>>>0,set:v=>{this.d[r]=((this.d[r]&~mask(w))|(v&mask(w)))>>>0;}};
 if(m===1)return {get:()=>this.a[r],set:v=>{this.a[r]=w===2?sx(v,2):v;}};
 if(m===2)addr=this.a[r];else if(m===3){addr=this.a[r];this.a[r]+=increment;}else if(m===4){this.a[r]-=increment;addr=this.a[r];}else if(m===5)addr=this.a[r]+sx(this.f(),2);else if(m===7&&r===0)addr=sx(this.f(),2);else if(m===7&&r===1)addr=this.long();else if(m===7&&r===2){const p=this.pc;addr=p+sx(this.f(),2);}else if(m===7&&r===4){const v=w===4?this.long():this.f();return {get:()=> (v&mask(w))>>>0,set:()=>{throw Error('Immediate destination');}};}else throw Error('Unsupported effective address');
 addr>>>=0;return {addr,get:()=>this.read(addr,w),set:v=>this.write(addr,v,w)};}
 flags(v,w){v=(v&mask(w))>>>0;this.sr=(this.sr&~15)|(!v?4:0)|(sx(v,w)<0?8:0);}
 sub(a,b,w){const r=(a-b)&mask(w);this.flags(r,w);const aa=(a&mask(w))>>>0,bb=(b&mask(w))>>>0;if(aa<bb)this.sr|=1;if(((a^b)&(a^r))&(2**(w*8-1)))this.sr|=2;return r;}
 cond(c){const n=!!(this.sr&8),z=!!(this.sr&4),v=!!(this.sr&2),b=!!(this.sr&1);return [true,false,!b&&!z,b||z,!b,b,!z,z,!v,v,!n,n,n===v,n!==v,!z&&n===v,z||n!==v][c];}
 push(v){this.a[7]-=4;this.write(this.a[7],v,4);} pop(){const v=this.read(this.a[7],4);this.a[7]+=4;return v;}
 execute(){const o=this.f(),m=o>>3&7,r=o&7,t=o>>12;
 if(t>=1&&t<=3){const w=t===1?1:t===2?4:2,src=this.ea(m,r,w),v=src.get(),dm=o>>6&7,dr=o>>9&7,dst=this.ea(dm,dr,w);if(dm===1&&w===1)throw Error('Invalid MOVEA.B');dst.set(v);if(dm!==1)this.flags(v,w);return;}
 if((o&0xf100)===0x7000){this.d[o>>9&7]=sx(o&255,1);this.flags(this.d[o>>9&7],4);return;}
 if(t===6){const c=o>>8&15,base=this.pc,d=(o&255)?sx(o&255,1):sx(this.f(),2);if(c===1)this.push(this.pc);if(c===1||this.cond(c))this.pc=(base+d)>>>0;return;}
 if(o===0x4e71)return;if(o===0x4e75){this.pc=this.pop();return;}if(o===0x4e72){this.sr=this.f();this.halted=true;return;}
 if((o&0xffc0)===0x4e80||(o&0xffc0)===0x4ec0){const e=this.ea(m,r,4);if(e.addr===undefined)throw Error('Invalid jump address');if((o&0xffc0)===0x4e80)this.push(this.pc);this.pc=e.addr;return;}
 if((o&0xf1c0)===0x41c0){const e=this.ea(m,r,4);if(e.addr===undefined)throw Error('Invalid LEA');this.a[o>>9&7]=e.addr;return;}
 if((o&0xff00)===0x0c00||(o&0xff00)===0x4a00){const w=[1,2,4][o>>6&3];if(!w)throw Error('Invalid size');if((o&0xff00)===0x0c00){const v=w===4?this.long():this.f();this.sub(this.ea(m,r,w).get(),v,w);}else this.flags(this.ea(m,r,w).get(),w);return;}
 if(t===5&&(o>>6&3)!==3){const w=[1,2,4][o>>6&3],n=(o>>9&7)||8,e=this.ea(m,r,m===1?4:w),a=e.get(),subtract=!!(o&256);if(m===1){e.set(subtract?a-n:a+n);return;}let v;if(subtract){v=this.sub(a,n,w);}else{v=a+n;this.flags(v,w);if((a&mask(w))>>>0>=2**(w*8)-n)this.sr|=1;if((~(a^n)&(a^v))&2**(w*8-1))this.sr|=2;}this.sr=(this.sr&~16)|((this.sr&1)<<4);e.set(v);return;}
 throw Error('Unsupported 68000 opcode '+hex(o,4));}
 snapshot(){return {...this.base(),registers:[...this.d,...this.a].map(v=>hex(v)).concat(hex(this.sr,4))};}
}
export function demo(){const p=[0x207c,UART32>>>16,UART32&65535,0x227c,0,0,0x1019,0x6706,0x1140,1,0x60f6,0x1010,0x67fc,0x1028,1,0x0c00,113,0x6706,0x1140,1,0x60ec,0x1140,2];p[5]=config.origin+p.length*2;const b=new Uint8Array(p.length*2),v=new DataView(b.buffer);p.forEach((w,i)=>v.setUint16(i*2,w));return withText(b,'WPU Motorola 68000 monitor\nActual 68k instructions; type to echo, q to halt.\n> ');}

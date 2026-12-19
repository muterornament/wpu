// DEC PDP-11 programmer-visible 16-bit instruction subset. Octal constants
// match the processor handbook. All eight operand modes are decoded.
import {Core,hex,UART8,align,withText} from '../native/bus.js';
export const config={id:'pdp11',title:'DEC PDP-11',subtitle:'16-bit minicomputer · orthogonal addressing · NZVC',origin:0x1000,size:65536,uart:UART8,alignment:2,registers:['R0','R1','R2','R3','R4','R5','SP','PC','PSW']};
const N=8,Z=4,V=2,C=1,sx=(x,w)=>w===1?(x<<24)>>24:(x<<16)>>16;
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,pc&65535);this.r=new Uint16Array(7);this.r[6]=0xfe00;this.psw=0;}
 get(i){return i===7?this.pc:this.r[i];}put(i,v){if(i===7)this.pc=v&65535;else this.r[i]=v;}
 read(a,w){a&=65535;if(w===2)align(a,2);return this.bus.read(a,w);}
 write(a,v,w){a&=65535;if(w===2)align(a,2);this.bus.write(a,v,w);}
 f(){const v=this.read(this.pc,2);this.pc=(this.pc+2)&65535;return v;}
 operand(spec,w){const i=spec&7,m=spec>>3,k=w===1&&i<6?1:2;let a;
 if(!m)return {get:()=>this.get(i)&(w===1?255:65535),set:(v,sign=false)=>this.put(i,w===2?v:sign?sx(v,1):(this.get(i)&0xff00)|(v&255))};
 if(m===1)a=this.get(i);if(m===2||m===3){a=this.get(i);this.put(i,a+(m===3?2:k));if(m===3)a=this.read(a,2);}
 if(m===4||m===5){a=(this.get(i)-(m===5?2:k))&65535;this.put(i,a);if(m===5)a=this.read(a,2);}
 if(m>=6){const d=sx(this.f(),2);a=(this.get(i)+d)&65535;if(m===7)a=this.read(a,2);}
 return {addr:a,get:()=>this.read(a,w),set:v=>this.write(a,v,w)};}
 flag(m,v){this.psw=v?this.psw|m:this.psw&~m;}
 nz(v,w){v&=w===1?255:65535;this.flag(N,sx(v,w)<0);this.flag(Z,!v);}
 add(a,b,w,sub=false){const mask=w===1?255:65535,sign=(mask+1)>>1,n=sub?a-b:a+b,v=n&mask;this.nz(v,w);this.flag(C,sub?n<0:n>mask);this.flag(V,(sub?(a^b):~(a^b))&(a^v)&sign);return v;}
 branch(d){this.pc=(this.pc+(((d<<24)>>24)*2))&65535;}
 push(v){this.r[6]-=2;this.write(this.r[6],v,2);}pop(){const v=this.read(this.r[6],2);this.r[6]+=2;return v;}
 execute(){const o=this.f(),top=o>>12,br=o&0xff00;let a,b,v,e,source,dest;
 if(o===0){this.halted=true;return;}if(o===0o000240)return;
 if((o&0xfff0)===0o000240||(o&0xfff0)===0o000260){if(o&16)this.psw|=o&15;else this.psw&=~(o&15);return;}
 const n=!!(this.psw&N),z=!!(this.psw&Z),c=!!(this.psw&C),ov=!!(this.psw&V),branches={0x100:true,0x200:!z,0x300:z,0x400:n===ov,0x500:n!==ov,0x600:!z&&n===ov,0x700:z||n!==ov,0x8000:!n,0x8100:n,0x8200:!c&&!z,0x8300:c||z,0x8400:!ov,0x8500:ov,0x8600:!c,0x8700:c};if(Object.hasOwn(branches,br)){if(branches[br])this.branch(o&255);return;}
 if(top>=1&&top<=6||top>=9&&top<=14){const w=top>=9&&top<=13?1:2,op=top>=9&&top<=13?top-8:top,mask=w===1?255:65535;source=this.operand(o>>6&63,w);a=source.get();dest=this.operand(o&63,w);if(op===1){dest.set(a,w===1);this.nz(a,w);this.flag(V,false);return;}b=dest.get();switch(op){case 2:this.add(a,b,w,true);return;case 3:v=a&b;this.nz(v,w);this.flag(V,false);return;case 4:v=b&~a;break;case 5:v=b|a;break;case 6:case 14:dest.set(this.add(b,a,w,op===14));return;}v&=mask;dest.set(v);this.nz(v,w);this.flag(V,false);return;}
 if((o&0xffc0)===0o000100){e=this.operand(o&63,2);if(e.addr===undefined)throw Error('Register JMP invalid');this.pc=e.addr;return;}
 if((o&0xfe00)===0o004000){const k=o>>6&7;e=this.operand(o&63,2);if(e.addr===undefined)throw Error('Register JSR invalid');this.push(this.get(k));this.put(k,this.pc);this.pc=e.addr;return;}
 if((o&0xfff8)===0o000200){const k=o&7;this.pc=this.get(k);this.put(k,this.pop());return;}
 if((o&0xfe00)===0o077000){const k=o>>6&7;v=(this.get(k)-1)&65535;this.put(k,v);if(v)this.pc=(this.pc-(o&63)*2)&65535;return;}
 if((o&0xfe00)===0o074000){const k=o>>6&7;e=this.operand(o&63,2);v=e.get()^this.get(k);e.set(v);this.nz(v,2);this.flag(V,false);return;}
 const single=o&0x7fc0,w=o&0x8000?1:2,mask=w===1?255:65535,sgn=(mask+1)>>1;
 if(single>=0o005000&&single<=0o006300){e=this.operand(o&63,w);if(single===0o005000){e.set(0);this.nz(0,w);this.flag(V,false);this.flag(C,false);return;}a=e.get();switch(single){case 0o005100:v=(~a)&mask;this.flag(C,true);this.flag(V,false);break;case 0o005200:v=(a+1)&mask;this.flag(V,v===sgn);break;case 0o005300:v=(a-1)&mask;this.flag(V,v===sgn-1);break;case 0o005400:v=this.add(0,a,w,true);e.set(v);return;case 0o005500:v=this.add(a,c?1:0,w);e.set(v);return;case 0o005600:v=this.add(a,c?1:0,w,true);e.set(v);return;case 0o005700:this.nz(a,w);this.flag(C,false);this.flag(V,false);return;
 case 0o006000:case 0o006200:v=a>>1|(single===0o006000?(c?sgn:0):a&sgn);this.flag(C,a&1);this.flag(V,!!(v&sgn)!==!!(a&1));break;
 case 0o006100:case 0o006300:v=(a<<1|(single===0o006100&&c?1:0))&mask;this.flag(C,a&sgn);this.flag(V,!!(v&sgn)!==!!(a&sgn));break;default:throw Error('Unsupported PDP-11 single operand');}e.set(v);this.nz(v,w);return;}
 throw Error('Unsupported PDP-11 opcode '+hex(o,4));}
 snapshot(){return {...this.base(),registers:[...this.r,this.pc,this.psw].map(v=>hex(v,4))};}
}
const mov=(src,dst,byte=false)=>(byte?0o110000:0o010000)|(src<<6)|dst,cmpb=(s,d)=>0o120000|(s<<6)|d,branch=(op,from,to)=>op|((to-from-1)&255);
export function demo(){const p=[mov(0o27,0),0,mov(0o20,1,true),branch(0o001400,3,7),mov(1,0o37,true),UART8+1,branch(0o000400,6,2),mov(0o37,1,true),UART8,branch(0o001400,9,7),mov(0o37,1,true),UART8+1,cmpb(0o27,1),113,branch(0o001400,14,18),mov(1,0o37,true),UART8+1,branch(0o000400,17,7),mov(1,0o37,true),UART8+2,0];p[1]=config.origin+p.length*2;const b=new Uint8Array(p.length*2),v=new DataView(b.buffer);p.forEach((w,i)=>v.setUint16(i*2,w,true));return withText(b,'WPU PDP-11 monitor\nActual instructions; type to echo, q to halt.\n> ');}

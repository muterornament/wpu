// 8080 integer instruction decoder, port I/O, 16-bit address space.
import {Core,hex,withText} from '../native/bus.js';
export const config={id:'intel8080',title:'Intel 8080',subtitle:'8-bit accumulator CPU · flags · stack · port I/O',origin:0,size:65536,uart:0x10000,alignment:1,board:'I/O ports: 0 serial data, 1 receive-ready, 2 halt. Raw image begins at selected address.',registers:['A','B','C','D','E','H','L','SP','F','INTE']};
const S=128,Z=64,A=16,P=4,C=1,par=v=>{v^=v>>4;v^=v>>2;v^=v>>1;return !(v&1);};
export class CPU extends Core{
 constructor(bus,pc=0){super(bus,pc&65535);this.r=new Uint8Array(8);this.sp=0xfffe;this.flags=2;this.inte=0;this.ei=0;}
 f(){const v=this.bus.mem[this.pc];this.pc=(this.pc+1)&65535;return v;}
 word(){return this.f()|this.f()<<8;}
 pair(i){return i===3?this.sp:(this.r[i*2]<<8)|this.r[i*2+1];}
 setPair(i,v){if(i===3)this.sp=v&65535;else{this.r[i*2]=v>>8;this.r[i*2+1]=v;}}
 get(i){return i===6?this.bus.mem[this.pair(2)]:this.r[i];}
 put(i,v){if(i===6)this.bus.mem[this.pair(2)]=v;else this.r[i]=v;}
 push(v){this.sp=(this.sp-1)&65535;this.bus.mem[this.sp]=v>>8;this.sp=(this.sp-1)&65535;this.bus.mem[this.sp]=v;}
 pop(){const l=this.bus.mem[this.sp];this.sp=(this.sp+1)&65535;const h=this.bus.mem[this.sp];this.sp=(this.sp+1)&65535;return l|h<<8;}
 szp(v){v&=255;return (v&128?S:0)|(v===0?Z:0)|(par(v)?P:0)|2;}
 alu(op,v){const a=this.r[7],c=this.flags&C;let n,aux,carry;switch(op){case 0:case 1:{const k=op===1?c:0;n=a+v+k;aux=(a&15)+(v&15)+k>15;carry=n>255;break;}case 2:case 3:case 7:{const k=op===3?c:0;n=a-v-k;aux=(a&15)<(v&15)+k;carry=n<0;break;}case 4:n=a&v;aux=!!((a|v)&8);break;case 5:n=a^v;break;case 6:n=a|v;break;}this.flags=this.szp(n)|(aux?A:0)|(carry?C:0);if(op!==7)this.r[7]=n;}
 cond(i){return !!([!(this.flags&Z),this.flags&Z,!(this.flags&C),this.flags&C,!(this.flags&P),this.flags&P,!(this.flags&S),this.flags&S][i]);}
 interrupt(vector){if(!this.inte)return false;this.inte=0;this.ei=0;this.halted=false;this.push(this.pc);this.pc=(vector&7)*8;return true;}
 execute(){this.decode();if(this.ei&&!--this.ei)this.inte=1;}
 decode(){const o=this.f(),d=o>>3&7,s=o&7,p=o>>4&3;
 if(o===0x76){this.halted=true;return;}
 if(o>=0x40&&o<0x80){this.put(d,this.get(s));return;}
 if(o>=0x80&&o<0xc0){this.alu(d,this.get(s));return;}
 if((o&0xc7)===0x06){this.put(d,this.f());return;}
 if((o&0xc7)===0x04||(o&0xc7)===0x05){const v=this.get(d),sub=o&1,n=v+(sub?-1:1);this.put(d,n);this.flags=(this.flags&C)|this.szp(n)|(sub?(v&15)===0?(A):0:(v&15)===15?A:0);return;}
 if((o&0xcf)===1){this.setPair(p,this.word());return;}
 if((o&0xcf)===3||(o&0xcf)===0x0b){this.setPair(p,this.pair(p)+((o&8)?-1:1));return;}
 if((o&0xcf)===9){const n=this.pair(2)+this.pair(p);this.setPair(2,n);this.flags=(this.flags&~C)|(n>65535?C:0);return;}
 if((o&0xc7)===0xc6){this.alu(d,this.f());return;}
 if((o&0xc7)===0xc2){const t=this.word();if(this.cond(d))this.pc=t;return;}
 if((o&0xc7)===0xc4){const t=this.word();if(this.cond(d)){this.push(this.pc);this.pc=t;}return;}
 if((o&0xc7)===0xc0){if(this.cond(d))this.pc=this.pop();return;}
 if((o&0xc7)===0xc7){this.push(this.pc);this.pc=d*8;return;}
 if((o&0xcf)===0xc5){this.push(p===3?this.r[7]<<8|this.flags:this.pair(p));return;}
 if((o&0xcf)===0xc1){const v=this.pop();if(p===3){this.r[7]=v>>8;this.flags=(v&0xd5)|2;}else this.setPair(p,v);return;}
 let a=this.r[7],c=this.flags&C,t;
 switch(o){case 0:case 8:case 0x10:case 0x18:case 0x20:case 0x28:case 0x30:case 0x38:return;
 case 0x02:case 0x12:this.bus.mem[this.pair(p)]=a;return;case 0x0a:case 0x1a:this.r[7]=this.bus.mem[this.pair(p)];return;
 case 0x07:case 0x17:t=a>>7;this.r[7]=a<<1|(o===7?t:c);break;
 case 0x0f:case 0x1f:t=a&1;this.r[7]=a>>1|(o===0xf?t:c)<<7;break;
 case 0x22:{const k=this.word(),v=this.pair(2);this.bus.mem[k]=v;this.bus.mem[(k+1)&65535]=v>>8;return;}
 case 0x2a:{const k=this.word();this.setPair(2,this.bus.mem[k]|this.bus.mem[(k+1)&65535]<<8);return;}
 case 0x32:this.bus.mem[this.word()]=a;return;case 0x3a:this.r[7]=this.bus.mem[this.word()];return;
 case 0x27:{const lo=(a&15)>9||this.flags&A?6:0,hi=a>0x99||c?0x60:0,n=a+lo+hi;this.r[7]=n;this.flags=this.szp(n)|((a&15)+lo>15?A:0)|(hi?C:0);return;}
 case 0x2f:this.r[7]=a^255;return;case 0x37:t=1;break;case 0x3f:t=c^1;break;
 case 0xc3:case 0xcb:this.pc=this.word();return;case 0xc9:case 0xd9:this.pc=this.pop();return;
 case 0xcd:case 0xdd:case 0xed:case 0xfd:{const k=this.word();this.push(this.pc);this.pc=k;return;}
 case 0xd3:{const k=this.f();if(this.bus.outPort)this.bus.outPort(k,a);else{if(k===0)this.bus.onOutput(a);if(k===2)this.bus.halted=true;}return;}
 case 0xdb:{const k=this.f();this.r[7]=this.bus.inPort?this.bus.inPort(k):k===1?Number(!!this.bus.rx.length):k===0?this.bus.rx.shift()??0:255;return;}
 case 0xe3:{const v=this.pop();this.push(this.pair(2));this.setPair(2,v);return;}
 case 0xe9:this.pc=this.pair(2);return;case 0xeb:{const v=this.pair(2);this.setPair(2,this.pair(1));this.setPair(1,v);return;}
 case 0xf3:this.inte=0;this.ei=0;return;case 0xfb:this.ei=2;return;case 0xf9:this.sp=this.pair(2);return;
 default:throw Error('Unsupported 8080 opcode '+hex(o,2));}
 this.flags=(this.flags&~C)|(t?C:0);}
 snapshot(){return {...this.base(),registers:[this.r[7],...this.r.slice(0,6),this.sp,this.flags,this.inte].map(v=>hex(v,4))};}
}
export function demo(){const p=[0x21,0,0,0x7e,0xb7,0xca,0,0,0xd3,0,0x23,0xc3,3,0];const wait=p.length;p.push(0xdb,1,0xb7,0xca,wait,0,0xdb,0,0xfe,113,0xca,0,0,0xd3,0,0xc3,wait,0);const halt=p.length;p.push(0xd3,2,0x76);p[1]=p.length;p[6]=wait;p[wait+11]=halt;return withText(Uint8Array.from(p),'WPU Intel 8080 monitor\nActual instructions; type to echo, q to halt.\n> ');}

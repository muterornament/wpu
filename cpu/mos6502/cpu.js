import {Core,UART8,hex,withText} from '../native/bus.js';
export const config={id:'mos6502',title:'MOS 6502',subtitle:'8-bit NMOS instruction subset · 64 KiB',origin:0x8000,size:65536,uart:UART8,alignment:1,registers:['A','X','Y','SP','P']};
const C=1,Z=2,I=4,D=8,B=16,U=32,V=64,N=128;
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,Number(pc));this.a=0;this.x=0;this.y=0;this.s=0xfd;this.p=I|U;}
 read(a){return this.bus.read(a&65535);} write(a,v){this.bus.write(a&65535,v&255);} f(){const v=this.read(this.pc);this.pc=(this.pc+1)&65535;return v;} w(){const l=this.f();return l|this.f()<<8;} zp(a){return this.read(a&255)|this.read((a+1)&255)<<8;}
 flag(m,v){this.p=v?this.p|m:this.p&~m;} nz(v){v&=255;this.flag(Z,!v);this.flag(N,v&128);return v;}
 push(v){this.write(0x100+this.s,v);this.s=(this.s-1)&255;} pop(){this.s=(this.s+1)&255;return this.read(0x100+this.s);}
 cmp(a,v){this.flag(C,a>=v);this.nz(a-v);}
 adc(v,sub=false){if(this.p&D)throw Error('Decimal arithmetic not supported');const a=this.a,b=sub?v^255:v,r=a+b+(this.p&C);this.flag(C,r>255);this.flag(V,~(a^b)&(a^r)&128);this.a=this.nz(r);}
 execute(){const o=this.f();
 if((o&3)===1){const op=o>>5,m=o>>2&7;let addr,v;switch(m){case 0:addr=this.zp(this.f()+this.x);break;case 1:addr=this.f();break;case 2:if(op===4)throw Error('Invalid STA immediate');v=this.f();break;case 3:addr=this.w();break;case 4:addr=(this.zp(this.f())+this.y)&65535;break;case 5:addr=(this.f()+this.x)&255;break;case 6:addr=(this.w()+this.y)&65535;break;case 7:addr=(this.w()+this.x)&65535;break;}
 if(op===4){this.write(addr,this.a);return;}if(m!==2)v=this.read(addr);switch(op){case 0:this.a=this.nz(this.a|v);break;case 1:this.a=this.nz(this.a&v);break;case 2:this.a=this.nz(this.a^v);break;case 3:this.adc(v);break;case 5:this.a=this.nz(v);break;case 6:this.cmp(this.a,v);break;case 7:this.adc(v,true);break;}return;}
 if((o&31)===16){const d=(this.f()<<24)>>24;const mask=[N,V,C,Z][o>>6];if(Boolean(this.p&mask)===Boolean(o&32))this.pc=(this.pc+d)&65535;return;}
 switch(o){
 case 0x00:this.f();this.push(this.pc>>8);this.push(this.pc);this.push(this.p|B|U);this.flag(I,true);this.pc=this.read(0xfffe)|this.read(0xffff)<<8;return;
 case 0xea:return;case 0x4c:this.pc=this.w();return;case 0x6c:{const a=this.w();this.pc=this.read(a)|this.read((a&0xff00)|((a+1)&255))<<8;return;}case 0x20:{const a=this.w(),r=(this.pc-1)&65535;this.push(r>>8);this.push(r);this.pc=a;return;}case 0x60:this.pc=((this.pop()|this.pop()<<8)+1)&65535;return;case 0x40:this.p=(this.pop()&~B)|U;this.pc=this.pop()|this.pop()<<8;return;
 case 0x48:this.push(this.a);return;case 0x68:this.a=this.nz(this.pop());return;case 0x08:this.push(this.p|B|U);return;case 0x28:this.p=(this.pop()&~B)|U;return;
 case 0xaa:this.x=this.nz(this.a);return;case 0x8a:this.a=this.nz(this.x);return;case 0xa8:this.y=this.nz(this.a);return;case 0x98:this.a=this.nz(this.y);return;case 0xba:this.x=this.nz(this.s);return;case 0x9a:this.s=this.x;return;case 0xe8:this.x=this.nz(this.x+1);return;case 0xca:this.x=this.nz(this.x-1);return;case 0xc8:this.y=this.nz(this.y+1);return;case 0x88:this.y=this.nz(this.y-1);return;
 case 0x18:case 0x38:this.flag(C,o&32);return;case 0x58:case 0x78:this.flag(I,o&32);return;case 0xb8:this.flag(V,false);return;case 0xd8:case 0xf8:this.flag(D,o&32);return;
 case 0xa0:case 0xa4:case 0xac:case 0xb4:case 0xbc:this.y=this.nz(o===0xa0?this.f():this.read(o===0xa4?this.f():o===0xac?this.w():o===0xb4?(this.f()+this.x)&255:this.w()+this.x));return;
 case 0x84:case 0x8c:case 0x94:this.write(o===0x84?this.f():o===0x8c?this.w():(this.f()+this.x)&255,this.y);return;
 case 0xc0:case 0xc4:case 0xcc:this.cmp(this.y,o===0xc0?this.f():this.read(o===0xc4?this.f():this.w()));return;
 case 0xe0:case 0xe4:case 0xec:this.cmp(this.x,o===0xe0?this.f():this.read(o===0xe4?this.f():this.w()));return;
 case 0x24:case 0x2c:{const v=this.read(o===0x24?this.f():this.w());this.flag(Z,!(v&this.a));this.flag(N,v&128);this.flag(V,v&64);return;}
 }
 if((o&3)===2){const op=o>>5,m=o>>2&7;let addr,v;if(m===0&&op===5){this.x=this.nz(this.f());return;}if(m===2&&op<4)v=this.a;else if(m===1)addr=this.f();else if(m===3)addr=this.w();else if(m===5)addr=(this.f()+(op===4||op===5?this.y:this.x))&255;else if(m===7&&op!==4)addr=(this.w()+(op===5?this.y:this.x))&65535;else throw Error('Unsupported 6502 opcode '+hex(o,2));
 if(op===4){this.write(addr,this.x);return;}if(m!==2)v=this.read(addr);if(op===5){this.x=this.nz(v);return;}const c=this.p&C;if(op===0||op===1){this.flag(C,v&128);v=(v<<1)|(op===1?c:0);}else if(op===2||op===3){this.flag(C,v&1);v=(v>>>1)|(op===3?c<<7:0);}else if(op===6)v--;else if(op===7)v++;v=this.nz(v);if(m===2)this.a=v;else this.write(addr,v);return;}
 throw Error('Unsupported 6502 opcode '+hex(o,2));}
 snapshot(){return {...this.base(),registers:[this.a,this.x,this.y,this.s,this.p].map(v=>hex(v,2))};}
}
export function demo(){const p=[0xa2,0,0xbd,0,0,0xf0,6,0x8d,1,255,0xe8,0xd0,0xf5,0xad,0,255,0xf0,0xfb,0xad,1,255,0xc9,113,0xf0,6,0x8d,1,255,0x4c,13,128,0x8d,2,255];p[3]=p.length;p[4]=128;return withText(Uint8Array.from(p),'WPU MOS 6502 monitor\nActual 6502 instructions; type to echo, q to halt.\n> ');}

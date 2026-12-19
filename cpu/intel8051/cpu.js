// MCS-51: separate code, internal RAM, SFRs and external data spaces.
import {Core,hex,withText} from '../native/bus.js';
export const config={id:'intel8051',title:'Intel 8051 / MCS-51',subtitle:'8-bit microcontroller · register banks · bit-addressing · Harvard spaces',origin:0,size:65536,uart:0x10000,alignment:1,board:'Code ROM in memory inspector; separate 128-byte internal RAM, SFRs and 64-KiB XRAM. SBUF (0x99) serial TX/RX, SCON bit 0 RX-ready, P1 (0x90) bit 0 halt.',spaces:['iram','sfr','xram'],registers:['A','B','DPTR','SP','PSW','P0','P1','P2','P3','SCON',...Array.from({length:8},(_,i)=>'R'+i)]};
const CY=128,AC=64,OV=4;const rel=v=>(v<<24)>>24;
export class CPU extends Core{
 constructor(bus,pc=0){super(bus,pc&65535);this.iram=new Uint8Array(128);this.sfr=new Uint8Array(128);this.xram=new Uint8Array(65536);this.sfr[1]=7;for(const a of [0x80,0x90,0xa0,0xb0])this.sfr[a-128]=255;}
 get a(){return this.sfr[0x60];}set a(v){this.sfr[0x60]=v;}
 get psw(){return this.sfr[0x50];}set psw(v){this.sfr[0x50]=v;}
 get dptr(){return this.sfr[3]<<8|this.sfr[2];}set dptr(v){this.sfr[2]=v;this.sfr[3]=v>>8;}
 f(){const v=this.bus.mem[this.pc];this.pc=(this.pc+1)&65535;return v;}
 word(){return this.f()<<8|this.f();}
 reg(i){return this.iram[((this.psw>>3)&3)*8+i];}
 setreg(i,v){this.iram[((this.psw>>3)&3)*8+i]=v;}
 rd(a){if(a<128)return this.iram[a];if(a===0x98)return (this.sfr[0x18]&~1)|Number(!!this.bus.rx.length);if(a===0x99)return this.bus.rx.shift()??0;return this.sfr[a-128];}
 wr(a,v){v&=255;if(a<128){this.iram[a]=v;return;}this.sfr[a-128]=v;if(a===0x99){this.bus.onOutput(v);this.sfr[0x18]|=2;}if(a===0x90&&!(v&1))this.bus.halted=true;}
 ind(i){const a=this.reg(i);if(a>=128)throw Error('Indirect address beyond classic 8051 internal RAM');return a;}
 bitaddr(b){return b<128?0x20+(b>>3):b&0xf8;}
 bit(b){return (this.rd(this.bitaddr(b))>>(b&7))&1;}
 setbit(b,v){const a=this.bitaddr(b),m=1<<(b&7);this.wr(a,v?this.rd(a)|m:this.rd(a)&~m);}
 push(v){const sp=++this.sfr[1];if(sp>=128||!sp)throw Error('8051 stack overflow');this.iram[sp]=v;}
 pop(){const sp=this.sfr[1];if(!sp||sp>=128)throw Error('Invalid 8051 stack address');this.sfr[1]--;return this.iram[sp];}
 call(k){this.push(this.pc);this.push(this.pc>>8);this.pc=k;}
 jump(d){this.pc=(this.pc+rel(d))&65535;}
 src(l){return l===4?this.f():l===5?this.rd(this.f()):l<8?this.iram[this.ind(l&1)]:this.reg(l&7);}
 alu(v,sub,carry){const a=this.a,k=carry&&this.psw&CY?1:0,n=sub?a-v-k:a+v+k,r=n&255;this.psw=(this.psw&~(CY|AC|OV))|((sub?n<0:n>255)?CY:0)|((sub?(a&15)<(v&15)+k:(a&15)+(v&15)+k>15)?AC:0)|((sub?(a^v)&(a^r):~(a^v)&(a^r))&128?OV:0);this.a=r;}
 parity(){let x=this.a;x^=x>>4;x^=x>>2;x^=x>>1;this.psw=(this.psw&~1)|(x&1);}
 execute(){this.decode();this.parity();}
 decode(){const o=this.f(),h=o>>4,l=o&15;let a,v,k,d;
 if((o&31)===1){const lo=this.f();this.pc=(this.pc&0xf800)|((o&0xe0)<<3)|lo;return;}
 if((o&31)===0x11){const lo=this.f();this.call((this.pc&0xf800)|((o&0xe0)<<3)|lo);return;}
 if(l>=4&&[2,3,4,5,6,9].includes(h)){v=this.src(l);if(h===2||h===3||h===9)this.alu(v,h===9,h!==2);else this.a=h===4?this.a|v:h===5?this.a&v:this.a^v;return;}
 if(h===0&&l>=4||h===1&&l>=4){const delta=h===0?1:-1;if(l===4)this.a+=delta;else if(l===5){a=this.f();this.wr(a,this.rd(a)+delta);}else if(l<8){a=this.ind(l&1);this.iram[a]+=delta;}else this.setreg(l&7,this.reg(l&7)+delta);return;}
 if(h===7&&l>=4){if(l===4)this.a=this.f();else if(l===5){a=this.f();this.wr(a,this.f());}else if(l<8)this.iram[this.ind(l&1)]=this.f();else this.setreg(l&7,this.f());return;}
 if(h===8&&l>=5){if(l===5){v=this.rd(this.f());this.wr(this.f(),v);}else if(l<8)this.wr(this.f(),this.iram[this.ind(l&1)]);else this.wr(this.f(),this.reg(l&7));return;}
 if(h===10&&l>=6){v=this.rd(this.f());if(l<8)this.iram[this.ind(l&1)]=v;else this.setreg(l&7,v);return;}
 if(h===14&&l>=5){this.a=l===5?this.rd(this.f()):l<8?this.iram[this.ind(l&1)]:this.reg(l&7);return;}
 if(h===15&&l>=5){if(l===5)this.wr(this.f(),this.a);else if(l<8)this.iram[this.ind(l&1)]=this.a;else this.setreg(l&7,this.a);return;}
 if(h===13&&l>=8){v=(this.reg(l&7)-1)&255;this.setreg(l&7,v);d=this.f();if(v)this.jump(d);return;}
 if(h===11&&l>=4){v=l===4?this.a:l===5?this.a:l<8?this.iram[this.ind(l&1)]:this.reg(l&7);k=l===5?this.rd(this.f()):this.f();d=this.f();this.psw=(this.psw&~CY)|(v<k?CY:0);if(v!==k)this.jump(d);return;}
 switch(o){case 0:return;case 2:this.pc=this.word();return;case 0x12:this.call(this.word());return;
 case 0x22:case 0x32:this.pc=this.pop()<<8|this.pop();return;case 0x80:this.jump(this.f());return;
 case 0x40:case 0x50:case 0x60:case 0x70:d=this.f();if(o===0x40?this.psw&CY:o===0x50?!(this.psw&CY):o===0x60?!this.a:!!this.a)this.jump(d);return;
 case 0x10:case 0x20:case 0x30:k=this.f();d=this.f();if(this.bit(k)===(o===0x30?0:1)){if(o===0x10)this.setbit(k,0);this.jump(d);}return;
 case 3:this.a=this.a>>1|this.a<<7;return;case 0x23:this.a=this.a<<1|this.a>>7;return;
 case 0x13:case 0x33:a=this.a;v=!!(this.psw&CY);this.a=o===0x13?a>>1|v<<7:a<<1|v;this.psw=(this.psw&~CY)|((o===0x13?a&1:a>>7)?CY:0);return;
 case 0x42:case 0x52:case 0x62:case 0x43:case 0x53:case 0x63:k=this.f();v=(o&1)?this.f():this.a;a=this.rd(k);this.wr(k,h===4?a|v:h===5?a&v:a^v);return;
 case 0x72:case 0x82:case 0xa0:case 0xb0:k=this.bit(this.f());if(o&0x80&&o!==0x82)k^=1;v=!!(this.psw&CY);this.psw=(this.psw&~CY)|((o===0x72||o===0xa0?v|k:v&k)?CY:0);return;
 case 0x73:this.pc=(this.a+this.dptr)&65535;return;
 case 0x83:this.a=this.bus.mem[(this.pc+this.a)&65535];return;case 0x93:this.a=this.bus.mem[(this.dptr+this.a)&65535];return;
 case 0x84:v=this.sfr[0x70];this.psw&=~(CY|OV);if(!v)this.psw|=OV;else{a=this.a;this.a=Math.floor(a/v);this.sfr[0x70]=a%v;}return;
 case 0xa4:v=this.a*this.sfr[0x70];this.a=v;this.sfr[0x70]=v>>8;this.psw=(this.psw&~(CY|OV))|(v>255?OV:0);return;
 case 0x90:this.dptr=this.word();return;case 0xa3:this.dptr=(this.dptr+1)&65535;return;
 case 0x92:this.setbit(this.f(),!!(this.psw&CY));return;case 0xa2:this.psw=(this.psw&~CY)|(this.bit(this.f())?CY:0);return;
 case 0xb2:k=this.f();this.setbit(k,!this.bit(k));return;case 0xc2:this.setbit(this.f(),0);return;case 0xd2:this.setbit(this.f(),1);return;
 case 0xb3:this.psw^=CY;return;case 0xc3:this.psw&=~CY;return;case 0xd3:this.psw|=CY;return;
 case 0xc0:this.push(this.rd(this.f()));return;case 0xd0:this.wr(this.f(),this.pop());return;
 case 0xd5:k=this.f();v=(this.rd(k)-1)&255;this.wr(k,v);d=this.f();if(v)this.jump(d);return;
 case 0xc4:this.a=this.a<<4|this.a>>4;return;case 0xe4:this.a=0;return;case 0xf4:this.a^=255;return;
 case 0xe0:this.a=this.xram[this.dptr];return;case 0xf0:this.xram[this.dptr]=this.a;return;
 case 0xe2:case 0xe3:this.a=this.xram[(this.sfr[0x20]<<8)|this.reg(o&1)];return;case 0xf2:case 0xf3:this.xram[(this.sfr[0x20]<<8)|this.reg(o&1)]=this.a;return;
 default:throw Error('Unsupported 8051 opcode '+hex(o,2));}}
 memoryRegions(){return {'iram':this.iram,'sfr':this.sfr,'xram':this.xram};}
 snapshot(){return {...this.base(),registers:[this.a,this.sfr[0x70],this.dptr,this.sfr[1],this.psw,this.sfr[0],this.sfr[0x10],this.sfr[0x20],this.sfr[0x30],this.sfr[0x18],...Array.from({length:8},(_,i)=>this.reg(i))].map(v=>hex(v,4))};}
}
export function demo(){const p=[0x90,0,0,0xe4,0x93,0x60,5,0xf5,0x99,0xa3,0x80,0xf7];const wait=p.length;p.push(0x30,0x98,0xfd,0xe5,0x99,0xb4,113,3,0xc2,0x90,0x00,0xf5,0x99,0x80,0xf1);p[2]=p.length;return withText(Uint8Array.from(p),'WPU Intel 8051 monitor\nActual instructions; type to echo, q to halt.\n> ');}

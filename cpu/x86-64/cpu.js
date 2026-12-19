// AMD64 / Intel 64 long-mode integer instructions. This starts directly in
// a flat 64-bit execution environment; it is not a bootable PC/chipset.
import {Core,UART32,hex,withText} from '../native/bus.js';
export const config={id:'x86-64',title:'AMD64 / Intel 64',subtitle:'x86-64 long-mode integer subset · REX · ModR/M · SIB',origin:0x1000,alignment:1,elf:{bits:64,machine:62},sample:{label:"Run compiled C example",url:"../x86-64/examples/arithmetic.elf"},registers:['RAX','RCX','RDX','RBX','RSP','RBP','RSI','RDI','R8','R9','R10','R11','R12','R13','R14','R15','RFLAGS']};
const CF=1,PF=4,AF=16,ZF=64,SF=128,OF=2048,U=v=>BigInt.asUintN(64,v),mask=(v,w)=>BigInt.asUintN(w*8,v),sign=(v,w)=>BigInt.asIntN(w*8,v);
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,BigInt(pc));this.r=new BigUint64Array(16);this.r[4]=BigInt(bus.mem.length-16);this.flags=2;this.rex=0;this.hasRex=false;}
 f(){const b=this.bus.read(this.pc);this.pc=U(this.pc+1n);return b;}
 imm(w){let v=0n;for(let i=0;i<w;i++)v|=BigInt(this.f())<<BigInt(i*8);return v;}
 reg(i,w){if(w===1&&!this.hasRex&&i>=4&&i<=7)return {get:()=>this.r[i-4]>>8n&255n,set:v=>{this.r[i-4]=(this.r[i-4]&~0xff00n)|(mask(v,1)<<8n);}};return {get:()=>mask(this.r[i],w),set:v=>{v=mask(v,w);this.r[i]=w>=4?v:U((this.r[i]&~((1n<<BigInt(w*8))-1n))|v);}};}
 modrm(w){const m=this.f(),mod=m>>6,raw=m&7,reg=(m>>3&7)|(this.rex&4?8:0),rm=raw|(this.rex&1?8:0);let operand;
 if(mod===3)operand=this.reg(rm,w);else{let base=0n,index=0n,disp=0n,rip=false;if(raw===4){const sib=this.f(),b=sib&7,i=sib>>3&7;if(i!==4||this.rex&2)index=this.r[i|(this.rex&2?8:0)]<<BigInt(sib>>6);if(mod===0&&b===5)disp=sign(this.imm(4),4);else base=this.r[b|(this.rex&1?8:0)];}else if(mod===0&&raw===5){rip=true;disp=sign(this.imm(4),4);}else base=this.r[rm];if(mod===1)disp+=sign(this.imm(1),1);if(mod===2)disp+=sign(this.imm(4),4);const addr=()=>U((rip?this.pc:base)+index+disp);operand={addr,get:()=>BigInt(this.bus.read(addr(),w)),set:v=>this.bus.write(addr(),v,w)};}
 return {rm:operand,reg:this.reg(reg,w),extension:m>>3&7,regIndex:reg};}
 flag(m,v){this.flags=v?this.flags|m:this.flags&~m;}
 nz(v,w){v=mask(v,w);let p=Number(v&255n);p^=p>>>4;p^=p>>>2;p^=p>>>1;this.flag(PF,!(p&1));this.flag(ZF,v===0n);this.flag(SF,sign(v,w)<0n);}
 alu(op,a,b,w){const bits=BigInt(w*8),lim=1n<<bits;let n,c=0n,sub=false;
 switch(op){case 0:n=a+b;break;case 1:n=a|b;break;case 2:c=this.flags&CF?1n:0n;n=a+b+c;break;case 3:c=this.flags&CF?1n:0n;sub=true;n=a-b-c;break;case 4:n=a&b;break;case 5:case 7:sub=true;n=a-b;break;case 6:n=a^b;break;}
 const r=mask(n,w);this.nz(r,w);if([1,4,6].includes(op)){this.flag(CF,false);this.flag(OF,false);this.flag(AF,false);}else{this.flag(CF,sub?n<0n:n>=lim);this.flag(AF,!!((a^b^r)&16n));this.flag(OF,!!((sub?(a^b):~(a^b))&(a^r)&(lim>>1n)));}return r;}
 cond(c){const o=!!(this.flags&OF),k=!!(this.flags&CF),z=!!(this.flags&ZF),s=!!(this.flags&SF),p=!!(this.flags&PF);return [o,!o,k,!k,z,!z,k||z,!k&&!z,s,!s,p,!p,s!==o,s===o,z||s!==o,!z&&s===o][c];}
 push(v,w=8){this.r[4]-=BigInt(w);this.bus.write(this.r[4],v,w);}pop(w=8){const v=BigInt(this.bus.read(this.r[4],w));this.r[4]+=BigInt(w);return v;}
 jump(off){this.pc=U(this.pc+off);}
 execute(){this.rex=0;this.hasRex=false;let pref16=false,o=this.f(),n=0;while(o===0x66||o>=0x40&&o<=0x4f){if(++n>=14)throw Error('Prefix length exceeded');if(o===0x66){pref16=true;this.rex=0;this.hasRex=false;}else{this.rex=o;this.hasRex=true;}o=this.f();}const w=this.rex&8?8:pref16?2:4,spw=pref16?2:8;let m,a,b,v,d,q;
 if(o>=0xb0&&o<=0xbf){const width=o<0xb8?1:w;this.reg((o&7)|(this.rex&1?8:0),width).set(this.imm(width));return;}
 if(o>=0x50&&o<=0x57){this.push(this.reg((o&7)|(this.rex&1?8:0),spw).get(),spw);return;}if(o>=0x58&&o<=0x5f){v=this.pop(spw);this.reg((o&7)|(this.rex&1?8:0),spw).set(v);return;}
 if(o>=0x90&&o<=0x97){const other=(o&7)|(this.rex&1?8:0);if(other){a=this.reg(0,w);b=this.reg(other,w);v=a.get();a.set(b.get());b.set(v);}return;}
 if(o>=0x70&&o<=0x7f){d=sign(this.imm(1),1);if(this.cond(o&15))this.jump(d);return;}
 if(o<=0x3d&&(o&7)<=5){const op=o>>3&7,k=o&7,width=k&1?w:1;if(k<4){m=this.modrm(width);a=k&2?m.reg:m.rm;b=k&2?m.rm:m.reg;v=this.alu(op,a.get(),b.get(),width);if(op!==7)a.set(v);}else{a=this.reg(0,width);v=this.alu(op,a.get(),mask(width===8?sign(this.imm(4),4):this.imm(width),width),width);if(op!==7)a.set(v);}return;}
 switch(o){case 0x90:return;case 0xf4:case 0xcc:this.halted=true;return;
 case 0x88:case 0x89:case 0x8a:case 0x8b:m=this.modrm(o&1?w:1);if(o&2)m.reg.set(m.rm.get());else m.rm.set(m.reg.get());return;
 case 0x86:case 0x87:m=this.modrm(o&1?w:1);v=m.rm.get();a=m.reg.get();m.rm.set(a);m.reg.set(v);return;
 case 0x8d:m=this.modrm(w);if(!m.rm.addr)throw Error('LEA requires memory operand');m.reg.set(m.rm.addr());return;
 case 0xc6:case 0xc7:{const width=o===0xc6?1:w;m=this.modrm(width);if(m.extension!==0)throw Error('Invalid MOV immediate');v=width===8?sign(this.imm(4),4):this.imm(width);m.rm.set(v);return;}
 case 0xa0:case 0xa1:case 0xa2:case 0xa3:{const width=o&1?w:1,addr=this.imm(8),reg=this.reg(0,width);if(o&2)this.bus.write(addr,reg.get(),width);else reg.set(BigInt(this.bus.read(addr,width)));return;}
 case 0x80:case 0x81:case 0x83:{const width=o===0x80?1:w;m=this.modrm(width);v=o===0x83?sign(this.imm(1),1):width===8?sign(this.imm(4),4):this.imm(width);v=this.alu(m.extension,m.rm.get(),mask(v,width),width);if(m.extension!==7)m.rm.set(v);return;}
 case 0x84:case 0x85:{const width=o&1?w:1;m=this.modrm(width);this.alu(4,m.rm.get(),m.reg.get(),width);return;}
 case 0xa8:case 0xa9:{const width=o&1?w:1;v=width===8?sign(this.imm(4),4):this.imm(width);this.alu(4,this.reg(0,width).get(),mask(v,width),width);return;}
 case 0x68:this.push(sign(this.imm(pref16?2:4),pref16?2:4),spw);return;case 0x6a:this.push(sign(this.imm(1),1),spw);return;
 case 0x9c:this.push(BigInt(this.flags),spw);return;case 0x9d:this.flags=Number(this.pop(spw)&0x8d5n)|2;return;
 case 0xe8:d=sign(this.imm(4),4);this.push(this.pc);this.jump(d);return;case 0xe9:this.jump(sign(this.imm(4),4));return;case 0xeb:this.jump(sign(this.imm(1),1));return;
 case 0xc3:this.pc=this.pop();return;case 0xc2:d=this.imm(2);this.pc=this.pop();this.r[4]+=d;return;case 0xc9:this.r[4]=this.r[5];this.r[5]=this.pop();return;
 case 0xfe:case 0xff:{const width=o===0xfe?1:w; m=this.modrm((o===0xff&&[2,4,6].includes((this.bus.read(this.pc)>>3)&7))?spw:width);if(m.extension<=1){const cf=this.flags&CF;v=this.alu(m.extension?5:0,m.rm.get(),1n,width);this.flag(CF,cf);m.rm.set(v);return;}if(o===0xff){if(m.extension===2){v=m.rm.get();this.push(this.pc);this.pc=v;return;}if(m.extension===4){this.pc=m.rm.get();return;}if(m.extension===6){this.push(m.rm.get(),spw);return;}}throw Error('Unsupported FF/FE group');}
 case 0x8f:m=this.modrm(spw);if(m.extension!==0)throw Error('Invalid POP group');m.rm.set(this.pop(spw));return;
 case 0x63:if(w!==8)throw Error('Only REX.W MOVSXD is supported');m=this.modrm(4);this.reg(m.regIndex,8).set(sign(m.rm.get(),4));return;
 case 0xc0:case 0xc1:case 0xd0:case 0xd1:case 0xd2:case 0xd3:{
 const width=o&1?w:1,bits=width*8;m=this.modrm(width);const count=Number(o<0xd0?this.imm(1):o<0xd2?1n:this.r[1]&255n)&(width===8?63:31);if(!count)return;a=m.rm.get();const sh=BigInt(count);if(m.extension===4||m.extension===6){v=mask(a<<sh,width);this.flag(CF,count<=bits&&!!(a>>(BigInt(bits)-sh)&1n));if(count===1)this.flag(OF,(sign(v,width)<0n)!==!!(this.flags&CF));}
 else if(m.extension===5||m.extension===7){v=mask((m.extension===7?sign(a,width):a)>>sh,width);this.flag(CF,count<=bits?!!(a>>(sh-1n)&1n):m.extension===7&&sign(a,width)<0n);if(count===1)this.flag(OF,m.extension===5&&sign(a,width)<0n);}
 else throw Error('Unsupported rotate group');this.nz(v,width);m.rm.set(v);return;}
 case 0xf6:case 0xf7:{const width=o&1?w:1,bits=BigInt(width*8);m=this.modrm(width);const ext=m.extension;if(ext===0){v=width===8?sign(this.imm(4),4):this.imm(width);this.alu(4,m.rm.get(),mask(v,width),width);return;}b=m.rm.get();if(ext===2){m.rm.set(~b);return;}if(ext===3){m.rm.set(this.alu(5,0n,b,width));return;}const low=this.reg(0,width),high=this.reg(2,width),lo=low.get(),hi=width===1?(this.r[0]>>8n)&255n:high.get(),signed=ext===5||ext===7;
 const storePair=(l,h)=>{if(width===1)this.reg(0,2).set((mask(h,1)<<8n)|mask(l,1));else{low.set(l);high.set(h);}};
 if(ext===4||ext===5){const prod=signed?sign(lo,width)*sign(b,width):lo*b;storePair(prod,prod>>bits);const carry=signed?prod!==sign(prod,width):prod>>bits!==0n;this.flag(CF,carry);this.flag(OF,carry);return;}
 if(ext===6||ext===7){if(!b)throw Error('x86 division by zero');const raw=hi<<bits|lo,dividend=signed?BigInt.asIntN(width*16,raw):raw,divisor=signed?sign(b,width):b,quot=dividend/divisor,rem=dividend%divisor;if(quot!==(signed?sign(quot,width):mask(quot,width)))throw Error('x86 division quotient overflow');storePair(quot,rem);return;}throw Error('Unsupported F6/F7 group');}
 case 0xf8:this.flag(CF,false);return;case 0xf9:this.flag(CF,true);return;
 case 0x0f:q=this.f();if(q>=0x80&&q<=0x8f){d=sign(this.imm(4),4);if(this.cond(q&15))this.jump(d);return;}if(q===0x1f){m=this.modrm(w);if(m.extension!==0)throw Error('Invalid multi-byte NOP');return;}if(q===0xb6||q===0xb7||q===0xbe||q===0xbf){const width=q&1?2:1;m=this.modrm(width);v=m.rm.get();this.reg(m.regIndex,w).set(q&8?sign(v,width):v);return;}if(q===0xaf){m=this.modrm(w);v=sign(m.reg.get(),w)*sign(m.rm.get(),w);m.reg.set(v);this.flag(CF,v!==sign(v,w));this.flag(OF,v!==sign(v,w));return;}if(q===0x05)throw Error('No syscall ABI in flat long mode');throw Error('Unsupported 0F opcode '+hex(q,2));
 default:throw Error('Unsupported x86-64 opcode '+hex(o,2));}}
 snapshot(){return {...this.base(),registers:[...this.r.map(v=>v)].map(v=>hex(v,16)).concat(hex(this.flags,8))};}
}
export function demo(){const p=[0x48,0xbb,0,0,0,0,0,0,0,0,0x48,0xbe,0,0,0,0,0,0,0,0,0x8a,0x06,0x84,0xc0,0x74,8,0x88,0x43,1,0x48,0xff,0xc6,0xeb,0xf2];const wait=p.length;p.push(0x8a,0x03,0x84,0xc0,0x74,0xfa,0x8a,0x43,1,0x3c,113,0x74,5,0x88,0x43,1,0xeb,0xee,0x88,0x43,2,0xf4);const image=Uint8Array.from(p),v=new DataView(image.buffer);v.setBigUint64(2,BigInt(UART32),true);v.setBigUint64(12,BigInt(config.origin+p.length),true);return withText(image,'WPU AMD64 / Intel 64 monitor\nActual instructions; type to echo, q to halt.\n> ');}

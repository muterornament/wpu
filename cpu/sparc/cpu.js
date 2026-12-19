// SPARC V8 user integer subset: g0, overlapping register windows, ICC,
// PC/nPC delayed control transfers, big-endian RAM.
import {Core,UART32,hex,align,words32,withText} from '../native/bus.js';
export const config={id:'sparc',title:'SPARC V8',subtitle:'32-bit RISC · register windows · delayed control transfers',origin:0x1000,alignment:4,littleEndian:false,elf:{bits:32,machine:2},registers:[...Array.from({length:8},(_,i)=>'G'+i),...Array.from({length:8},(_,i)=>'O'+i),...Array.from({length:8},(_,i)=>'L'+i),...Array.from({length:8},(_,i)=>'I'+i),'nPC','ICC','CWP','Y']};
const sx=(x,n)=>(x<<(32-n))>>(32-n),U=x=>x>>>0,N=8,Z=4,V=2,C=1;
export class CPU extends Core{
 constructor(bus,pc=config.origin){super(bus,pc>>>0);this.npc=(pc+4)>>>0;this.g=new Uint32Array(8);this.win=Array.from({length:8},()=>new Uint32Array(16));this.cwp=0;this.icc=0;this.y=0;this.set(14,bus.mem.length-16);}
 get(i){if(!i)return 0;if(i<8)return this.g[i];if(i<24)return this.win[this.cwp][i-8];return this.win[(this.cwp+1)&7][i-24];}
 set(i,v){if(!i)return;if(i<8)this.g[i]=v;else if(i<24)this.win[this.cwp][i-8]=v;else this.win[(this.cwp+1)&7][i-24]=v;}
 flags(v,overflow=false,carry=false){v=U(v);this.icc=(v>>>31?N:0)|(!v?Z:0)|(overflow?V:0)|(carry?C:0);}
 cond(c){const n=!!(this.icc&N),z=!!(this.icc&Z),v=!!(this.icc&V),k=!!(this.icc&C);return [false,z,z||n!==v,n!==v,k||z,k,n,v,true,!z,!z&&n===v,n===v,!k&&!z,!k,!n,!v][c];}
 execute(){const at=this.pc;align(at,4);const i=this.bus.read(at,4),op=i>>>30,rd=i>>>25&31,x=i>>>19&63,a=this.get(i>>>14&31),b=i&0x2000?U(sx(i&8191,13)):this.get(i&31);this.pc=this.npc;this.npc=U(this.npc+4);let v;
 if(op===1){this.set(15,at);this.npc=U(at+sx(i&0x3fffffff,30)*4);return;}
 if(op===0){const op2=i>>>22&7;if(op2===4){this.set(rd,(i&0x3fffff)<<10);return;}if(op2===2){const cond=i>>>25&15,take=this.cond(cond),annul=!!(i&0x20000000);if(take){const target=U(at+sx(i&0x3fffff,22)*4);if(annul&&cond===8){this.pc=target;this.npc=U(target+4);}else this.npc=target;}else if(annul){this.pc=this.npc;this.npc=U(this.npc+4);}return;}throw Error('Unsupported SPARC format 2');}
 if(op===3){const addr=U(a+b),m={0:4,1:1,2:2,4:4,5:1,6:2,9:1,10:2}[x];if(!m)throw Error('Unsupported SPARC load/store');align(addr,m);if(x>=4&&x<=6)this.bus.write(addr,this.get(rd),m);else{v=this.bus.read(addr,m);this.set(rd,x===9?sx(v,8):x===10?sx(v,16):v);}return;}
 if(x===0x38){this.set(rd,at);this.npc=U(a+b);return;}
 if(x===0x3c||x===0x3d){v=U(a+b);this.cwp=(this.cwp+(x===0x3c?7:1))&7;this.set(rd,v);return;}
 if(x===0x25||x===0x26||x===0x27){this.set(rd,x===0x25?a<<(b&31):x===0x26?a>>>(b&31):(a|0)>>(b&31));return;}
 if(x===0x28){this.set(rd,this.y);return;}if(x===0x30&&rd===0){this.y=U(a^b);return;}
 const low=x&15,cc=!!(x&16);if(x<0x20){let c=false,ov=false;switch(low){case 0:case 8:{const k=low===8&&this.icc&C?1:0;v=a+b+k;c=v>0xffffffff;ov=!!(~(a^b)&(a^v)&0x80000000);break;}case 4:case 12:{const k=low===12&&this.icc&C?1:0;v=a-b-k;c=v<0;ov=!!((a^b)&(a^v)&0x80000000);break;}case 1:v=a&b;break;case 2:v=a|b;break;case 3:v=a^b;break;case 5:v=a&~b;break;case 6:v=a|~b;break;case 7:v=~(a^b);break;case 10:case 11:{const p=low===10?BigInt(a)*BigInt(b):BigInt(a|0)*BigInt(b|0);v=Number(BigInt.asUintN(32,p));this.y=Number(BigInt.asUintN(32,p>>32n));break;}default:throw Error('Unsupported SPARC arithmetic');}this.set(rd,v);if(cc)this.flags(v,ov,c);return;}
 throw Error('Unsupported SPARC opcode '+hex(i));}
 snapshot(){return {...this.base(),registers:[...Array.from({length:32},(_,i)=>this.get(i)),this.npc,this.icc,this.cwp,this.y].map(v=>hex(v))};}
}
const fmt=(op,rd,k,rs,b,imm=true)=>(op<<30)|(rd<<25)|(k<<19)|(rs<<14)|(imm?0x2000:0)|(b&(imm?8191:31)),sethi=(rd,v)=>(rd<<25)|(4<<22)|(v>>>10),br=(cond,from,to)=>(cond<<25)|(2<<22)|((to-from)&0x3fffff),nop=0x01000000;
export function demo(){const p=[sethi(1,UART32),fmt(2,1,2,1,UART32&1023),0,0,fmt(3,3,1,2,0),fmt(2,0,0x14,3,0),br(1,6,12),nop,fmt(3,3,5,1,1),fmt(2,2,0,2,1),br(8,10,4),nop,fmt(3,3,1,1,0),fmt(2,0,0x14,3,0),br(1,14,12),nop,fmt(3,3,1,1,1),fmt(2,0,0x14,3,113),br(1,18,24),nop,fmt(3,3,5,1,1),br(8,21,12),nop,nop,fmt(3,3,5,1,2)];const address=config.origin+p.length*4;p[2]=sethi(2,address);p[3]=fmt(2,2,2,2,address&1023);return withText(words32(p,false),'WPU SPARC V8 monitor\nActual instructions; type to echo, q to halt.\n> ');}

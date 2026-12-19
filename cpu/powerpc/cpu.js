import {Core,hex,align,words32,withText,UART32} from '../native/bus.js';
const sx=x=>(x<<16)>>16,signed=(x,b)=>(x<<(32-b))>>(32-b);
export const config={id:'powerpc',title:'PowerPC 32-bit',subtitle:'Big-endian Power ISA integer subset · flat board',origin:0x1000,alignment:4,littleEndian:false,elf:{bits:32,machine:20},registers:[...Array.from({length:32},(_,i)=>'R'+i),'CR','LR','CTR']};
export class CPU extends Core{
  constructor(bus,pc=config.origin){super(bus,pc);this.r=new Uint32Array(32);this.r[1]=bus.mem.length-16;this.cr=0;this.lr=0;this.ctr=0;}
  compare(field,a,b){const shift=28-4*field,flag=a<b?8:a>b?4:2;this.cr=((this.cr&~(15<<shift))|(flag<<shift))>>>0;}
  condition(bo,bi){if(!(bo&4))this.ctr=(this.ctr-1)>>>0;return ((bo&4)!==0||((this.ctr!==0)!==!!(bo&2)))&&((bo&16)!==0||!!(this.cr&(1<<(31-bi)))===!!(bo&8));}
  execute(){
    const p=this.pc>>>0;align(p,4);const i=this.bus.read(p,4)>>>0,o=i>>>26,t=i>>>21&31,a=i>>>16&31,b=i>>>11&31,im=i&65535,s=sx(im),r=this.r,ra=a?r[a]:0;
    this.pc=(p+4)>>>0;
    const br=target=>{align(target,4);this.pc=target>>>0;};
    switch(o){
      case 14:r[t]=ra+s;break;case 15:r[t]=ra+(s<<16);break;
      case 24:r[a]=r[t]|im;break;case 25:r[a]=r[t]|(im<<16);break;case 26:r[a]=r[t]^im;break;case 27:r[a]=r[t]^(im<<16);break;case 28:r[a]=r[t]&im;this.compare(0,r[a]|0,0);break;case 29:r[a]=r[t]&(im<<16);this.compare(0,r[a]|0,0);break;
      case 10:case 11:if(i&(1<<21))throw Error('64-bit compare unsupported');this.compare(i>>>23&7,o===10?r[a]:r[a]|0,o===10?im:s);break;
      case 16:{const bo=t,bi=a;if(i&1)this.lr=p+4;if(this.condition(bo,bi))br((i&2?0:p)+signed(i&0xfffc,16));break;}
      case 18:if(i&1)this.lr=p+4;br((i&2?0:p)+signed(i&0x03fffffc,26));break;
      case 19:{const xo=i>>>1&1023;if(xo!==16&&xo!==528)throw Error('Unsupported XL opcode '+xo);const target=xo===16?this.lr:this.ctr;if(i&1)this.lr=(p+4)>>>0;if(this.condition(t,a))br(target&~3);break;}
      case 32:case 34:case 40:case 42:{const at=(ra+s)>>>0,w=o===32?4:o===34?1:2;align(at,w);const v=this.bus.read(at,w);r[t]=o===42?sx(v):v;break;}
      case 36:case 38:case 44:{const at=(ra+s)>>>0,w=o===36?4:o===38?1:2;align(at,w);this.bus.write(at,r[t],w);break;}
      case 21:{const sh=b,mb=i>>>6&31,me=i>>>1&31,rot=((r[t]<<sh)|(r[t]>>>(32-sh)))>>>0;let m=0;for(let k=mb;;k=(k+1)&31){m|=1<<(31-k);if(k===me)break;}r[a]=rot&m;if(i&1)this.compare(0,r[a]|0,0);break;}
      case 31:{const xo=i>>>1&1023;let rd=t;if(xo===266)r[t]=r[a]+r[b];else if(xo===40)r[t]=r[b]-r[a];else if(xo===444){r[a]=r[t]|r[b];rd=a;}else if(xo===28){r[a]=r[t]&r[b];rd=a;}else if(xo===316){r[a]=r[t]^r[b];rd=a;}else if(xo===339||xo===467){const spr=((i>>>16)&31)|(((i>>>11)&31)<<5);if(![8,9].includes(spr))throw Error('Unsupported SPR '+spr);if(xo===339)r[t]=spr===8?this.lr:this.ctr;else if(spr===8)this.lr=r[t];else this.ctr=r[t];return;}else throw Error('Unsupported X/XO opcode '+xo);if(i&1)this.compare(0,r[rd]|0,0);break;}
      default:throw Error('Unsupported PowerPC opcode '+o);
    }
  }
  snapshot(){return {...this.base(),registers:[...this.r,this.cr,this.lr,this.ctr].map(x=>hex(x))};}
}
export function demo(){
  const D=(o,t,a,im)=>((o<<26)|(t<<21)|(a<<16)|(im&65535))>>>0,C=(bo,bi,disp)=>((16<<26)|(bo<<21)|(bi<<16)|(disp&0xfffc))>>>0,B=disp=>((18<<26)|(disp&0x03fffffc))>>>0;
  // r3 UART, r4 message, r5 byte; branch on CR0 EQ, then poll keyboard.
  const p=[D(15,3,0,UART32>>>16),D(24,3,3,UART32&65535),0,
    D(34,5,4,0),D(11,0,5,0),C(12,2,16),D(38,5,3,1),D(14,4,4,1),B(-20),
    D(34,5,3,0),D(11,0,5,0),C(12,2,-8),D(34,5,3,1),D(11,0,5,113),C(12,2,12),D(38,5,3,1),B(-28),D(38,5,3,2)];
  p[2]=D(14,4,0,config.origin+p.length*4);
  return withText(words32(p,false),'WPU PowerPC monitor\nActual PowerPC instructions; type to echo, q to halt.\n> ');
}

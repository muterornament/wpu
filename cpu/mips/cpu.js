import {Core,hex,align,words32,withText,UART32} from '../native/bus.js';
const sx=x=>(x<<16)>>16;
export const config={id:'mips',title:'MIPS32',subtitle:'Classic MIPS32 integer subset · little endian · delay slots',origin:0x1000,alignment:4,elf:{bits:32,machine:8},registers:[...Array.from({length:32},(_,i)=>'R'+i),'HI','LO']};
export class CPU extends Core {
  constructor(bus,pc=config.origin){super(bus,pc);this.r=new Uint32Array(32);this.r[29]=bus.mem.length-16;this.hi=0;this.lo=0;this.pending=null;}
  jump(target,at){if(this.pending!==null)throw Error('Branch in delay slot');align(target,4);this.pending=target>>>0;}
  execute(){
    const p=this.pc>>>0;align(p,4);const ins=this.bus.read(p,4)>>>0,op=ins>>>26,rs=ins>>>21&31,rt=ins>>>16&31,rd=ins>>>11&31,sh=ins>>>6&31,fn=ins&63,imm=ins&65535,r=this.r,a=r[rs],b=r[rt],s=sx(imm);
    const old=this.pending;this.pc=(p+4)>>>0;
    const branch=target=>{if(old!==null)throw Error('Branch in delay slot');this.jump(target,p);};
    const write=(i,x)=>{if(i)r[i]=x;};
    const add=(x,y)=>{const z=(x|0)+(y|0);if(z>2147483647||z<-2147483648)throw Error('Signed integer overflow');return z;};
    const sub=(x,y)=>{const z=(x|0)-(y|0);if(z>2147483647||z<-2147483648)throw Error('Signed integer overflow');return z;};
    switch(op){
      case 0:switch(fn){
        case 0:write(rd,b<<sh);break;case 2:write(rd,b>>>sh);break;case 3:write(rd,(b|0)>>sh);break;case 4:write(rd,b<<(a&31));break;case 6:write(rd,b>>>(a&31));break;case 7:write(rd,(b|0)>>(a&31));break;
        case 8:branch(a);break;case 9:branch(a);write(rd,p+8);break;case 12:throw Error('No syscall ABI on this bare-metal board');case 13:this.halted=true;break;
        case 16:write(rd,this.hi);break;case 17:this.hi=a;break;case 18:write(rd,this.lo);break;case 19:this.lo=a;break;
        case 24:case 25:{const n=BigInt(fn===24?a|0:a)*BigInt(fn===24?b|0:b);this.lo=Number(BigInt.asUintN(32,n));this.hi=Number(BigInt.asUintN(32,n>>32n));break;}
        case 26:case 27:if(b){const x=fn===26?a|0:a,y=fn===26?b|0:b;this.lo=Math.trunc(x/y)>>>0;this.hi=(x%y)>>>0;}break;
        case 32:write(rd,add(a,b));break;case 33:write(rd,a+b);break;case 34:write(rd,sub(a,b));break;case 35:write(rd,a-b);break;case 36:write(rd,a&b);break;case 37:write(rd,a|b);break;case 38:write(rd,a^b);break;case 39:write(rd,~(a|b));break;case 42:write(rd,(a|0)<(b|0)?1:0);break;case 43:write(rd,a<b?1:0);break;default:throw Error('Unsupported SPECIAL '+fn.toString(16));
      }break;
      case 1:{if(rt!==0&&rt!==1)throw Error('Unsupported REGIMM');branch((rt===0?(a|0)<0:(a|0)>=0)?(p+4+s*4)>>>0:(p+8)>>>0);break;}
      case 2:case 3:branch(((p+4)&0xf0000000)|((ins&0x03ffffff)<<2));if(op===3)write(31,p+8);break;
      case 4:case 5:case 6:case 7:{const ok=op===4?a===b:op===5?a!==b:op===6?(a|0)<=0:(a|0)>0;branch(ok?(p+4+s*4)>>>0:(p+8)>>>0);break;}
      case 8:write(rt,add(a,s));break;case 9:write(rt,a+s);break;case 10:write(rt,(a|0)<s?1:0);break;case 11:write(rt,a<(s>>>0)?1:0);break;case 12:write(rt,a&imm);break;case 13:write(rt,a|imm);break;case 14:write(rt,a^imm);break;case 15:write(rt,imm<<16);break;
      case 32:case 33:case 35:case 36:case 37:{const addr=(a+s)>>>0,w=op===35?4:(op===33||op===37)?2:1;align(addr,w);let v=this.bus.read(addr,w);if(op===32)v=(v<<24)>>24;if(op===33)v=sx(v);write(rt,v);break;}
      case 40:case 41:case 43:{const addr=(a+s)>>>0,w=op===40?1:op===41?2:4;align(addr,w);this.bus.write(addr,b,w);break;}
      default:throw Error('Unsupported MIPS opcode '+op.toString(16));
    }
    if(old!==null){this.pc=old;this.pending=null;}r[0]=0;
  }
  snapshot(){return {...this.base(),registers:[...this.r,this.hi,this.lo].map(x=>hex(x))};}
}
export function demo(){
  const I=(o,s,t,i)=>((o<<26)|(s<<21)|(t<<16)|(i&65535))>>>0;
  // li t0,UART; li t1,string; lbu t2,0(t1); beq t2,zero,keyboard; nop;
  // sb t2,1(t0); addiu t1,t1,1; b print; nop. Then poll/echo/q halt.
  const p=[I(15,0,8,UART32>>>16),I(13,8,8,UART32&65535),0,
    I(36,9,10,0),I(4,10,0,5),0,I(40,8,10,1),I(9,9,9,1),I(4,0,0,-6),0,
    I(36,8,11,0),I(4,11,0,-2),0,I(36,8,10,1),I(9,0,12,113),I(4,10,12,4),0,I(40,8,10,1),I(4,0,0,-9),0,I(40,8,0,2)];
  p[2]=I(9,0,9,config.origin+p.length*4);
  return withText(words32(p),'WPU MIPS32 monitor\nActual MIPS instructions; type to echo, q to halt.\n> ');
}

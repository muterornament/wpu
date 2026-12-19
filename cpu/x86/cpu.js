// WPU 8086-compatible real-mode interpreter (documented instruction subset).
const CF=1,PF=4,AF=16,ZF=64,SF=128,IF=512,DF=1024,OF=2048;
const mask=w=>w===8?255:65535,sign=w=>w===8?128:32768;
const s8=x=>(x<<24)>>24,s16=x=>(x<<16)>>16;
const parity=x=>{x&=255;x^=x>>>4;return ((0x6996>>>(x&15))&1)===0;};
export const REG_NAMES=['AX','CX','DX','BX','SP','BP','SI','DI'];
export const SEG_NAMES=['ES','CS','SS','DS'];
export class X86Real {
  constructor({onOutput=()=>{},disk=null}={}){
    this.mem=new Uint8Array(1<<20);this.r=new Uint16Array(8);this.s=new Uint16Array(4);
    this.ip=0;this.flags=2;this.steps=0;this.halted=false;this.waiting=false;this.fault=null;this.rx=[];this.onOutput=onOutput;this.disk=disk;
  }
  addr(seg,off){return ((seg<<4)+(off&65535))&0xfffff;}
  read(seg,off,w){const lo=this.mem[this.addr(seg,off)];return w===8?lo:lo|(this.mem[this.addr(seg,off+1)]<<8);}
  write(seg,off,w,val){this.mem[this.addr(seg,off)]=val;if(w===16)this.mem[this.addr(seg,off+1)]=val>>>8;}
  fetch(){const b=this.read(this.s[1],this.ip,8);this.ip=(this.ip+1)&65535;return b;}
  fetch16(){const lo=this.fetch();return lo|(this.fetch()<<8);}
  get(index,w){if(w===16)return this.r[index];return index<4?this.r[index]&255:this.r[index-4]>>>8;}
  set(index,w,v){if(w===16)this.r[index]=v;else if(index<4)this.r[index]=(this.r[index]&0xff00)|(v&255);else this.r[index-4]=(this.r[index-4]&255)|((v&255)<<8);}
  flag(f,v){if(v)this.flags|=f;else this.flags&=~f;}
  push(v){this.r[4]-=2;this.write(this.s[2],this.r[4],16,v);}
  pop(){const v=this.read(this.s[2],this.r[4],16);this.r[4]+=2;return v;}
  setResult(v,w){v&=mask(w);this.flag(ZF,v===0);this.flag(SF,!!(v&sign(w)));this.flag(PF,parity(v));return v;}
  alu(kind,a,b,w){
    let result;const carry=this.flags&CF?1:0,m=mask(w),s=sign(w);
    if(kind===0||kind===2){const c=kind===2?carry:0;result=a+b+c;this.flag(CF,result>m);this.flag(AF,!!((a^b^result)&16));this.flag(OF,!!((~(a^b)&(a^result))&s));}
    else if(kind===3||kind===5||kind===7){const c=kind===3?carry:0;result=a-b-c;this.flag(CF,a<b+c);this.flag(AF,!!((a^b^result)&16));this.flag(OF,!!(((a^b)&(a^result))&s));}
    else{result=kind===1?a|b:kind===4?a&b:a^b;this.flag(CF,false);this.flag(OF,false);this.flag(AF,false);}
    return this.setResult(result,w);
  }
  modrm(w,override){
    const b=this.fetch(),mod=b>>>6,reg=(b>>>3)&7,rm=b&7;
    if(mod===3)return {reg,get:()=>this.get(rm,w),set:v=>this.set(rm,w,v)};
    let base=0,ss=false;const r=this.r;
    switch(rm){case 0:base=r[3]+r[6];break;case 1:base=r[3]+r[7];break;case 2:base=r[5]+r[6];ss=true;break;case 3:base=r[5]+r[7];ss=true;break;case 4:base=r[6];break;case 5:base=r[7];break;case 6:if(mod===0)base=this.fetch16();else{base=r[5];ss=true;}break;case 7:base=r[3];break;}
    if(mod===1)base+=s8(this.fetch());if(mod===2)base+=s16(this.fetch16());base&=65535;
    const seg=this.s[override??(ss?2:3)];
    return {reg,offset:base,get:()=>this.read(seg,base,w),set:v=>this.write(seg,base,w,v)};
  }
  condition(n){const f=this.flags,cf=!!(f&CF),zf=!!(f&ZF),sf=!!(f&SF),of=!!(f&OF),pf=!!(f&PF);const v=[of,cf,zf,cf||zf,sf,pf,sf!==of,zf||sf!==of][n>>>1];return n&1?!v:v;}
  input(text){for(const b of new TextEncoder().encode(text)){if(this.rx.length<65536)this.rx.push(b===10?13:b===127?8:b);}this.waiting=false;}
  boot(disk=this.disk){
    if(!(disk instanceof Uint8Array)||disk.length<512||disk.length%512||disk[510]!==0x55||disk[511]!==0xaa)throw Error('Expected a raw sector-aligned boot image with 55 AA signature');
    this.disk=disk;this.mem.fill(0);this.mem.set(disk.subarray(0,512),0x7c00);this.r.fill(0);this.s.fill(0);this.ip=0x7c00;this.r[4]=0x7c00;this.flags=2;this.steps=0;this.fault=null;this.halted=false;this.waiting=false;this.rx=[];
  }
  loadCOM(bytes){
    if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>0xff00)throw Error('Expected a .COM program up to 65280 bytes');
    this.mem.fill(0);this.r.fill(0);this.s.fill(0x1000);this.ip=0x100;this.r[4]=0xfffe;this.flags=2;this.mem.set(bytes,0x10100);this.mem[0x10000]=0xcd;this.mem[0x10001]=0x20;this.steps=0;this.halted=false;this.waiting=false;this.fault=null;this.rx=[];
  }
  bios(n,start){
    const ah=this.get(4,8),al=this.get(0,8);
    if(n===0x10){
      if(ah===0x0e){this.onOutput(al);return true;}
      if(ah===0){return true;} // video mode accepted, serial display only
      if(ah===0x0f){this.set(0,8,3);this.set(4,8,80);return true;}
    }
    if(n===0x16){
      if(ah===0||ah===0x10){
        if(!this.rx.length){this.ip=start;this.waiting=true;return false;}
        this.r[0]=this.rx.shift();return true;
      }
      if(ah===1||ah===0x11){this.flag(ZF,!this.rx.length);if(this.rx.length)this.r[0]=this.rx[0];return true;}
    }
    if(n===0x13){
      if(ah===0){this.set(4,8,0);this.flag(CF,false);return true;}
      if(ah===2){
        const sector=this.r[1]&63,cylinder=(this.r[1]>>>8)|((this.r[1]&0xc0)<<2),head=this.r[2]>>>8;
        const count=al,spt=this.disk?.length===737280?9:18,idx=((cylinder*2+head)*spt+sector-1)*512;
        const ok=this.disk&&head<2&&sector>=1&&sector<=spt&&count>0&&idx>=0&&idx+count*512<=this.disk.length&&this.r[3]+count*512<=65536;
        this.flag(CF,!ok);this.set(4,8,ok?0:4);
        if(ok)for(let i=0;i<count*512;i++)this.write(this.s[0],this.r[3]+i,8,this.disk[idx+i]);
        this.set(0,8,ok?count:0);return true;
      }
    }
    // Small hosted COM ABI only, not a full DOS implementation.
    if(n===0x20||(n===0x21&&ah===0x4c)){this.halted=true;return true;}
    if(n===0x21&&ah===2){this.onOutput(this.get(2,8));return true;}
    if(n===0x21&&ah===9){for(let i=0;i<65536;i++){const b=this.read(this.s[3],this.r[2]+i,8);if(b===36)return true;this.onOutput(b);}throw Error('Unterminated DOS string');}
    if(n===0x12){this.r[0]=640;return true;}
    // Other interrupt vectors are guest-managed.
    const ip=this.read(0,n*4,16),cs=this.read(0,n*4+2,16);
    if(!ip&&!cs)throw Error('Unimplemented BIOS/interrupt 0x'+n.toString(16)+' AH='+ah.toString(16));
    this.push(this.flags);this.push(this.s[1]);this.push(this.ip);this.flags&=~(IF|256);this.s[1]=cs;this.ip=ip;return true;
  }
  step(){
    if(this.halted||this.fault||this.waiting&&!this.rx.length)return false;
    const start=this.ip,cs=this.s[1];let op,seg,rep=0;
    try{
      for(let p=0;;p++){if(p>=15)throw Error('Too many instruction prefixes');op=this.fetch();if([0x26,0x2e,0x36,0x3e].includes(op)){seg=(op>>>3)&3;continue;}if(op===0xf2||op===0xf3){rep=op;continue;}break;}
      if(op>=0xb0&&op<=0xb7)this.set(op-0xb0,8,this.fetch());
      else if(op>=0xb8&&op<=0xbf)this.set(op-0xb8,16,this.fetch16());
      else if(op>=0x50&&op<=0x57)this.push(this.r[op&7]);
      else if(op>=0x58&&op<=0x5f)this.r[op&7]=this.pop();
      else if(op>=0x40&&op<=0x4f){const i=op&7,carry=this.flags&CF;this.r[i]=this.alu(op<0x48?0:5,this.r[i],1,16);this.flags=(this.flags&~CF)|carry;}
      else if(op>=0x70&&op<=0x7f){const rel=s8(this.fetch());if(this.condition(op&15))this.ip=(this.ip+rel)&65535;}
      else if(op>=0x90&&op<=0x97){const i=op&7,[a,b]=[this.r[0],this.r[i]];this.r[0]=b;this.r[i]=a;}
      else if(op<0x40&&(op&7)<=5){
        const kind=op>>>3,w=op&1?16:8;
        if((op&7)>=4){const a=this.get(0,w),b=w===8?this.fetch():this.fetch16(),v=this.alu(kind,a,b,w);if(kind!==7)this.set(0,w,v);}
        else{const m=this.modrm(w,seg),direction=op&2,a=direction?this.get(m.reg,w):m.get(),b=direction?m.get():this.get(m.reg,w),v=this.alu(kind,a,b,w);if(kind!==7){if(direction)this.set(m.reg,w,v);else m.set(v);}}
      }else if(op>=0x88&&op<=0x8b){const w=op&1?16:8,m=this.modrm(w,seg);if(op&2)this.set(m.reg,w,m.get());else m.set(this.get(m.reg,w));}
      else if(op===0x8c||op===0x8e){const m=this.modrm(16,seg);if(m.reg>3||(op===0x8e&&m.reg===1))throw Error('Invalid segment register');if(op===0x8c)m.set(this.s[m.reg]);else this.s[m.reg]=m.get();}
      else if(op===0x8d){const m=this.modrm(16,seg);if(m.offset===undefined)throw Error('LEA needs a memory operand');this.r[m.reg]=m.offset;}
      else if(op===0xc6||op===0xc7){const w=op&1?16:8,m=this.modrm(w,seg);if(m.reg)throw Error('Invalid MOV immediate');m.set(w===8?this.fetch():this.fetch16());}
      else if(op===0x80||op===0x81||op===0x83){const w=op===0x80?8:16,m=this.modrm(w,seg),b=op===0x81?this.fetch16():op===0x83?s8(this.fetch())&65535:this.fetch(),v=this.alu(m.reg,m.get(),b,w);if(m.reg!==7)m.set(v);}
      else if(op===0x84||op===0x85){const w=op&1?16:8,m=this.modrm(w,seg);this.alu(4,m.get(),this.get(m.reg,w),w);}
      else if(op===0xa8||op===0xa9){const w=op&1?16:8;this.alu(4,this.get(0,w),w===8?this.fetch():this.fetch16(),w);}
      else if(op>=0xa0&&op<=0xa3){const w=op&1?16:8,off=this.fetch16(),s=this.s[seg??3];if(op&2)this.write(s,off,w,this.get(0,w));else this.set(0,w,this.read(s,off,w));}
      else if([0xa4,0xa5,0xaa,0xab,0xac,0xad,0xae,0xaf,0xa6,0xa7].includes(op)){
        const w=op&1?16:8,delta=(w/8)*(this.flags&DF?-1:1);
        if(!rep||this.r[1]){
          if(op===0xa4||op===0xa5){this.write(this.s[0],this.r[7],w,this.read(this.s[seg??3],this.r[6],w));this.r[6]+=delta;this.r[7]+=delta;}
          else if(op===0xaa||op===0xab){this.write(this.s[0],this.r[7],w,this.get(0,w));this.r[7]+=delta;}
          else if(op===0xac||op===0xad){this.set(0,w,this.read(this.s[seg??3],this.r[6],w));this.r[6]+=delta;}
          else{const a=op===0xae||op===0xaf?this.get(0,w):this.read(this.s[seg??3],this.r[6],w);this.alu(7,a,this.read(this.s[0],this.r[7],w),w);this.r[7]+=delta;if(op===0xa6||op===0xa7)this.r[6]+=delta;}
          if(rep){this.r[1]--;const compare=op===0xa6||op===0xa7||op===0xae||op===0xaf;if(this.r[1]&&(!compare||((rep===0xf3)===!!(this.flags&ZF))))this.ip=start;}
        }
      }else switch(op){
        case 0x06:case 0x0e:case 0x16:case 0x1e:this.push(this.s[(op>>>3)&3]);break;
        case 0x07:case 0x17:case 0x1f:this.s[(op>>>3)&3]=this.pop();break;
        case 0x9c:this.push(this.flags);break;case 0x9d:this.flags=this.pop()|2;break;
        case 0xf8:this.flag(CF,false);break;case 0xf9:this.flag(CF,true);break;case 0xf5:this.flag(CF,!(this.flags&CF));break;
        case 0xfa:this.flag(IF,false);break;case 0xfb:this.flag(IF,true);break;case 0xfc:this.flag(DF,false);break;case 0xfd:this.flag(DF,true);break;
        case 0xe8:{const rel=s16(this.fetch16());this.push(this.ip);this.ip=(this.ip+rel)&65535;break;}
        case 0xe9:{const rel=s16(this.fetch16());this.ip=(this.ip+rel)&65535;break;}
        case 0xeb:{const rel=s8(this.fetch());this.ip=(this.ip+rel)&65535;break;}
        case 0xea:{const off=this.fetch16(),s=this.fetch16();this.s[1]=s;this.ip=off;break;}
        case 0xc3:this.ip=this.pop();break;
        case 0xc2:{const n=this.fetch16();this.ip=this.pop();this.r[4]+=n;break;}
        case 0xcb:this.ip=this.pop();this.s[1]=this.pop();break;
        case 0xcf:this.ip=this.pop();this.s[1]=this.pop();this.flags=this.pop()|2;break;
        case 0xcd:if(!this.bios(this.fetch(),start))return false;break;
        case 0xcc:if(!this.bios(3,start))return false;break;
        case 0xe0:case 0xe1:case 0xe2:case 0xe3:{const rel=s8(this.fetch());if(op!==0xe3)this.r[1]--;if(op===0xe3?!this.r[1]:this.r[1]&&(op===0xe2||(op===0xe1)===!!(this.flags&ZF)))this.ip=(this.ip+rel)&65535;break;}
        case 0xf4:this.halted=true;break;
        case 0xe6:case 0xee:{const port=op===0xe6?this.fetch():this.r[2];if(port===0xe9||port===0x3f8)this.onOutput(this.get(0,8));else throw Error('Unsupported output port '+port.toString(16));break;}
        default:throw Error('Unsupported opcode 0x'+op.toString(16).padStart(2,'0'));
      }
      this.steps++;return !this.halted;
    }catch(e){this.fault=e.message+' at '+cs.toString(16)+':'+start.toString(16);return false;}
  }
  run(n=50000){for(let i=0;i<n&&!this.halted&&!this.fault;i++)if(!this.step())break;}
  snapshot(){return {pc:this.s[1].toString(16).padStart(4,'0')+':'+this.ip.toString(16).padStart(4,'0'),registers:[...this.r,...this.s,this.flags].map(v=>'0x'+v.toString(16).padStart(4,'0')),cycles:this.steps,waiting:this.waiting,halted:this.halted,fault:this.fault};}
}

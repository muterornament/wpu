// Shared flat RAM and small serial device for WPU's native development boards.
// This is a WPU-defined board, not a production CPU's actual SoC.
export const UART32=0x00fff000;
export const UART8=0xff00;
export const hex=(x,n=8)=>'0x'+(typeof x==='bigint'?BigInt.asUintN(n*4,x).toString(16):((Number(x)>>>0).toString(16))).padStart(n,'0');
export class Bus {
  constructor({size=2*1024*1024,littleEndian=true,uart=UART32,onOutput=()=>{}}={}){
    this.mem=new Uint8Array(size);this.view=new DataView(this.mem.buffer);this.le=littleEndian;this.uart=uart;this.rx=[];this.onOutput=onOutput;this.halted=false;
  }
  address(a){if(typeof a==='bigint'){if(a<0n||a>0xffffffffn)throw Error('Address outside address space');a=Number(a);}if(!Number.isSafeInteger(a)||a<0||a>0xffffffff)throw Error('Invalid physical address');return a;}
  read(address,width=1){
    const a=this.address(address);
    if(a===this.uart)return this.rx.length?1:0;
    if(a===this.uart+1)return this.rx.shift()??0;
    if(a+width>this.mem.length)throw Error('Read outside physical RAM at '+hex(a));
    switch(width){case 1:return this.view.getUint8(a);case 2:return this.view.getUint16(a,this.le);case 4:return this.view.getUint32(a,this.le);case 8:return this.view.getBigUint64(a,this.le);default:throw Error('Invalid access width');}
  }
  write(address,value,width=1){
    const a=this.address(address);
    if(a===this.uart+1){this.onOutput(Number(typeof value==="bigint"?value&255n:value)&255);return;}
    if(a===this.uart+2){this.halted=true;return;}
    if(a+width>this.mem.length)throw Error('Write outside physical RAM at '+hex(a));
    if(typeof value==="bigint"&&width<8)value=Number(BigInt.asUintN(width*8,value));
    switch(width){case 1:this.view.setUint8(a,Number(value));break;case 2:this.view.setUint16(a,Number(value),this.le);break;case 4:this.view.setUint32(a,Number(value),this.le);break;case 8:this.view.setBigUint64(a,BigInt(value),this.le);break;default:throw Error('Invalid access width');}
  }
  input(text){for(const b of new TextEncoder().encode(String(text).slice(0,4096)))if(this.rx.length<65536)this.rx.push(b);}
  load(bytes,address){address=this.address(address);if(!(bytes instanceof Uint8Array)||address+bytes.length>this.mem.length)throw Error('Binary does not fit RAM');this.mem.set(bytes,address);}
}
export class Core {
  constructor(bus,pc){this.bus=bus;this.pc=pc;this.cycles=0;this.fault=null;this.halted=false;}
  step(){if(this.halted||this.bus.halted||this.fault)return false;const at=this.pc;try{this.execute();this.cycles++;}catch(e){this.fault=(e.message??String(e))+' at '+hex(at,typeof at==='bigint'?16:8);}return !this.halted&&!this.bus.halted&&!this.fault;}
  run(budget=50000){for(let i=0;i<budget;i++)if(!this.step())break;}
  base(){return {pc:hex(this.pc,typeof this.pc==='bigint'?16:8),cycles:this.cycles,halted:this.halted||this.bus.halted,fault:this.fault};}
}
export function words32(words,little=true){const b=new Uint8Array(words.length*4),v=new DataView(b.buffer);words.forEach((w,i)=>v.setUint32(i*4,w,little));return b;}
export function withText(code,text){const str=new TextEncoder().encode(text+'\0'),out=new Uint8Array(code.length+str.length);out.set(code);out.set(str,code.length);return out;}
export function align(address,n){if((typeof address==='bigint'?address%BigInt(n):address%n)!==(typeof address==='bigint'?0n:0))throw Error('Unaligned access');}

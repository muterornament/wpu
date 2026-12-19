// Multicomp09 virtual hardware: banked 512 KiB, ROM overlay, 6850 console,
// periodic maskable IRQ and SD-sector controller. 6809 instructions are
// executed by the MIT-licensed upstream 6809js interpreter.
import {createCPU6809} from './vendor/6809.js';
import {hex} from '../native/bus.js';
const BASE=0x28000,SECTOR=512;
export class Machine{
 constructor({rom,disk,onOutput=()=>{}}){if(rom.length!==8192||disk.length!==737280)throw Error('Expected multicomp09 8 KiB ROM and 720 KiB NitrOS-9 OS-9 disk');this.rom=rom.slice();this.disk=disk.slice();this.onOutput=onOutput;this.reset();}
 reset(){this.ram=new Uint8Array(512*1024);this.maps=new Uint8Array(16);this.mapper=0;this.romDisabled=false;this.fixedTop=false;this.rx=[];this.control=0;this.extraControl=new Uint8Array(3);this.timer=0;this.elapsed=0;this.lba=0;this.sdState=0;this.sdIndex=0;this.sector=new Uint8Array(SECTOR);this.overlay=new Map();this.reads=0;this.writes=0;this.instructions=0;this.fault=null;this.halted=false;this.cpu=createCPU6809();this.cpu.init((a,v)=>this.write(a&65535,v&255),a=>this.read(a&65535),()=>{});}
 input(text){for(const c of new TextEncoder().encode(String(text).replace(/\r?\n/g,'\r').replace(/\x7f/g,'\b')))if(this.rx.length<65536)this.rx.push(c);}
 physical(a){if(!(this.mapper&32)||this.fixedTop&&a>=0xfe00)return a;const entry=this.maps[(this.mapper&64?8:0)|(a>>>13)];return ((entry&127)<<13)|(a&8191);}
 read(a){if(a===0xffd0)return 2|Number(!!this.rx.length)|(this.aciaIRQ()?128:0);if(a===0xffd1)return this.rx.shift()??255;if(a>=0xffd2&&a<=0xffd7)return (a&1)?255:2|((this.extraControl[(a-0xffd2)>>1]&0x60)===0x20?128:0);if(a===0xffdd)return this.timer;if(a===0xffd8){if(this.sdState!==1)return 255;const b=this.sector[this.sdIndex++];if(this.sdIndex===512)this.sdState=0;return b;}if(a===0xffd9)return this.sdState===1?0xe0:this.sdState===2?0xa0:0x80;if(a>=0xffda&&a<=0xffdf)return 255;if(a>=0xe000&&!this.romDisabled)return this.rom[a-0xe000];return this.ram[this.physical(a)]??255;}
 write(a,v){if(a===0xffd0){if((v&3)===3){this.control=0;this.rx=[];}else this.control=v;return;}if(a===0xffd1){this.onOutput(v);return;}if(a>=0xffd2&&a<=0xffd7){if(!(a&1))this.extraControl[(a-0xffd2)>>1]=(v&3)===3?0:v;return;}
 if(a===0xffdd){this.timer=(this.timer&~2)|(v&2);if(v&128)this.timer&=127;return;}
 if(a===0xffd8){if(this.sdState===2){this.sector[this.sdIndex++]=v;if(this.sdIndex===512){this.overlay.set(this.lba,this.sector.slice());this.writes++;this.sdState=0;}}return;}
 if(a===0xffd9){if(this.sdState!==0)return;this.sdIndex=0;if(v===0){this.sector.fill(0);const index=(this.lba-BASE)*256;if(this.overlay.has(this.lba))this.sector.set(this.overlay.get(this.lba));else if(index>=0&&index+256<=this.disk.length)this.sector.set(this.disk.subarray(index,index+256));this.sdState=1;this.reads++;}else if(v===1){this.sector.fill(0);this.sdState=2;}return;}
 if(a>=0xffda&&a<=0xffdc){const shift=(a-0xffda)*8;this.lba=(this.lba&~(255<<shift))|((v&(shift===16?127:255))<<shift);return;}
 if(a===0xffde){if(!(v&16)){if(!(v&32))this.fixedTop=false;else if((this.mapper&0xa0)===0xa0&&!(v&128))this.fixedTop=true;this.romDisabled=!!(v&128)||((this.mapper&0xa0)===0xa0&&!!(v&32));this.mapper=v|(this.romDisabled?128:0);}return;}
 if(a===0xffdf){this.maps[this.mapper&15]=v;return;}if(a>=0xe000&&!this.romDisabled)return;if((this.mapper&32)&&!(this.fixedTop&&a>=0xfe00)&&(this.maps[(this.mapper&64?8:0)|(a>>>13)]&128))return;const p=this.physical(a);if(p<this.ram.length)this.ram[p]=v;}
 aciaIRQ(){return !!((this.control&128)&&this.rx.length)||((this.control&0x60)===0x20);}
 step(){if(this.fault)return;const before=this.cpu.T(),pc=this.cpu.status().pc;try{if(!((this.timer&128||(this.aciaIRQ()||this.extraControl.some(v=>(v&0x60)===0x20)))&&this.cpu.irq())){const n=this.cpu.step();if(n<=0)throw Error('Unsupported or zero-cycle opcode');this.instructions++;}const delta=this.cpu.T()-before;this.elapsed+=delta;while(this.elapsed>=20000){this.elapsed-=20000;if(this.timer&2)this.timer|=128;}}catch(e){this.fault=String(e)+' at '+hex(pc,4);}}
 run(n){for(let i=0;i<n&&!this.fault;i++)this.step();}
 peek(a){if(a>=0xe000&&!this.romDisabled)return this.rom[a-0xe000];return this.ram[this.physical(a)]??255;}
 snapshot(){const s=this.cpu.status();return {pc:hex(s.pc,4),cycles:this.instructions,clock:this.cpu.T(),halted:this.halted,fault:this.fault,registers:[s.a,s.b,s.x,s.y,s.u,s.sp,s.dp,s.flags,this.mapper,this.lba].map(v=>hex(v,4)),reads:this.reads,writes:this.writes};}
}

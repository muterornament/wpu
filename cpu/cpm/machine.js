// WPU 64-KiB 8080/Z80 board with z80pack-compatible 8-inch floppy ports.
// Real CP/M boot loader, CCP, BDOS and BIOS execute inside the CPU.
// Ports are a hardware interface, not hosted BDOS interception.
import {Bus} from '../native/bus.js';
import {CPU as I8080} from '../intel8080/cpu.js';
import {CPU as I8085} from '../intel8085/cpu.js';
import {CPU as Z180} from '../z180/cpu.js';
import {CPU as Z80} from '../z80/cpu.js';
export const DISK_SIZE=77*26*128, SYSTEM_SIZE=2*26*128;
const SKEW=[1,7,13,19,25,5,11,17,23,3,9,15,21,2,8,14,20,26,6,12,18,24,4,10,16,22];
const ascii=s=>new TextEncoder().encode(s);
export function blankDisk(system){if(system.length!==SYSTEM_SIZE)throw Error('Expected exactly 6656 bytes of CP/M system tracks');const disk=new Uint8Array(DISK_SIZE).fill(0xe5);disk.set(system);return disk;}
export function physicalRecord(record){const track=2+Math.floor(record/26),sec=SKEW[record%26];return (track*26+sec-1)*128;}
function setRecord(disk,record,bytes){disk.set(bytes,physicalRecord(record));}
// A fresh disk builder, not a host implementation of the guest filesystem.
export function makeDisk(system,files={}){
 const disk=blankDisk(system),directory=new Uint8Array(2048).fill(0xe5);let block=2,index=0;const names=new Set();
 for(const [name,content] of Object.entries(files)){
  const parts=name.toUpperCase().split('.'),[base,ext='']=parts;if(parts.length>2||!/^[A-Z0-9_]{1,8}$/.test(base)||!/^[A-Z0-9_]{0,3}$/.test(ext))throw Error('Unsupported CP/M filename '+name);const key=base+'.'+ext;if(names.has(key))throw Error('Duplicate CP/M filename '+name);names.add(key);
  const bytes=typeof content==='string'?ascii(content):new Uint8Array(content),records=Math.ceil(bytes.length/128),extents=Math.max(1,Math.ceil(records/128));
  for(let e=0;e<extents;e++){
   if(index>=64)throw Error('Directory full');const offset=index++*32,entry=directory.subarray(offset,offset+32);entry.fill(0);entry.set(ascii(base.padEnd(8)+ext.padEnd(3)),1);entry[12]=e&31;entry[14]=e>>5;const count=Math.min(128,records-e*128);entry[15]=count;
   for(let b=0;b<Math.ceil(count/8);b++){if(block>242)throw Error('Disk full');entry[16+b]=block;for(let r=0;r<8&&b*8+r<count;r++){const data=new Uint8Array(128).fill(0x1a),start=(e*128+b*8+r)*128;data.set(bytes.subarray(start,start+128));setRecord(disk,block*8+r,data);}block++;}
  }
 }
 for(let i=0;i<16;i++)setRecord(disk,i,directory.subarray(i*128,i*128+128));return disk;
}
export function helloProgram(){const code=[0x11,9,1,0x0e,9,0xcd,5,0,0xc9];return Uint8Array.from([...code,...ascii('Hello from a real CP/M COM program!\r\n$')]);}
export function countProgram(){// SUM 1..9 in B, repeated subtract 10 for decimal digits; console via guest BDOS CALL 5.
 const p=[0x11,0,0,0x0e,9,0xcd,5,0,0x06,0,0x16,1,0x78,0x82,0x47,0x14,0x7a,0xfe,10,0xc2,12,1,0x78,0x1e,0x30,0xfe,10,0xda,0,0,0xd6,10,0x1c,0xc3,25,1];const done=p.length;p[28]=done+0x100&255;p[29]=1;p.push(0xf5,0x0e,2,0xcd,5,0,0xf1,0xc6,0x30,0x5f,0x0e,2,0xcd,5,0,0x1e,13,0x0e,2,0xcd,5,0,0x1e,10,0x0e,2,0xcd,5,0,0xc9);p[1]=p.length;p[2]=1;return Uint8Array.from([...p,...ascii('Sum 1 through 9 = $')]);}
// Processor-specific binary: execute Z180 ED 4C MLT BC under genuine CP/M.
export function mul180Program(){
 const p=[0x11,0,0,0x0e,9,0xcd,5,0,0x01,7,6,0xed,0x4c,0x79,0x16,0x30];
 const loop=p.length;p.push(0xfe,10,0x38,0,0xd6,10,0x14,0x18,0);
 const done=p.length;p[loop+3]=(done-(loop+4))&255;p[loop+8]=(loop-(loop+9))&255;
 p.push(0xc6,0x30,0xf5,0x5a,0x0e,2,0xcd,5,0,0xf1,0x5f,0x0e,2,0xcd,5,0,0x1e,13,0x0e,2,0xcd,5,0,0x1e,10,0x0e,2,0xcd,5,0,0xc9);
 p[1]=p.length&255;p[2]=1;return Uint8Array.from([...p,...ascii('Z180 MLT 6 x 7 = $')]);
}
export function demoFiles(arch='8080'){const files={'README.TXT':'WPU real CP/M 2.2\r\nDIR lists the disk. TYPE README.TXT reads it. HELLO and COUNT execute guest COM code.\r\n','HELLO.COM':helloProgram(),'COUNT.COM':countProgram()};if(arch==='z180')files['MUL180.COM']=mul180Program();return files;}
export function demoDisk(system,arch='8080'){return makeDisk(system,demoFiles(arch));}
export class Machine{
 constructor({arch='8080',disk,disks=[],onOutput=()=>{}}){
  if(!['8080','8085','z80','z180'].includes(arch))throw Error('Unsupported CPU profile');
  if(!(disk instanceof Uint8Array)||disk.length!==DISK_SIZE)throw Error('Boot image must be 256256 bytes (77 tracks, 26 sectors of 128 bytes)');
  if(!Array.isArray(disks)||disks.length>3)throw Error('Expected up to three secondary disks');
  this.disks=[disk.slice(),...Array.from({length:3},(_,i)=>disks[i]==null?null:Machine.copyDisk(disks[i]))];this.arch=arch;this.onOutput=onOutput;this.reads=0;this.writes=0;this.reset();
 }
 static copyDisk(disk){if(!(disk instanceof Uint8Array)||disk.length!==DISK_SIZE)throw Error('Disk must be a 256256-byte raw 8-inch SSSD image');return disk.slice();}
 get disk(){return this.disks[0];}
 getDisk(drive=0){if(!Number.isInteger(drive)||drive<0||drive>3)throw Error('Invalid drive');const disk=this.disks[drive];if(!disk)throw Error('Drive is empty');return disk;}
 mount(drive,disk){if(!Number.isInteger(drive)||drive<1||drive>3)throw Error('Only secondary drives B:–D: can be mounted or ejected');this.disks[drive]=disk==null?null:Machine.copyDisk(disk);this.reset();}
 reset(){this.bus=new Bus({size:this.arch==='z180'?1024*1024:65536,uart:this.arch==='z180'?0x100000:0x10000,onOutput:this.onOutput});this.bus.mem.set(this.disk.subarray(0,128));this.drive=0;this.track=0;this.sector=1;this.dma=0x80;this.status=0;this.bus.inPort=p=>this.inPort(p);this.bus.outPort=(p,v)=>this.outPort(p,v);this.cpu=new (this.arch==='8080'?I8080:this.arch==='8085'?I8085:this.arch==='z180'?Z180:Z80)(this.bus,0,{mode:'raw'});}
 input(text){this.bus.input(String(text).replace(/\r?\n/g,'\r').replace(/\x7f/g,'\b'));}
 inPort(p){switch(p){case 0:return this.bus.rx.length?255:0;case 1:return this.bus.rx.shift()??0;case 2:return 255;case 4:return 26;case 6:return 2;case 10:return this.disks[this.drive]?255:0;case 14:return this.status;case 18:return this.disks[this.drive]?0:255;default:return 255;}}
 outPort(p,v){switch(p){case 1:this.onOutput(v);break;case 10:this.drive=v&15;break;case 11:this.track=v;break;case 12:this.sector=this.sector&0xff00|v;break;case 17:this.sector=this.sector&255|v<<8;break;case 15:this.dma=this.dma&0xff00|v;break;case 16:this.dma=this.dma&255|v<<8;break;case 13:this.status=this.transfer(v);break;}}
 transfer(cmd){const disk=this.disks[this.drive];if(!disk)return 1;if(this.track>=77)return 2;if(this.sector<1||this.sector>26)return 3;if(cmd!==0&&cmd!==1)return 7;const at=(this.track*26+this.sector-1)*128;for(let i=0;i<128;i++){const addr=(this.dma+i)&65535;if(cmd===0)this.bus.mem[addr]=disk[at+i];else disk[at+i]=this.bus.mem[addr];}if(cmd===0)this.reads++;else this.writes++;return 0;}
 run(n){this.cpu.run(n);}
 snapshot(){return {...this.cpu.snapshot(),reads:this.reads,writes:this.writes,track:this.track,sector:this.sector,drive:this.drive,mounted:this.disks.map(Boolean)};}
}

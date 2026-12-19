// Read-only CP/M 2.2 disk inspection for the WPU IBM 3740-style disk geometry.
// The guest BDOS, not this module, owns all live filesystem writes.
import {DISK_SIZE,physicalRecord} from './machine.js';

function record(disk,n){const a=physicalRecord(n);return disk.subarray(a,a+128);}
function namePart(bytes){const name=String.fromCharCode(...bytes.map(b=>b&0x7f)).trimEnd();
 // Reject path separators, control characters and invalid CP/M names.
 if(!/^[A-Z0-9!#$%&'()@^_`{}~+-]*$/.test(name))throw Error('Invalid CP/M directory filename');
 return name;
}
export function inspectDisk(disk){
 if(!(disk instanceof Uint8Array)||disk.length!==DISK_SIZE)throw Error('Expected a raw WPU 256256-byte disk');
 const entries=new Map(),allocated=new Set();
 for(let r=0;r<16;r++){
  const block=record(disk,r);
  for(let i=0;i<128;i+=32){
   const e=block.subarray(i,i+32),user=e[0];
   if(user===0xe5)continue;
   if(user>15)throw Error('Unsupported directory entry type '+user);
   const base=namePart(e.slice(1,9)),extension=namePart(e.slice(9,12));
   if(!base)throw Error('Empty CP/M filename');
   const name=base+(extension?'.'+extension:''),id=user+':'+name;
   const extent=(e[12]&31)|((e[14]&63)<<5),count=e[15];
   if(count>128)throw Error('Invalid record count for '+name);
   const blocks=Array.from(e.slice(16,32)),needed=Math.ceil(count/8);
   for(let b=0;b<blocks.length;b++){
    const index=blocks[b];
    if(b>=needed&&index===0)continue;
    if(index<2||index>242||allocated.has(index))throw Error('Invalid or shared allocation block for '+name);
    allocated.add(index);
   }
   let file=entries.get(id);
   if(!file){file={id,user,name,readOnly:Boolean(e[9]&128),system:Boolean(e[10]&128),extents:new Map()};entries.set(id,file);}
   if(file.extents.has(extent))throw Error('Duplicate extent for '+name);
   file.extents.set(extent,{count,blocks});
  }
 }
 const files=[];
 for(const f of entries.values()){
  const ordered=Array.from(f.extents.entries()).sort((a,b)=>a[0]-b[0]);
  let records=0;for(let i=0;i<ordered.length;i++){
   const [n,e]=ordered[i];
   if(n!==i||(i<ordered.length-1&&e.count!==128))throw Error('Non-contiguous extents for '+f.name);
   records+=e.count;
  }
  files.push({...f,extents:ordered.map(([,e])=>e),size:records*128});
 }
 return files.sort((a,b)=>a.user-b.user||a.name.localeCompare(b.name));
}
export function listFiles(disk){return inspectDisk(disk).map(({extents,...file})=>file);}
export function extractFile(disk,id){
 const file=inspectDisk(disk).find(f=>f.id===id);
 if(!file)throw Error('CP/M file not found');
 const bytes=new Uint8Array(file.size);let at=0;
 for(const {count,blocks} of file.extents)for(let r=0;r<count;r++){
  bytes.set(record(disk,blocks[Math.floor(r/8)]*8+(r%8)),at);at+=128;
 }
 return {name:file.name,user:file.user,bytes};
}

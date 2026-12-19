import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Machine,makeDisk,demoDisk,SYSTEM_SIZE,physicalRecord} from '../cpm/machine.js';
import {listFiles,extractFile} from '../cpm/filesystem.js';
const system=readFileSync(new URL('../cpm/assets/cpm22.bin',import.meta.url));
const blank=()=>makeDisk(new Uint8Array(SYSTEM_SIZE).fill(0xe5));
for(const arch of ['8080','8085','z80','z180'])test(arch+' CP/M uses secondary drives, writes a file and exports it',()=>{
 let out='';const machine=new Machine({arch,disk:demoDisk(system,arch),disks:[makeDisk(system,{'INPUT.TXT':'SECONDARY DATA\r\n'}),blank(),blank()],onOutput:b=>out+=String.fromCharCode(b)});
 const run=cmd=>{out='';machine.input(cmd+'\n');machine.run(200000);assert.equal(machine.snapshot().fault,null);return out;};
 machine.run(200000);assert.match(out,/A>$/);
 assert.match(run('DIR B:'),/INPUT\s+TXT/);
 assert.match(run('TYPE B:INPUT.TXT'),/SECONDARY DATA/);
 // SAVE writes the actual 256 bytes from the guest TPA (0x100).
 machine.bus.mem.fill(0x42,0x100,0x200);
 assert.match(run('SAVE 1 C:WORK.BIN'),/A>$/);
 assert.match(run('DIR C:'),/WORK\s+BIN/);
 assert.deepEqual(extractFile(machine.getDisk(2),'0:WORK.BIN').bytes,new Uint8Array(256).fill(0x42));
 assert.equal(listFiles(machine.getDisk(3)).length,0);
 assert.ok(!listFiles(machine.disk).some(f=>f.name==='WORK.BIN'));
 machine.mount(3,null);machine.run(200000);
 assert.match(run('DIR C:'),/WORK\s+BIN/);
 assert.equal(machine.snapshot().mounted[3],false);
 assert.throws(()=>machine.getDisk(3),/empty/);
});
test('disk extraction handles multi-extent files, binary bytes, record padding and empty files',()=>{
 const data=Uint8Array.from({length:20001},(_,i)=>i%251);
 const disk=makeDisk(system,{'LARGE.BIN':data,'EMPTY.TXT':new Uint8Array()});
 assert.deepEqual(listFiles(disk).map(f=>[f.name,f.size]),[['EMPTY.TXT',0],['LARGE.BIN',Math.ceil(data.length/128)*128]]);
 const bytes=extractFile(disk,'0:LARGE.BIN').bytes;
 assert.deepEqual(bytes.slice(0,data.length),data);
 assert.ok(bytes.slice(data.length).every(b=>b===0x1a));
 assert.equal(extractFile(disk,'0:EMPTY.TXT').bytes.length,0);
});
test('disk inspection rejects cross-linked allocation and malformed images',()=>{
 const disk=makeDisk(system,{'A.BIN':'A','B.BIN':'B'});
 const a=physicalRecord(0);disk[a+32+16]=disk[a+16];
 assert.throws(()=>listFiles(disk),/shared allocation/);
 assert.throws(()=>listFiles(new Uint8Array(512)),/raw WPU/);
});

test('browser worker mounts, lists, extracts and exports a live CP/M disk',{timeout:10000},async()=>{
 const {Worker}=await import('node:worker_threads');
 const source=`const {parentPort}=require('node:worker_threads');global.self=global;global.postMessage=(m,t)=>parentPort.postMessage(m,t);import(${JSON.stringify(new URL('../cpm/worker.js',import.meta.url).href)}).then(()=>{parentPort.on('message',data=>global.onmessage({data}));parentPort.postMessage({type:'ready'});});`;
 const worker=new Worker(source,{eval:true}),messages=[];worker.on('message',m=>messages.push(m));
 const wait=async p=>{for(let i=0;i<300;i++){const error=messages.find(m=>m.type==='error');if(error)throw Error(error.message);const m=messages.find(p);if(m)return m;await new Promise(r=>setTimeout(r,10));}throw Error('CP/M worker timeout');};
 try{
  await wait(m=>m.type==='ready');worker.postMessage({type:'boot',arch:'8080',system:new Uint8Array(system)});
  await wait(m=>m.type==='state');worker.postMessage({type:'mount',drive:1,disk:makeDisk(system,{'DATA.TXT':'WORKER DATA'})});
  await wait(m=>m.type==='state'&&m.mounted[1]);worker.postMessage({type:'list',drive:1});
  assert.deepEqual((await wait(m=>m.type==='files')).files.map(f=>f.name),['DATA.TXT']);
  worker.postMessage({type:'extract',drive:1,id:'0:DATA.TXT'});
  assert.equal(new TextDecoder().decode((await wait(m=>m.type==='file')).bytes.slice(0,11)),'WORKER DATA');
  worker.postMessage({type:'export',drive:1});const disk=await wait(m=>m.type==='disk');
  assert.equal(disk.drive,1);assert.equal(extractFile(disk.bytes,'0:DATA.TXT').bytes.length,128);
 }finally{await worker.terminate();}
});

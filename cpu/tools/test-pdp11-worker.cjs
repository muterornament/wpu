// Browser-classic-worker compatibility shim for Node: tests the actual worker
// entrypoint, module load order and message protocol without a browser.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../pdp11-system'),timers=new Set(),messages=[];
const ctx=vm.createContext({console:{log(){},warn:console.warn,error:console.error},Uint8Array,Uint16Array,Uint32Array,ArrayBuffer,DataView,
 setTimeout(fn,ms,...args){const id=setTimeout(()=>{timers.delete(id);fn(...args);},ms);timers.add(id);return id;},
 setInterval(fn,ms,...args){const id=setInterval(fn,ms,...args);timers.add(id);return id;},clearTimeout,clearInterval,
 postMessage(m){messages.push(m);}
});
ctx.self=ctx;ctx.importScripts=(...files)=>{for(const f of files)vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});};
vm.runInContext(fs.readFileSync(path.join(root,'worker.js'),'utf8'),ctx,{filename:'worker.js'});
const wait=async f=>{for(let i=0;i<500;i++){const result=f();if(result)return result;const fault=messages.find(m=>m.type==='error');if(fault)throw Error(fault.message);await new Promise(r=>setTimeout(r,20));}throw Error('Worker message timeout');};
const output=()=>messages.filter(m=>m.type==='output').map(m=>Buffer.from(m.bytes).toString('ascii')).join('');
const send=m=>ctx.onmessage({data:m});
(async()=>{try{
 const bytes=new Uint8Array(fs.readFileSync(path.join(root,'assets/media/rk0.dsk')));await send({type:'boot',model:70,diskName:'rk0.dsk',bytes});await wait(()=>output().includes('Boot>'));
 await send({type:'pause'});const first=await wait(()=>messages.findLast(m=>m.type==='state'&&m.paused));assert.equal(first.paused,true);
 await send({type:'step'});await new Promise(r=>setTimeout(r,150));const later=messages.findLast(m=>m.type==='state');assert.equal(later.paused,true);assert.equal(later.state,3);
 await send({type:'export'});const disk=await wait(()=>messages.find(m=>m.type==='disk'));assert.deepEqual(Buffer.from(disk.bytes),Buffer.from(bytes));
 await send({type:'run'});await wait(()=>messages.findLast(m=>m.type==='state'&&!m.paused));assert.ok(!messages.some(m=>m.type==='error'));console.log('PASS: classic worker boot/console, pause, one step, disk export and resume messages.');
 }finally{for(const t of timers){clearTimeout(t);clearInterval(t);}}})().catch(e=>{console.error(e);process.exitCode=1;});

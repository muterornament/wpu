import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as builtin from '../src/builtin.js';

test('worker boots monitor, sends UART messages, pauses, steps and inspects memory', {timeout:10000}, async()=>{
  const source=`
    const {parentPort}=require('node:worker_threads');
    globalThis.onmessage=null;
    globalThis.postMessage=(msg,transfer)=>parentPort.postMessage(msg,transfer);
    import(${JSON.stringify(new URL('../src/worker.js',import.meta.url).href)}).then(()=>{
      parentPort.on('message',data=>globalThis.onmessage({data}));
    });`;
  const w=new Worker(source,{eval:true});
  const messages=[];let out='';
  w.on('message',m=>{messages.push(m);if(m.type==='output')out+=Buffer.from(m.data).toString();});
  const wait=async(pred)=>{
    for(let i=0;i<400;i++){const value=pred();if(value)return value;await new Promise(r=>setTimeout(r,10));}
    throw Error('worker message timed out');
  };
  try{
    await wait(()=>out.includes('wpu>'));
    w.postMessage({type:'input',text:'run\n'});
    await wait(()=>out.includes('Program exited.'));
    assert.match(out,/6 x 7 = 42/);
    w.postMessage({type:'pause'});
    const paused=await wait(()=>messages.findLast(m=>m.type==='state'&&!m.running&&Number(m.retired)>100));
    const before=messages.length;w.postMessage({type:'step'});
    const step=await wait(()=>messages.slice(before).find(m=>m.type==='state'));
    assert.equal(BigInt(step.cycles),BigInt(paused.cycles)+1n);
    w.postMessage({type:'inspect',address:0x80000000});
    const mem=await wait(()=>messages.find(m=>m.type==='memory'));
    assert.equal(mem.bytes.length,64);
    const uploadAt=messages.length;
    w.postMessage({type:'app',name:'uploaded.elf',bytes:builtin.hello.buffer});
    await wait(()=>messages.slice(uploadAt).find(m=>m.type==='state'&&m.appName==='uploaded.elf'&&m.running));
    w.postMessage({type:'input',text:'halt\n'});
    await wait(()=>messages.slice(uploadAt).find(m=>m.type==='state'&&m.halted));
  }finally{await w.terminate();}
});
test('localhost HTTP server serves static assets and blocks missing paths',{timeout:10000},async()=>{
  const root=fileURLToPath(new URL('../',import.meta.url));
  const child=spawn(process.execPath,[join(root,'tools/server.mjs')],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});
  try{
    // Use a dynamically assigned port announced by the server.
    const port=await new Promise((resolve,reject)=>{
      child.once('error',reject);child.once('exit',()=>reject(Error('server exited')));
      child.stdout.on('data',data=>{const m=String(data).match(/127\.0\.0\.1:(\d+)/);if(m)resolve(Number(m[1]));});
    });
    const base='http://127.0.0.1:'+port;
    const page=await fetch(base);assert.equal(page.status,200);assert.match(await page.text(),/WPU CPU/);
    const worker=await fetch(base+'/src/worker.js',{method:'HEAD'});assert.match(worker.headers.get('content-type'),/javascript/);
    assert.equal((await fetch(base+'/not-found')).status,404);
    for(const page of ['/riscv/','/x86/','/arm/','/intel/','/amd/','/nvidia/','/openrisc/','/mips/','/arm64/','/powerpc/','/m68k/','/mos6502/','/z80/','/intel4004/','/pdp11/','/intel8080/','/intel8051/','/avr/','/sparc/','/sh2/','/rv64/','/x86-64/','/loongarch64/'])assert.equal((await fetch(base+page)).status,200);
    const wasm=await fetch(base+'/riscv/vendor/riscv_emu_rust_wasm_bg.wasm',{method:'HEAD'});assert.match(wasm.headers.get('content-type'),/application\/wasm/);
    assert.equal((await fetch(base+'/%2e%2e%2fREADME.md')).status,404);
  }finally{child.kill();}
});

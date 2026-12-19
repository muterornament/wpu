import test from 'node:test';
import assert from 'node:assert/strict';
import {Bus} from '../native/bus.js';
import {CPU,config} from '../w65c02/cpu.js';
const build=(...program)=>{const bus=new Bus(config);bus.load(Uint8Array.from(program),config.origin);return {cpu:new CPU(bus),bus};};
test('65C02 BCD addition and subtraction use adjusted NZ and correct carry',()=>{
 const {cpu}=build(0xf8,0x18,0xa9,0x99,0x69,1,0x38,0xe9,1,0xdb);
 cpu.run(4);assert.equal(cpu.a,0);assert.equal(cpu.p&0x83,3);
 cpu.run(2);assert.equal(cpu.a,0x99);assert.equal(cpu.p&0x83,0x80);
 cpu.step();assert.equal(cpu.halted,true);assert.equal(cpu.fault,null);
});
test('65C02 all valid BCD operands and carry values',()=>{
 const {cpu}=build();const bcd=n=>(Math.floor(n/10)<<4)|(n%10);
 for(const sub of [false,true])for(let a=0;a<100;a++)for(let b=0;b<100;b++)for(let c=0;c<2;c++){
  cpu.a=bcd(a);cpu.p=0x28|c;cpu.adc(bcd(b),sub);
  const r=sub?a-b-(1-c):a+b+c;
  assert.equal(cpu.a,bcd((r+100)%100));assert.equal(cpu.p&1,Number(sub?r>=0:r>=100));
 }
});
test('65C02 STZ, zero-page indirect wrap, RMB/SMB, BBR/BBS and BRA',()=>{
 const {cpu,bus}=build(0x64,0x10,0xa9,42,0x92,0xff,0xb2,0xff,0xb7,0x10,0x3f,0x10,2,0xbf,0x10,2,0xa9,0,0x37,0x10,0x80,2,0xa9,0,0xdb);
 bus.mem[0x10]=255;bus.mem[0xff]=0x00;bus.mem[0]=0x20;
 cpu.run(20);assert.equal(cpu.fault,null);assert.equal(cpu.halted,true);assert.equal(bus.mem[0x2000],42);assert.equal(bus.mem[0x10],0);assert.equal(cpu.a,42);
});
test('65C02 indirect JMP fixes NMOS page-wrap and JMP (abs,X)',()=>{
 const {cpu,bus}=build(0x6c,0xff,0x21);
 bus.mem[0x21ff]=0x34;bus.mem[0x2200]=0x12;bus.mem[0x2100]=0x56;
 bus.load(Uint8Array.of(0xa2,2,0x7c,0x00,0x30),0x1234);
 bus.mem[0x3002]=0x78;bus.mem[0x3003]=0x56;
 cpu.run(1);assert.equal(cpu.pc,0x1234);cpu.run(2);assert.equal(cpu.pc,0x5678);
});
test('65C02 WAI wakes on IRQ; NMI stacks state and RTI restores decimal flag',()=>{
 const {cpu,bus}=build(0xf8,0xcb,0x58,0xcb,0xdb);
 bus.mem[0xfffe]=0;bus.mem[0xffff]=0x90;bus.mem[0xfffa]=0x10;bus.mem[0xfffb]=0x90;
 bus.mem[0x9000]=0x40;bus.mem[0x9010]=0x40;
 cpu.run(2);assert.equal(cpu.waiting,true);assert.equal(cpu.irq(),false);assert.equal(cpu.waiting,false);
 cpu.run(2);assert.equal(cpu.waiting,true);assert.equal(cpu.irq(),true);assert.equal(cpu.pc,0x9000);assert.equal(cpu.p&8,0);
 cpu.run(1);assert.equal(cpu.p&8,8);assert.equal(cpu.pc,0x8004);
 assert.equal(cpu.nmi(),true);assert.equal(cpu.pc,0x9010);cpu.run(2);assert.equal(cpu.halted,true);
});
test('65C02 BIT immediate preserves NV; TSB/TRB and X/Y stack operations',()=>{
 const {cpu,bus}=build(0xa9,0x80,0x24,0x20,0x89,0x00,0x04,0x21,0x14,0x21,0xa2,42,0xda,0xa2,0,0xfa,0xa0,7,0x5a,0xa0,0,0x7a,0xdb);
 bus.mem[0x20]=0xc0;cpu.run(3);assert.equal(cpu.p&0xc2,0xc2);cpu.run(20);assert.equal(cpu.fault,null);assert.equal(bus.mem[0x21],0);assert.equal(cpu.x,42);assert.equal(cpu.y,7);
});
test('65C02 worker pauses on WAI, wakes with masked IRQ, then stops',{timeout:10000},async()=>{
 const {Worker}=await import('node:worker_threads');
 const source=`const {parentPort}=require('node:worker_threads');global.self=global;global.postMessage=m=>parentPort.postMessage(m);import(${JSON.stringify(new URL('../native/worker.js',import.meta.url).href)}).then(()=>{parentPort.on('message',data=>global.onmessage({data}));parentPort.postMessage({type:'ready'});});`;
 const worker=new Worker(source,{eval:true}),messages=[];worker.on('message',m=>messages.push(m));
 const wait=async p=>{for(let i=0;i<300;i++){const e=messages.find(m=>m.type==='error');if(e)throw Error(e.message);const m=messages.find(p);if(m)return m;await new Promise(r=>setTimeout(r,10));}throw Error('65C02 worker timeout');};
 try{
  await wait(m=>m.type==='ready');
  worker.postMessage({type:'boot',arch:'w65c02',mode:'raw',address:0x8000,image:Uint8Array.of(0xcb,0xdb).buffer});
  await wait(m=>m.type==='state'&&m.state.waiting&&!m.running);
  worker.postMessage({type:'irq'});
  await wait(m=>m.type==='state'&&m.state.cycles===1&&!m.state.waiting);
  worker.postMessage({type:'run'});await wait(m=>m.type==='state'&&m.state.halted);
 }finally{await worker.terminate();}
});

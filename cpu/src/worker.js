import { Machine, RAM_BASE } from './machine.js';
import { RV32 } from './rv32.js';
import { loadELF } from './elf.js';
import * as builtin from './builtin.js';
let machine,cpu, running=false, timer=null, output=[], selectedKernel=builtin.kernel, selectedApp=builtin.hello, kernelName='Monitor OS', appName='hello.elf', monitor=true;
const send=(type,props={})=>postMessage({type,...props});
const flush=()=>{
  if(output.length){const data=Uint8Array.from(output);output=[];postMessage({type:'output',data},[data.buffer]);}
};
function state(){flush();if(cpu)send('state',{...cpu.snapshot(),running,kernelName,appName,monitor,ramMiB:machine.ram.length/1048576});}
function pause(){running=false;if(timer!==null){clearTimeout(timer);timer=null;}}
function make(k,a,isMonitor,kn,an){
  const m=new Machine({onOutput:b=>output.push(b)});
  const entry=loadELF(m,k,isMonitor?{end:0x8003e000}:{});
  if(isMonitor && a)m.appEntry=loadELF(m,a,{start:0x80040000,end:0x800e0000});
  const c=new RV32(m,entry);
  c.reg[2]=RAM_BASE+m.ram.length-16;
  pause();machine=m;cpu=c;selectedKernel=k;selectedApp=a;monitor=isMonitor;kernelName=kn;appName=an;output=[];
  send('clear'); state();
}
let frame=0;
function loop(){
  timer=null;
  if(!running)return;
  cpu.run(50000);flush();
  if(cpu.fault||machine.stopped){pause();state();return;}
  if(++frame%10===0)state();
  timer=setTimeout(loop,0);
}
function start(){if(!running&&!cpu.fault&&!machine.stopped){running=true;frame=0;state();loop();}}
onmessage=({data:m})=>{
  try{
    switch(m.type){
      case 'boot':make(builtin.kernel,builtin.hello,true,'Monitor OS','hello.elf');start();break;
      case 'reset':make(selectedKernel,selectedApp,monitor,kernelName,appName);start();break;
      case 'run':start();break;
      case 'pause':pause();state();break;
      case 'step':pause();cpu.step();state();break;
      case 'input':machine.inject(String(m.text).slice(0,4096));break;
      case 'kernel':make(new Uint8Array(m.bytes),null,false,m.name,'None');start();break;
      case 'app':make(builtin.kernel,new Uint8Array(m.bytes),true,'Monitor OS',m.name);start();break;
      case 'inspect':{
        const addr=Number(m.address)>>>0, off=machine.offset(addr,64);
        if(off<0)throw Error('Memory range not in RAM');
        send('memory',{address:addr,bytes:Array.from(machine.ram.subarray(off,off+64))});break;
      }
      default:throw Error('Unknown worker message');
    }
  }catch(e){send('error',{message:e.message});state();}
};
make(builtin.kernel,builtin.hello,true,'Monitor OS','hello.elf');
start();

import {Machine,demoDisk} from './machine.js';
let machine,running=false,out=[];
function output(b){out.push(b);}
function flush(){if(out.length){const bytes=Uint8Array.from(out);out=[];postMessage({type:'output',bytes},[bytes.buffer]);}if(machine)postMessage({type:'state',running,...machine.snapshot()});}
self.onmessage=({data:m})=>{try{switch(m.type){
 case 'boot':running=false;out=[];machine=new Machine({arch:m.arch,disk:m.disk??demoDisk(m.system,m.arch),onOutput:output});running=true;break;
 case 'input':machine?.input(m.text);return;
 case 'reset':machine?.reset();out=[];running=true;break;
 case 'run':if(machine)running=true;break;
 case 'pause':running=false;break;
 case 'step':running=false;machine?.run(1);break;
 case 'export':if(machine){const bytes=machine.disk.slice();postMessage({type:'disk',bytes},[bytes.buffer]);}return;
 }flush();}catch(e){running=false;postMessage({type:'error',message:String(e)});}};
setInterval(()=>{if(!machine||!running)return;try{machine.run(30000);const s=machine.snapshot();if(s.halted||s.fault)running=false;flush();}catch(e){running=false;postMessage({type:'error',message:String(e)});}},25);

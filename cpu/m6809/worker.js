import {Machine} from './machine.js';
let machine,running=false,out=[];
const flush=()=>{if(out.length){const bytes=Uint8Array.from(out);out=[];postMessage({type:'output',bytes},[bytes.buffer]);}if(machine)postMessage({type:'state',running,...machine.snapshot()});};
self.onmessage=({data:m})=>{try{switch(m.type){case 'boot':running=false;out=[];machine=new Machine({rom:m.rom,disk:m.disk,onOutput:b=>out.push(b)});running=true;break;case 'input':machine?.input(m.text);return;case 'run':running=!!machine;break;case 'pause':running=false;break;case 'step':running=false;machine?.step();break;case 'reset':out=[];machine?.reset();running=!!machine;break;}flush();}catch(e){running=false;postMessage({type:'error',message:String(e)});}};
setInterval(()=>{if(machine&&running){machine.run(20000);if(machine.fault)running=false;flush();}},25);

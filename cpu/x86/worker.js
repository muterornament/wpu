import {X86Real} from './cpu.js';
import {bootDemo} from './boot.js';
let machine,running=false,timer=null,output=[],frame=0;
const send=(type,info={})=>postMessage({type,...info});
function flush(){if(output.length){const data=Uint8Array.from(output);output=[];postMessage({type:'output',data},[data.buffer]);}}
function state(){flush();if(machine)send('state',{...machine.snapshot(),running});}
function pause(){running=false;if(timer!==null){clearTimeout(timer);timer=null;}}
function start(){if(machine&&!running&&!machine.halted&&!machine.fault){running=true;state();loop();}}
function loop(){timer=null;if(!running)return;machine.run(50000);flush();if(machine.fault||machine.halted){pause();state();return;}if(++frame%8===0)state();timer=setTimeout(loop,machine.waiting?20:0);}
onmessage=({data:m})=>{
  try{
    if(m.type==='boot'){
      const next=new X86Real({onOutput:b=>output.push(b)});
      if(m.mode==='com')next.loadCOM(new Uint8Array(m.bytes));else next.boot(m.mode==='image'?new Uint8Array(m.bytes):bootDemo());
      pause();machine=next;output=[];send('clear');start();
    }else if(m.type==='run')start();
    else if(m.type==='pause'){pause();state();}
    else if(m.type==='step'){pause();machine?.step();state();}
    else if(m.type==='input')machine?.input(String(m.text).slice(0,4096));
    else if(m.type==='inspect'){
      const a=Number(m.address);if(!Number.isInteger(a)||a<0||a+64>1048576)throw Error('Address must be in 1 MiB RAM');
      send('memory',{address:a,bytes:Array.from(machine.mem.subarray(a,a+64))});
    }
  }catch(e){send('error',{message:e.message??String(e)});}
};

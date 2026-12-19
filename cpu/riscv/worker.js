import {initEngine,RiscvSystem} from './engine.js';
let machine=null,running=false,timer=null,frames=0;
function send(type,details={}){postMessage({type,...details});}
function flush(){const data=machine?.output();if(data?.length)postMessage({type:'output',data},[data.buffer]);}
function state(){if(machine)send('state',{...machine.snapshot(),running,halted:false});}
function pause(){running=false;if(timer!==null){clearTimeout(timer);timer=null;}}
function fail(e){pause();send('error',{message:e.message??String(e)});state();}
async function readAsset(path){const res=await fetch(new URL(path,import.meta.url));if(!res.ok)throw Error('Missing asset: '+path);return new Uint8Array(await res.arrayBuffer());}
function cycle(){
  timer=null;if(!running)return;
  try{machine.run(250000);flush();if(++frames%8===0)state();timer=setTimeout(cycle,0);}catch(e){fail(e);}
}
function start(){if(machine&&!running){running=true;state();cycle();}}
onmessage=async({data:m})=>{
  try{
    switch(m.type){
      case 'boot': {
        pause();if(machine)machine.close();machine=null;
        send('status',{message:'Loading RISC-V system…'});
        await initEngine();
        const [kernel,disk]=m.mode==='xv6'?await Promise.all([readAsset('./images/kernel'),readAsset('./images/fs.img')]):[new Uint8Array(m.kernel),m.disk?new Uint8Array(m.disk):null];
        machine=new RiscvSystem(kernel,disk,m.dtb?new Uint8Array(m.dtb):null);send('clear');start();break;
      }
      case 'run':start();break;
      case 'pause':pause();state();break;
      case 'step':if(machine){pause();machine.run(1);flush();state();}break;
      case 'input':if(machine)machine.input(String(m.text));break;
      case 'poweroff':pause();machine?.close();machine=null;send('status',{message:'Powered off'});break;
    }
  }catch(e){fail(e);}
};

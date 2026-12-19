import {$,makeTerminal,makeRegisterList,setStatus} from '../console-ui.js';
let worker, last={mode:'xv6'}, running=false,hasBooted=false;
const terminal=makeTerminal(text=>worker?.postMessage({type:'input',text}));
const updateRegs=makeRegisterList(Array.from({length:32},(_,i)=>'x'+i));
function controls(){for(const id of ['run','pause','step','poweroff'])$(id).disabled=!hasBooted||(id==='pause'&&!running)||(id==='run'&&running);}
function boot(config){
  worker?.terminate();last=config;running=false;hasBooted=false;controls();setStatus('Loading');$('error').textContent='';terminal.clear();
  const current=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});worker=current;
  current.onmessage=({data:m})=>{
    if(worker!==current)return;
    if(m.type==='output')terminal.write(m.data);
    else if(m.type==='clear')terminal.clear();
    else if(m.type==='state'){running=m.running;hasBooted=true;setStatus(running?'Running':'Paused',running?'':'paused');$('pc').textContent=m.pc;$('cycles').textContent=m.cycles.toLocaleString();updateRegs(m.registers);controls();}
    else if(m.type==='status')setStatus(m.message);
    else if(m.type==='error'){$('error').textContent=m.message;setStatus('Error','error');}
  };
  current.onerror=e=>{$('error').textContent=e.message;setStatus('Worker error','error');};
  current.postMessage({type:'boot',...config});
}
$('bootDefault').onclick=()=>boot({mode:'xv6'});
$('bootCustom').onclick=async()=>{
  try{
    const k=$('kernel').files[0],d=$('disk').files[0],t=$('dtb').files[0];
    if(!k)throw Error('Select a kernel or firmware ELF first');
    if(k.size>128*1048576||d?.size>256*1048576||t?.size>1048576)throw Error('Image exceeds 128 MiB kernel / 256 MiB disk / 1 MiB DTB limit');
    boot({mode:'custom',kernel:await k.arrayBuffer(),disk:d?await d.arrayBuffer():null,dtb:t?await t.arrayBuffer():null});
  }catch(e){$('error').textContent=e.message;setStatus('Error','error');}
};
for(const type of ['run','pause','step'])$(type).onclick=()=>worker?.postMessage({type});
$('reset').onclick=()=>boot(last);
$('poweroff').onclick=()=>{worker?.terminate();worker=null;hasBooted=false;running=false;controls();setStatus('Powered off','paused');};
controls();boot(last);

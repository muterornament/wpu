import {$,makeTerminal,makeRegisterList,setStatus} from '../console-ui.js';
let worker=null,last={mode:'demo'},ready=false,running=false,failed=false;
const term=makeTerminal(text=>worker?.postMessage({type:'input',text})),regs=makeRegisterList(Array.from({length:16},(_,i)=>'R'+i));
const controls=()=>{for(const id of ['run','pause','step'])$(id).disabled=!ready||(id==='run'&&running)||(id==='step'&&running)||(id==='pause'&&!running);$('poweroff').disabled=!worker;};
function boot(config){
  worker?.terminate();last=config;ready=running=failed=false;term.clear();$('error').textContent='';
  const current=new Worker(new URL('./worker.js',import.meta.url));worker=current;controls();setStatus('Loading');
  current.onmessage=({data:m})=>{
    if(worker!==current)return;
    if(m.type==='output')term.write(m.data);
    else if(m.type==='status')setStatus(m.message);
    else if(m.type==='booted'){ready=true;controls();}
    else if(m.type==='state'){ready=true;running=m.running;if(!failed)setStatus(running?'Running':'Paused',running?'':'paused');$('pc').textContent=m.pc;$('cycles').textContent=m.cycles.toLocaleString();regs(m.registers);controls();}
    else if(m.type==='error'){failed=true;$('error').textContent=m.message;setStatus('Error','error');}
  };
  current.onerror=e=>{failed=true;$('error').textContent=e.message;setStatus('Worker error','error');};
  current.postMessage({type:'boot',...config});
}
$('bootDefault').onclick=()=>boot({mode:'demo'});$('reset').onclick=()=>boot(last);
$('bootCustom').onclick=async()=>{try{
  const k=$('kernel').files[0],r=$('initrd').files[0],d=$('dtb').files[0];
  if(!k||!r||!d)throw Error('Select kernel, initramfs and DTB');
  if(k.size>0x7f8000||r.size>12*1048576||d.size>0x7f00)throw Error('Images exceed fixed ARMv7 RAM layout');
  boot({mode:'custom',kernel:await k.arrayBuffer(),initrd:await r.arrayBuffer(),dtb:await d.arrayBuffer()});
}catch(e){$('error').textContent=e.message;setStatus('Error','error');}};
for(const type of ['run','pause','step'])$(type).onclick=()=>worker?.postMessage({type});
$('poweroff').onclick=()=>{worker?.terminate();worker=null;ready=running=failed=false;controls();setStatus('Powered off','paused');};
controls();

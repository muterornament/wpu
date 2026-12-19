import {$,setStatus,makeTerminal,makeRegisterList} from '../console-ui.js';
import {REG_NAMES,SEG_NAMES} from './cpu.js';
const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
const send=(type,info={})=>worker.postMessage({type,...info});
let last={mode:'demo'};
const terminal=makeTerminal(text=>send('input',{text})),regs=makeRegisterList([...REG_NAMES,...SEG_NAMES,'FLAGS']);
function boot(config){last=config;$('error').textContent='';send('boot',config);}
worker.onmessage=({data:m})=>{
  if(m.type==='output')terminal.write(m.data);
  else if(m.type==='clear')terminal.clear();
  else if(m.type==='error'){$('error').textContent=m.message;setStatus('Error','error');}
  else if(m.type==='state'){
    setStatus(m.fault?'Faulted':m.halted?'Powered off':m.running?(m.waiting?'Waiting for input':'Running'):'Paused',m.fault?'error':m.running?'':'paused');
    $('pc').textContent=m.pc;$('cycles').textContent=m.cycles.toLocaleString();regs(m.registers);
    $('run').disabled=m.running||m.halted||!!m.fault;$('pause').disabled=!m.running;$('step').disabled=m.halted||!!m.fault;
    if(m.fault)$('error').textContent=m.fault+' — unsupported guest instruction or device.';
  }else if(m.type==='memory'){
    const rows=[];for(let i=0;i<m.bytes.length;i+=8)rows.push('0x'+(m.address+i).toString(16).padStart(5,'0')+'  '+m.bytes.slice(i,i+8).map(b=>b.toString(16).padStart(2,'0')).join(' '));$('memory').textContent=rows.join('\n');
  }
};
worker.onerror=e=>{$('error').textContent=e.message;setStatus('Worker error','error');};
for(const type of ['run','pause','step'])$(type).onclick=()=>send(type);
$('demo').onclick=()=>boot({mode:'demo'});$('reset').onclick=()=>boot(last);
for(const mode of ['image','com'])$(mode).onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  if(file.size>(mode==='com'?0xff00:16*1048576)){$('error').textContent='Image exceeds supported size';return;}
  boot({mode,bytes:await file.arrayBuffer()});
};
$('memoryForm').onsubmit=e=>{e.preventDefault();send('inspect',{address:Number($('address').value)});};
boot(last);

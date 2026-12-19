import {$,makeTerminal,makeRegisterList,setStatus} from '../console-ui.js';
import {architecture} from './registry.js';
import {hex} from './bus.js';
const arch=document.body.dataset.arch,{config}=await architecture(arch);
document.title='WPU · '+config.title;$('title').textContent=config.title;$('subtitle').textContent=config.subtitle;$('address').value=$('loadAddress').value=hex(config.origin);
$('ram').textContent=(config.size??2097152)/1024+' KiB';$('format').querySelector('[value=elf]').hidden=!config.elf;$('format').querySelector('[value=com]').hidden=!config.com;
$('board').textContent=arch==='z80'?'I/O ports: 0 data, 1 receive-ready, 2 halt. COM mode provides a limited hosted CP/M BDOS console ABI.':'Board UART: '+hex(config.uart??0x00fff000)+' status, +1 data, +2 halt. Bare-metal code only; no full OS peripherals or MMU.';
const terminal=makeTerminal(text=>worker?.postMessage({type:'input',text})),registers=makeRegisterList(config.registers);
let worker,last={mode:'demo'};
function boot(bootConfig){last=bootConfig;worker?.terminate();terminal.clear();$('error').textContent='';setStatus('Booting');worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});worker.onmessage=({data:m})=>{if(m.type==='output')terminal.write(m.bytes);else if(m.type==='state'){const s=m.state;$('pc').textContent=s.pc;$('cycles').textContent=s.cycles;registers(s.registers);setStatus(s.fault?'Fault':s.halted?'Halted':m.running?'Running':'Paused',s.fault?'error':m.running?'running':'');if(s.fault)$('error').textContent=s.fault;}else if(m.type==='memory'){const lines=[];for(let i=0;i<m.bytes.length;i+=16)lines.push(hex(m.address+i)+': '+Array.from(m.bytes.slice(i,i+16),b=>b.toString(16).padStart(2,'0')).join(' '));$('memory').textContent=lines.join('\n');}else if(m.type==='error'){$('error').textContent=m.message;setStatus('Error','error');}};worker.onerror=e=>{$('error').textContent=e.message;setStatus('Worker error','error');};worker.postMessage({type:'boot',arch,...bootConfig});}
for(const id of ['run','pause','step'])$(id).onclick=()=>worker?.postMessage({type:id});
$('reset').onclick=()=>boot(last);$('demo').onclick=()=>boot({mode:'demo'});
$('load').onsubmit=async e=>{e.preventDefault();try{const file=$('image').files[0];if(!file)throw Error('Select a binary');if(file.size>(config.size??2097152))throw Error('Image is larger than RAM');boot({mode:$('format').value,address:Number($('loadAddress').value),image:await file.arrayBuffer()});}catch(err){$('error').textContent=err.message;}};
$('memoryForm').onsubmit=e=>{e.preventDefault();worker?.postMessage({type:'memory',address:Number($('address').value)});};boot(last);

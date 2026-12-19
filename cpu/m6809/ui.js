import {$,makeTerminal,makeRegisterList,setStatus} from '../console-ui.js';
const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'}),send=(type,extra={})=>worker.postMessage({type,...extra});
const terminal=makeTerminal(text=>send('input',{text})),update=makeRegisterList(['A','B','X','Y','U','S','DP','CC','MMU','LBA']);
function failure(e){$('error').textContent=String(e);setStatus('Error','error');}
function boot(rom,disk){$('error').textContent='';terminal.clear();send('boot',{rom,disk});}
async function installed(){try{const load=async name=>{const r=await fetch('./assets/'+name);if(!r.ok)throw Error('Missing '+name+'; run npm run setup:m6809');return new Uint8Array(await r.arrayBuffer());};boot(await load('6809M.bin'),await load('NOS9_mc09_basic09.dsk'));}catch(e){failure(e);}}
worker.onmessage=({data:m})=>{if(m.type==='error')failure(m.message);else if(m.type==='output')terminal.write(m.bytes);else if(m.type==='state'){for(const k of ['pc','cycles','clock','reads','writes'])$(k).textContent=typeof m[k]==='number'?m[k].toLocaleString():m[k];update(m.registers);setStatus(m.fault?'Fault':m.running?'Running':'Paused',m.fault?'error':m.running?'running':'');if(m.fault)$('error').textContent=m.fault;}};
for(const key of ['run','pause','step','reset'])$(key).onclick=()=>{if(key==='reset')terminal.clear();send(key);};
$('default').onclick=installed;$('bootForm').onsubmit=async e=>{e.preventDefault();try{boot(new Uint8Array(await $('rom').files[0].arrayBuffer()),new Uint8Array(await $('disk').files[0].arrayBuffer()));}catch(e){failure(e);}};installed();

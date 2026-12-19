import intelProfile from "../intel/profile.js";
import amdProfile from "../amd/profile.js";
const $=id=>document.getElementById(id);
const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
const cmd=(type,props={})=>worker.postMessage({type,...props});
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
const names=['zero','ra','sp','gp','tp','t0','t1','t2','s0','s1','a0','a1','a2','a3','a4','a5','a6','a7','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','t3','t4','t5','t6'];
let state=null, terminal='', decoder=new TextDecoder();
const regNodes=names.map((name,i)=>{
  const row=document.createElement('div');row.className='reg';
  const label=document.createElement('span');label.textContent='x'+i+' '+name;
  const val=document.createElement('span');val.textContent='—';row.append(label,val);$('registers').append(row);return {row,val};
});
function displayOutput(data){
  const string=decoder.decode(data,{stream:true});
  for(const ch of string){
    if(ch==='\b')terminal=terminal.slice(0,-1);
    else if(ch==='\r')continue;
    else if(ch==='\n'||ch==='\t'||ch.charCodeAt(0)>=32)terminal+=ch;
  }
  if(terminal.length>65536)terminal=terminal.slice(-65536);
  const t=$('terminal'), atBottom=t.scrollHeight-t.scrollTop-t.clientHeight<60;
  t.textContent=terminal;if(atBottom)t.scrollTop=t.scrollHeight;
}
function clear(){terminal='';decoder=new TextDecoder();$('terminal').textContent='';}
function displayState(s){
  const prev=state;state=s;
  $('machineName').textContent=s.kernelName;
  $('machineDetails').textContent='RV32IM · '+s.ramMiB+' MiB RAM · App: '+s.appName;
  const label=s.fault?'Faulted':s.halted?'Powered off':s.running?'Running':'Paused';
  $('status').textContent=label;$('status').className='status '+(s.fault?'error':s.running?'':'paused');
  $('pc').textContent=hex(s.pc);$('mode').textContent=s.privilege;
  $('cycles').textContent=BigInt(s.cycles).toLocaleString();$('retired').textContent=BigInt(s.retired).toLocaleString();
  s.registers.forEach((r,i)=>{regNodes[i].val.textContent=hex(r);regNodes[i].row.classList.toggle('changed',!!prev&&prev.registers[i]!==r);});
  $('run').disabled=s.running||s.halted||!!s.fault;$('pause').disabled=!s.running;$('step').disabled=s.halted||!!s.fault;
  if(s.fault)$('rvError').textContent=s.fault;
}
worker.onmessage=({data:m})=>{
  if(m.type==='output')displayOutput(m.data);
  else if(m.type==='clear'){clear();$('rvError').textContent='';$('memory').textContent='Enter a physical RAM address.';}
  else if(m.type==='state')displayState(m);
  else if(m.type==='error')$('rvError').textContent=m.message;
  else if(m.type==='memory'){
    const rows=[];for(let i=0;i<64;i+=8)rows.push(hex(m.address+i)+'  '+m.bytes.slice(i,i+8).map(x=>x.toString(16).padStart(2,'0')).join(' '));$('memory').textContent=rows.join('\n');
  }
};
worker.onerror=e=>{$('rvError').textContent='CPU worker failed: '+e.message;$('status').textContent='Worker error';};
for(const type of ['run','pause','step','reset'])$(type).onclick=()=>cmd(type);
$('builtIn').onclick=()=>cmd('boot');
$('clear').onclick=clear;
$('inputForm').onsubmit=e=>{e.preventDefault();cmd('input',{text:$('input').value+'\n'});$('input').value='';$('input').focus();};
$('terminal').addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const text=e.key==='Enter'?'\n':e.key==='Backspace'?'\b':e.key.length===1?e.key:null;
  if(text!==null){e.preventDefault();cmd('input',{text});}
});
$('memoryForm').onsubmit=e=>{e.preventDefault();const address=Number($('address').value.trim());if(!Number.isInteger(address)||address<0||address>0xffffffff){$('rvError').textContent='Enter a 32-bit physical address';return;}cmd('inspect',{address});};
for(const type of ['kernel','app'])$(type).onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  if(file.size>16*1024*1024){$('rvError').textContent='ELF exceeds 16 MiB';return;}
  try{const bytes=await file.arrayBuffer();worker.postMessage({type,bytes,name:file.name},[bytes]);}catch(err){$('rvError').textContent=err.message;}
};

// Optional, deliberately separate x86-compatible virtual PC backend.
let emulator=null, pcReady=false, booting=false, scriptPromise=null;
function setPCStatus(text,error=false){$('pcStatus').textContent=text;$('pcStatus').className='status '+(error?'error':'');}
function pcButtons(){for(const id of ['pcRun','pcPause','pcReset'])$(id).disabled=!pcReady||booting;$('pcStop').disabled=!emulator||booting;$('pcBoot').disabled=booting;$('pcDemo').disabled=booting;}
function loadV86(){
  if(globalThis.V86)return Promise.resolve();
  if(!scriptPromise)scriptPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='./pc-assets/libv86.js';
    script.onload=()=>globalThis.V86?resolve():reject(Error('libv86.js does not expose V86. Use the browser build.'));
    script.onerror=()=>{script.remove();reject(Error('Missing pc-assets/libv86.js. Follow the local asset setup instructions.'));};document.head.append(script);
  }).catch(e=>{scriptPromise=null;throw e;});
  return scriptPromise;
}
async function destroyPC(){
  const old=emulator;emulator=null;pcReady=false;pcButtons();
  if(old)await old.destroy();
  $('pcScreen').replaceChildren();
  const text=document.createElement('div');text.style.cssText='white-space:pre;font:14px monospace;line-height:14px';
  const canvas=document.createElement('canvas');canvas.style.display='none';$('pcScreen').append(text,canvas);
}
async function bootPC(demo=false){
  if(booting)return;
  const image=$('pcImage').files[0];
  if(!demo&&!image){$('pcError').textContent='Choose a bootable disk image first.';return;}
  if(!demo&&image.size>768*1024*1024){$('pcError').textContent='Image exceeds the 768 MiB local buffer limit.';return;}
  booting=true;pcButtons();$('pcError').textContent='';setPCStatus('Loading');
  try{
    await loadV86();
    for(const asset of ['v86.wasm','seabios.bin','vgabios.bin']){
      const response=await fetch('./pc-assets/'+asset,{method:'HEAD'});if(!response.ok)throw Error('Missing pc-assets/'+asset);
    }
    const device=demo?'fda':$('pcDevice').value;
    let bytes;
    if(demo){const response=await fetch('./pc-assets/freedos722.img');if(!response.ok)throw Error('Run npm run setup:pc-demo to install the demonstration disk');bytes=await response.arrayBuffer();if(bytes.byteLength!==737280)throw Error('Invalid FreeDOS demonstration disk size');}
    else bytes=await image.arrayBuffer();
    await destroyPC();
    emulator=new globalThis.V86({wasm_path:'./pc-assets/v86.wasm',bios:{url:'./pc-assets/seabios.bin'},vga_bios:{url:'./pc-assets/vgabios.bin'},memory_size:Number($('pcRam').value)*1048576,vga_memory_size:8*1048576,boot_order:{cdrom:0x213,hda:0x132,fda:0x231}[device],screen_container:$('pcScreen'),[device]:{buffer:bytes},autostart:false});
    const current=emulator;
    emulator.add_listener('emulator-ready',async()=>{
      if(emulator!==current)return;
      pcReady=true;booting=false;pcButtons();setPCStatus('Ready');
      if(!$('pcPanel').hidden){try{await current.run();if(current===emulator)setPCStatus('Running');}catch(err){$('pcError').textContent=err.message;setPCStatus('Failed',true);}}
    });
    emulator.add_listener('download-error',e=>{if(current===emulator){$('pcError').textContent='v86 asset loading failed. Verify matching BIOS and WASM files.';booting=false;pcButtons();setPCStatus('Failed',true);}});
    // Allow recovery from asynchronous initialization failures.
    setTimeout(()=>{if(emulator===current&&!pcReady){booting=false;pcButtons();setPCStatus('Check assets',true);$('pcError').textContent='Initialization did not complete. Check the v86 asset versions and browser console.';}},30000);
  }catch(err){booting=false;pcButtons();$('pcError').textContent=err.message;setPCStatus('Failed',true);}
}
$('pcBoot').onclick=()=>bootPC(false);$('pcDemo').onclick=()=>bootPC(true);
$('pcRun').onclick=async()=>{try{await emulator.run();setPCStatus('Running');}catch(e){$('pcError').textContent=e.message;}};
$('pcPause').onclick=async()=>{try{await emulator.stop();setPCStatus('Paused');}catch(e){$('pcError').textContent=e.message;}};
$('pcReset').onclick=()=>{try{emulator.restart();}catch(e){$('pcError').textContent=e.message;}};
$('pcStop').onclick=async()=>{try{await destroyPC();booting=false;pcButtons();setPCStatus('Powered off');}catch(e){$('pcError').textContent=e.message;}};
function selectPC(isPC){
  $('pcPanel').hidden=!isPC;$('rvPanel').hidden=isPC;
  $('pcTab').classList.toggle('active',isPC);$('rvTab').classList.toggle('active',!isPC);
  $('pcTab').setAttribute('aria-pressed',String(isPC));$('rvTab').setAttribute('aria-pressed',String(!isPC));
  if(isPC)cmd('pause');else if(emulator&&pcReady)$('pcPause').click();
}
$('pcTab').onclick=()=>selectPC(true);$('rvTab').onclick=()=>selectPC(false);

const profiles={intel:intelProfile,amd:amdProfile};
function profileChanged(){
  const p=profiles[$('pcProfile').value]||intelProfile;
  $('pcTitle').textContent=p.title;
  $('pcRam').value=String(p.ramMiB);
}
$('pcProfile').onchange=profileChanged;
const selectedProfile=new URLSearchParams(location.search).get('profile');
if(Object.hasOwn(profiles,selectedProfile)){
  $('pcProfile').value=selectedProfile;profileChanged();selectPC(true);
}else profileChanged();

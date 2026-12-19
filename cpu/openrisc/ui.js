import {$,makeTerminal,setStatus} from '../console-ui.js';
let worker,running=false,pending=false,booted=false,last=null;
const send=(command,data)=>worker?.postMessage({command,data});
const terminal=makeTerminal(text=>send('tty0',Array.from(new TextEncoder().encode(text))));
function stop(){worker?.terminate();worker=null;running=false;pending=false;booted=false;setStatus('Off');}
function fail(message){stop();$('error').textContent=message;setStatus('Error','error');}
function resume(){if(!worker)return;running=true;if(pending){pending=false;send('execute',0);}setStatus(booted?'Running':'Booting','running');}
async function boot(opts){stop();last=opts;terminal.clear();$('error').textContent='';setStatus('Checking assets');let w;
 try{const r=await fetch('./assets/jor1k-worker-min.js',{method:'HEAD'});if(!r.ok)throw Error('Install OpenRISC assets with npm run setup:openrisc');worker=w=new Worker('./assets/jor1k-worker-min.js');running=true;setStatus('Booting','running');
 w.onmessage=({data:{command,data}})=>{if(worker!==w)return;switch(command){case 'WorkerReady':send('WorkingPath','sysroot/');send('Init',{memorysize:32,arch:'or1k',cpu:'asm',ncores:1});break;
 case 'InitDone':send('Reset');send('LoadAndStart',opts.guest==='custom'?opts.image:'sysroot/kernel/vmlinux.bin.bz2');if(opts.guest==='linux')send('LoadFilesystem',{path:'sysroot/',basefsURL:'sysroot/basefs-compile.json',earlyload:[],lazyloadimages:[]});break;
 case 'execute':booted=true;if(running){send('execute',0);setStatus('Running','running');}else pending=true;break;
 case 'tty0':terminal.write(Uint8Array.from(data));break;case 'Abort':fail('Guest halted or encountered an emulator error. Check the console and image.');break;case 'Debug':if(/error|fail|abort/i.test(String(data)))terminal.write('\n[jor1k] '+data+'\n');break;}};
 w.onerror=e=>{if(worker===w)fail(e.message||'OpenRISC worker failed to start');};
 }catch(e){fail(e.message);}}
$('boot').onclick=async()=>{try{const guest=$('guest').value,opts={guest};if(guest==='custom'){const f=$('image').files[0];if(!f||f.size>32*1024*1024)throw Error('Choose a kernel no larger than 32 MiB');opts.image=await f.arrayBuffer();}boot(opts);}catch(e){fail(e.message);}};
$('run').onclick=resume;$('pause').onclick=()=>{if(worker){running=false;setStatus('Paused');}};$('stop').onclick=stop;$('reset').onclick=()=>{if(last)boot(last);};

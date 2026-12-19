// Classic worker: the upstream interpreter uses classic-script globals.
var CPU_TYPE=70;
let started=false,mounted='',paused=false,savedState=0,stepRequested=false,out=[];
globalThis.WPUHost={write(unit,ch){if(unit===0)out.push(ch);},fault(message){postMessage({type:'error',message:String(message)});}};
function flush(){if(out.length){const bytes=Uint8Array.from(out);out=[];postMessage({type:'output',bytes},[bytes.buffer]);}if(started)postMessage({type:'state',paused,...wpuSnapshot()});}
function fail(e){if(started){CPU.runState=STATE_HALT;paused=true;}postMessage({type:'error',message:String(e?.message??e)});}
self.onerror=e=>{fail(e.error??e.message);};
self.onmessage=async({data:m})=>{try{
 switch(m.type){
  case 'boot':{
   if(started)throw Error('Start a new worker for a cold boot');
   if(![45,70].includes(m.model)||!['rk0.dsk','rl0.dsk'].includes(m.diskName))throw Error('Invalid machine profile');
   if(m.model===45&&m.diskName==='rl0.dsk')throw Error('Use 11/70 for the supplied BSD system');
   CPU_TYPE=m.model;mounted=m.diskName;
   let bytes=m.bytes;
   if(!bytes){const r=await fetch('assets/media/'+mounted);if(!r.ok)throw Error('Disk not installed. Run npm run setup:pdp11');bytes=new Uint8Array(await r.arrayBuffer());}
   importScripts('adapter.js','assets/bootcode.js','assets/pdp11.js','assets/fpp.js','assets/iopage.js','assets/vt11.js');
   wpuMount(mounted,bytes);wpuConnectMedia();
   const slice=pdp11Processor;
   pdp11Processor=function(){
    if(paused&&!stepRequested){CPU.runState=STATE_HALT;setTimeout(pdp11Processor,4);return;}
    if(stepRequested){stepRequested=false;CPU.runState=STATE_STEP;slice();savedState=CPU.runState===STATE_HALT?STATE_RUN:CPU.runState;CPU.runState=STATE_HALT;return;}
    slice();
   };
   boot();started=true;break;
  }
  case 'input':if(started&&!wpuInput(String(m.text).slice(0,4096)))postMessage({type:'error',message:'Wait for the boot prompt before sending input.'});return;
  case 'pause':if(started&&!paused){savedState=CPU.runState;CPU.runState=STATE_HALT;paused=true;}break;
  case 'run':if(started&&paused){stepRequested=false;CPU.runState=savedState===STATE_HALT?STATE_RUN:savedState;paused=false;}break;
  case 'step':if(started){CPU.runState=STATE_HALT;paused=true;stepRequested=true;savedState=STATE_RUN;}break;
  case 'export':if(started){const bytes=wpuExport(mounted);postMessage({type:'disk',name:mounted,bytes},[bytes.buffer]);}return;
 }flush();
}catch(e){fail(e);}};
setInterval(flush,100);

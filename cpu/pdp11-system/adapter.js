// Original WPU host adapter for the attributed Paul Nankervis PDP-11 engine.
// The CPU, traps, boot loader, interrupts and I/O register behavior are in
// the pinned upstream source. This file supplies a serial host and local media.
var WPUInputPorts=new Map(),WPUMedia=new Map(),WPUControls=new Map();
var WPUStats={reads:0,bytes:0};
var WPUHost=globalThis.WPUHost||{write(){},fault(){}};
const dummyElement=()=>({style:{},value:'',innerHTML:'',textContent:'',focus(){},appendChild(){},addEventListener(){}});
var document={
 getElementById(id){return /^(tty\d+_(div|textarea|screen|buttons)|lp11_(div|id))$/.test(id)?dummyElement():null;},
 createElement(){return dummyElement();}
};
var window=globalThis;
function vt52Initialize(unit,receive){WPUInputPorts.set(unit,receive);}
function vt52Write(unit,ch){WPUHost.write(unit,ch);}
function wpuInput(text,unit=0){const receive=WPUInputPorts.get(unit);if(!receive)return false;receive(unit,Array.from(String(text).replace(/\r?\n/g,'\r'),c=>c.charCodeAt(0)&127));return true;}
function wpuMount(name,data){if(!/^(rk[0-7]|rl[0-3])\.dsk$/.test(name))throw Error('Unsupported disk attachment');if(!(data instanceof Uint8Array))throw Error('Expected a byte array');const expected=name.startsWith('rk')?2494464:10854400;if(data.length!==expected)throw Error(name+' must be exactly '+expected+' bytes');WPUMedia.set(name,data.slice());}
function wpuConnectMedia(){
 // Replaces HTTP fetching only. Controllers still transfer every word via the
 // upstream DMA, command, status and interrupt handlers.
 fetchBlock=async function(controlBlock,block){
  const name=controlBlock.url,data=WPUMedia.get(name);
  if(!data||!Number.isSafeInteger(block)||block<0||block*IO_BLOCKSIZE>=data.length)throw Error('Unmounted or out-of-range device: '+name);
  WPUControls.set(name,controlBlock);const start=block*IO_BLOCKSIZE,bytes=data.subarray(start,start+IO_BLOCKSIZE);
  createCache(controlBlock.cache,block,bytes);WPUStats.reads++;WPUStats.bytes+=bytes.length;return 206;
 };
}
function wpuExport(name){const data=WPUMedia.get(name);if(!data)throw Error('Disk not mounted: '+name);const out=data.slice(),control=WPUControls.get(name);if(!control)return out;for(let block=0;block<control.cache.length;block++){const words=control.cache[block];if(!words)continue;const start=block*IO_BLOCKSIZE;for(let i=0;i<words.length&&start+i*2<out.length;i++){out[start+i*2]=words[i]&255;if(start+i*2+1<out.length)out[start+i*2+1]=words[i]>>>8;}}return out;}
function wpuSnapshot(){return {pc:CPU.registerVal[7],psw:readPSW(),registers:Array.from(CPU.registerVal),mode:CPU.mmuMode,mmr:[CPU.MMR0,CPU.MMR1,CPU.MMR2,CPU.MMR3],state:CPU.runState,readBlocks:WPUStats.reads,readBytes:WPUStats.bytes};}

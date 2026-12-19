// Classic worker: upstream arm-js uses classic script globals. WPU supplies
// a byte serial bridge and explicit RAM loading instead of its legacy DOM UI.
var Symbols=Object.create(null),Symbol2Address=Object.create(null),bitops,system,options;
var logger={log:function(){}},tracer={log:function(){}},btracer={log:function(){}};
var display={wipe:function(){},log:function(msg){
  msg=String(msg);if(msg.startsWith('Catch an exception'))postMessage({type:'error',message:msg});
}};
function HTML5FileSystem(){} // Browser filesystem integration is intentionally disabled.
var started=false,out='',loaded=false;
function flush(){if(out){postMessage({type:'output',data:out});out='';}}
function state(){
  flush();if(system)postMessage({type:'state',running:system.is_running,cycles:system.n_instructions,pc:'0x'+(system.cpu.regs[15]>>>0).toString(16).padStart(8,'0'),registers:Array.from(system.cpu.regs,v=>'0x'+(v>>>0).toString(16).padStart(8,'0')).slice(0,16)});
}
function initCore(){
  if(loaded)return;
  importScripts('./assets/js/utils.js','./assets/js/bitops.js','./assets/js/number64.js','./assets/js/armv7-mmu.js','./assets/js/armv7-cp15.js','./assets/js/armv7-cpu.js','./assets/js/vexpress.js');
  bitops=new BitOps();loaded=true;
}
async function asset(path){
  const r=await fetch('./assets/'+path);if(!r.ok)throw Error('Missing ARM asset '+path+'. Run npm run setup:arm first.');return new Uint8Array(await r.arrayBuffer());
}
function copyToMemory(bytes,address,limit){
  if(bytes.length>limit-address)throw Error('ARM boot image overlaps a reserved region');
  system.memory.mem_byte.set(bytes,address);
}
function startSystem(kernel,initrd,dtb){
  if(system)throw Error('Reset requires a new worker');
  options={enable_stopper:false,enable_logger:false,enable_tracer:false,enable_branch_tracer:false,stop_counter:NaN,stop_instruction:NaN,stop_address:NaN,stop_at_every_branch:false,stop_at_every_funccall:false,update_current_function:false,suppress_interrupts:false,show_act_on_viraddr:NaN,enable_instruction_counting:false};
  system=new VersatileExpress({memory_size:20*1024*1024},options);
  system.set_state_changed_cb(state);
  system.uart0.write_to_terminal=function(value){out+=typeof value==='number'?String.fromCharCode(value):value;if(out.length>=4096)flush();};
  system.memory.init();
  copyToMemory(dtb,0x100,0x8000);copyToMemory(kernel,0x8000,0x800000);copyToMemory(initrd,0x800000,20*1024*1024);
  system.cpu.regs[0]=0;system.cpu.regs[1]=2272;system.cpu.regs[2]=0x100;system.cpu.regs[15]=0x8000;system.cpu.cpsr.m=0x13;
  system.is_booted=true;started=true;
  system.restart();postMessage({type:'booted'});
}
onmessage=async({data:m})=>{
  try{
    if(m.type==='boot'){
      postMessage({type:'status',message:'Loading ARMv7 core…'});initCore();
      const files=m.mode==='custom'?[new Uint8Array(m.kernel),new Uint8Array(m.initrd),new Uint8Array(m.dtb)]:await Promise.all([asset('Image-3.10.29'),asset('initramfs.cpio.lzo'),asset('vexpress-armjs.dtb')]);
      startSystem(...files);
    }else if(m.type==='input'&&system){
      for(const b of new TextEncoder().encode(String(m.text).slice(0,4096)))system.uart0.input_char(b===10?13:b);
    }else if(m.type==='pause'&&system){system.stop();}
    else if(m.type==='run'&&system&&!system.is_running){
      options.enable_stopper=false;await new Promise(r=>setTimeout(r,20));if(!system.is_running)system.restart();
    }else if(m.type==='step'&&system&&!system.is_running){
      await new Promise(r=>setTimeout(r,20));if(!system.is_running){options.enable_stopper=true;system.stop_after=1;system.restart();}
    }
  }catch(e){postMessage({type:'error',message:(e.message||String(e))+(!loaded?' — install ARM assets with npm run setup:arm.':'')});}
};
setInterval(()=>{if(started)state();},200);

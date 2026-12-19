// Headless smoke test of the exact ARM worker and installed upstream files.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../arm');let output='',sent=false;
global.postMessage=m=>{
  if(m.type==='error'){console.error(m.message);process.exit(1);}
  if(m.type!=='output')return;
  output+=m.data;
  if(!sent&&/(?:~|\/) #\s*$/.test(output)){sent=true;global.onmessage({data:{type:'input',text:'echo WPU_ARM_OK\n'}});}
  if(/\nWPU_ARM_OK\r?\n/.test(output)){console.log('PASS: Linux 3.10.29 booted to BusyBox shell and executed echo WPU_ARM_OK');process.exit(0);}
};
global.importScripts=(...paths)=>{for(const p of paths)vm.runInThisContext(fs.readFileSync(path.join(root,p),'utf8'),{filename:p});};
global.fetch=async p=>({ok:true,arrayBuffer:async()=>new Uint8Array(fs.readFileSync(path.join(root,p))).buffer});
global.onmessage=null;
vm.runInThisContext(fs.readFileSync(path.join(root,'worker.js'),'utf8'),{filename:'arm/worker.js'});
global.onmessage({data:{type:'boot',mode:'demo'}});
setTimeout(()=>{console.error('Timed out; last guest output:',output.slice(-2000));process.exit(1);},90000);

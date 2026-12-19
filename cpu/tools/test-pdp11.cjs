// Headless test of pinned PDP-11 JavaScript engine and WPU adapter.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../pdp11-system'),assets=path.join(root,'assets');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function start(model,disk,name='rk0.dsk'){
 const timers=new Set();let output='';
 const timer=(fn,ms,...args)=>{const id=setTimeout(()=>{timers.delete(id);fn(...args);},ms);timers.add(id);return id;};
 const interval=(fn,ms,...args)=>{const id=setInterval(fn,ms,...args);timers.add(id);return id;};
 const ctx=vm.createContext({CPU_TYPE:model,console:{log(){},warn:console.warn,error:console.error},WPUHost:{write(unit,ch){if(unit===0)output+=String.fromCharCode(ch);}},setTimeout:timer,setInterval:interval,clearTimeout,clearInterval,Uint8Array,Uint16Array,Uint32Array,ArrayBuffer,DataView});
 for(const p of [path.join(root,'adapter.js'),...['bootcode.js','pdp11.js','fpp.js','iopage.js','vt11.js'].map(p=>path.join(assets,p))])vm.runInContext(fs.readFileSync(p,'utf8'),ctx,{filename:p});
 ctx.disk=disk;ctx.diskName=name;vm.runInContext("wpuMount(diskName,disk);wpuConnectMedia();boot()",ctx);
 async function wait(re,from=0){const end=Date.now()+120000;while(Date.now()<end){const s=output.slice(from);if(re.test(s))return s;await sleep(30);}throw Error('Timed out waiting for '+re+'; last output: '+JSON.stringify(output.slice(-700)));}
 async function send(cmd,re=/# $/){const pos=output.length;ctx.cmd=cmd+'\r';assert.ok(vm.runInContext('wpuInput(cmd)',ctx));return wait(re,pos);}
 return {wait,send,close(){for(const t of timers){clearTimeout(t);clearInterval(t);}},exportDisk(){return vm.runInContext('wpuExport(diskName)',ctx);},snapshot(){return vm.runInContext('wpuSnapshot()',ctx);}};
}
async function login(m){await m.wait(/Boot> $/);await m.send('boot rk0',/@$/);await m.send('unix',/login: $/);await m.send('root');}
async function main(){
 const image=new Uint8Array(fs.readFileSync(path.join(assets,'media/rk0.dsk')));const pins=JSON.parse(fs.readFileSync(path.join(root,'disks.json'),'utf8'));assert.equal(require('node:crypto').createHash('sha256').update(image).digest('hex'),pins[0].preparedSha256,'rerun npm run setup:pdp11 for the corrected verified boot image');let changed;
 for(const model of [70,45]){
  const m=start(model,image);try{await login(m);await m.send('echo WPU_UNIX_OK > /wpu.txt');assert.match(await m.send('cat /wpu.txt'),/\r?\nWPU_UNIX_OK\r?\n/);assert.match(await m.send('ls -l /wpu.txt'),/wpu.txt\r?\n/);
   if(model===70){await m.send("echo 'main(){printf(\"WPU C RESULT %d\\n\",6*7);}' > /tmp/wpu.c");await m.send('chdir /tmp');await m.send('cc wpu.c');const result=await m.send('./a.out');assert.match(result,/\r?\nWPU C RESULT 42\r?\n/);}
   await m.send('sync');await m.send('sync');await sleep(3000);const disk=m.exportDisk();assert.equal(disk.length,image.length);assert.notDeepEqual(Buffer.from(disk),Buffer.from(image));assert.ok(m.snapshot().readBlocks>0);if(model===70)changed=disk;console.log('PASS: PDP-11/'+model+' boots genuine UNIX V5, writes/reads a file'+(model===70?', compiles C and executes a.out (42)':'')+', sync and export.');
  }finally{m.close();}
 }
 const m=start(70,changed);try{await login(m);assert.match(await m.send('cat /wpu.txt'),/\r?\nWPU_UNIX_OK\r?\n/);console.log('PASS: exported disk reboots and preserves guest filesystem changes.');}finally{m.close();}
 const bsdImage=new Uint8Array(fs.readFileSync(path.join(assets,'media/rl0.dsk'))),bsd=start(70,bsdImage,'rl0.dsk');try{await bsd.wait(/Boot> $/);await bsd.send('boot rl0',/70Boot[\s\S]*: ?$/);const boot=await bsd.send('rl(0,0)rlunix',/Erase=.*intr=.*[\s\S]*# $/);assert.match(boot,/Berkeley UNIX \(Rev\. 2\.9\.1\)/);await bsd.send('echo WPU_BSD_OK > /tmp/wpu.txt');assert.match(await bsd.send('cat /tmp/wpu.txt'),/\r?\nWPU_BSD_OK\r?\n/);await bsd.send('sync');await bsd.send('sync');await sleep(3000);assert.notDeepEqual(Buffer.from(bsd.exportDisk()),Buffer.from(bsdImage));console.log('PASS: 2.9BSD boots on PDP-11/70, executes shell utilities, writes and reads guest files, sync and export.');}finally{bsd.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

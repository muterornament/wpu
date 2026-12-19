const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'../openrisc/assets');
global.onmessage=null;global.self=global;let output='',sawShell=false,sent=false,login=false;
const send=(command,data)=>setImmediate(()=>global.onmessage({data:{command,data}}));
global.XMLHttpRequest=class{
 open(_,url,async){this.url=url;this.async=async!==false;}
 send(){const run=()=>{try{const bytes=fs.readFileSync(path.resolve(root,this.url));this.status=200;this.responseText=bytes.toString();this.response=new Uint8Array(bytes).buffer;}catch(e){this.status=404;console.log('missing',this.url);}this.readyState=4;this.onreadystatechange?.();};this.async?setImmediate(run):run();}
};
global.postMessage=({command,data})=>{
 if(command==='WorkerReady'){send('WorkingPath','sysroot/');send('Init',{memorysize:32,arch:'or1k',cpu:'asm',ncores:1});}
 if(command==='InitDone'){send('Reset');send('LoadAndStart','sysroot/kernel/vmlinux.bin.bz2');send('LoadFilesystem',{path:'sysroot/',basefsURL:'sysroot/basefs-compile.json',earlyload:[],lazyloadimages:[]});}
 if(command==='execute')send('execute',0);
 if(command==='tty0'){
  const t=String.fromCharCode(...data);output+=t;process.stdout.write(t);
  if(/login:\s*$/.test(output)&&!login){login=true;send('tty0',Array.from(Buffer.from('root\n')));}
  if(/(?:#|\$|SHLL)\s*$/.test(output)&&!sent){sent=true;send('tty0',Array.from(Buffer.from('echo WPU_OR1K_OK\n')));}
  if(/\nWPU_OR1K_OK\r?\n/.test(output)){console.log('PASS');process.exit(0);}
 }
 if(command==='Abort'){console.error('Aborted');process.exit(1)}
 if(command==='Debug' && /error|fail|abort/i.test(String(data)))console.log('DEBUG',data);
};
vm.runInThisContext(fs.readFileSync(path.join(root,'jor1k-worker-min.js'),'utf8'),{filename:'jor1k-worker-min.js'});
setTimeout(()=>{console.log('timeout',sent,output.slice(-700));process.exit(1)},90000);

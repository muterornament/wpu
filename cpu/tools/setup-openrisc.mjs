import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../openrisc/',import.meta.url));
const manifest=JSON.parse(await readFile(path.join(root,'manifest.json'),'utf8'));
const from=process.argv[2],sysroot=process.argv[3];
if(from&&!sysroot)throw Error('Pass both upstream jor1k and jor1k-sysroot directories');
for(const f of manifest){
 const target=path.join(root,'assets',f.out);
 const b=from?await readFile(path.join(f.repo.endsWith('-sysroot')?sysroot:from,f.path)):await (async()=>{const r=await fetch('https://raw.githubusercontent.com/'+f.repo+'/'+f.ref+'/'+f.path,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Download failed: '+f.path+' ('+r.status+')');return Buffer.from(await r.arrayBuffer());})();
 const hash=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(hash!==f.sha)throw Error('Upstream blob hash mismatch: '+f.path);
 await mkdir(path.dirname(target),{recursive:true});await writeFile(target,b);console.log('Installed '+f.out);
}

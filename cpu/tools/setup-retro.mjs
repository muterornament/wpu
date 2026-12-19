import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const [profile,from]=process.argv.slice(2);
if(!['atarist','m6809'].includes(profile))throw Error('Use setup-retro.mjs atarist|m6809 [upstream checkout]');
const root=fileURLToPath(new URL('../'+profile+'/',import.meta.url));
const manifest=JSON.parse(await readFile(path.join(root,'manifest.json'),'utf8'));
for(const f of manifest){
 const b=from?await readFile(path.join(from,f.path)):await (async()=>{const r=await fetch('https://raw.githubusercontent.com/'+f.repo+'/'+f.ref+'/'+f.path,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Download failed: '+f.path+' ('+r.status+')');return Buffer.from(await r.arrayBuffer());})();
 const hash=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(hash!==f.sha)throw Error('Upstream blob hash mismatch: '+f.path);
 const target=path.join(root,'assets',f.out);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,b);console.log('Installed '+f.out);
}
if(profile==='atarist')await writeFile(path.join(root,'assets','package.json'),'{"type":"commonjs"}\n');

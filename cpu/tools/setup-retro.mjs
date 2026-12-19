import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const [profile,from]=process.argv.slice(2);
if(!['atarist','m6809','pdp11-system'].includes(profile))throw Error('Use setup-retro.mjs atarist|m6809|pdp11-system [upstream checkout]');
const root=fileURLToPath(new URL('../'+profile+'/',import.meta.url));
const manifest=JSON.parse(await readFile(path.join(root,'manifest.json'),'utf8'));
for(const f of manifest){
 const b=from?await readFile(path.join(from,f.path)):await (async()=>{const r=await fetch('https://raw.githubusercontent.com/'+f.repo+'/'+f.ref+'/'+f.path,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Download failed: '+f.path+' ('+r.status+')');return Buffer.from(await r.arrayBuffer());})();
 const hash=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(hash!==f.sha)throw Error('Upstream blob hash mismatch: '+f.path);
 const target=path.join(root,'assets',f.out);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,b);console.log('Installed '+f.out);
}
if(profile==='atarist')await writeFile(path.join(root,'assets','package.json'),'{"type":"commonjs"}\n');

if(profile==='pdp11-system'){
 const zlib=await import('node:zlib');
 if(typeof zlib.zstdDecompressSync!=='function')throw Error('PDP-11 disk setup requires Node.js 22.15+ with Zstandard support');
 const disks=JSON.parse(await readFile(path.join(root,'disks.json'),'utf8'));
 const {prepareDisk}=await import('../pdp11-system/prepare-disk.mjs');
 for(const f of disks){
  const file=path.join(root,'assets','media',f.name),compressed=await readFile(file+'.zst');
  const data=zlib.zstdDecompressSync(compressed,{maxOutputLength:f.bytes});
  if(data.length!==f.bytes||createHash('sha256').update(data).digest('hex')!==f.sha256)throw Error('Decompressed image integrity mismatch: '+f.name);
  const prepared=prepareDisk(f.name,data);
  if(f.preparedSha256&&createHash('sha256').update(prepared).digest('hex')!==f.preparedSha256)throw Error('Prepared disk integrity mismatch: '+f.name);
  await writeFile(file,prepared);console.log('Prepared '+f.name+(f.name==='rk0.dsk'?' (corrected one known free-list conflict)':''));
 }
}

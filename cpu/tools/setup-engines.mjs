// Optional upstream engines: no downloads occur during npm start.
import {mkdir,readFile,writeFile,copyFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const mode=process.argv[2],fromIndex=process.argv.indexOf('--from');
const from=fromIndex>=0?process.argv[fromIndex+1]:null;
if(fromIndex>=0&&!from)throw Error('--from requires an upstream source directory');
const armRef='5afce124bfbc370413655e5325faea07a92fc0a4';
const pcRef='3d290f2fcdde31e41a70374fc87fc6ba19bc6849';
const files={
  'Image-3.10.29':'a3728cd5c4ecf9058d34c6601998447e81a95aeb',
  'initramfs.cpio.lzo':'e257ee794ba34d27efe9f50c4bf30c4b41c3a7db',
  'vexpress-armjs.dtb':'5bef21b0b45de6e36210ec39c59db9b3ac684cf6',
  'js/utils.js':'d3c1d9877187bb7d3079cdf4fa26b04942163995',
  'js/bitops.js':'3803608cd8d68ed2c0eb7997db15d97cb2f535df',
  'js/number64.js':'0e129f9bc3966cdc2ff5a33853f81e8e6c1c9d04',
  'js/armv7-mmu.js':'fcd88ec26e0ceca950bf9f3ae07af0455d4af4e4',
  'js/armv7-cp15.js':'702b7333b3479e30970a455a1bf364c05e154da8',
  'js/armv7-cpu.js':'1eb3a3f46e2f3a9a4cb168963a7e4767ed6159c1',
  'js/vexpress.js':'9096715f04288fa48d072395bddb57e0548beea7'
};
const blobHash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
async function download(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!res.ok)throw Error('Download failed '+res.status+': '+url);return Buffer.from(await res.arrayBuffer());
}
async function install(to,bytes,hash){
  if(hash&&blobHash(bytes)!==hash)throw Error('Upstream Git blob hash did not match for '+to);
  await mkdir(path.dirname(to),{recursive:true});await writeFile(to,bytes);console.log('Installed '+path.relative(root,to));
}
async function firstExisting(candidates){
  for(const item of candidates){try{await access(item);return item;}catch{}}
  throw Error('Missing required browser asset: '+candidates.join(' or '));
}
if(mode==='arm'){
  for(const [file,hash] of Object.entries(files)){
    const bytes=from?await readFile(path.join(from,file)):await download('https://raw.githubusercontent.com/ozaki-r/arm-js/'+armRef+'/'+file);
    await install(path.join(root,'arm/assets',file),bytes,hash);
  }
  console.log('ARM assets ready. npm start -> ARM Linux');
}else if(mode==='pc'){
  const vendor=from||path.join(root,'node_modules/v86');
  let js,wasm;
  if(from){
    js=await firstExisting([path.join(vendor,'libv86.js'),path.join(vendor,'libv86.min.js')]);
    wasm=await firstExisting([path.join(vendor,'v86.wasm')]);
  }else{
    js=await firstExisting([path.join(vendor,'build/libv86.js'),path.join(vendor,'build/libv86.min.js')]);
    wasm=path.join(vendor,'build/v86.wasm');
  }
  const dest=path.join(root,'pc-assets');await mkdir(dest,{recursive:true});
  await copyFile(js,path.join(dest,'libv86.js'));await copyFile(wasm,path.join(dest,'v86.wasm'));
  if(!from){await copyFile(path.join(vendor,'LICENSE'),path.join(dest,'LICENSE.v86'));try{await copyFile(path.join(vendor,'build/v86-fallback.wasm'),path.join(dest,'v86-fallback.wasm'));}catch{}}
  for(const file of ['seabios.bin','vgabios.bin','COPYING.LESSER']){
    const bytes=from?await readFile(path.join(from,file)):await download('https://raw.githubusercontent.com/copy/v86/'+pcRef+'/bios/'+file);
    await install(path.join(dest,file),bytes);
  }
  console.log('PC assets ready. npm start -> Intel / AMD PC');
}else if(mode==='pc-demo'){
  const ref='db92d8fd4a53dbd73b8e0588bb4bd8fe37a1975a',file='freedos722.img';
  const bytes=from?await readFile(path.join(from,file)):await download('https://raw.githubusercontent.com/copy/images/'+ref+'/'+file);
  await install(path.join(root,'pc-assets',file),bytes,'ec7a4cf9fc9a30adbc83c5b4755c637568a74d9a');
  console.log('FreeDOS demonstration disk ready. npm start -> Intel / AMD PC -> Boot FreeDOS demo');
}else throw Error('Usage: node tools/setup-engines.mjs arm|pc|pc-demo [--from SOURCE]');

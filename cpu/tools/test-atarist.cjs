const {createHash}=require('node:crypto'),{mkdtempSync,writeFileSync,rmSync}=require('node:fs'),{tmpdir}=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const {demoDisk}=await import('../atarist/demo-disk.js');const root=path.join(__dirname,'../atarist/assets'),{createMachine}=require(path.join(root,'tools/esty-headless.js'));
const dir=mkdtempSync(path.join(tmpdir(),'wpu-atari-'));try{const disk=path.join(dir,'demo.st');writeFileSync(disk,demoDisk());const m=createMachine(path.join(root,'estyjs'),{quiet:true});const hash=()=>createHash('sha256').update(m.screen.data).digest('hex');
m.insertDisk('A',disk).run(400).parkMouse().mouseTo(70,30).doubleClick().run(120);
assert.equal(hash(),'94c0c2d32ed6bb892787e033e697f0382b344bcd8937c4a424fef62d383a629e','EmuTOS FAT12 folder screenshot');
m.mouseTo(112,89).doubleClick().run(120);assert.equal(hash(),'bfa6f754d63068108dcda112a1337f2cb08b22c1c33fa344a33d3fa89798f96f','guest GEMDOS program screenshot');
m.key(32).run(100);assert.equal(hash(),'6941fb81e9b942b73087734e22406a63d24ca40a8c70758a569e787fe86d731b','return to GEM desktop screenshot');
console.log('PASS: EmuTOS desktop, FAT12 disk listing, native 68000 GEMDOS program, keypress and return.');}finally{rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});

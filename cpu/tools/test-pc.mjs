import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {V86} from 'v86';
const assets=new URL('../pc-assets/',import.meta.url);
const buffer=async name=>{const bytes=await readFile(new URL(name,assets));return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);};
const emulator=new V86({
 wasm_path:fileURLToPath(new URL('v86.wasm',assets)),
 bios:{buffer:await buffer('seabios.bin')},vga_bios:{buffer:await buffer('vgabios.bin')},
 fda:{buffer:await buffer('freedos722.img')},boot_order:0x231,memory_size:64*1048576,vga_memory_size:8*1048576,autostart:false,
});
let rows=[],error;
function screen(){return rows.map(row=>(row??[]).join('').replace(/\x00/g,' ').trimEnd()).join('\n');}
emulator.add_listener('screen-put-char',([row,col,chr])=>{
 if(!rows[row])rows[row]=Array(80).fill(' ');rows[row][col]=String.fromCharCode(chr);
});
emulator.add_listener('download-error',e=>error=new Error('v86 asset load failure: '+JSON.stringify(e)));
const wait=async(predicate,label,timeout=45000)=>{const end=Date.now()+timeout;while(Date.now()<end){if(error)throw error;if(predicate())return;await new Promise(r=>setTimeout(r,50));}throw Error(label+'\n'+screen());};
// DOS's BIOS keyboard buffer is small: pace input instead of enqueueing an entire line.
async function type(text){for(const ch of text){emulator.keyboard_send_text(ch);await new Promise(r=>setTimeout(r,35));}}
let ready=false;emulator.add_listener('emulator-ready',()=>ready=true);
try{
 await wait(()=>ready,'PC setup timeout',30000);
 await emulator.run();
 await wait(()=>/[A-Z]:\\?[^\n>]*>\s*$/m.test(screen())&&/DOS/i.test(screen()),'FreeDOS prompt timeout');
 console.log('FreeDOS booted to A: prompt');
 await type('ECHO WPU_PC_OK\n');
 await wait(()=>/^WPU_PC_OK\s*\n(?:\s*\n)*A:\\>\s*$/m.test(screen()),'DOS ECHO did not return to prompt');
 assert.match(screen(),/^\s*WPU_PC_OK\s*$/m);
 await type('ECHO WPU_DISK_OK>WORK.TXT\n');
 await wait(()=>/A:\\>ECHO WPU_DISK_OK>WORK\.TXT[^\n]*\n(?:\s*\n)*A:\\>\s*$/im.test(screen()),'DOS prompt after writing');
 await type('TYPE WORK.TXT\n');
 await wait(()=>/^\s*WPU_DISK_OK\s*$/m.test(screen()),'DOS file was not written/read');
 console.log('PASS: FreeDOS boot, ECHO command and guest file write/read');
}finally{await emulator.destroy();}

// 720 KiB FAT12 floppy with an original 68000 GEMDOS .PRG and text file.
// The guest EmuTOS filesystem and loader, not JavaScript, open/execute these.
export function helloProgram(){
 const msg=new TextEncoder().encode('\r\nHello from WPU Motorola 68000!\r\nThis is a real GEMDOS program. Press a key to exit.\r\n\0');
 const code=Uint8Array.from([0x41,0xfa,0,24,0x2f,0x08,0x3f,0x3c,0,9,0x4e,0x41,0x5c,0x8f,0x3f,0x3c,0,1,0x4e,0x41,0x54,0x8f,0x42,0x67,0x4e,0x41]);
 const program=new Uint8Array(28+code.length+msg.length),view=new DataView(program.buffer);
 view.setUint16(0,0x601a);view.setUint32(2,code.length+msg.length);view.setUint16(26,1);program.set(code,28);program.set(msg,28+code.length);return program;
}
export function demoDisk(){
 const d=new Uint8Array(737280),v=new DataView(d.buffer),enc=new TextEncoder();
 d.set([0xeb,0x3c,0x90]);d.set(enc.encode('WPUST001'),3);
 v.setUint16(11,512,true);d[13]=2;v.setUint16(14,1,true);d[16]=2;v.setUint16(17,112,true);v.setUint16(19,1440,true);d[21]=0xf9;v.setUint16(22,3,true);v.setUint16(24,9,true);v.setUint16(26,2,true);
 d[510]=0x55;d[511]=0xaa;
 const fat=d.subarray(512,2048);fat.set([0xf9,0xff,0xff]);
 const setFat=(i,n)=>{const p=i+Math.floor(i/2);if(i&1){fat[p]=(fat[p]&15)|(n<<4);fat[p+1]=n>>4;}else{fat[p]=n;fat[p+1]=(fat[p+1]&240)|(n>>8);}};
 const files=[['HELLO   PRG',helloProgram()],['README  TXT',enc.encode('WPU Atari ST demo\r\nDouble-click HELLO.PRG to execute native 68000 code.\r\n')]];
 let c=2;for(let i=0;i<files.length;i++){const [name,bytes]=files[i],e=7*512+i*32;d.set(enc.encode(name),e);d[e+11]=0x20;v.setUint16(e+26,c,true);v.setUint32(e+28,bytes.length,true);const count=Math.ceil(bytes.length/1024);for(let j=0;j<count;j++){setFat(c,j===count-1?0xfff:c+1);d.set(bytes.subarray(j*1024,(j+1)*1024),(14*512)+(c-2)*1024);c++;}}
 d.set(fat,2048);return d;
}

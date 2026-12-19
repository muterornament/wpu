// Hand-encoded 8086 boot sector with real BIOS calls. No JS shell parser.
export function bootDemo(){
  const bytes=new Uint8Array(512),code=[
    0xfa,0x31,0xc0,0x8e,0xd8,0x8e,0xd0,0x8e,0xc0,0xbc,0x00,0x7c,0xfb,0xfc,
    0xbe,0,0,          // mov si,banner
    0xe8,0,0,          // call puts
    // read: xor ax,ax; int 16; cmp al,'q'; je quit; mov ah,0e; int 10; jmp read
    0x31,0xc0,0xcd,0x16,0x3c,0x71,0x74,0,0xb4,0x0e,0xcd,0x10,0xeb,0,
    // quit: mov si,bye; call puts; hlt
    0xbe,0,0,0xe8,0,0,0xf4,
    // puts: lodsb; test al,al; jz done; mov ah,0e; int 10; jmp puts; ret
    0xac,0x84,0xc0,0x74,0,0xb4,0x0e,0xcd,0x10,0xeb,0,0xc3
  ];
  const read=20,quit=34,puts=41,done=52,banner=53;
  const message=new TextEncoder().encode('WPU x86 real-mode monitor\r\nRunning actual 8086 instructions from a boot sector.\r\nType to echo; q to halt.\r\n> \0');
  const bye=new TextEncoder().encode('\r\nPowered off.\r\n\0');
  const word=(i,n)=>{code[i]=n&255;code[i+1]=(n>>>8)&255;};
  word(15,0x7c00+banner);word(18,puts-20);code[27]=(quit-28)&255;code[33]=(read-34)&255;
  word(35,0x7c00+banner+message.length);word(38,puts-40);code[45]=(done-46)&255;code[51]=(puts-52)&255;
  bytes.set(code);bytes.set(message,banner);bytes.set(bye,banner+message.length);bytes[510]=0x55;bytes[511]=0xaa;return bytes;
}

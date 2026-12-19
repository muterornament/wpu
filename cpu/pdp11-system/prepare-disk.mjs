import {createHash} from 'node:crypto';
export const V5_SOURCE_SHA='24e009e48bba89eb4aecd01ccf48892d89f81dc7ca176f1ae2d322c271518bcc';
export function prepareDisk(name,bytes){
 if(name!=='rk0.dsk')return bytes;
 const sha=createHash('sha256').update(bytes).digest('hex');if(sha!==V5_SOURCE_SHA)throw Error('UNIX V5 repair is restricted to the pinned original image');
 const patched=Uint8Array.from(bytes),view=new DataView(patched.buffer);
 const superblock=512,nfree=view.getUint16(superblock+4,true),last=superblock+6+2*(nfree-1),inode624=1024+623*32;
 // The source's inode 624 (/etc/utmp) already owns block 3538.
 // The same block is the active top of the on-disk free stack.
 // Otherwise the next guest file can share /etc/utmp and lose contents at login.
 if(nfree!==51||view.getUint16(last,true)!==3538||!(view.getUint16(inode624,true)&0x8000)||view.getUint16(inode624+8,true)!==3538)throw Error('Unexpected UNIX V5 filesystem state');
 view.setUint16(superblock+4,nfree-1,true);
 view.setUint16(last,0,true);
 return patched;
}

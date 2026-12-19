// Shared DOM terminal for native and full-system workbenches.
export const $=id=>document.getElementById(id);
export function makeTerminal(send){
  const node=$('terminal');let text='',decoder=new TextDecoder(),esc=0;
  function clear(){text='';esc=0;decoder=new TextDecoder();node.textContent='';}
  function write(data){
    const s=typeof data==='string'?data:decoder.decode(data,{stream:true});
    for(const ch of s){
      // Consume common ANSI escape sequences; this is a serial log, not xterm.
      if(esc===1){esc=ch==='['?2:0;continue;}
      if(esc===2){if(ch>='@'&&ch<='~')esc=0;continue;}
      if(ch==='\x1b'){esc=1;continue;}
      if(ch==='\b'||ch==='\x7f')text=text.slice(0,-1);
      else if(ch==='\n'||ch==='\t'||ch.charCodeAt(0)>=32)text+=ch;
    }
    if(text.length>131072)text=text.slice(-131072);
    const bottom=node.scrollHeight-node.scrollTop-node.clientHeight<64;node.textContent=text;if(bottom)node.scrollTop=node.scrollHeight;
  }
  $('clear').onclick=clear;
  $('inputForm').onsubmit=e=>{e.preventDefault();send($('input').value+'\n');$('input').value='';$('input').focus();};
  node.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey)return;
    const ctrl=e.ctrlKey&&/^[a-z]$/i.test(e.key)?String.fromCharCode(e.key.toUpperCase().charCodeAt(0)-64):null;
    const ch=ctrl??(e.key==='Enter'?'\n':e.key==='Backspace'?'\x7f':e.key.length===1&&!e.ctrlKey?e.key:null);
    if(ch!==null){if(e.ctrlKey&&e.key.toLowerCase()==='c'&&getSelection()?.toString())return;e.preventDefault();send(ch);}
  });
  return {clear,write};
}
export function makeRegisterList(names){
  const rows=names.map(name=>{const row=document.createElement('div');row.className='reg';const label=document.createElement('span'),value=document.createElement('span');label.textContent=name;value.textContent='—';row.append(label,value);$('registers').append(row);return value;});
  return values=>values?.forEach((v,i)=>{if(rows[i])rows[i].textContent=String(v);});
}
export function setStatus(text,kind=''){$('status').textContent=text;$('status').className='status '+kind;}

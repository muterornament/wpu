import {Machine,demoDisk,makeDisk,SYSTEM_SIZE} from './machine.js';
import {listFiles,extractFile} from './filesystem.js';
let machine,running=false,out=[];
function output(b){out.push(b);}
function flush(){if(out.length){const bytes=Uint8Array.from(out);out=[];postMessage({type:'output',bytes},[bytes.buffer]);}if(machine)postMessage({type:'state',running,...machine.snapshot()});}
function needMachine(){if(!machine)throw Error('Boot CP/M first');return machine;}
self.onmessage=({data:m})=>{try{switch(m.type){
 case 'boot':{const next=new Machine({arch:m.arch,disk:m.disk??demoDisk(m.system,m.arch),onOutput:output});running=false;out=[];machine=next;running=true;break;}
 case 'input':machine?.input(m.text);return;
 case 'reset':needMachine().reset();out=[];running=true;break;
 case 'run':if(machine)running=true;break;
 case 'pause':running=false;break;
 case 'step':running=false;needMachine().run(1);break;
 case 'mount':needMachine().mount(m.drive,m.disk);out=[];running=true;break;
 case 'blank':needMachine().mount(m.drive,makeDisk(new Uint8Array(SYSTEM_SIZE).fill(0xe5)));out=[];running=true;break;
 case 'export':{const bytes=needMachine().getDisk(m.drive).slice();postMessage({type:'disk',drive:m.drive??0,bytes},[bytes.buffer]);return;}
 case 'list':postMessage({type:'files',drive:m.drive,files:listFiles(needMachine().getDisk(m.drive))});return;
 case 'extract':{const {name,user,bytes}=extractFile(needMachine().getDisk(m.drive),m.id);postMessage({type:'file',name,user,bytes},[bytes.buffer]);return;}
 default:throw Error('Unknown CP/M command');
 }flush();}catch(e){postMessage({type:'error',message:String(e)});}};
setInterval(()=>{if(!machine||!running)return;try{machine.run(30000);const s=machine.snapshot();if(s.halted||s.fault)running=false;flush();}catch(e){running=false;postMessage({type:'error',message:String(e)});}},25);

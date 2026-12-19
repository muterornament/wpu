import {Bus} from './bus.js';
import {loadElf} from './elf.js';
import {architecture} from './registry.js';
let cpu,bus,running=false,output=[],generation=0;
const send=(type,data={})=>self.postMessage({type,...data});
function report(){if(output.length){send('output',{bytes:Uint8Array.from(output)});output=[];}if(cpu){const state=cpu.snapshot();send('state',{state,running});}}
function loop(g){if(g!==generation||!running||!cpu)return;cpu.run(12000);const s=cpu.base();if(s.halted||s.fault||cpu.waiting)running=false;report();if(running)setTimeout(()=>loop(g),10);}
function run(){if(!cpu||running||cpu.base().halted||cpu.fault||cpu.waiting)return;running=true;loop(++generation);}
self.onmessage=async({data:m})=>{try{
 if(m.type==='boot'){running=false;const g=++generation;cpu=null;output=[];const {CPU,config,demo}=await architecture(m.arch);if(g!==generation)return;bus=new Bus({...config,onOutput:b=>output.push(b)});const mode=m.mode??'demo';let entry=config.origin;
 if(mode==='elf')entry=loadElf(new Uint8Array(m.image),bus,config);
 else if(mode==='com'){if(!config.com)throw Error('COM unsupported');entry=0x100;const bytes=new Uint8Array(m.image);if(bytes.length>0xfffc-entry)throw Error('COM file too large');bus.load(bytes,entry);}
 else if(mode==='demo')bus.load(demo(),entry);
 else if(mode==='raw'){entry=m.address;if(!Number.isSafeInteger(entry)||entry<0)throw Error('Invalid load address');const bytes=new Uint8Array(m.image);if(!bytes.length||entry<=bus.uart+2&&entry+bytes.length>bus.uart)throw Error('Empty image or collision with UART');bus.load(bytes,entry);}
 else throw Error('Unknown boot format');
 if(entry%config.alignment)throw Error('Unaligned entry address');cpu=new CPU(bus,entry,{mode});report();if(m.autorun!==false)run();return;}
 if(!cpu)throw Error('Boot a machine first');switch(m.type){case 'run':run();break;case 'pause':running=false;generation++;report();break;case 'step':running=false;generation++;cpu.step();report();break;case 'input':bus.input(m.text);break;case 'irq':case 'nmi':{if(typeof cpu[m.type]!=='function')throw Error('Interrupt injection unsupported');running=false;generation++;cpu[m.type]();report();break;}case 'memory':{const a=Number(m.address);const space=m.space??'program',regions=cpu.memoryRegions?.()??{};const mem=space==='program'?bus.mem:Object.hasOwn(regions,space)?regions[space]:null;if(!mem||!Number.isInteger(a)||a<0||a>=mem.length)throw Error('Address outside selected memory space');send('memory',{address:a,space,bytes:mem.slice(a,a+128)});break;}}
 }catch(e){running=false;generation++;send('error',{message:e.message??String(e)});}};

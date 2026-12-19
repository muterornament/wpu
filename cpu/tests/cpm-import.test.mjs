import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {makeDisk,demoFiles,Machine,helloProgram} from '../cpm/machine.js';
const system=readFileSync(new URL('../cpm/assets/cpm22.bin',import.meta.url));
test('fresh boot disk accepts external-style COM file and exposes it to CP/M',()=>{
 let out='';const disk=makeDisk(system,{...demoFiles(),'CUSTOM.COM':helloProgram(),'INPUT.TXT':'Imported file\r\n'});
 const machine=new Machine({arch:'z180',disk,onOutput:b=>out+=String.fromCharCode(b)});machine.run(200000);
 const run=c=>{out='';machine.input(c+'\n');machine.run(200000);assert.equal(machine.snapshot().fault,null);return out;};
 assert.match(run('DIR'),/CUSTOM\s+COM/);assert.match(run('TYPE INPUT.TXT'),/Imported file/);assert.match(run('CUSTOM'),/Hello from a real CP\/M COM program!/);
 assert.throws(()=>makeDisk(system,{'bad.name.txt':'x'}),/filename/);assert.throws(()=>makeDisk(system,{'a.txt':'x','A.TXT':'y'}),/Duplicate/);
});

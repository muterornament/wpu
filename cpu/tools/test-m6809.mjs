import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Machine} from '../m6809/machine.js';
const asset=name=>new Uint8Array(readFileSync(new URL('../m6809/assets/'+name,import.meta.url)));
let out='';const m=new Machine({rom:asset('6809M.bin'),disk:asset('NOS9_mc09_basic09.dsk'),onOutput:b=>out+=String.fromCharCode(b)});
m.run(20000);assert.match(out,/6809 CamelForth/);out='';m.input('2 3 + .\n');m.run(100000);assert.match(out,/2 3 \+ \. 5[\s\S]*OK/);assert.equal(m.fault,null);
console.log('PASS: real 6809 CamelForth ROM computes 2 + 3 = 5.');
out='';m.input('NITROS9\n');m.run(3000000);assert.match(out,/Boot NitrOS-9\/6809/);assert.match(out,/The NitrOS-9 Project/);assert.ok(m.reads>50);console.log('PASS: real NitrOS-9 kernel banner and disk reads; shell NOT verified. PC '+m.snapshot().pc);

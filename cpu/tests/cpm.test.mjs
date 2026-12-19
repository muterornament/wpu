import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Machine,demoDisk,DISK_SIZE} from '../cpm/machine.js';
const system=readFileSync(new URL('../cpm/assets/cpm22.bin',import.meta.url));
for(const arch of ['8080','8085','z80','z180'])test(arch+' boots genuine CP/M and runs guest filesystem and COM programs',()=>{
 let out='';const m=new Machine({arch,disk:demoDisk(system,arch),onOutput:b=>out+=String.fromCharCode(b)});
 const command=c=>{out='';m.input(c+'\n');m.run(200000);assert.equal(m.snapshot().fault,null);assert.match(out,/A>$/);return out;};
 m.run(200000);assert.match(out,/64K CP\/M 2\.2[\s\S]*A>$/);assert.ok(m.reads>=51);
 assert.match(command('DIR'),/README\s+TXT.*HELLO\s+COM.*COUNT\s+COM/);
 assert.match(command('TYPE README.TXT'),/WPU real CP\/M 2.2/);
 assert.match(command('HELLO'),/Hello from a real CP\/M COM program!/);
 assert.match(command('COUNT'),/Sum 1 through 9 = 45/);if(arch==='z180')assert.match(command('MUL180'),/Z180 MLT 6 x 7 = 42/);
 command('SAVE 1 WORK.BIN');assert.ok(m.writes>0);assert.match(command('DIR'),/WORK\s+BIN/);
 assert.equal(m.disk.length,DISK_SIZE);m.reset();m.run(200000);assert.match(command('DIR'),/WORK\s+BIN/);
 command('ERA WORK.BIN');assert.doesNotMatch(command('DIR'),/WORK\s+BIN/);
});

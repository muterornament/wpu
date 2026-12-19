export const architectures={mips:()=>import('../mips/cpu.js'),arm64:()=>import('../arm64/cpu.js'),powerpc:()=>import('../powerpc/cpu.js'),m68k:()=>import('../m68k/cpu.js'),mos6502:()=>import('../mos6502/cpu.js'),z80:()=>import('../z80/cpu.js')};
export async function architecture(id){if(!Object.hasOwn(architectures,id))throw Error('Unknown processor');return architectures[id]();}

import { Fault, RAM_BASE } from './machine.js';
const sx = (x, bits) => (x << (32 - bits)) >> (32 - bits);
const U = x => x >>> 0;
const S = x => x | 0;
const MSTATUS = 0x300, MIE = 0x304, MTVEC = 0x305, MSCRATCH = 0x340,
  MEPC = 0x341, MCAUSE = 0x342, MTVAL = 0x343, MIP = 0x344;
const CSR_RW = new Set([MSTATUS,MIE,MTVEC,MSCRATCH,MEPC,MCAUSE,MTVAL,0x306,0x320]);
const misa = 0x40001100; // RV32 + I + M
export class RV32 {
  constructor(bus, entry = RAM_BASE) {
    this.bus = bus;
    this.reg = new Uint32Array(32);
    this.csr = new Uint32Array(4096);
    this.pc = U(entry);
    this.priv = 3;
    this.cycles = 0n;
    this.retired = 0n;
    this.waiting = false;
    this.lastTrap = null;
    this.fault = null;
  }
  trap(cause, value = 0, interrupt = false) {
    const mstatus = this.csr[MSTATUS];
    this.csr[MEPC] = this.pc & ~3;
    this.csr[MCAUSE] = U(cause | (interrupt ? 0x80000000 : 0));
    this.csr[MTVAL] = U(value);
    this.csr[MSTATUS] = (mstatus & ~0x1888) | ((mstatus & 8) << 4) | (this.priv << 11);
    this.priv = 3;
    this.waiting = false;
    const vec = this.csr[MTVEC];
    this.lastTrap = { cause, value: U(value), interrupt, pc: this.pc };
    if ((vec & ~3) === 0) { this.fault = `Unhandled ${interrupt ? 'interrupt' : 'trap'} ${cause} at 0x${this.pc.toString(16)} (value 0x${U(value).toString(16)})`; return; }
    this.pc = U((vec & ~3) + (interrupt && (vec & 3) === 1 ? 4 * cause : 0));
  }
  readCSR(n, insn) {
    if (this.priv < ((n >>> 8) & 3)) throw new Fault(2, insn);
    if (n === 0x301) return misa;
    if (n === MIP) return this.bus.pending;
    if (n === 0xf11 || n === 0xf12 || n === 0xf13 || n === 0xf14) return 0;
    if (n === 0xc00 || n === 0xc01 || n === 0xc02 || n === 0xc80 || n === 0xc81 || n === 0xc82) {
      const bit = 1 << (n & 3);
      if (this.priv !== 3 && !(this.csr[0x306] & bit)) throw new Fault(2, insn);
    }
    const counters = {0xb00: this.cycles, 0xb80: this.cycles >> 32n, 0xb02: this.retired, 0xb82: this.retired >> 32n, 0xc00: this.cycles, 0xc80: this.cycles >> 32n, 0xc01: this.bus.ticks, 0xc81: this.bus.ticks >> 32n, 0xc02: this.retired, 0xc82: this.retired >> 32n};
    if (Object.hasOwn(counters,n)) return Number(counters[n] & 0xffffffffn);
    if (CSR_RW.has(n)) return this.csr[n];
    throw new Fault(2, insn);
  }
  writeCSR(n, value, insn) {
    if (this.priv < ((n >>> 8) & 3) || (n >>> 10) === 3) throw new Fault(2, insn);
    if (n === 0xb00 || n === 0xb80 || n === 0xb02 || n === 0xb82) {
      const key = (n & 2) ? 'retired' : 'cycles';
      this[key] = n & 0x80 ? (this[key] & 0xffffffffn) | (BigInt(U(value)) << 32n) : (this[key] & ~0xffffffffn) | BigInt(U(value));
      return;
    }
    if (n === 0x301 || n === MIP) return; // fixed ISA and hardware-driven pending bits
    if (!CSR_RW.has(n)) throw new Fault(2, insn);
    switch(n) {
      case MSTATUS: value &= 0x1888; if ((value & 0x1800) !== 0x1800) value &= ~0x1800; break;
      case MIE: value &= 0x88; break;
      case MTVEC: if ((value & 3) > 1) value &= ~3; break;
      case MEPC: value &= ~3; break;
      case 0x306: value &= 7; break;
      case 0x320: value &= 5; break;
    }
    this.csr[n] = value;
  }
  step() {
    if (this.bus.stopped || this.fault) return false;
    this.bus.tick();
    if (!(this.csr[0x320] & 1)) this.cycles++;
    const pending = this.bus.pending & this.csr[MIE];
    if (pending && (this.priv < 3 || (this.csr[MSTATUS] & 8))) {
      this.trap(pending & 8 ? 3 : 7, 0, true);
      return true;
    }
    if (pending) this.waiting = false;
    if (this.waiting) return true;
    try {
      const inst = this.bus.load(this.pc, 4, true);
      this.execute(inst);
      this.reg[0] = 0;
      if (!(this.csr[0x320] & 4)) this.retired++;
    } catch (e) {
      if (!(e instanceof Fault)) throw e;
      this.trap(e.cause,e.value);
    }
    return !this.fault && !this.bus.stopped;
  }
  run(budget = 50000) {
    let n = 0;
    while (n < budget && !this.fault && !this.bus.stopped) { this.step(); n++; }
    return n;
  }
  execute(i) {
    const r = this.reg, op = i & 127, rd = (i >>> 7) & 31, f3 = (i >>> 12) & 7,
      rs1 = (i >>> 15) & 31, rs2 = (i >>> 20) & 31, f7 = i >>> 25;
    const a = r[rs1], b = r[rs2], imm = i >> 20;
    let next = U(this.pc + 4), result, target;
    const illegal = () => { throw new Fault(2, i); };
    const jump = x => { if (x & 3) throw new Fault(0,x); next = U(x); };
    switch(op) {
      case 0x37: result = i & 0xfffff000; break;
      case 0x17: result = this.pc + (i & 0xfffff000); break;
      case 0x6f:
        target = sx(((i >>> 31) << 20) | (((i >>> 12)&255)<<12) | (((i >>> 20)&1)<<11) | (((i >>> 21)&1023)<<1),21);
        result=next; jump(this.pc + target); break;
      case 0x67: if(f3) illegal(); result=next; jump((a+imm)&~1); break;
      case 0x63: {
        const offset = sx(((i>>>31)<<12)|(((i>>>7)&1)<<11)|(((i>>>25)&63)<<5)|(((i>>>8)&15)<<1),13);
        let taken;
        switch(f3){case 0:taken=a===b;break;case 1:taken=a!==b;break;case 4:taken=S(a)<S(b);break;case 5:taken=S(a)>=S(b);break;case 6:taken=a<b;break;case 7:taken=a>=b;break;default:illegal();}
        if(taken)jump(this.pc+offset);break;
      }
      case 0x03: {
        const addr=U(a+imm);
        switch(f3){case 0:result=sx(this.bus.load(addr,1),8);break;case 1:result=sx(this.bus.load(addr,2),16);break;case 2:result=this.bus.load(addr,4);break;case 4:result=this.bus.load(addr,1);break;case 5:result=this.bus.load(addr,2);break;default:illegal();}
        break;
      }
      case 0x23: {
        const addr=U(a+sx((f7<<5)|rd,12));
        if(f3>2)illegal(); this.bus.store(addr,1<<f3,b); break;
      }
      case 0x13:
        switch(f3){
          case 0:result=a+imm;break;case 2:result=+(S(a)<imm);break;case 3:result=+(a<U(imm));break;
          case 4:result=a^imm;break;case 6:result=a|imm;break;case 7:result=a&imm;break;
          case 1:if(f7!==0)illegal();result=a<<rs2;break;
          case 5:if(f7!==0&&f7!==32)illegal();result=f7?a>>rs2:a>>>rs2;break;
        }break;
      case 0x33:
        if(f7===1){
          switch(f3){
            case 0:result=Math.imul(a,b);break;
            case 1:result=Number((BigInt(S(a))*BigInt(S(b)))>>32n);break;
            case 2:result=Number((BigInt(S(a))*BigInt(b))>>32n);break;
            case 3:result=Number((BigInt(a)*BigInt(b))>>32n);break;
            case 4:result=b===0?-1:Math.trunc(S(a)/S(b));break;
            case 5:result=b===0?0xffffffff:Math.floor(a/b);break;
            case 6:result=b===0?a:S(a)%S(b);break;
            case 7:result=b===0?a:a%b;break;
          }
        }else{
          if(f7!==0 && !(f7===32&&(f3===0||f3===5)))illegal();
          switch(f3){case 0:result=f7?a-b:a+b;break;case 1:result=a<<(b&31);break;case 2:result=+(S(a)<S(b));break;case 3:result=+(a<b);break;case 4:result=a^b;break;case 5:result=f7?a>>(b&31):a>>>(b&31);break;case 6:result=a|b;break;case 7:result=a&b;break;}
        }break;
      case 0x0f: if(f3!==0&&f3!==1)illegal();break; // fence / fence.i (single hart)
      case 0x73:
        if(f3===0){
          if(i===0x73)throw new Fault(this.priv===3?11:8,0);
          if(i===0x00100073)throw new Fault(3,this.pc);
          if(i===0x30200073){
            if(this.priv!==3)illegal();
            const m=this.csr[MSTATUS];
            this.priv=(m>>>11)&3;
            this.csr[MSTATUS]=(m&~0x1888)|((m&0x80)>>>4)|0x80;
            jump(this.csr[MEPC]);
          }else if(i===0x10500073){if(this.priv!==3)illegal();this.waiting=true;}
          else illegal();
        }else{
          if(f3===4)illegal();
          const csr=i>>>20, val=f3&4?rs1:a, kind=f3&3;
          const old=this.readCSR(csr,i);
          if(kind===1||rs1!==0)this.writeCSR(csr,kind===1?val:kind===2?old|val:old&~val,i);
          result=old;
        }break;
      default: illegal();
    }
    if(result!==undefined && rd!==0)r[rd]=U(result);
    this.pc=next;
  }
  snapshot() {
    return {pc:this.pc,registers:Array.from(this.reg),privilege:this.priv===3?'M':'U',cycles:this.cycles.toString(),retired:this.retired.toString(),fault:this.fault,halted:this.bus.stopped,waiting:this.waiting,lastTrap:this.lastTrap};
  }
}

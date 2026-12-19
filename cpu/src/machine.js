// WPU physical bus: RAM, polling NS16550-like UART, CLINT timer, host control.
export const RAM_BASE = 0x80000000;
export const UART = 0x10000000;
export const CONTROL = 0x10001000;
export const CLINT = 0x02000000;
export class Fault extends Error {
  constructor(cause, value) { super(`CPU trap ${cause} at 0x${(value >>> 0).toString(16)}`); this.cause = cause; this.value = value >>> 0; }
}
export class Machine {
  constructor({ memorySize = 16 * 1024 * 1024, onOutput = () => {} } = {}) {
    if (!Number.isInteger(memorySize) || memorySize < 1024 * 1024 || memorySize > 256 * 1024 * 1024) throw new Error('RAM must be 1–256 MiB');
    this.ram = new Uint8Array(memorySize);
    this.view = new DataView(this.ram.buffer);
    this.onOutput = onOutput;
    this.rx = [];
    this.appEntry = 0;
    this.stopped = false;
    this.ticks = 0n;
    this.compare = 0xffffffffffffffffn;
    this.msip = 0;
  }
  offset(address, size) {
    const off = (address >>> 0) - RAM_BASE;
    return off >= 0 && off + size <= this.ram.length ? off : -1;
  }
  inject(text) {
    for (const ch of new TextEncoder().encode(text)) {
      if (this.rx.length < 65536) this.rx.push(ch);
    }
  }
  tick(n = 1) { this.ticks += BigInt(n); }
  get pending() { return (this.msip ? 8 : 0) | (this.ticks >= this.compare ? 128 : 0); }
  load(address, size, fetch = false) {
    address >>>= 0;
    if (address % size) throw new Fault(fetch ? 0 : 4, address);
    const off = this.offset(address, size);
    if (off >= 0) return size === 1 ? this.view.getUint8(off) : size === 2 ? this.view.getUint16(off, true) : this.view.getUint32(off, true);
    if (!fetch && size === 1 && address >= UART && address < UART + 8) {
      if (address === UART) return this.rx.shift() ?? 0;
      if (address === UART + 5) return 0x60 | (this.rx.length ? 1 : 0);
      return 0;
    }
    if (!fetch && size === 4) {
      if (address === CONTROL) return this.appEntry;
      if (address === CLINT) return this.msip;
      if (address === CLINT + 0x4000) return Number(this.compare & 0xffffffffn);
      if (address === CLINT + 0x4004) return Number(this.compare >> 32n);
      if (address === CLINT + 0xbff8) return Number(this.ticks & 0xffffffffn);
      if (address === CLINT + 0xbffc) return Number((this.ticks >> 32n) & 0xffffffffn);
    }
    throw new Fault(fetch ? 1 : 5, address);
  }
  store(address, size, value) {
    address >>>= 0; value >>>= 0;
    if (address % size) throw new Fault(6, address);
    const off = this.offset(address, size);
    if (off >= 0) {
      if (size === 1) this.view.setUint8(off, value);
      else if (size === 2) this.view.setUint16(off, value, true);
      else this.view.setUint32(off, value, true);
      return;
    }
    if (size === 1 && address >= UART && address < UART + 8) {
      if (address === UART) this.onOutput(value & 255);
      return;
    }
    if (size === 4) {
      if (address === CONTROL + 4 && value === 0x5555) { this.stopped = true; return; }
      if (address === CLINT) { this.msip = value & 1; return; }
      if (address === CLINT + 0x4000) { this.compare = (this.compare & 0xffffffff00000000n) | BigInt(value); return; }
      if (address === CLINT + 0x4004) { this.compare = (this.compare & 0xffffffffn) | (BigInt(value) << 32n); return; }
    }
    throw new Fault(7, address);
  }
  writeBytes(address, bytes) {
    const off = this.offset(address, bytes.length);
    if (off < 0) throw new Error('Image extends outside RAM');
    this.ram.set(bytes, off);
  }
}

OUTPUT_ARCH(riscv)
ENTRY(_start)
PHDRS { app PT_LOAD FLAGS(7); }
SECTIONS {
  . = 0x80040000;
  .text : { *(.text .text.*) } :app
  .rodata : { *(.rodata .rodata.*) } :app
  .data : { *(.data .data.* .sdata .sdata.*) } :app
  .bss : { *(.bss .bss.* .sbss .sbss.* COMMON) } :app
  /DISCARD/ : { *(.eh_frame*) *(.comment*) *(.riscv.attributes) }
  ASSERT(. < 0x800e0000, "Application exceeds WPU app memory")
}

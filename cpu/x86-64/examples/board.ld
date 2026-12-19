ENTRY(_start)
PHDRS { program PT_LOAD FLAGS(5); data PT_LOAD FLAGS(6); }
SECTIONS {
  . = 0x1000;
  .text : { *(.text*) } :program
  .rodata : { *(.rodata*) } :program
  . = ALIGN(0x1000);
  .data : { *(.data*) } :data
  .bss : { *(.bss*) *(COMMON) } :data
  /DISCARD/ : { *(.comment*) *(.note*) *(.eh_frame*) }
}

# WPU Monitor OS: guest machine code, UART shell and U-mode syscall dispatcher.
.option norvc
.text
.global _start
_start:
    li sp, 0x8003f000
    csrw mscratch, sp
    la t0, trap
    csrw mtvec, t0
    la a0, banner
    call puts
prompt:
    la a0, prompt_text
    call puts
    la s0, buffer
    li s1, 0
read_loop:
    call getc
    li t0, 13
    beq a0, t0, line_done
    li t0, 10
    beq a0, t0, line_done
    li t0, 8
    beq a0, t0, backspace
    li t0, 127
    beq a0, t0, backspace
    li t0, 32
    bltu a0, t0, read_loop
    li t0, 126
    bltu t0, a0, read_loop
    li t0, 63
    bgeu s1, t0, read_loop
    add t0, s0, s1
    sb a0, 0(t0)
    addi s1, s1, 1
    call putc
    j read_loop
backspace:
    beq s1, zero, read_loop
    addi s1, s1, -1
    la a0, erase
    call puts
    j read_loop
line_done:
    add t0, s0, s1
    sb zero, 0(t0)
    li a0, 10
    call putc
    beq s1, zero, prompt
    mv a0, s0
    la a1, cmd_help
    call equals
    bne a0, zero, do_help
    mv a0, s0
    la a1, cmd_info
    call equals
    bne a0, zero, do_info
    mv a0, s0
    la a1, cmd_run
    call equals
    bne a0, zero, do_run
    mv a0, s0
    la a1, cmd_halt
    call equals
    bne a0, zero, do_halt
    la a0, unknown
    call puts
    j prompt
do_help:
    la a0, help_text
    call puts
    j prompt
do_info:
    la a0, info_text
    call puts
    j prompt
do_run:
    li t0, 0x10001000
    lw t1, 0(t0)
    beq t1, zero, no_app
    csrw mepc, t1
    csrw mscratch, sp
    li t0, 0
    csrw mstatus, t0
    li sp, 0x800ff000
    li a0, 0
    mret
no_app:
    la a0, no_app_text
    call puts
    j prompt
do_halt:
    la a0, halt_text
    call puts
    li t0, 0x10001004
    li t1, 0x5555
    sw t1, 0(t0)
    j do_halt
# M-mode trap: swap into the kernel stack on U-mode exceptions.
# Volatile t0/t1 are preserved on returning syscalls.
.balign 4
trap:
    csrrw sp, mscratch, sp
    addi sp, sp, -16
    sw t0, 0(sp)
    sw t1, 4(sp)
    csrr t0, mstatus
    li t1, 0x1800
    and t0, t0, t1
    bne t0, zero, kernel_fault
    csrr t0, mcause
    li t1, 8
    bne t0, t1, app_fault
    beq a7, zero, app_exit
    li t1, 1
    beq a7, t1, syscall_putc
    li t1, 2
    beq a7, t1, syscall_getc
    li a0, -38
    j syscall_return
syscall_putc:
    li t0, 0x10000000
    sb a0, 0(t0)
    li a0, 0
    j syscall_return
syscall_getc:
    li t0, 0x10000000
    lbu t1, 5(t0)
    andi t1, t1, 1
    beq t1, zero, syscall_getc
    lbu a0, 0(t0)
syscall_return:
    csrr t0, mepc
    addi t0, t0, 4
    csrw mepc, t0
    lw t0, 0(sp)
    lw t1, 4(sp)
    addi sp, sp, 16
    csrrw sp, mscratch, sp
    mret
kernel_fault:
    li sp, 0x8003f000
    la a0, kernel_fault_text
    call puts
    j do_halt
app_fault:
    la a0, fault_text
    j app_return
app_exit:
    la a0, exit_text
app_return:
    li sp, 0x8003f000
    csrw mscratch, sp
    call puts
    j prompt

putc:
    li t0, 0x10000000
    sb a0, 0(t0)
    ret
getc:
    li t0, 0x10000000
wait_char:
    lbu t1, 5(t0)
    andi t1, t1, 1
    beq t1, zero, wait_char
    lbu a0, 0(t0)
    ret
puts:
    li t0, 0x10000000
puts_loop:
    lbu t1, 0(a0)
    beq t1, zero, puts_done
    sb t1, 0(t0)
    addi a0, a0, 1
    j puts_loop
puts_done:
    ret
equals:
    lbu t0, 0(a0)
    lbu t1, 0(a1)
    bne t0, t1, not_equal
    beq t0, zero, equal
    addi a0, a0, 1
    addi a1, a1, 1
    j equals
not_equal:
    li a0, 0
    ret
equal:
    li a0, 1
    ret
banner:
    .asciz "WPU Monitor OS 0.1\nRV32IM guest kernel booted from ELF.\nType help for commands.\n"
prompt_text:
    .asciz "wpu> "
cmd_help:
    .asciz "help"
cmd_info:
    .asciz "info"
cmd_run:
    .asciz "run"
cmd_halt:
    .asciz "halt"
help_text:
    .asciz "help - show commands\ninfo - platform information\nrun  - execute loaded RV32 ELF in U mode\nhalt - power off\n"
info_text:
    .asciz "RV32IM / single hart / flat physical memory / UART / M and U modes\n"
unknown:
    .asciz "Unknown command. Try help.\n"
no_app_text:
    .asciz "No guest executable loaded.\n"
halt_text:
    .asciz "System halted.\n"
exit_text:
    .asciz "\nProgram exited.\n"
kernel_fault_text:
    .asciz "Kernel fault. System stopping.\n"
fault_text:
    .asciz "\nProgram trapped. Returning to monitor.\n"
erase:
    .asciz "\b \b"
.balign 4
buffer:
    .space 64

# Independent RV32 ELF application. a7=1 writes a byte, a7=0 exits.
.option norvc
.text
.global _start
_start:
    la s0, message
print:
    lbu a0, 0(s0)
    beq a0, zero, calculate
    li a7, 1
    ecall
    addi s0, s0, 1
    j print
calculate:
    li t2, 6
    li t3, 7
    mul t4, t2, t3
    li t5, 10
    divu a0, t4, t5
    addi a0, a0, 48
    li a7, 1
    ecall
    remu a0, t4, t5
    addi a0, a0, 48
    ecall
    li a0, 10
    ecall
    li a7, 0
    ecall
    j _start
message:
    .asciz "Hello from an independent RISC-V ELF executable!\n6 x 7 = "

/* Freestanding application for the Monitor OS ABI; not a Linux executable. */
static inline long syscall(long number, long argument) {
    register long a0 __asm__("a0") = argument;
    register long a7 __asm__("a7") = number;
    __asm__ volatile("ecall" : "+r"(a0) : "r"(a7) : "memory");
    return a0;
}
void _start(void) {
    const char *msg = "Hello from compiled C!\n";
    while (*msg) syscall(1, *msg++);
    syscall(0, 0);
    for (;;) {}
}

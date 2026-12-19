// Freestanding program for WPU's flat x86-64 board, not Linux userspace.
#include <stdint.h>
#define UART ((volatile uint8_t *)0x00fff000UL)
static volatile uint64_t left=6, right=7;
static void print(const char *s) {
    while (*s) UART[1]=(uint8_t)*s++;
}
void _start(void) {
    uint64_t product=left*right;
    print("Compiled C on WPU x86-64: 6 * 7 = ");
    UART[1]=(uint8_t)('0'+product/10);
    UART[1]=(uint8_t)('0'+product%10);
    UART[1]='\n';
    UART[2]=1;
    for (;;) {}
}

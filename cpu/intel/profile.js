// Intel and AMD share the generic IA-32 CPU engine (not vendor CPUID spoofing).
export default Object.freeze({id:'intel',title:'Intel-compatible x86 PC',architecture:'IA-32',engine:'v86',ramMiB:128,route:'../index.html?profile=intel',limitations:'Generic 32-bit x86 machine; not exact Core/Xeon silicon.'});

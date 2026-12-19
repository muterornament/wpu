export default Object.freeze({
  id:'nvidia',title:'NVIDIA CPU platform compatibility',
  legacy:'ARMv7-A instruction-family compatibility via generic ARM Versatile Express',
  route:'../arm/',engine:'arm-js',
  arm64:false,gpu:false,cuda:false,
  limitations:'Not a Tegra board, Grace CPU, NVIDIA GPU or CUDA emulator. ARMv7 VExpress-compatible images only.'
});

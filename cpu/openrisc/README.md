# OpenRISC 1000 full-system workbench

This board integrates jor1k's upstream JavaScript OpenRISC interpreter/virtual SoC, not a fake shell.

From cpu/:
```
npm run setup:openrisc
npm run test:openrisc
npm start
```

Then choose OpenRISC Linux and Boot machine. Linux 5.8 boots a real BusyBox shell; try uname -a, echo hello, ls, cat /proc/cpuinfo. The headless test runs the exact worker against a local file-backed XHR shim and verifies a shell command. The serial console is not a graphical desktop. The UI has no guest network bridge, persistent storage or complete terminal escape handling.

Local custom OR1K kernel loading is experimental. RTEMS is not offered because its upstream image failed the boot smoke test. No compatibility with arbitrary OR1K boards is implied. The Linux filesystem is a small upstream prebuilt 9P sysroot. The installer requires Internet access on first use, or use `node tools/setup-openrisc.mjs /path/to/jor1k /path/to/jor1k-sysroot` with the matching revisions. Subsequent use is local.

## Upstream source and licensing

- jor1k: https://github.com/s-macke/jor1k/tree/3c7103badda04aa899df779a258b7f2c22f04b95 (license installed along with worker).
- Linux and BusyBox prebuilt guest images: https://github.com/s-macke/jor1k-sysroot/tree/4c4219592a7ea3c9c8510ec00801c24c01f25cc0 (upstream component licenses apply).
- See manifest.json for exact paths and Git blob hashes. The assets are retrieved from upstream by the user rather than redistributed in this repository. The manifest covers the minimal BusyBox filesystem for a serial shell, not all optional upstream programs.

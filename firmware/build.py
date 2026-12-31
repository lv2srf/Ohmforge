#!/usr/bin/env python3
"""Compiles the Ohmforge runtime for each board into firmware/bin. You only need this after changing firmware/ohmforge.

Needs arduino-cli with the cores arduino:avr, esp32:esp32 and rp2040:rp2040, and the Servo library.
Pass --config-file FILE to use another arduino-cli configuration for the Pico core.
"""
import gzip, json, pathlib, shutil, subprocess, sys, tempfile
root = pathlib.Path(__file__).resolve().parent
out = root / 'bin'; out.mkdir(exist_ok=True)
cfg = sys.argv[sys.argv.index('--config-file') + 1:][:1] if '--config-file' in sys.argv else []
only = [a for a in sys.argv[1:] if a in ('uno', 'esp32s3', 'pico')] or ['uno', 'esp32s3', 'pico']

def build(fqbn, extra=()):
    d = pathlib.Path(tempfile.mkdtemp(prefix='ohmfw_'))
    r = subprocess.run(['arduino-cli', *extra, 'compile', '-b', fqbn, '--output-dir', str(d), '--warnings', 'default', str(root / 'ohmforge')], capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr[-6000:])
    shutil.rmtree(root / 'ohmforge' / 'build', ignore_errors=True)   # the ESP32 core leaves copies here
    print('\n'.join(l for l in (r.stdout + r.stderr).splitlines() if 'Sketch uses' in l or 'Global var' in l or ('warning' in l and 'ohmforge' in l)))
    return d

def ihex(p):
    mem = {}; base = 0
    for l in p.read_text().split():
        b = bytes.fromhex(l[1:]); n, a, t = b[0], b[1] << 8 | b[2], b[3]
        if t == 0:
            for i in range(n): mem[base + a + i] = b[4 + i]
        elif t == 2: base = (b[4] << 8 | b[5]) << 4
        elif t == 4: base = (b[4] << 8 | b[5]) << 16
    return bytes(mem.get(i, 255) for i in range(max(mem) + 1))

def save(name, parts):   # parts: [(address, bytes)]
    index = []; blob = b''
    for a, b in parts: index.append([a, len(b)]); blob += b
    (out / f'{name}.gz').write_bytes(gzip.compress(blob, 9, mtime=0))
    (out / f'{name}.json').write_text(json.dumps(index))
    print(f'{name}: {len(blob)} bytes, {(out / (name + ".gz")).stat().st_size} packed, {index}')

if 'uno' in only:
    d = build('arduino:avr:uno'); b = ihex(d / 'ohmforge.ino.hex')
    if len(b) > 0x6C00: sys.exit(f'The Uno runtime is {len(b) - 0x6C00} bytes too big.')
    save('uno', [(0, b)]); shutil.rmtree(d)
if 'esp32s3' in only:
    d = build('esp32:esp32:esp32s3:CDCOnBoot=cdc,FlashMode=dio')
    boot = next(pathlib.Path.home().glob('.arduino15/packages/esp32/hardware/esp32/*/tools/partitions/boot_app0.bin'))
    save('esp32s3', [(0, (d / 'ohmforge.ino.bootloader.bin').read_bytes()), (0x8000, (d / 'ohmforge.ino.partitions.bin').read_bytes()), (0xE000, boot.read_bytes()), (0x10000, (d / 'ohmforge.ino.bin').read_bytes())]); shutil.rmtree(d)
if 'pico' in only:
    d = build('rp2040:rp2040:rpipico', ['--config-file', cfg[0]] if cfg else []); save('pico', [(0x10000000, (d / 'ohmforge.ino.bin').read_bytes())]); shutil.rmtree(d)

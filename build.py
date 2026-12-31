#!/usr/bin/env python3
"""Joins src/ into one portable file: Ohmforge.html"""
import base64, json, pathlib, sys
root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
js = '(() => {\n' + '\n'.join(p.read_text() for p in sorted(src.glob('[0-9]*.js'))) + '\n})();'
# the board runtimes (built by firmware/build.py) and the drivers that go into exported C++ sketches
fw = {k: {'i': json.loads((root / f'firmware/bin/{k}.json').read_text()), 'z': base64.b64encode((root / f'firmware/bin/{k}.gz').read_bytes()).decode()} for k in ('uno', 'esp32s3', 'pico')}
data = 'const FIRMWARE=' + json.dumps(fw) + ',DRIVERS_H=' + json.dumps((root / 'firmware/ohmforge/drivers.h').read_text()) + ';\n'
js = js.replace('(() => {\n', '(() => {\n' + data, 1)
if '</script' in js.lower():
    sys.exit('A source file contains a closing script tag.')
html = (src / 'index.html').read_text().replace('/*CSS*/', (src / 'style.css').read_text()).replace('/*JS*/', js)
(root / 'Ohmforge.html').write_text(html)
print(f'Ohmforge.html  {len(html)/1024:.0f} KB')

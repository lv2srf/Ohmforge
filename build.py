#!/usr/bin/env python3
"""Joins src/ into one portable file: Ohmforge.html"""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
js = '(() => {\n' + '\n'.join(p.read_text() for p in sorted(src.glob('[0-9]*.js'))) + '\n})();'
if '</script' in js.lower():
    sys.exit('A source file contains a closing script tag.')
html = (src / 'index.html').read_text().replace('/*CSS*/', (src / 'style.css').read_text()).replace('/*JS*/', js)
(root / 'Ohmforge.html').write_text(html)
print(f'Ohmforge.html  {len(html)/1024:.0f} KB')

#!/usr/bin/env python3
"""Frame rates (real GPU and no 3D graphics at all), voice, exported C++, window sizes."""
import os, shutil, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Chrome
GAME = 'file://' + os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'Ohmforge.html')
SHOT = sys.argv[1] if len(sys.argv) > 1 else None
fails = 0
def check(n, ok, d=''):
    global fails
    fails += not ok
    print(('  ok   ' if ok else '  FAIL ')+n+(f'  [{d}]' if d != '' else ''))
FPS = "new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;const e=performance.now()-t;e>3000?r(n/e*1000):requestAnimationFrame(f)};requestAnimationFrame(f)})"
GPU = ['--use-angle=gl-egl', '--ignore-gpu-blocklist']
for label, q, args, size in (('Radeon, 1440x860', '', GPU, (1440,860)), ('Radeon, 1920x1080', '', GPU, (1920,1080)), ('no 3D graphics, 1440x860', '?soft', ['--disable-gpu'], (1440,860))):
    print('\nFrame rate: '+label); c = Chrome(size=size, args=args); c.goto(GAME+q, 2); c.js("OHM.Settings.tts=false")
    def m(n):
        c.pump(2.5); f = c.js(FPS, 20); check(n, f >= 30, f'{f:.0f} fps')
    m('home')
    c.js("OHM.App.go('circuit',{name:'x',data:OHM.CEX.night?(OHM.CEX.night.make?OHM.CEX.night.make():OHM.CEX.night):Object.values(OHM.CEX)[0].make()})"); c.js("document.querySelector('.screen.on .btn.run').click()"); m('circuit running')
    c.js("OHM.App.go('robot',{data:OHM.BP.hexapod.make(),mode:'build'})"); m('robot build (hexapod)')
    for a, bp in (('rough','hexapod'),('sort','picker'),('dozer','dozer'),('avoid','dodger')):
        c.js(f"OHM.App.go('robot',{{mission:OHM.ARENAS.{a},data:OHM.BP.{bp}.make()}})"); c.pump(.2); c.js("document.querySelector('.screen.on .btn.run').click()"); m('arena '+a)
    if SHOT: c.shot(f'{SHOT}/40_{label.split(",")[0].replace(" ","_")}_{size[0]}.png')
    check('no console errors', not c.logs, c.logs); c.close()

print('\nVoice'); c = Chrome(args=GPU); c.goto(GAME, 2)
c.js("window.S=[];const o=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{S.push(u.text);o(u)};OHM.Settings.tts=true;OHM.App.go('learn')"); c.pump(.3); c.js("document.querySelector('[data-lesson=light]').click()"); c.pump(.5)
check('lesson step is spoken', c.js("S.length") > 0, c.js("S[0]")); check('no markup is read out', '<' not in ''.join(c.js("S"))); n = c.js("S.length"); c.js("document.querySelector('.coach .btn.primary').click()"); c.pump(.5); check('next step is spoken', c.js("S.length") > n)
print('  voices:', c.js("speechSynthesis.getVoices().length"), '| speaking:', c.js("speechSynthesis.speaking"))
c.js("OHM.Settings.tts=false"); k = c.js("S.length"); c.js("document.querySelector('.coach .btn.primary')&&OHM.Coach.next()"); c.pump(.3); check('mute stops speech', c.js("S.length") == k)
c.js("delete window.speechSynthesis"); print('\nExported C++')
srcs = c.js("[...Object.entries(OHM.BP).map(([k,b])=>['robot '+k,OHM.toCpp(b.make().prog,true)]),...Object.entries(OHM.CEX).map(([k,e])=>['circuit '+k,(d=>{const m=d.parts.find(p=>p.prog||p.props&&p.props.prog);return m?OHM.toCpp(m.prog||m.props.prog,false):''})(e.make?e.make():e)])].filter(x=>x[1])")
print('  programs exported:', len(srcs)); check('every program has setup and loop', all('void setup()' in s and 'void loop()' in s and s.count('{') == s.count('}') and s.count('(') == s.count(')') for _, s in srcs)); 
if SHOT:
    os.makedirs(SHOT+'/cpp', exist_ok=True)
    for k, s in srcs: open(f"{SHOT}/cpp/{k.replace(' ','_')}.ino", 'w').write(s)
c.close()
print('\nWindow sizes')
for w, hh in ((1280,720),(1024,700),(820,1100),(390,800)):
    c = Chrome(size=(w,hh), args=GPU); c.goto(GAME, 1.5); c.js("OHM.Settings.tts=false"); bad = []
    for name, go in (('home',"OHM.App.go('home')"),('learn',"OHM.App.go('learn')"),('missions',"OHM.App.go('missions')"),('projects',"OHM.App.go('projects')"),('codex',"OHM.App.go('codex')"),('circuit',"OHM.App.go('circuit',{name:'x',data:Object.values(OHM.CEX)[3].make()})"),('robot',"OHM.App.go('robot',{data:OHM.BP.dodger.make(),mode:'build'})")):
        c.js(go); c.pump(.4)
        o = c.js("(()=>[...document.querySelectorAll('.screen.on button')].filter(e=>e.offsetParent&&!e.closest('.scroll,.pal,.palette,[data-scroll]')).filter(e=>{let p=e.parentElement;while(p&&p!==document.body){const s=getComputedStyle(p);if(/auto|scroll/.test(s.overflowX+s.overflowY))return false;p=p.parentElement}const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1)}).map(e=>e.textContent||e.getAttribute('aria-label')))()")
        if o: bad.append((name, o[:4]))
        if SHOT: c.shot(f'{SHOT}/50_{w}_{name}.png')
    check(f'{w}x{hh}: every button on screen', not bad, bad or ''); c.close()
print(f'\n{fails} failure(s)'); sys.exit(1 if fails else 0)

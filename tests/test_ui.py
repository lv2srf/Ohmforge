#!/usr/bin/env python3
"""Interface tests with real mouse and keyboard events. Pass a folder to also save screenshots."""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Chrome
GAME = 'file://' + os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'Ohmforge.html')
SHOT = sys.argv[1] if len(sys.argv) > 1 else None
c = Chrome(size=(1440, 860), args=['--use-angle=gl-egl', '--ignore-gpu-blocklist']); c.goto(GAME, 2); c.js("OHM.Settings.tts=false")
fails = 0
def check(n, ok, d=''):
    global fails
    if not ok: fails += 1
    print(('  ok   ' if ok else '  FAIL ')+n+(f'  [{d}]' if d != '' else ''))
def shot(n):
    if SHOT: c.shot(f'{SHOT}/{n}.png')
def group(t): print('\n'+t)
def rect(sel, i=0): 
    r = c.js(f"(()=>{{const e=[...document.querySelectorAll({sel!r})].filter(x=>x.offsetParent)[{i}];if(!e)return null;e.scrollIntoView({{block:'nearest'}});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r.width,r.height]}})()")
    if not r: raise Exception('not on screen: '+sel)
    return r
def click(sel, i=0): r = rect(sel, i); c.click(r[0], r[1]); c.pump(.12)
def ctext(t, scope='button', _n=0):
    Q = (f"(()=>{{const e=[...document.querySelectorAll({scope!r})].filter(x=>x.offsetParent&&x.textContent.trim().startsWith({t!r})).pop();if(!e)return null;e.scrollIntoView({{block:'nearest'}});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}})()")
    r = c.js(Q)
    if not r: raise Exception('no button '+t)
    if _n < 12:
        c.pump(.08); r2 = c.js(Q)
        if r2 != r: return ctext(t, scope, _n+1)
    c.click(*r); c.pump(.15)
J = c.js

group('Menus'); shot('01_home')
for t, n in (('Academy','learn'),('Missions','missions'),('Projects','projects'),('Parts library','codex')):
    ctext(t); check(t+' opens', J("OHM.App.cur.name") == n); c.pump(.4); shot('02_'+n); click('.screen.on [aria-label="Home"]')
ctext('Settings'); shot('03_settings'); check('settings dialog', J("!!document.querySelector('.modal')")); c.key('Escape', vk=27); check('Escape closes it', not J("!!document.querySelector('.modal')"))

group('Circuit lab by hand'); ctext('Circuit lab'); c.pump(.3)
st = rect('.screen.on .stage'); L, T = st[0]-st[2]/2, st[1]-st[3]/2
def dropc(part, x, y): r = rect(f'.screen.on .pcard[data-part="{part}"]'); c.drag(r[0], r[1], L+x, T+y); c.pump(.08)
dropc('bat5', 220, 420); dropc('res', 420, 300); dropc('led', 600, 380)
check('three parts dropped', J("OHM.CircuitScreen.circuit.parts.map(p=>p.type).join()") == 'bat5,res,led', J("OHM.CircuitScreen.circuit.parts.map(p=>p.type).join()"))
def pin(t, p, scr='CircuitScreen'):
    return J(f"""(()=>{{const s=OHM.CircuitScreen,b=s.bench,q=s.circuit.parts.find(x=>x.type==='{t}'),d=OHM.P['{t}'].pinMap['{p}'],a=(q.rot||0)*Math.PI/2,x=q.x+d.x*Math.cos(a)-d.y*Math.sin(a),y=q.y+d.x*Math.sin(a)+d.y*Math.cos(a);return b.toPage(x,y)}})()""")
def wire(a, pa, b, pb): p, q = pin(a, pa), pin(b, pb); c.drag(*p, *q); c.pump(.06)
wire('bat5','+','res','1'); wire('res','2','led','A')
p, q = pin('led','K'), pin('bat5','−'); c.click(*p); c.mouse('mouseMoved',*q); c.click(*q); c.pump(.1)
check('two wires dragged and one clicked', J("OHM.CircuitScreen.circuit.wires.length") == 3)
click('.screen.on .btn.run'); c.pump(1.2); check('LED is lit', J("(()=>{const s=OHM.CircuitScreen;return s.sim.st[s.circuit.parts[2].id].lit>.5})()")); shot('04_circuit_led')
c.key(' ', 'Space', 32); c.pump(.1); check('Space stops it', J("!OHM.CircuitScreen.sim"))
n = J("OHM.CircuitScreen.circuit.parts.length"); r = J("(()=>{const s=OHM.CircuitScreen,p=s.circuit.parts[1];return s.bench.toPage(p.x,p.y)})()"); c.click(*r); c.key('r', 'KeyR', 82); check('R rotates', J("OHM.CircuitScreen.circuit.parts[1].rot") == 1)
c.key('Delete', vk=46); check('Delete removes part and its wires', J("OHM.CircuitScreen.circuit.parts.length") == n-1 and J("OHM.CircuitScreen.circuit.wires.length") == 1)
c.key('z', 'KeyZ', 90, 2); c.key('z', 'KeyZ', 90, 2); check('Ctrl+Z twice restores', J("OHM.CircuitScreen.circuit.parts.length===3&&OHM.CircuitScreen.circuit.wires.length===3&&OHM.CircuitScreen.circuit.parts[1].rot===0")); c.key('y', 'KeyY', 89, 2); check('Ctrl+Y redoes', J("OHM.CircuitScreen.circuit.parts[1].rot") == 1); c.key('z', 'KeyZ', 90, 2)
c.key('a', 'KeyA', 65, 2); c.key('d', 'KeyD', 68, 2); check('select all and duplicate', J("OHM.CircuitScreen.circuit.parts.length===6&&OHM.CircuitScreen.circuit.wires.length===6")); c.key('z', 'KeyZ', 90, 2)
r = J("(()=>{const s=OHM.CircuitScreen,p=s.circuit.parts[2];return[...s.bench.toPage(p.x,p.y),p.x]})()"); c.drag(r[0], r[1], r[0]+60, r[1]+20); check('dragging moves a part', J("OHM.CircuitScreen.circuit.parts[2].x") != r[2])
z = J("OHM.CircuitScreen.bench.cam.z"); c.cmd('Input.dispatchMouseEvent', type='mouseWheel', x=L+300, y=T+200, deltaX=0, deltaY=-120); c.pump(.1); check('wheel zooms', J("OHM.CircuitScreen.bench.cam.z") > z)

group('Block editor by hand'); J("OHM.App.go('circuit',{name:'T',data:OHM.mk({m:['nova8',0,60],r:['res',-60,-90],d:['led',30,-130],k:['button',140,-110]},'m.D13>r.1 r.2>d.A d.K>m.GND2 m.D2>k.1 k.2>m.GND')})"); c.pump(.3); click('.screen.on [data-tab="code"]'); c.pump(.3)
def cat(k): click(f'.screen.on .bk-cat[data-cat="{k}"]')
def pal(t): return J(f"(()=>{{const e=[...document.querySelectorAll('.screen.on .bk-pal>.bk')].find(e=>e._n.t==='{t}');e.scrollIntoView({{block:'nearest'}});const r=e.getBoundingClientRect();return[r.left+9,r.top+12]}})()")
def slot(t, k): return J(f"(()=>{{const e=[...document.querySelectorAll('.screen.on .bk-ws .slot')].find(s=>s._slot&&s._slot[0].t==='{t}'&&s._slot[1]==='{k}');const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}})()")
def loopbox(): return J("(()=>{const r=document.querySelectorAll('.screen.on .hat>.bk-list')[1].getBoundingClientRect();return[r.left+30,r.bottom-8]})()")
def prog(scr='CircuitScreen'): return J(f"(()=>{{const f=n=>n.t+(Object.values(n.a).some(v=>v&&v.t)?'('+Object.values(n.a).filter(v=>v&&v.t).map(f).join()+')':'')+(n.do?'{{'+n.do.map(f)+'}}':'')+(n.else?'{{'+n.else.map(f)+'}}':'');const p=OHM.{scr}.ed.get();return p.setup.map(f)+'|'+p.loop.map(f)}})()")
cat('flow'); c.drag(*pal('ifelse'), *loopbox()); cat('pins'); c.drag(*pal('button'), *slot('ifelse','c')); check('condition dropped in a slot', prog() == '|ifelse(button){}{}', prog())
bx = lambda i: J(f"(()=>{{const r=document.querySelectorAll('.screen.on .bk-ws .k-c .bk-list')[{i}].getBoundingClientRect();return[r.left+30,r.top+14]}})()")
c.drag(*pal('dwrite'), *bx(0)); c.drag(*pal('dwrite'), *bx(1)); check('blocks nested in both branches', prog() == '|ifelse(button){dwrite}{dwrite}', prog())
J("(()=>{const s=[...document.querySelectorAll('.screen.on .bk-ws select')].pop();s.value='LOW';s.dispatchEvent(new Event('change'))})()")
check('dropdown changes the program', J("OHM.CircuitScreen.ed.get().loop[0].else[0].a.v") == 'LOW')
click('.screen.on .btn.run'); c.pump(.6); shot('05_code'); a = J("(()=>{const s=OHM.CircuitScreen.sim;return s.st.m.pins.D13.v})()"); r = rect('.screen.on .bench-canvas'); q = J("OHM.CircuitScreen.bench.toPage(140,-110)"); c.mouse('mouseMoved',*q); c.mouse('mousePressed',*q); c.pump(.4); b_ = J("OHM.CircuitScreen.sim.st.m.pins.D13.v"); c.mouse('mouseReleased',*q); c.pump(.3); d = J("OHM.CircuitScreen.sim.st.m.pins.D13.v"); check('pressing the button on the bench switches the LED', (a, b_, d) == (0, 1, 0), (a, b_, d)); click('.screen.on .btn.run')
e = J("(()=>{const e=[...document.querySelectorAll('.screen.on .bk-ws .bk')].find(e=>e._n.t==='ifelse');const r=e.getBoundingClientRect();return[r.left+12,r.top+14]})()"); p = pal('dwrite'); c.drag(*e, p[0]+20, p[1]+60); check('dragging a block back to the list deletes it', prog() == '|', prog())
c.key('z', 'KeyZ', 90, 2); check('undo brings it back', prog() == '|ifelse(button){dwrite}{dwrite}', prog())
ctext('C++ view'); shot('06_cpp'); check('C++ view', 'digitalRead(2) == LOW' in J("document.querySelector('.code').textContent")); c.key('Escape', vk=27)

group('Every block shows all its inputs')
r = J("""(()=>{const E=OHM.CircuitScreen.ed,R=OHM.RobotScreen,bad=[];let n=0;for(const d of Object.values(OHM.B)){if(d.on==='r')continue;const e=E.node(OHM.b(d.id,E.defaults(d)),true),k=Object.keys(d.args).filter(a=>!d.args[a].hidden);n++;const seen=e.querySelectorAll('.slot,input,select').length;if(seen<k.length||/%[a-z]/.test(e.textContent))bad.push(d.id+' '+seen+'/'+k.length)}return[n,bad]})()"""); check('circuit blocks', r[0] > 40 and not r[1], r)
J("OHM.App.go('robot',{data:OHM.BP.hexapod.make(),mode:'code'})"); c.pump(.4); r = J("""(()=>{const E=OHM.RobotScreen.ed,bad=[];let n=0;for(const d of Object.values(OHM.B)){if(d.on==='c')continue;const e=E.node(OHM.b(d.id,E.defaults(d)),true),k=Object.keys(d.args);n++;const seen=e.querySelectorAll('.slot,input,select').length;if(seen<k.length||/%[a-z]/.test(e.textContent))bad.push(d.id+' '+seen+'/'+k.length)}return[n,bad]})()"""); check('robot blocks', r[0] > 30 and not r[1], r)
J("OHM.App.go('circuit',{name:'W',data:OHM.CEX.blink.make()})"); c.pump(.3); click('.screen.on [data-tab="code"]'); c.pump(.3)
q = J("(()=>{const e=[...document.querySelectorAll('.screen.on .bk-ws .bk')].find(e=>e._n.t==='wait').querySelector('input');const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()"); c.click(*q); c.key('a', 'KeyA', 65, 2); c.cmd('Input.insertText', text='125'); c.key('Enter', vk=13); c.pump(.2); check('a wait time can be typed in', float(J("OHM.CircuitScreen.ed.get().loop.find(n=>n.t==='wait').a.ms")) == 125, J("OHM.CircuitScreen.ed.get().loop.find(n=>n.t==='wait').a.ms"))

group('Kit modules by mouse')
def kit(k): J(f"OHM.App.go('circuit',{{name:'K',data:OHM.CEX.kit_{k}.make()}})"); c.pump(.35); J("(()=>{const s=OHM.CircuitScreen;s.bench.fit&&s.bench.fit()})()"); c.pump(.2); click('.screen.on .btn.run'); c.pump(.5)
def at(t, dx=0, dy=0): return J(f"(()=>{{const s=OHM.CircuitScreen,q=s.circuit.parts.find(p=>p.type==='{t}');return s.bench.toPage(q.x+{dx},q.y+{dy})}})()")
state = lambda t, k: J(f"(()=>{{const s=OHM.CircuitScreen,q=s.circuit.parts.find(p=>p.type==='{t}');return s.sim.st[q.id].{k}}})()"); prop = lambda t, k: J(f"OHM.CircuitScreen.circuit.parts.find(p=>p.type==='{t}').props.{k}")
kit('k_joy'); a, b_ = at('k_joy', 0, -16), at('k_joy', 40, -50); c.mouse('mouseMoved', *a); c.mouse('mousePressed', *a); c.mouse('mouseMoved', (a[0]+b_[0])/2, (a[1]+b_[1])/2, buttons=1); c.mouse('mouseMoved', *b_, buttons=1); c.pump(.2); v = (prop('k_joy','jx'), prop('k_joy','jy')); c.mouse('mouseReleased', *b_); c.pump(.3); check('joystick follows the mouse and springs back', v[0] > 80 and v[1] != 50 and (prop('k_joy','jx'), prop('k_joy','jy')) == (50, 50), [v, prop('k_joy','jx'), prop('k_joy','jy')])
c.mouse('mouseMoved', *a); c.mouse('mousePressed', *a); c.mouse('mouseReleased', *a); c.pump(.1); v = state('k_joy', 'down'); c.pump(.8); check('a click pushes the joystick down for a moment', bool(v) and not state('k_joy', 'down'), [v, state('k_joy', 'down')]); shot('60_joy')
kit('k_enc'); a = at('k_enc', 0, -19); c.mouse('mouseMoved', *a); c.mouse('mousePressed', *a); [c.mouse('mouseMoved', a[0], a[1]-i*8, buttons=1) for i in range(1, 9)]; c.pump(.3); c.mouse('mouseReleased', a[0], a[1]-64); check('the encoder turns with the mouse', prop('k_enc','turn') != 0, prop('k_enc','turn'))
kit('k_keypad'); seen = {}
for key, dx, dy in J("(()=>{const o=[],d=OHM.P.k_keypad,s={};for(let y=-d.h/2;y<d.h/2;y+=4)for(let x=-d.w/2;x<d.w/2;x+=4){d.press(s,true,{props:{key:'5'}},x,y);const k=s.key;if(k!=null&&!o.some(q=>q[0]===k))o.push([k,x+8,y+8]);d.press(s,false,{props:{key:'5'}},x,y)}return o})()"):
    a = at('k_keypad', dx, dy); c.mouse('mouseMoved', *a); c.mouse('mousePressed', *a); c.pump(.16); seen[str(key)] = state('k_keypad', 'key'); c.mouse('mouseReleased', *a); c.pump(.06)
check('all sixteen keys of the keypad', len(seen) == 16 and all(str(v) == k for k, v in seen.items()), seen)
kit('k_irrx'); a = at('remote', 0, 0); c.mouse('mouseMoved', *a); c.mouse('mousePressed', *a); c.pump(.3); v = state('remote', 'key'); c.mouse('mouseReleased', *a); check('a button of the remote', v is not None, v)
kit('k_btn'); a = at('k_btn', 0, -10); c.mouse('mouseMoved', *a); c.mouse('mousePressed', *a); c.pump(.3); v = state('k_btn', 'down'); c.mouse('mouseReleased', *a); c.pump(.1); check('button module goes down and up', bool(v) and not state('k_btn', 'down')); click('.screen.on .btn.run')
c.key('Escape', vk=27)

group('Flash dialog'); J("OHM.App.go('circuit',{name:'F',data:OHM.CEX.kit_k_dht.make()})"); c.pump(.3); ctext('Flash'); c.pump(.3); shot('61_flash')
check('opens from the top bar with steps for this board', J("/Plug the Uno/.test(document.querySelector('.modal .fl-how').textContent)")); ctext('C++ sketch', '.modal button'); c.pump(.2); check('shows the C++ sketch', 'dht11(2' in J("[...document.querySelectorAll('.modal .code')].pop().textContent")); c.key('Escape', vk=27); c.key('Escape', vk=27); check('Escape closes both', not J("!!document.querySelector('.modal')"))

group('Missions from the menu'); J("OHM.App.go('missions')"); c.pump(.3); click('[data-mission="c:night"]'); c.pump(.3); ctext('Test my build'); c.pump(.2); check('empty bench is told what is missing', 'needs' in J("document.querySelector('.screen.on .results').textContent")); ctext('Show me a working example'); c.pump(.3); ctext('Test my build'); c.pump(.4); check('example wins three stars', J("OHM.Progress.missions['c:night']") == 3); shot('07_mission')

group('Robot bay by hand'); J("OHM.App.go('robot')"); c.pump(.5)
st = rect('.screen.on .stage'); L, T = st[0]-st[2]/2, st[1]-st[3]/2
def rsock(pt, s): return J(f"(()=>{{const S=OHM.RobotScreen,q=S.socketsFor(null).find(q=>q.p.type==='{pt}'&&q.s.id==='{s}');if(!q)return null;const r=S.stage.getBoundingClientRect();return[q.x+r.left,q.y+r.top]}})()")
def putp(part, x, y): r = rect(f'.screen.on .pcard[data-part="{part}"]'); c.drag(r[0], r[1], x, y, 10); c.pump(.15)
putp('puck', L+st[2]/2, T+st[3]/2); check('frame placed', J("OHM.RobotScreen.bot.parts.length") == 1)
ctext('Mirror'); putp('motor', *rsock('puck','r2')); check('mirrored motors', J("OHM.RobotScreen.bot.parts.map(p=>p.socket).join()") == ',r2,l2', J("OHM.RobotScreen.bot.parts.map(p=>p.type+p.socket).join()"))
putp('wheelL', *rsock('motor','s')); check('mirrored wheels', J("OHM.RobotScreen.bot.parts.filter(p=>p.type==='wheelL').length") == 2)
for s in ('d3','d1'): putp('caster', *rsock('puck', s))
putp('brainS', *rsock('puck','tb')); putp('batS', *rsock('puck','tc')); putp('sonar', *rsock('puck','f1')); shot('08_build')
check('all parts attached where dropped', J("OHM.RobotScreen.bot.parts.map(p=>p.type+':'+p.socket).sort().join()") == 'batS:tc,brainS:tb,caster:d1,caster:d3,motor:l2,motor:r2,puck:null,sonar:f1,wheelL:s,wheelL:s', J("OHM.RobotScreen.bot.parts.map(p=>p.type+':'+p.socket).sort().join()"))
r = J("(()=>{const S=OHM.RobotScreen,p=S.bot.parts.find(p=>p.type==='sonar'),m=S.L.F[p.id].M,q=OHM.GL3.proj([m[12]+.05,m[13]+S.lift+.2,m[14]]),r=S.stage.getBoundingClientRect();return[q[0]+r.left,q[1]+r.top]})()"); q = rsock('puck','t1'); c.drag(*r, *q, 10); c.pump(.1); check('dragging moves a part to another mount', J("OHM.RobotScreen.bot.parts.find(p=>p.type==='sonar').socket") == 't1', J("OHM.RobotScreen.bot.parts.find(p=>p.type==='sonar').socket")); c.key('z','KeyZ',90,2); check('and undo puts it back', J("OHM.RobotScreen.bot.parts.find(p=>p.type==='sonar').socket") == 'f1')
y = J("OHM.RobotScreen.orb.yaw"); c.drag(L+40, T+st[3]-60, L+140, T+st[3]-60); check('dragging empty space orbits', J("OHM.RobotScreen.orb.yaw") != y)
click('.screen.on [data-tab="wire"]'); c.pump(.3); shot('09_wire')
sid = J("OHM.RobotScreen.bot.parts.find(p=>p.type==='sonar').id"); c.drag(*rect(f'[data-plug="{sid}"]')[:2], *rect('[data-port="P3"]')[:2]); c.pump(.1); check('plug dragged to P3', J(f"OHM.RobotScreen.bot.wires['{sid}']") == 'P3', J("JSON.stringify(OHM.RobotScreen.bot.wires)"))
c.drag(*rect(f'[data-plug="{sid}"]')[:2], *rect('[data-port="M1"]')[:2]); check('wrong port kind is refused', J(f"OHM.RobotScreen.bot.wires['{sid}']") == 'P3'); click('[data-port="P3"]'); check('clicking a port unplugs it', J(f"OHM.RobotScreen.bot.wires['{sid}']||0") == 0); ctext('Auto-wire'); check('auto-wire fixes it', J(f"OHM.RobotScreen.bot.wires['{sid}']") == 'P1')
click('.screen.on [data-tab="code"]'); c.pump(.3); ctext('Starter'); c.pump(.2); check('starter program', 'drive(rfwd,rfwd)' in prog('RobotScreen'), prog('RobotScreen'))
click('.screen.on .btn.run'); c.pump(.4); c.click(L+30, T+300) if False else None
c.cmd('Input.dispatchKeyEvent', type='keyDown', key='ArrowUp', code='ArrowUp', windowsVirtualKeyCode=38); c.pump(1.6); shot('10_drive'); c.cmd('Input.dispatchKeyEvent', type='keyUp', key='ArrowUp', code='ArrowUp', windowsVirtualKeyCode=38); check('arrow key drives the robot', J("OHM.RobotScreen.sim.dist") > 2, J("OHM.RobotScreen.sim.dist"))
click('.screen.on [data-tab="test"]'); c.pump(.3); j = rect('.screen.on .joy'); x = J("OHM.RobotScreen.sim.heading()"); c.mouse('mouseMoved', j[0], j[1]); c.mouse('mousePressed', j[0], j[1]); c.mouse('mouseMoved', j[0]+45, j[1], buttons=1); c.pump(.8); c.mouse('mouseReleased', j[0]+45, j[1]); check('on-screen stick steers', abs(J("OHM.RobotScreen.sim.heading()")-x) > 15); shot('11_test')
for k in ('Orbit','Top','Robot eye','Chase'): c.key('c','KeyC',67); c.pump(.15); check('camera '+k, k in J("OHM.RobotScreen.camB.textContent"))
click('.screen.on [aria-label="Home"]'); c.pump(.3); check('robot was saved on leaving', J("OHM.Projects.all().some(p=>p.kind==='robot'&&p.data.parts.length===10)")); ctext('Resume'); c.pump(.4); check('resume reopens it', J("OHM.RobotScreen.bot.parts.length") == 10)

group('Checkpoint dash driven by an autopilot on the remote'); J("OHM.App.go('robot',{mission:OHM.ARENAS.dash,data:OHM.BP.scout.make()})"); c.pump(.3); shot('12_dash'); click('.screen.on .btn.run')
J("""window._ap=setInterval(()=>{const S=OHM.RobotScreen,s=S.sim;if(!s){S.padV=null;return}const z=s.arena.zones[S.ms.n||0];if(!z)return;let e=Math.atan2(z.z-s.p[2],z.x-s.p[0])*57.3-s.heading();while(e>180)e-=360;while(e<-180)e+=360;S.padV=[Math.abs(e)>40?.15:.8,Math.max(-1,Math.min(1,e/30))]},30)""")
for _ in range(45):
    c.pump(1)
    if J("!!OHM.RobotScreen.results"): break
J("clearInterval(window._ap);OHM.RobotScreen.padV=null"); check('finished with stars', J("OHM.RobotScreen.results&&OHM.RobotScreen.results.stars") or 0, J("JSON.stringify(OHM.RobotScreen.results)")); shot('13_dash_done')

group('Every robot arena in the live game')
for a in ('avoid','line','beacon','dozer','rough','sort','hover'):
    J(f"OHM.App.go('robot',{{mission:OHM.ARENAS.{a},data:OHM.BP[OHM.ARENAS.{a}.bp].make()}})"); c.pump(.2); click('.screen.on .btn.run'); fps = []
    for i in range(60):
        c.pump(1); fps.append(J("OHM.Quality.fps"))
        if i == 3: shot('14_'+a)
        if J("!!OHM.RobotScreen.results"): break
    check(a, J("!!OHM.RobotScreen.results") and min(fps) > 30, f"stars {J('(OHM.RobotScreen.results||{}).stars')} after {J('((OHM.RobotScreen.results||{}).t||0).toFixed(1)')}s, lowest {min(fps):.0f} fps")

group('Lessons, each step shown and verified')
for l in J("OHM.LESSONS.map(l=>[l.id,l.steps.length])"):
    J(f"OHM.App.go('learn')"); click(f'[data-lesson="{l[0]}"]'); c.pump(.6); seen = 0; bad = ''
    for i in range(l[1]):
        stp = J("OHM.Coach.on?OHM.Coach.i:-1")
        if stp != i: bad = f'expected step {i}, at {stp}'; break
        if J("!!OHM.Coach.step.next"):
            if i == 1 or i == 0: shot('20_'+l[0])
            click('.coach .btn.primary'); c.pump(.15); continue
        pre = J("(()=>{try{return !!OHM.Coach.step.ok()}catch(e){return false}})()")
        c.pump(.25)
        rings = J("(OHM.Coach.step.hi?OHM.Coach.step.hi():[]).filter(Boolean).length")
        if pre: bad += f' step {i} already true;'
        if not rings: bad += f' step {i} has no pointer;'
        if i in (3, 8): shot(f'21_{l[0]}_{i}')
        ctext('Show me')
        for _ in range(60):
            c.pump(.2)
            if J("OHM.Coach.i") != i or not J("OHM.Coach.on"): break
        else: bad += f' step {i} never completed;'
    ok = J("[...document.querySelectorAll('.modal h2')].map(e=>e.textContent).join()") == 'Lesson complete'
    check(l[0], ok and not bad, bad); J("[...document.querySelectorAll('.modal .btn')].forEach(b=>b.getAttribute('aria-label')==='Close'&&b.click())")
check('all lessons recorded', J("Object.keys(OHM.Progress.lessons).length") == J("OHM.LESSONS.length"))

group('Lessons again, following the highlights with the mouse')
hand = shown = 0
for l in J("OHM.LESSONS.map(l=>[l.id,l.steps.length])"):
    J("OHM.App.go('learn')"); click(f'[data-lesson="{l[0]}"]'); c.pump(.7); bad = ''; need = []
    for i in range(l[1]):
        if J("OHM.Coach.on?OHM.Coach.i:-1") != i: bad = f'expected step {i}'; break
        if J("!!OHM.Coach.step.next"): click('.coach .btn.primary'); c.pump(.15); continue
        c.pump(.35); done = lambda: J("OHM.Coach.i") != i or not J("OHM.Coach.on") or J("OHM.Coach.passed")
        for _ in range(4):
            r = J("(()=>{const f=()=>(OHM.Coach.step.hi?OHM.Coach.step.hi():[]).filter(Boolean).map(r=>[r.x+r.w/2,r.y+r.h/2]);f();return f()})()")
            if len(r) == 2: c.drag(*r[0], *r[1], 10)
            elif len(r) == 1: c.click(*r[0])
            for _ in range(8):
                c.pump(.15)
                if done(): break
            if done(): break
        if done(): hand += 1
        else: shown += 1; need.append(i); ctext('Show me')
        for _ in range(70):
            if J("OHM.Coach.i") != i or not J("OHM.Coach.on"): break
            c.pump(.2)
        else: bad = f'step {i} never completed'; break
    ok = J("[...document.querySelectorAll('.modal h2')].map(e=>e.textContent).join()") == 'Lesson complete'
    texts = [J(f"OHM.LESSONS.find(l=>l.id==='{l[0]}').steps[{i}].t") for i in need]
    check(l[0], ok and not bad, bad); [print('         not done by mouse alone:', t[:110]) for t in texts]; J("[...document.querySelectorAll('.modal .btn')].forEach(b=>b.getAttribute('aria-label')==='Close'&&b.click())")
print(f'  {hand} steps done by mouse, {shown} needed Show me')

group('Closing the lesson guide keeps the project')
for l, want in (('light', 3), ('rover', 2)):
    J("OHM.App.go('learn')"); click(f'[data-lesson="{l}"]'); c.pump(.6)
    while J("OHM.Coach.i") < want:
        i = J("OHM.Coach.i"); ctext('Next') if J("!!OHM.Coach.step.next") else ctext('Show me')
        for _ in range(30):
            c.pump(.15)
            if J("OHM.Coach.i") != i: break
    scr = 'CircuitScreen' if l == 'light' else 'RobotScreen'; data = f"(OHM.{scr}.circuit&&OHM.{scr}.circuit.parts.length?OHM.{scr}.circuit:OHM.{scr}.bot||OHM.{scr}.circuit).parts.length"
    n = J(data); i = J("OHM.Coach.i"); click('.coach [title^="Close the guide"], .coach [aria-label^="Close the guide"]'); c.pump(.3); shot('70_closed_'+l)
    check(l+': the project is still open with its parts', J("OHM.App.cur.name") == ('circuit' if l == 'light' else 'robot') and n > 0 and J(data) == n and not J("!!document.querySelector('.modal')") and not J("[...document.querySelectorAll('.coach')].some(e=>e.offsetParent||getComputedStyle(e).display!=='none')"), n)
    pid = J(f"OHM.{scr}.project.id"); check(l+': and it is saved', J(f"OHM.Projects.all().some(p=>p.id==='{pid}'&&p.data.parts.length==={n})"))
    c.click(*J("(()=>{const r=document.querySelector('.coach-pill').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()")); c.pump(.2); check(l+': the guide comes back at the same step', J("OHM.Coach.i") == i and J("getComputedStyle(document.querySelector('.coach')).display") != 'none')
    click('.coach [title^="Close the guide"], .coach [aria-label^="Close the guide"]'); click('.screen.on [aria-label="Home"]'); c.pump(.2); check(l+': leaving removes the guide button', not J("!!document.querySelector('.coach-pill')")); J(f"OHM.App.open(OHM.Projects.all().find(p=>p.id==='{pid}'))"); c.pump(.3); check(l+': reopening shows the same parts', J(data) == n)

group('New parts by hand'); J("OHM.App.go('home')"); ctext('Circuit lab'); c.pump(.3); st = rect('.screen.on .stage'); L, T = st[0]-st[2]/2, st[1]-st[3]/2
for i, (q, w) in enumerate((('7 segment', 'seg7'), ('seven segment', 'seg4'), ('amplifier', 'amp'), ('loudspeaker', 'speaker'), ('buzzer', 'beeper'), ('accelerometer', 'accel'))):
    r = rect('.screen.on .palette input'); c.click(r[0], r[1]); c.key('a','KeyA',65,2); c.cmd('Input.insertText', text=q); c.pump(.15); dropc(w, 160+(i%3)*260, 220+(i//3)*260)
check('search finds each one and it drops on the bench', J("OHM.CircuitScreen.circuit.parts.map(p=>p.type).join()") == 'seg7,seg4,amp,speaker,beeper,accel', J("OHM.CircuitScreen.circuit.parts.map(p=>p.type).join()")); r = rect('.screen.on .palette input'); c.click(r[0], r[1]); c.key('a','KeyA',65,2); c.key('Delete', vk=46); shot('71_newparts')
J("document.activeElement.blur()")
for k in ('counter','stopwatch','tiltalarm','loudbell'):
    J("OHM.App.go('projects')"); click(f'[data-ex="{k}"]'); c.pump(.3); click('.screen.on .btn.run'); c.pump(.3)
    if k in ('counter','loudbell'): p = J("(()=>{const s=OHM.CircuitScreen,p=s.circuit.parts.find(p=>p.type==='button');return s.bench.toPage(p.x,p.y)})()"); c.mouse('mouseMoved',*p); c.mouse('mousePressed',*p); c.pump(.4); shot('72_'+k); ok = J("OHM.CircuitScreen.sim.st.m.vm.vars.count===1||OHM.CircuitScreen.sim.st.s.freq>0"); c.mouse('mouseReleased',*p)
    elif k == 'tiltalarm': p = J("(()=>{const s=OHM.CircuitScreen,p=s.circuit.parts.find(p=>p.type==='accel');return s.bench.toPage(p.x,p.y)})()"); c.mouse('mouseMoved',*p); c.mouse('mousePressed',*p); c.mouse('mouseMoved', p[0]-25, p[1], buttons=1); c.pump(.4); shot('72_'+k); ok = J("OHM.CircuitScreen.sim.st.z.freq>0&&OHM.CircuitScreen.circuit.parts.find(p=>p.type==='accel').props.roll>25"); c.mouse('mouseReleased', p[0]-25, p[1]); c.pump(.3); ok = ok and J("!OHM.CircuitScreen.sim.st.z.freq")
    else: c.pump(1.2); shot('72_'+k); ok = J("+OHM.CircuitScreen.sim.st.s.txt") >= 1
    check(k+' works with the mouse', ok)
J("(()=>{const b=OHM.b,x=OHM.BP.scout.make(),root=x.parts.find(q=>!q.parent),free=OHM.R[root.type].sockets.filter(s=>s.n[1]>.5&&!x.parts.some(q=>q.parent===root.id&&q.socket===s.id));window._x=x;OHM.App.go('robot',{data:x,mode:'build'});OHM.RobotScreen.sym=false;OHM.RobotScreen.symUI()})()"); c.pump(.4); st = rect('.screen.on .stage'); L, T = st[0]-st[2]/2, st[1]-st[3]/2
for w in ('numdisp','accel','buzz','amp'):
    s = J("(()=>{const S=OHM.RobotScreen,L=S.socketsFor('"+w+"').filter(q=>q.s.n[1]>.5&&!q.p.parent),r=S.stage.getBoundingClientRect();return L.length?[L[0].x+r.left,L[0].y+r.top]:null})()"); putp(w, *s)
check('robot versions snap on', all(J(f"OHM.RobotScreen.bot.parts.some(p=>p.type==='{w}')") for w in ('numdisp','accel','buzz','amp')), J("OHM.RobotScreen.bot.parts.map(p=>p.type).join()"))
J("(()=>{const S=OHM.RobotScreen,b=OHM.b;OHM.autoWire(S.bot);const w=t=>S.bot.wires[S.bot.parts.find(p=>p.type===t).id];S.bot.prog=OHM.prog([],[b('drive',{f:30,t:15}),b('rseg',{p:w('numdisp'),v:1234}),b('rbuzz',{p:w('buzz'),v:'on'}),b('setvar',{v:'x',x:b('raccel',{p:w('accel'),k:'pitch'})}),b('wait',{ms:50})]);S.changed()})()"); shot('73_robot_build'); click('.screen.on .btn.run'); c.pump(1.5); shot('74_robot_run')
check('robot shows the number, buzzes and reads tilt', J("(()=>{const s=OHM.RobotScreen.sim;return Object.values(s.st.num)[0]==='1234'&&Object.values(s.st.buzz)[0]===true&&/°/.test(Object.values(s.sen).join())})()")); click('.screen.on .btn.run')

group('Projects'); J("OHM.App.go('projects')"); c.pump(.3); shot('30_projects'); n = J("OHM.Projects.all().length"); click('.screen.on .prj [aria-label="Duplicate"]'); check('duplicate', J("OHM.Projects.all().length") == n+1); click('.screen.on .prj [aria-label="Delete"]'); ctext('Delete', '.modal .btn'); check('delete asks, then deletes', J("OHM.Projects.all().length") == n)
for k in J("Object.keys(OHM.CEX)"): J(f"OHM.App.go('projects')"); click(f'[data-ex="{k}"]'); click('.screen.on .btn.run'); c.pump(.35)
check('every example opens and runs', J("OHM.App.cur.name") == 'circuit' and not c.logs, c.logs); shot('31_example')
group('Controls that need more than a drag')
def typed(t):
    c.key('a','KeyA',65,2); c.cmd('Input.insertText', text=t); c.pump(.1)
def vc(x, y): return J(f"OHM.CircuitScreen.bench.toPage({x},{y})")
J("OHM.App.go('circuit',{name:'C',data:OHM.mk({m:['nova8',0,40],p:['pot',-60,220],r:['res',-60,-110],d:['led',40,-130],l:['ldr',120,220],j:['joy',300,60]},'m.D9>r.1 r.2>d.A d.K>m.GND2 m.5V>p.+ m.A0>p.OUT m.GND>p.−')})"); c.pump(.4)
r = vc(-60,-110); c.click(*r); check('clicking a part shows its settings', J("!!document.querySelector('.screen.on .inspector select')"))
J("(()=>{const e=document.querySelector('.screen.on .inspector select');e.focus()})()"); v0 = J("OHM.CircuitScreen.circuit.parts[2].props.ohm"); c.key('ArrowDown', vk=40); c.pump(.1); check('resistor value menu works from the keyboard', J("OHM.CircuitScreen.circuit.parts[2].props.ohm") != v0); J("document.activeElement.blur()")
cx = J("OHM.CircuitScreen.bench.cam.x"); r = rect('.screen.on .bench-canvas'); r = [r[0]-r[2]/2+40, r[1]+r[3]/2-40]; c.click(*r); c.drag(r[0], r[1], r[0]+60, r[1]+30); check('dragging empty bench pans', J("OHM.CircuitScreen.bench.cam.x") != cx)
click('.screen.on .btn.run'); c.pump(.2)
r = rect('.screen.on .inspector input[type=range]', 0); k0 = J("JSON.stringify(OHM.CircuitScreen.circuit.parts.map(p=>p.props))"); c.drag(r[0], r[1], r[0]-r[2]*.4, r[1]); k1 = J("JSON.stringify(OHM.CircuitScreen.circuit.parts.map(p=>p.props))"); check('slider changes the world while running', k0 != k1)
r = vc(-60,215); k0 = J("JSON.stringify(OHM.CircuitScreen.circuit.parts[1].props)"); c.drag(r[0]+8, r[1], r[0]+10, r[1]-40, 8); check('knob turns with the mouse while running', J("JSON.stringify(OHM.CircuitScreen.circuit.parts[1].props)") != k0)
r = vc(300,50); c.mouse('mouseMoved',*r); c.mouse('mousePressed',*r); c.mouse('mouseMoved', r[0]+18, r[1], buttons=1); c.pump(.15); k1 = J("JSON.stringify([OHM.CircuitScreen.circuit.parts[5].props,OHM.CircuitScreen.sim.st[OHM.CircuitScreen.circuit.parts[5].id]])"); c.mouse('mouseReleased', r[0]+18, r[1]); c.pump(.2); check('joystick tilts and springs back', k1 != J("JSON.stringify([OHM.CircuitScreen.circuit.parts[5].props,OHM.CircuitScreen.sim.st[OHM.CircuitScreen.circuit.parts[5].id]])")); click('.screen.on .btn.run')
click('.screen.on [data-tab="code"]'); c.pump(.2); cat('pins'); c.drag(*pal('pwm') if J("[...document.querySelectorAll('.screen.on .bk-pal>.bk')].some(e=>e._n.t==='pwm')") else pal('awrite'), *loopbox()); r = rect('.screen.on .bk-ws input.lit'); c.click(r[0], r[1]); typed('73'); c.key('Enter', vk=13); check('typing a number into a block', '73' in J("JSON.stringify(OHM.CircuitScreen.ed.get().loop)"), J("JSON.stringify(OHM.CircuitScreen.ed.get().loop)")); shot('06b_number')
click('.screen.on [data-tab="bench"]'); c.pump(.2); r = rect('.screen.on .palette input'); c.click(r[0], r[1]); typed('servo'); check('parts search', J("[...document.querySelectorAll('.screen.on .pcard')].filter(e=>e.offsetParent).map(e=>e.dataset.part).join()") .startswith('servo'), J("[...document.querySelectorAll('.screen.on .pcard')].filter(e=>e.offsetParent).map(e=>e.dataset.part).join()")); typed(' '); J("(()=>{const e=document.activeElement;e.value='';e.dispatchEvent(new Event('input'));e.blur()})()")

group('Save, rename, export, import'); click('.screen.on .ptitle'); c.pump(.1); r = rect('.modal input'); c.click(r[0], r[1]); typed('My gadget'); shot('32_rename'); c.key('Enter', vk=13); c.pump(.2)
if J("!!document.querySelector('.modal')"): click('.modal .btn.primary')
check('renamed and saved', J("OHM.Projects.all().some(p=>p.name==='My gadget')")); J("window._dl=[];HTMLAnchorElement.prototype.click=function(){fetch(this.href).then(r=>r.text()).then(t=>_dl.push([this.download,t]))}"); J("OHM.App.go('projects')"); c.pump(.2)
J("[...document.querySelectorAll('.screen.on .prj')].find(e=>e.textContent.includes('My gadget')).querySelector('[aria-label=Export]').click()"); c.pump(.4); check('export writes a file', J("_dl.length===1&&JSON.parse(_dl[0][1]).name==='My gadget'"), J("_dl.map(d=>d[0])"))
n = J("OHM.Projects.all().length"); J("(()=>{const i=document.querySelector('.screen.on input[type=file]')||OHM.App.screens&&OHM.App.screens.projects.file||document.querySelector('input[type=file]'),d=new DataTransfer();d.items.add(new File([_dl[0][1]],'a.json'));i.files=d.files;i.dispatchEvent(new Event('change'))})()"); c.pump(.4); check('import brings it back', J("OHM.Projects.all().length") == n+1)
J("(()=>{const i=document.querySelector('input[type=file]'),d=new DataTransfer();d.items.add(new File(['{bad'],'b.json'));i.files=d.files;i.dispatchEvent(new Event('change'))})()"); c.pump(.3); check('a broken file is refused politely', J("OHM.Projects.all().length") == n+1 and 'not an Ohmforge' in J("document.body.textContent"))
J("OHM.App.go('home')"); c.pump(.2); ctext('Settings'); before = J("JSON.stringify(OHM.Settings)"); r = rect('.modal input[type=range]'); c.drag(r[0], r[1], r[0]-r[2]*.3, r[1]); check('settings sliders work', J("JSON.stringify(OHM.Settings)") != before); c.key('Escape', vk=27)

group('Reload'); J("location.reload()"); c.pump(2); check('progress is kept', J("Object.keys(OHM.Progress.lessons).length") == J("OHM.LESSONS.length")); check('projects are kept', J("OHM.Projects.all().length") >= n)
check('no errors in the console', not c.logs, c.logs); c.close(); print(f'\n{fails} failure(s)'); sys.exit(1 if fails else 0)

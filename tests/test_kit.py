#!/usr/bin/env python3
"""New boards, every module of the 37 sensor kit (wiring, electricity, blocks), the demos and the Academy labs."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Chrome
GAME = 'file://' + os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'Ohmforge.html')
c = Chrome(args=['--use-angle=gl-egl', '--ignore-gpu-blocklist']); c.goto(GAME, 2)
c.js("OHM.Settings.tts=false;OHM.Settings.sfx=0")
fails = 0
def check(name, ok, detail=''):
    global fails
    if not ok: fails += 1
    print(('  ok   ' if ok else '  FAIL ') + name + (f'  [{detail}]' if detail != '' else ''))
def group(t): print('\n' + t)

group('The kit is complete')
r = c.js("OHM.KITPARTS().map(p=>[p.kit,p.id,p.name,p.pins.length,p.info.length>40&&p.desc.length>5])")
check('modules 1 to 37, one of each', [x[0] for x in r] == list(range(1, 38)), [x[0] for x in r]); check('each has a description', all(x[4] for x in r))
check('each has a demo and a lab', c.js("OHM.KITPARTS().every(p=>OHM.CEX['kit_'+p.id]&&OHM.LESSONS.some(l=>l.id==='kit_'+p.id))"))

group('Demos: wiring check, warnings, and the effect only after the action')
r = c.js("""OHM.KD.map(D=>{const C=OHM.CEX['kit_'+D.k].make(),W=OHM.diagnose(C).filter(x=>x.lvl!=='info').map(x=>x.text);const s=new OHM.CircuitSim(C,{quiet:true}),P=OHM.P,m=C.parts[0],A=()=>Object.fromEntries(C.parts.map(p=>[p.id,s.st[p.id]])),ok=()=>{const a=A();try{return!!D.ok(s,a.m,a.s,a)}catch(e){return'error '+e.message}};
 const act=D.press||D.try;let early=false;for(let i=0;i<320;i++){s.tick();if(ok()===true)early=true}
 if(D.try)C.parts.find(p=>p.id===(D.try[2]||'s')).props[D.try[0]]=D.try[1];const pp=D.press&&C.parts.find(p=>p.id===(D.press===1?'s':D.press)),h=v=>{const d=P[pp.type];d.hold?d.hold(s.st[pp.id],v):d.press(s.st[pp.id],v,pp,undefined,undefined,s)};
 let done=false,bad='';for(let i=0;i<600;i++){if(pp&&i===20)h(true);if(pp&&i===70)h(false);s.tick();const o=ok();if(o===true)done=true;if(typeof o==='string')bad=o}
 return{k:D.k,n:P[D.k].kit,early:!!act&&early,done,bad,W,w:[...s.warns.values()].map(w=>w.text),err:s.st.m.vm.err,E:OHM.toBytes(m.prog,P[m.type],OHM.boardCtx(C,m)).errs,cpp:/undefined|\\[object|NaN/.test(OHM.toCpp(m.prog,P[m.type],OHM.boardCtx(C,m)))}})""")
for x in r: check(f"{x['n']} {x['k']}", x['done'] and not x['early'] and not x['W'] and not x['w'] and not x['err'] and not x['E'] and not x['bad'] and not x['cpp'], json.dumps({k: v for k, v in x.items() if k in ('done', 'early', 'W', 'w', 'err', 'E', 'bad', 'cpp') and v and k != 'done'}, ensure_ascii=False) if x['done'] else 'no effect ' + json.dumps(x, ensure_ascii=False))
check('no console errors', not c.logs, c.logs)
c.close(); print(f'\n{fails} failure(s)'); sys.exit(1 if fails else 0)

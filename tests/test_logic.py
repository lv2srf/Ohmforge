#!/usr/bin/env python3
"""Logic tests: electricity, circuits, missions, robots, lessons, code export, import safety."""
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

group('Electricity against hand calculations')
r = c.js("""(()=>{const {mk,CircuitSim}=OHM,o={};const run=(c,n=200)=>{const s=new CircuitSim(c,{quiet:true});for(let i=0;i<n;i++)s.tick();return s};
 let s=run(mk({b:['bat5',0,0],r1:['res',0,0,{ohm:1000}],r2:['res',0,0,{ohm:1000}]},'b.+>r1.1 r1.2>r2.1 r2.2>b.−'));o.div=s.vp(s.parts.r2,'1')-s.vp(s.parts.b,'−');
 s=run(mk({b:['bat5',0,0],r:['res',0,0,{ohm:220}],d:['led',0,0]},'b.+>r.1 r.2>d.A d.K>b.−'));o.led=s.st.d.i*1000;
 s=run(mk({b:['bat5',0,0],r:['res',0,0,{ohm:220}],d:['led',0,0]},'b.+>r.1 r.2>d.K d.A>b.−'));o.rev=s.st.d.i*1000;
 s=run(mk({b:['bat9',0,0],d:['led',0,0]},'b.+>d.A d.K>b.−'));o.burn=!!s.st.d.burn;
 s=run(mk({b:['bat9',0,0],r:['rail',0,0]},'b.+>r.+1 b.−>r.+2'));o.short=[...s.warns.values()].some(w=>/short/.test(w.text));
 s=run(mk({m:['nova8',0,0],r:['rail',0,0]},'m.5V>r.+1 m.GND>r.+2'));o.brown=[...s.warns.values()].some(w=>/shut down/.test(w.text));
 s=run(mk({m:['nova8',0,0],q:['motor',0,0]},'m.D9>q.+ m.GND>q.−',{m:OHM.prog([],[OHM.b('dwrite',{p:'D9',v:'HIGH'})])}));o.over=[...s.warns.values()].some(w=>/overloaded/.test(w.text));
 s=run(mk({m:['nova8',0,0],r:['res',0,0,{ohm:1000}],v:['meter',0,0]},'m.D9>r.1 r.2>m.GND m.D9>v.+ v.−>m.GND',{m:OHM.prog([],[OHM.b('pwm',{p:'D9',v:40})])}));o.pwm=s.st.v.v;
 const cc=mk({b:['bat9',0,0],r:['res',0,0,{ohm:1000}],k:['capac',0,0,{uf:1000}]},'b.+>r.1 r.2>k.+ k.−>b.−');s=run(cc,100);o.rc=s.st.k.vc;
 s=run(mk({m:['nova8',0,0,{usb:false}],b:['bat9',0,0]},'b.+>m.VIN b.−>m.GND'));o.vin=!!s.st.m.pow;s=run(mk({m:['nova8',0,0,{usb:false}]},[]));o.nopow=!!s.st.m.pow;
 const w=mk({b:['bat5',0,0],r:['res',0,0,{ohm:100}]},'b.+>r.1 r.2>b.−');s=run(w);o.wire=[s.wireI.w0*1000,s.wireI.w1*1000];return o})()""")
check('divider gives half of 5 V', abs(r['div']-2.5) < .02, r['div'])
check('LED with 220 ohm: (5-1.9)/(220+8+.12)', abs(r['led']-13.59) < .2, r['led'])
check('reversed LED blocks', r['rev'] < .001); check('LED on bare 9 V burns out', r['burn']); check('battery short is reported', r['short'])
check('board brown-out on 5V short', r['brown']); check('motor on a pin overloads it', r['over'])
check('40% PWM averages 2 V', abs(r['pwm']-1.95) < .1, r['pwm']); check('RC after one time constant = 63% of 9 V', abs(r['rc']-5.69) < .1, r['rc'])
check('9 V on VIN powers the board', r['vin']); check('no supply, no power', not r['nopow']); check('wire current and direction', all(abs(x-49.94) < .3 for x in r['wire']), r['wire'])

group('Example circuits: wiring check and 6 s run')
for k, v in c.js("""Object.fromEntries(Object.entries(OHM.CEX).map(([k,e])=>{const c=e.make(),d=OHM.diagnose(c).filter(x=>x.lvl!=='info').map(x=>x.text),s=new OHM.CircuitSim(c,{quiet:true});for(let i=0;i<600;i++)s.tick();return[k,{d,w:[...s.warns.values()].map(w=>w.text),e:Object.values(s.st).map(q=>q.vm&&q.vm.err).filter(Boolean)}]}))""").items():
    check(k, not v['d'] and not v['w'] and not v['e'], '; '.join(v['d']+v['w']+v['e']))

group('Circuit missions: the example passes, an empty or broken bench fails')
for m in c.js("""OHM.CMIS.map(m=>{const c=OHM.CEX[m.id].make(),r=OHM.runMission(m,c),e=OHM.runMission(m,{parts:[],wires:[]}),cut=OHM.runMission(m,Object.assign(OHM.CEX[m.id].make(),{wires:[]}));return{id:m.id,pass:r.pass,stars:r.stars,size:r.size,max:m.max,bad:r.bad,f:r.res.filter(x=>!x.ok).map(x=>x.name+' '+(x.detail||'')),e:e.pass,cut:cut.pass}})"""):
    check(m['id'], m['pass'] and m['stars'] == 3 and not m['e'] and not m['cut'], f"stars {m['stars']} size {m['size']}/{m['max']+3} {m['bad'] or ''} {'; '.join(m['f'])}")

group('Extra circuits behave')
r = c.js("""(()=>{const {Rig,CEX}=OHM,o={};let r=new Rig(CEX.radio.make());r.set('pot','pos',80);r.run(2);o.radio=r.st(r.one('servo')).ang;
 r=new Rig(CEX.rc.make());r.run(.5);r.set('joy','jy',100);r.run(2);o.fw=r.all('motor').map(p=>r.st(p).spd);r.set('joy','jy',50);r.set('joy','jx',100);r.run(2);o.tn=r.all('motor').map(p=>r.st(p).spd);
 r=new Rig(CEX.theremin.make());const f=d=>{r.set('sonar','dist',d);r.run(.5);return r.st(r.one('buzzer')).freq};o.th=[f(10),f(80),f(250)];
 r=new Rig(CEX.rainbow.make());r.run(2);o.px=new Set(r.st(r.one('ring')).px.map(p=>p[0])).size;
 r=new Rig(CEX.fade.make());r.press('button',true);r.run(1);o.f1=r.st(r.one('led')).i;r.press('button',false);r.run(2);o.f2=r.st(r.one('led')).i;r.run(40);o.f3=r.st(r.one('led')).i;
 r=new Rig(CEX.solarfan.make());r.set('solar','light',100);r.run(3);o.s1=r.st(r.one('fan')).spd;r.set('solar','light',0);r.run(3);o.s2=r.st(r.one('fan')).spd;return o})()""")
check('radio knob 80% → servo 144°', abs(r['radio']-144) < 4, r['radio']); check('joystick up drives both motors forward', min(r['fw']) > .5, r['fw']); check('joystick right spins them opposite', r['tn'][0]*r['tn'][1] < 0, r['tn'])
check('theremin pitch falls with distance, then silent', r['th'][0] > r['th'][1] > 0 and r['th'][2] == 0, r['th']); check('rainbow uses 12 colours', r['px'] == 12); check('capacitor fades the LED', r['f1'] > r['f2'] > .0003 and r['f3'] < r['f2']*.2, [r['f1'], r['f2'], r['f3']]); check('solar fan follows the sun', r['s1'] > .3 and r['s2'] < .05, [r['s1'], r['s2']])

group('Amplifier, loudspeaker, displays, accelerometer, buzzers')
r = c.js("""(()=>{const {mk,Rig,CEX,CircuitSim,prog,b}=OHM,o={};const run=(c,n=150)=>{const s=new CircuitSim(c,{quiet:true});for(let i=0;i<n;i++)s.tick();return s},W=s=>[...s.warns.values()].map(w=>w.text).join(' | ');
 const T=(temp,gain,bat='bat9')=>{const s=run(mk({m:['nova8',0,0],v:[bat,0,0],t:['tempr',0,0,{temp}],a:['amp',0,0,{gain}],x:['meter',0,0]},'m.5V>t.VCC t.GND>m.GND t.OUT>a.IN v.+>a.VCC v.−>a.GND a.GND>m.GND a.OUT>x.+ x.−>m.GND'));return s.st.x.v};
 o.g=T(25,10);o.g5=T(25,5);o.clip=T(25,100);o.clip5=T(25,100,'bat5');
 const snd=(w,parts={},n=60)=>{const s=run(mk(Object.assign({m:['nova8',0,0],s:['speaker',0,0]},parts),w,{m:prog([b('tone',{f:500,p:'D9'})],[])}),n);return{f:s.st.s.freq,v:s.st.s.vol,w:W(s),s}};
 let q=snd('m.D9>s.+ s.−>m.GND',{},300);o.direct={v:q.v,w:q.w};q=snd('m.D9>a.IN m.5V>a.VCC a.GND>m.GND a.OUT>s.+ s.−>a.GND2',{a:['amp',0,0]});o.amp5={f:q.f,v:q.v,w:q.w};
 q=snd('m.D9>a.IN y.+>a.VCC y.−>a.GND a.GND>m.GND a.OUT>s.+ s.−>a.GND2',{a:['amp',0,0],y:['bat9',0,0]});o.amp9={f:q.f,v:q.v,w:q.w};
 const vol=pos=>snd('m.D9>k.+ k.−>m.GND k.OUT>a.IN y.+>a.VCC y.−>a.GND a.GND>m.GND a.OUT>s.+ s.−>a.GND2',{a:['amp',0,0,{gain:2}],y:['bat9',0,0],k:['pot',0,0,{pos}]});o.knob=[vol(5),vol(30),vol(90)].map(x=>[x.f,x.v]);
 o.dc=W(run(mk({y:['bat5',0,0],a:['amp',0,0],s:['speaker',0,0]},'y.+>a.VCC y.−>a.GND y.+>a.IN a.OUT>s.+ s.−>a.GND2')));
 const S='ABCDEFG',seg=v=>{const s=run(mk({m:['nova8',0,0],d:['seg7',0,0]},[...S].map((k,i)=>`m.D${i+2}>d.${k}`).join(' ')+' d.GND>m.GND',{m:prog([],[b('digit',{n:v,p:'D2'})])}),20);return[...S].filter(k=>s.st.d.lit[k]>.5).join('')};
 o.seg=[0,1,2,3,4,5,6,7,8,9].map(seg);o.blank=seg(-1);o.i=(()=>{const s=run(mk({y:['bat5',0,0],d:['seg7',0,0]},'y.+>d.DP d.GND2>y.−'));return s.cur(s.parts.d,'DP')*1000})();
 o.short=W(run(mk({m:['tiny',0,0]},[],{m:prog([],[b('digit',{n:1,p:'D0'})])})));
 const num4=v=>{const s=run(mk({m:['nova8',0,0],d:['seg4',0,0]},'m.5V>d.VCC m.GND>d.GND m.D11>d.CLK m.D12>d.DIO',{m:prog([],[b('number',{c:'D11',d:'D12',v})])}),20);return s.st.d.txt};o.num=[0,42,-7,9999,10000,-1000,21.6].map(num4);
 const acc=(pitch,roll,k,shake=0,bd='nova8')=>{const p=bd==='nova8'?['A4','A5']:['IO21','IO22'],s=run(mk({m:[bd,0,0],a:['accel',0,0,{pitch,roll,shake}]},`m.${bd==='nova8'?'5V':'3V3'}>a.VCC m.GND>a.GND a.SDA>m.${p[0]} a.SCL>m.${p[1]}`,{m:prog([],[b('setvar',{v:'x',x:b('accel',{k})})])}));return s.st.m.vm.vars.x};
 o.acc={flat:['x','y','z'].map(k=>acc(0,0,k)),pitch:acc(30,20,'pitch'),roll:acc(30,20,'roll'),x:acc(30,0,'x'),still:acc(0,0,'shake'),shake:acc(0,0,'shake',80),n32:acc(-45,0,'pitch',0,'nova32')};
 let g=new Rig(CEX.counter.make());o.cnt=[];for(let i=0;i<11;i++){g.run(.2);o.cnt.push(OHM.toCpp&&g.st(g.one('nova8')).vm.vars.count);g.press('button',true);g.run(.2);g.press('button',false)}
 g=new Rig(CEX.stopwatch.make());g.run(3.4);o.sw=[g.st(g.one('seg4')).txt];g.press('button',true);g.run(.1);g.press('button',false);g.run(1.2);o.sw.push(g.st(g.one('seg4')).txt);
 g=new Rig(CEX.tiltalarm.make());g.run(.5);o.tilt=[g.sounding()];g.set('accel','roll',50);g.run(.3);o.tilt.push(g.sounding());g.set('accel','roll',0);g.run(.3);o.tilt.push(g.sounding());g.set('accel','shake',80);g.run(.3);o.tilt.push(g.sounding());
 g=new Rig(CEX.loudbell.make());g.run(.3);o.bell=[g.sounding()];g.press('button',true);g.run(.2);o.bell.push(g.st(g.one('speaker')).freq,g.st(g.one('speaker')).vol);
 const D=(p,w,pr)=>OHM.diagnose(mk(p,w,pr)).filter(x=>x.lvl!=='info').map(x=>x.text).join(' | ');
 o.d1=D({m:['nova8',0,0],s:['speaker',0,0]},'m.D9>s.+ s.−>m.GND');o.d2=D({m:['nova8',0,0],a:['accel',0,0]},'m.5V>a.VCC m.GND>a.GND');o.d3=D({m:['nova8',0,0],d:['seg7',0,0]},'m.D2>d.B m.D3>d.A m.D4>d.C m.D5>d.D m.D6>d.E m.D7>d.F m.D8>d.G d.GND>m.GND',{m:prog([],[b('digit',{n:1,p:'D2'})])});o.d4=D({a:['amp',0,0],y:['bat9',0,0]},'y.+>a.VCC y.−>a.GND');
 o.cpp=OHM.toCpp(prog([],[b('digit',{n:1,p:'D2'}),b('number',{c:'D11',d:'D12',v:b('accel',{k:'roll'})}),b('show',{n:1,t:'x'})]),OHM.P.nova8);return o})()""")
check('amplifier: 0.75 V × 10 = 7.5 V, × 5 = 3.75 V', abs(r['g']-7.5) < .06 and abs(r['g5']-3.75) < .04, [r['g'], r['g5']]); check('output cannot exceed its supply', 8 < r['clip'] <= 9 and 4.5 < r['clip5'] <= 5, [r['clip'], r['clip5']])
check('loudspeaker straight on a pin: quiet, and the pin is overloaded', r['direct']['v'] < .6 and 'overloaded' in r['direct']['w'], r['direct']); check('amplifier makes it louder with no warnings', r['amp5']['f'] == 500 and r['amp9']['v'] > r['amp5']['v'] > .65 > r['direct']['v'] and not r['amp5']['w'] and not r['amp9']['w'], [r['amp5'], r['amp9']])
check('a knob before the amplifier sets the volume', all(k[0] == 500 for k in r['knob']) and r['knob'][0][1] < r['knob'][1][1] < r['knob'][2][1], r['knob']); check('steady power into a loudspeaker is explained', 'silent' in r['dc'], r['dc'])
want = ['ABCDEF','BC','ABDEG','ABCDG','BCFG','ACDFG','ACDEFG','ABC','ABCDEFG','ABCDFG']; check('digits 0 to 9 light the right bars', r['seg'] == want and r['blank'] == '', r['seg']); check('one bar draws (5-1.9)/220 = 14 mA', abs(r['i']-14.08) < .2, r['i']); check('too few pins is explained', 'seven pins' in r['short'], r['short'])
check('4-digit display', r['num'] == ['   0', '  42', '  -7', '9999', '----', '----', '  22'], r['num'])
a = r['acc']; check('accelerometer', a['flat'] == [0, 0, 1] and abs(a['pitch']-30) < .1 and abs(a['roll']-20) < .1 and abs(a['x']-.5) < .01 and a['still'] == 0 and a['shake'] > .4 and abs(a['n32']+45) < .1, a)
check('counter example counts and wraps', r['cnt'] == [0,1,2,3,4,5,6,7,8,9,0], r['cnt']); check('stopwatch example counts and restarts', r['sw'] == ['   3', '   1'], r['sw']); check('tilt alarm example', r['tilt'] == [False, True, False, True], r['tilt']); check('loud doorbell example', r['bell'][0] is False and r['bell'][1] == 784 and r['bell'][2] > .9, r['bell'])
check('wiring check explains typical mistakes', 'too weak' in r['d1'] and 'SDA and SCL' in r['d2'] and 'segment A on D2' in r['d3'] and 'IN and OUT' in r['d4'], [r['d1'], r['d2'], r['d3'], r['d4']])
check('C++ export of the new blocks', all(x in r['cpp'] for x in ('{2, 3, 4, 5, 6, 7, 8}', 'TM1637Display display_D11_D12(11, 12)', 'accelerometer(ACC_ROLL)', '#include <TM1637Display.h>', 'pinMode(8, OUTPUT)')) and r['cpp'].count('#include <Wire.h>') == 1 and r['cpp'].count('{') == r['cpp'].count('}'))
r = c.js("""(()=>{const {b,prog}=OHM,o={};const mkb=(p,extra=[])=>{const x=OHM.BP.scout.make();const root=x.parts.find(q=>!q.parent),free=OHM.R[root.type].sockets.filter(s=>s.n[1]>.5&&!x.parts.some(q=>q.parent===root.id&&q.socket===s.id));['accel','numdisp','buzz','amp'].forEach((t,i)=>x.parts.push({id:t,type:t,parent:root.id,socket:free[i].id,rot:0,props:{}}));OHM.autoWire(x);x.prog=p(x.wires);return x};
 const run=(p,n=120,f)=>{const s=new OHM.BotSim(mkb(p),new OHM.Arena({size:[200,200]}),{quiet:true});s.w2=[];s.onwarn=t=>s.w2.push(t);for(let i=0;i<n;i++){s.tick();f&&f(s,i)}return s};
 let s=run(w=>prog([],[b('rseg',{p:w.numdisp,v:-123}),b('rbuzz',{p:w.buzz,v:'on'}),...['pitch','roll','x','y','z','shake'].map(k=>b('setvar',{v:k,x:b('raccel',{p:w.accel,k})}))]));o.rest=Object.assign({},s.vm.vars);o.num=s.st.num.numdisp;o.buzz=s.st.buzz.buzz;o.loud=s.host.loud;o.warn=s.w2;o.wires=s.bot.wires;
 let mx=0;run(w=>prog([],[b('drive',{f:90,t:0}),b('setvar',{v:'x',x:b('raccel',{p:w.accel,k:'x'})})]),90,(q,i)=>{if(i>5)mx=Math.max(mx,q.vm.vars.x)});o.go=mx;
 s=run(w=>prog([],[b('rbuzz',{p:w.buzz,v:'off'})]));o.off=s.st.buzz.buzz;o.check=OHM.botCheck(mkb(w=>prog([],[b('rbuzz',{p:w.buzz,v:'on'})]))).map(q=>q.text);
 const q=OHM.readProject(JSON.stringify({kind:'robot',name:'x',data:mkb(w=>prog([],[b('rseg',{p:w.numdisp,v:1})]))}));o.imp=['accel','numdisp','buzz','amp'].every(t=>q.data.parts.some(p=>p.type===t));return o})()""")
v = r['rest']; check('robot accelerometer at rest', abs(v['z']-1) < .05 and abs(v['x']) < .05 and abs(v['y']) < .05 and abs(v['pitch']) < 3 and v['shake'] < .1, v); check('robot accelerometer feels a hard start', r['go'] > .15, r['go'])
check('robot display, buzzer and amplifier', r['num'] == '-123' and r['buzz'] is True and r['off'] is False and r['loud'] > 1 and not r['warn'] and not r['check'] and r['imp'], r)

group('Every block runs in the interpreter and exports to C++')
r = c.js("""(()=>{const out=[];for(const d of Object.values(OHM.B)){const mode=d.on||'c';try{const st=d.kind==='s'||d.kind==='c'?OHM.b(d.id):OHM.b('print',{t:OHM.b(d.id)});const p=OHM.prog([],[st]);let steps,err;if(d.id==='until'||d.id==='while')st.a.c=OHM.b('cmp',{a:OHM.b('millis'),o:d.id==='until'?'>':'<',b:100});
 if(mode==='c'){const c=OHM.mk({m:['nova32',0,0]},[],{m:p});const s=new OHM.CircuitSim(c,{quiet:true});for(let i=0;i<60;i++)s.tick();steps=s.st.m.vm.steps;err=s.st.m.vm.err}else{const bot=OHM.BP.scout.make();bot.prog=p;const s=new OHM.BotSim(bot,OHM.ARENAS.lab.make(),{quiet:true});for(let i=0;i<30;i++)s.tick();steps=s.vm.steps;err=s.vm.err}
 const cpp=OHM.toCpp(p,mode==='c'?OHM.P.nova8:null);out.push({id:d.id,ok:steps>0&&!err&&!/undefined|\\[object|NaN/.test(cpp),err:err||(cpp.match(/.*(undefined|\\[object|NaN).*/)||[''])[0]})}catch(e){out.push({id:d.id,ok:false,err:e.message})}}return out})()""")
check(f'{len(r)} blocks', all(x['ok'] for x in r), '; '.join(x['id']+': '+str(x['err']) for x in r if not x['ok']))
r = c.js("""(()=>{const {b,prog,VM}=OHM;const vm=new VM(prog([],[b('while',{c:b('cmp',{a:1,o:'<',b:2})},[])]),{});const t=performance.now();for(let i=0;i<100;i++)vm.run(10);const s2=new VM(prog([b('setvar',{v:'x',x:0})],[b('repeat',{n:4},[b('addvar',{v:'x',x:b('math',{a:3,o:'×',b:2})})]),b('wait',{ms:1e6})]),{});for(let i=0;i<20;i++)s2.run(10);return{ms:performance.now()-t,x:s2.vars.x}})()""")
check('an endless loop cannot freeze the game', r['ms'] < 300, r['ms']); check('repeat 4 × (x += 3×2) = 24', r['x'] == 24, r['x'])

group('Robot blueprints: mounts, ports, readiness')
for k, v in c.js("""Object.fromEntries(Object.entries(OHM.BP).map(([k,v])=>{const x=v.make();return[k,{bad:OHM.botCheck(x).filter(q=>q.lvl!=='info').map(q=>q.text),n:x.parts.length,un:OHM.devices(x).filter(p=>!x.wires[p.id]).length}]}))""").items():
    check(k, not v['bad'] and not v['un'], f"{v['n']} parts {'; '.join(v['bad'])}")

group('Robot physics')
r = c.js("""(()=>{const o={};for(const [k,v] of Object.entries(OHM.BP)){const x=v.make();x.prog=OHM.prog([],[]);const s=new OHM.BotSim(x,OHM.ARENAS.lab.make(),{quiet:true});const y0=s.p[1];for(let i=0;i<240;i++)s.tick();o[k]={up:s.R[5],drift:Math.hypot(s.p[0]-s.start[0],s.p[2]-s.start[2]),sink:y0-s.p[1],v:Math.hypot(...s.v)}}return o})()""")
for k, v in r.items(): check(k + ' rests upright and still', v['up'] > .96 and v['drift'] < .25 and abs(v['sink']) < .25 and v['v'] < .15, {a: round(b, 3) for a, b in v.items()})
r = c.js("""(()=>{const go=(k,f,sec)=>{const x=OHM.BP[k].make();x.prog=OHM.prog([],[]);const s=new OHM.BotSim(x,new OHM.Arena({size:[200,200]}),{quiet:true});for(let i=0;i<40;i++)s.tick();const p=s.p.slice();f(s);let h=0,l=s.heading();for(let i=0;i<sec*60;i++){s.tick();let d=s.heading()-l;l=s.heading();if(d>180)d-=360;if(d<-180)d+=360;h+=d}return{f:s.p[0]-p[0],r:s.p[2]-p[2],h,up:s.R[5]}};const D=(f,t)=>s=>s.host.drive(f,t),W=(f,t)=>s=>s.host.walk(f,t);
 return{scoutF:go('scout',D(60,0),2),scoutB:go('scout',D(-60,0),2),scoutR:go('scout',D(0,60),2),puckL:go('tracer',D(0,-40),2),dozerF:go('dozer',D(60,0),2),dozerR:go('dozer',D(0,60),2),omniR:go('moth',D(0,40),2),hexF:go('hexapod',W(100,0),5),hexB:go('hexapod',W(-100,0),5),hexR:go('hexapod',W(0,100),4),quadF:go('quad',W(100,0),5),quadL:go('quad',W(0,-100),4)}})()""")
rr = lambda k: {a: round(b, 2) for a, b in r[k].items()}
for k in ('scoutF', 'dozerF', 'hexF', 'quadF'): check(k + ' moves forward and straight', r[k]['f'] > 1.5 and abs(r[k]['r']) < abs(r[k]['f'])*.35 and r[k]['up'] > .85, rr(k))
for k in ('scoutB', 'hexB'): check(k + ' moves backward', r[k]['f'] < -1.5, rr(k))
for k in ('scoutR', 'dozerR', 'omniR', 'hexR'): check(k + ' turns right', r[k]['h'] > 30, rr(k))
for k in ('puckL', 'quadL'): check(k + ' turns left', r[k]['h'] < -30, rr(k))

group('Robot missions finished by their blueprint, run by program alone')
for m in c.js("""(()=>{const out=[];for(const a of Object.values(OHM.ARENAS)){if(a.free||a.id==='dash')continue;for(const seed of a.id==='beacon'?[.1,.35,.6,.9]:[0]){const ar=a.make(()=>seed),s=new OHM.BotSim(OHM.BP[a.bp].make(),ar,{quiet:true}),m={};let r={},hit=false,tip=false;const warn=[];s.onwarn=t=>warn.push(t);for(let i=0;i<60*150&&!r.done;i++){s.tick();if(s.touch)hit=true;if(s.flip>.5)tip=true;r=a.check(s,m)}out.push({id:a.id+(a.id==='beacon'?' '+seed:''),done:!!r.done,t:s.t,par:a.par,txt:r.txt,hit,tip,dirty:!!m.dirty,p:s.p.map(x=>+x.toFixed(1)),warn,en:s.energy/s.cap})}}return out})()""", 300):
    check(m['id'], m['done'] and not m['warn'], f"{m['t']:.1f}s par {m['par']} hit={m['hit']} tip={m['tip']} dirty={m['dirty']} '{m['txt']}' at {m['p']} bat {m['en']:.0%} {m['warn']}")

group('Import safety')
r = c.js("""(()=>{const o={};const t=(k,f)=>{try{o[k]=f()}catch(e){o[k]='throw'}};t('junk',()=>OHM.readProject('hello'));t('empty',()=>OHM.readProject('{}'));
 t('evil',()=>{const p=OHM.readProject(JSON.stringify({kind:'circuit',name:'<img src=x onerror=1>',data:{parts:[{id:'a',type:'nova8',x:1,y:2,prog:{loop:[{t:'nope'},{t:'wait',a:{ms:{t:'zzz'}}}]}},{id:'b',type:'bogus'}],wires:[{a:['a','D1'],b:['b','x']},{a:['a','D99'],b:['a','D1']}]}}));return p.data.parts.length===1&&p.data.wires.length===0&&p.data.parts[0].prog.loop.length===1});
 t('round',()=>Object.entries(OHM.CEX).every(([k,e])=>{const d=e.make(),q=OHM.readProject(JSON.stringify({kind:'circuit',name:k,data:d}));const m=OHM.CMIS.find(m=>m.id===k);return q.data.parts.length===d.parts.length&&q.data.wires.length===d.wires.length&&(!m||OHM.runMission(m,q.data).pass)}));
 t('bots',()=>Object.entries(OHM.BP).every(([k,e])=>{const d=e.make(),q=OHM.readProject(JSON.stringify({kind:'robot',name:k,data:d}));let a=0,b=0;OHM.walkBlocks(d.prog,()=>a++);OHM.walkBlocks(q.data.prog,()=>b++);return q.data.parts.length===d.parts.length&&a===b&&Object.keys(q.data.wires).length===Object.keys(d.wires).length}));return o})()""")
check('junk is refused', r['junk'] == 'throw' and r['empty'] == 'throw'); check('unknown parts, pins and blocks are dropped', r['evil'] is True, r['evil']); check('circuits survive export and import', r['round'] is True, r['round']); check('robots survive export and import', r['bots'] is True, r['bots'])
check('no console errors', not c.logs, c.logs)
c.close(); print(f'\n{fails} failure(s)'); sys.exit(1 if fails else 0)

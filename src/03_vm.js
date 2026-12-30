/* ===== Block language: definitions, interpreter, C++ listing ===== */
const B={},BCATS=[['flow','Flow','#f0b429'],['pins','Pins','#5cc8ff'],['drive','Drive','#5cc8ff'],['motion','Motion','#ff8a5c'],['sense','Sensors','#b79bff'],['show','Display','#4fd6a8'],['math','Math & logic','#8fd14f'],['vars','Variables','#ff7fb0'],['comms','Messages','#9fb4c7']];
const BCOL=Object.fromEntries(BCATS.map(c=>[c[0],c[2]]));
/* arg spec: name:type:default   types: num,bool,text,pin,dpin,apin,pwm,port:M|S|P,var,opt(a|b),name */
function blk(id,cat,kind,text,args,run,cpp,o={}){B[id]=Object.assign({id,cat,kind,text,args,run,cpp},o)}
const N=(d)=>({t:'num',d}),BOOL={t:'bool',d:null},T=d=>({t:'text',d}),O=(d,...o)=>({t:'opt',o,d}),PORT=(k,d)=>({t:'port',k,d}),PIN=(k,d)=>({t:'pin',k,d}),VAR={t:'var',d:'x'};
const bothc={},conly={on:'c'},ronly={on:'r'};
// --- flow
blk('wait','flow','s','wait %ms ms',{ms:N(500)},(v,a)=>Math.max(0,a.ms),a=>`delay(${a.ms});`);
blk('if','flow','c','if %c then',{c:BOOL},null,(a,n,g)=>`if (${a.c}) {\n${g.body(n.do)}}`,{bodies:['do']});
blk('ifelse','flow','c','if %c then',{c:BOOL},null,(a,n,g)=>`if (${a.c}) {\n${g.body(n.do)}} else {\n${g.body(n.else)}}`,{bodies:['do','else']});
blk('repeat','flow','c','repeat %n times',{n:N(3)},null,(a,n,g)=>{const i='i'+(g.k=(g.k||0)+1);return`for (int ${i} = 0; ${i} < ${a.n}; ${i}++) {\n${g.body(n.do)}}`},{bodies:['do']});
blk('while','flow','c','while %c',{c:BOOL},null,(a,n,g)=>`while (${a.c}) {\n${g.body(n.do)}}`,{bodies:['do']});
blk('until','flow','c','wait until %c',{c:BOOL},null,a=>`while (!(${a.c})) delay(1);`);
blk('note','flow','s','note: %t',{t:T('what this part does')},()=>0,(a,n)=>'// '+String(typeof n.a.t==='string'?n.a.t:'note').replace(/\n/g,' '));
// --- pins (bench boards)
blk('dwrite','pins','s','set pin %p %v',{p:PIN('d','D13'),v:O('HIGH','HIGH','LOW')},(v,a)=>{v.h.write(a.p,a.v==='HIGH'?1:0)},(a,n,g)=>(g.out(n.a.p),`digitalWrite(${g.pin(n.a.p)}, ${n.a.v});`),conly);
blk('dset','pins','s','set pin %p on if %c',{p:PIN('d','D13'),c:BOOL},(v,a)=>{v.h.write(a.p,a.c?1:0)},(a,n,g)=>(g.out(n.a.p),`digitalWrite(${g.pin(n.a.p)}, (${a.c}) ? HIGH : LOW);`),conly);
blk('pwm','pins','s','set pin %p to %v % power',{p:PIN('w','D9'),v:N(50)},(v,a)=>{v.h.write(a.p,a.v/100)},(a,n,g)=>(g.out(n.a.p),g.need('pct'),`analogWrite(${g.pin(n.a.p)}, pct(${a.v}));`),conly);
blk('toggle','pins','s','flip pin %p',{p:PIN('d','D13')},(v,a)=>{const q=v.h.pin(a.p,'out');v.h.write(a.p,q.v>.5?0:1)},(a,n,g)=>(g.out(n.a.p),`digitalWrite(${g.pin(n.a.p)}, !digitalRead(${g.pin(n.a.p)}));`),conly);
blk('dread','pins','b','pin %p is HIGH',{p:PIN('d','D2')},(v,a)=>v.h.read(a.p,'in'),(a,n,g)=>(g.inp(n.a.p),`digitalRead(${g.pin(n.a.p)}) == HIGH`),conly);
blk('button','pins','b','button on %p pressed',{p:PIN('d','D2')},(v,a)=>!v.h.read(a.p,'up'),(a,n,g)=>(g.inp(n.a.p,'INPUT_PULLUP'),`digitalRead(${g.pin(n.a.p)}) == LOW`),conly);
blk('aread','pins','n','analog %p',{p:PIN('a','A0')},(v,a)=>v.h.analog(a.p),(a,n,g)=>`analogRead(${g.pin(n.a.p)})`,conly);
blk('apct','pins','n','analog %p as %',{p:PIN('a','A0')},(v,a)=>v.h.analog(a.p)/v.h.d.adc*100,(a,n,g)=>`(analogRead(${g.pin(n.a.p)}) * 100.0 / ${g.adc})`,conly);
// --- bench motion, sensors, display
blk('servo','motion','s','turn servo on %p to %a °',{p:PIN('w','D9'),a:N(90)},(v,a)=>{v.h.servo(a.p,a.a)},(a,n,g)=>(g.need('servo',n.a.p),`servo_${n.a.p}.write(${a.a});`),conly);
blk('hbridge','motion','s','motor driver %p %q speed %v %',{p:PIN('w','D5'),q:PIN('w','D6'),v:N(80)},(v,a)=>{const s=clamp(a.v,-100,100)/100;v.h.write(a.p,s>0?s:0);v.h.write(a.q,s<0?-s:0)},(a,n,g)=>(g.out(n.a.p),g.out(n.a.q),g.need('pct'),g.need('motor'),`motor(${g.pin(n.a.p)}, ${g.pin(n.a.q)}, ${a.v});`),conly);
blk('dist','sense','n','distance cm trig %t echo %e',{t:PIN('d','D7'),e:PIN('d','D8')},(v,a)=>v.h.distance(a.t,a.e),(a,n,g)=>(g.out(n.a.t),g.inp(n.a.e),g.need('dist'),`distanceCm(${g.pin(n.a.t)}, ${g.pin(n.a.e)})`),conly);
blk('temp','sense','n','temperature °C on %p',{p:PIN('a','A0')},(v,a)=>{v.h.pin(a.p,'in');return(v.h.analog(a.p)/v.h.d.adc*v.h.d.logic-.5)*100},(a,n,g)=>(g.need('temp'),`temperatureC(${g.pin(n.a.p)})`),conly);
blk('accel','sense','n','accelerometer %k',{k:O('pitch','pitch','roll','x','y','z','shake')},(v,a)=>v.h.accel(a.k),(a,n,g)=>(g.need('accel'),`accelerometer(ACC_${String(n.a.k).toUpperCase()})`),conly);
blk('digit','show','s','show digit %n on 7 pins from %p',{n:N(0),p:PIN('d','D2')},(v,a)=>{v.h.digit(a.p,a.n)},(a,n,g)=>(g.need('seg7',n.a.p),`showDigit(seg_${n.a.p}, ${a.n});`),conly);
blk('number','show','s','4-digit display clk %c dio %d show %v',{c:PIN('d','D11'),d:PIN('d','D12'),v:N(0)},(v,a)=>{v.h.number(a.c,a.d,a.v)},(a,n,g)=>(g.need('seg4',n.a.c+' '+n.a.d),`showNumber(display_${n.a.c}_${n.a.d}, ${a.v});`),conly);
blk('show','show','s','screen line %n show %t',{n:N(1),t:T('Hello')},(v,a)=>{v.h.show(a.n,a.t)},(a,n,g)=>(g.need('oled'),`showLine(${a.n}, String(${a.t}));`),conly);
blk('cls','show','s','clear screen',{},v=>{v.h.clear()},(a,n,g)=>(g.need('oled'),'clearScreen();'),conly);
blk('tone','show','s','play %f Hz on %p',{f:N(440),p:PIN('d','D8')},(v,a)=>{v.h.tone(a.p,Math.max(0,a.f))},(a,n,g)=>(g.out(n.a.p),`tone(${g.pin(n.a.p)}, ${a.f});`),conly);
blk('notone','show','s','stop sound on %p',{p:PIN('d','D8')},(v,a)=>{v.h.tone(a.p,0)},(a,n,g)=>(g.out(n.a.p),`noTone(${g.pin(n.a.p)});`),conly);
blk('pixel','show','s','light ring %p pixel %i hue %h glow %b %',{p:PIN('d','D6'),i:N(0),h:N(180),b:N(60)},(v,a)=>{v.h.pixel(a.p,Math.round(a.i),a.h,a.b)},(a,n,g)=>(g.need('ring',n.a.p),`ringPixel(${a.i}, ${a.h}, ${a.b});`),conly);
// --- robots
blk('drive','drive','s','drive forward %f % turn %t %',{f:N(60),t:N(0)},(v,a)=>{v.h.drive(a.f,a.t)},a=>`bot.drive(${a.f}, ${a.t});`,ronly);
blk('stopall','drive','s','stop moving',{},v=>{v.h.drive(0,0);v.h.walk(0,0);v.h.lean(0,0,0)},()=>'bot.stop();',ronly);
blk('motor','drive','s','motor %m speed %v %',{m:PORT('M','M1'),v:N(60)},(v,a)=>{v.h.motor(a.m,a.v)},(a,n)=>`bot.motor(${n.a.m}, ${a.v});`,ronly);
blk('rotors','drive','s','all rotors %v % lift',{v:N(50)},(v,a)=>{v.h.rotors(a.v)},a=>`bot.rotors(${a.v});`,ronly);
blk('lean','drive','s','gyro lean forward %f right %r turn %t',{f:N(0),r:N(0),t:N(0)},(v,a)=>{v.h.lean(a.f,a.r,a.t)},a=>`bot.lean(${a.f}, ${a.r}, ${a.t});`,ronly);
blk('walk','drive','s','walk forward %f % turn %t %',{f:N(80),t:N(0)},(v,a)=>{v.h.walk(a.f,a.t)},a=>`bot.walk(${a.f}, ${a.t});`,ronly);
blk('rservo','motion','s','servo %s to %a °',{s:PORT('S','S1'),a:N(0)},(v,a)=>{v.h.servo(a.s,a.a)},(a,n)=>`bot.servo(${n.a.s}, ${a.a});`,ronly);
blk('wave','motion','s','servo %s swing ±%a ° every %p ms offset %o %',{s:PORT('S','S1'),a:N(30),p:N(1000),o:N(0)},(v,a)=>{v.h.wave(a.s,a.a,a.p,a.o)},(a,n)=>`bot.swing(${n.a.s}, ${a.a}, ${a.p}, ${a.o});`,ronly);
blk('grip','motion','s','gripper %s %v',{s:PORT('S','S4'),v:O('close','close','open')},(v,a)=>{v.h.grip(a.s,a.v==='open')},(a,n)=>`bot.grip(${n.a.s}, ${n.a.v==='open'?'OPEN':'CLOSED'});`,ronly);
blk('reach','motion','s','reach gripper to forward %x up %y right %z cm',{x:N(20),y:N(5),z:N(0)},(v,a)=>{v.h.reach(a.x,a.y,a.z)},a=>`bot.reach(${a.x}, ${a.y}, ${a.z});`,ronly);
blk('rsonar','sense','n','distance %p cm',{p:PORT('P','P1')},(v,a)=>v.h.sonar(a.p),(a,n)=>`bot.distance(${n.a.p})`,ronly);
blk('line','sense','b','line under %e eye of %p',{e:O('center','left','center','right'),p:PORT('P','P2')},(v,a)=>v.h.line(a.p,a.e),(a,n)=>`bot.line(${n.a.p}, ${String(n.a.e).toUpperCase()})`,ronly);
blk('rlight','sense','n','light on %p %',{p:PORT('P','P3')},(v,a)=>v.h.light(a.p),(a,n)=>`bot.light(${n.a.p})`,ronly);
blk('imu','sense','n','motion sensor %p %k',{p:PORT('P','P4'),k:O('heading','heading','pitch','roll','height','speed')},(v,a)=>v.h.imu(a.p,a.k),(a,n)=>`bot.imu(${n.a.p}, ${String(n.a.k).toUpperCase()})`,ronly);
blk('bump','sense','b','bumper %p touched',{p:PORT('P','P5')},(v,a)=>v.h.bump(a.p),(a,n)=>`bot.touched(${n.a.p})`,ronly);
blk('vision','sense','n','camera %p %k to %c',{p:PORT('P','P6'),k:O('angle','angle','distance','forward','right'),c:O('red','red','green','blue','bin','beacon')},(v,a)=>v.h.vision(a.p,a.k,a.c),(a,n)=>`bot.see(${n.a.p}, ${String(n.a.k).toUpperCase()}, "${n.a.c}")`,ronly);
blk('sees','sense','b','camera %p sees %c',{p:PORT('P','P6'),c:O('red','red','green','blue','bin','beacon')},(v,a)=>v.h.vision(a.p,'angle',a.c)!==999,(a,n)=>`bot.sees(${n.a.p}, "${n.a.c}")`,ronly);
blk('rfwd','sense','n','remote %k',{k:O('forward','forward','turn','lift')},(v,a)=>v.h.remote(a.k),(a,n)=>`bot.remote(${String(n.a.k).toUpperCase()})`,ronly);
blk('rkey','sense','b','remote button %k held',{k:O('A','A','B','C')},(v,a)=>v.h.key(a.k),(a,n)=>`bot.remoteButton('${n.a.k}')`,ronly);
blk('batt','sense','n','battery %',{},v=>v.h.battery(),()=>'bot.battery()',ronly);
blk('rled','show','s','lamp %p %c',{p:PORT('P','P7'),c:O('green','off','red','green','blue','amber','white')},(v,a)=>{v.h.lamp(a.p,a.c)},(a,n)=>`bot.lamp(${n.a.p}, "${n.a.c}");`,ronly);
blk('rbeep','show','s','speaker %p play %f Hz for %d ms',{p:PORT('P','P8'),f:N(660),d:N(150)},(v,a)=>{v.h.beep(a.p,a.f,a.d)},(a,n)=>`bot.beep(${n.a.p}, ${a.f}, ${a.d});`,ronly);
blk('raccel','sense','n','accelerometer %p %k',{p:PORT('P','P4'),k:O('pitch','pitch','roll','x','y','z','shake')},(v,a)=>v.h.accel(a.p,a.k),(a,n)=>`bot.accel(${n.a.p}, ${String(n.a.k).toUpperCase()})`,ronly);
blk('rseg','show','s','number display %p show %v',{p:PORT('P','P2'),v:N(0)},(v,a)=>{v.h.number(a.p,a.v)},(a,n)=>`bot.display(${n.a.p}, ${a.v});`,ronly);
blk('rbuzz','show','s','buzzer %p %v',{p:PORT('P','P3'),v:O('on','on','off')},(v,a)=>{v.h.buzz(a.p,a.v==='on')},(a,n)=>`bot.buzzer(${n.a.p}, ${n.a.v==='on'});`,ronly);
// --- math and logic
const OPS={'+':(a,b)=>a+b,'−':(a,b)=>a-b,'×':(a,b)=>a*b,'÷':(a,b)=>b?a/b:0,'mod':(a,b)=>b?((a%b)+b)%b:0,'min':Math.min,'max':Math.max},CMP={'<':(a,b)=>a<b,'>':(a,b)=>a>b,'=':(a,b)=>Math.abs(a-b)<1e-9,'≤':(a,b)=>a<=b,'≥':(a,b)=>a>=b,'≠':(a,b)=>Math.abs(a-b)>=1e-9};
blk('math','math','n','%a %o %b',{a:N(1),o:O('+',...Object.keys(OPS)),b:N(1)},(v,a)=>(OPS[a.o]||OPS['+'])(a.a,a.b),(a,n,g)=>n.a.o==='min'||n.a.o==='max'?`${n.a.o}(${a.a}, ${a.b})`:n.a.o==='mod'?`((long)(${a.a}) % (long)(${a.b}))`:n.a.o==='÷'?`((float)(${a.a}) / (${a.b}))`:`(${a.a} ${{'−':'-','×':'*'}[n.a.o]||'+'} ${a.b})`);
blk('cmp','math','b','%a %o %b',{a:N(0),o:O('<',...Object.keys(CMP)),b:N(50)},(v,a)=>(CMP[a.o]||CMP['<'])(a.a,a.b),(a,n)=>`(${a.a} ${{'=':'==','≤':'<=','≥':'>=','≠':'!='}[n.a.o]||n.a.o} ${a.b})`);
blk('logic','math','b','%a %o %b',{a:BOOL,o:O('and','and','or'),b:BOOL},(v,a)=>a.o==='and'?!!(a.a&&a.b):!!(a.a||a.b),(a,n)=>`(${a.a} ${n.a.o==='and'?'&&':'||'} ${a.b})`);
blk('not','math','b','not %a',{a:BOOL},(v,a)=>!a.a,a=>`!(${a.a})`);
blk('map','math','n','map %v from %a–%b to %c–%d',{v:N(0),a:N(0),b:N(1023),c:N(0),d:N(100)},(v,a)=>a.b===a.a?a.c:a.c+(a.v-a.a)*(a.d-a.c)/(a.b-a.a),(a,n,g)=>(g.need('map'),`mapf(${a.v}, ${a.a}, ${a.b}, ${a.c}, ${a.d})`));
blk('limit','math','n','keep %v between %a and %b',{v:N(0),a:N(0),b:N(100)},(v,a)=>clamp(a.v,Math.min(a.a,a.b),Math.max(a.a,a.b)),a=>`constrain(${a.v}, ${a.a}, ${a.b})`);
blk('abs','math','n','size of %v',{v:N(-5)},(v,a)=>Math.abs(a.v),a=>`abs(${a.v})`);
blk('rand','math','n','random %a to %b',{a:N(1),b:N(6)},(v,a)=>{const lo=Math.min(a.a,a.b),hi=Math.max(a.a,a.b);return Math.floor(lo+Math.random()*(hi-lo+1))},a=>`random(${a.a}, ${a.b} + 1)`);
blk('millis','math','n','time ms',{},v=>Math.floor(v.clock),()=>'millis()');
// --- variables, messages
blk('var','vars','n','%v',{v:VAR},(v,a)=>v.vars[a.v]??0,(a,n,g)=>g.id(n.a.v));
blk('setvar','vars','s','set %v to %x',{v:VAR,x:N(0)},(v,a)=>{v.vars[a.v]=a.x},(a,n,g)=>`${g.id(n.a.v)} = ${a.x};`);
blk('addvar','vars','s','change %v by %x',{v:VAR,x:N(1)},(v,a)=>{v.vars[a.v]=num(v.vars[a.v])+a.x},(a,n,g)=>`${g.id(n.a.v)} += ${a.x};`);
blk('print','comms','s','print %t',{t:T('hello')},(v,a)=>{v.h.print(a.t)},(a,n,g)=>(g.need('serial'),`Serial.println(${a.t});`));
blk('graph','comms','s','graph %n = %v',{n:{t:'name',d:'value'},v:N(0)},(v,a)=>{v.h.plot(a.n,a.v)},(a,n,g)=>(g.need('serial'),`Serial.println(String("${n.a.n}:") + (${a.v}));`));
blk('join','comms','t','join %a %b',{a:T('Temp '),b:T('')},(v,a)=>a.a+a.b,a=>`(String(${a.a}) + String(${a.b}))`);
blk('round','comms','t','%v with %d decimals',{v:N(0),d:N(1)},(v,a)=>a.v.toFixed(clamp(Math.round(a.d),0,4)),a=>`String((float)(${a.v}), (int)(${a.d}))`);
blk('send','comms','s','radio send %c = %v',{c:{t:'name',d:'signal'},v:N(1)},(v,a)=>{v.h.send(a.c,a.v)},(a,n,g)=>(g.need('radio'),`radioSend("${n.a.c}", ${a.v});`),conly);
blk('recv','comms','n','radio value %c',{c:{t:'name',d:'signal'}},(v,a)=>v.h.recv(a.c),(a,n,g)=>(g.need('radio'),`radioValue("${n.a.c}")`),conly);

const newProgram=()=>({setup:[],loop:[],vars:['x']});
/* b('dwrite',{p:'D13',v:'HIGH'}) or b('if',{c:...},[...],[...]) */
const b=(t,a={},...bodies)=>{const d=B[t];if(!d)throw Error('no block '+t);const n={id:uid('b'),t,a:{}};for(const k in d.args)n.a[k]=a[k]!==undefined?a[k]:d.args[k].d;(d.bodies||[]).forEach((x,i)=>n[x]=bodies[i]||[]);return n};
const prog=(setup,loop,vars=['x'])=>({setup,loop,vars});
function walkBlocks(p,fn){const go=(n,list)=>{fn(n,list);for(const k in n.a)if(n.a[k]&&typeof n.a[k]==='object')go(n.a[k],null);for(const x of B[n.t]?.bodies||[])(n[x]||[]).forEach(m=>go(m,n[x]))};for(const l of [p?.setup,p?.loop])(l||[]).forEach(n=>go(n,l))}
const countBlocks=p=>{let c=0;walkBlocks(p,()=>c++);return c};
function scanPins(p,d){const m=new Map(),set=(pn,x)=>{if(m.get(pn)!=='out')m.set(pn,x)};walkBlocks(p,n=>{const a=n.a;switch(n.t){case'dread':case'aread':case'apct':case'temp':if(m.get(a.p)!=='up')set(a.p,'in');break;case'button':set(a.p,'up');break;case'dist':set(a.t,'out');set(a.e,'in');break;case'digit':(d?segPins(d,a.p):[a.p]).forEach(q=>set(q,'out'));break;case'number':set(a.c,'out');set(a.d,'out');break;case'hbridge':set(a.p,'out');set(a.q,'out');break;case'dwrite':case'dset':case'pwm':case'toggle':case'servo':case'tone':case'notone':case'pixel':set(a.p,'out')}});return m}

/* Interpreter. Virtual clock in ms; every statement costs a little time, so no loop can hang the game. */
class VM{
  constructor(p,host){this.p=p;this.h=host;this.vars={};for(const v of p.vars||[])this.vars[v]=0;this.clock=0;this.limit=0;this.cur=null;this.err=null;this.steps=0;this.gen=this.main()}
  run(dt){this.limit+=dt;if(this.err||this.done||this.clock>=this.limit)return;try{const r=this.gen.next();if(r.done)this.done=true}catch(e){this.err=e.message;this.h.print('Program error: '+e.message)}}
  ev(v,t){if(v&&typeof v==='object'){const d=B[v.t];v=d.run(this,this.args(v,d))}if(t==='num')return num(v);if(t==='bool')return v===true||(typeof v==='number'&&v!==0);if(t==='text')return typeof v==='number'?fmt(v,2):v==null?'':String(v);return v}
  args(n,d){const o={};for(const k in d.args)o[k]=this.ev(n.a[k],d.args[k].t);return o}
  *main(){yield*this.exec(this.p.setup||[]);for(;;){yield*this.exec(this.p.loop||[]);this.clock+=.2;if(this.clock>=this.limit)yield}}
  *exec(list){
    for(const n of list){const d=B[n.t];this.cur=n.id;this.steps++;this.clock+=.05;if(this.clock>=this.limit)yield;
      switch(n.t){
        case'if':if(this.ev(n.a.c,'bool'))yield*this.exec(n.do);break;
        case'ifelse':yield*this.exec(this.ev(n.a.c,'bool')?n.do:n.else);break;
        case'repeat':{const c=Math.floor(this.ev(n.a.n,'num'));for(let i=0;i<c;i++){this.clock+=.05;if(this.clock>=this.limit)yield;yield*this.exec(n.do)}break}
        case'while':while(this.ev(n.a.c,'bool')){this.clock+=.1;if(this.clock>=this.limit)yield;yield*this.exec(n.do);this.cur=n.id}break;
        case'until':while(!this.ev(n.a.c,'bool')){this.clock+=1;if(this.clock>=this.limit)yield}break;
        default:{const w=d.run(this,this.args(n,d));if(w>0){this.clock+=w;if(this.clock>=this.limit)yield}}}}}
}

/* C++ listing. Bench programs export as an Arduino-style sketch. */
function toCpp(p,board){
  const isBot=!board,need={},outs=new Set(),ins=new Map(),ind=s=>s.replace(/^(?=.)/gm,'  ');
  const g={adc:board?board.adc:1023,pin:x=>board?String(board.pinMap[x]?.real??x):x,out:x=>outs.add(x),inp:(x,m='INPUT')=>ins.set(x,m),need:(k,v)=>{(need[k]=need[k]||new Set()).add(v)},id:s=>String(s).replace(/\W/g,'_').replace(/^(\d)/,'_$1'),
    body:l=>ind((l||[]).map(stmt).join('\n'))+((l||[]).length?'\n':'')};
  const val=(v,t)=>{if(v&&typeof v==='object')return stmt(v);if(t==='bool')return'false';if(t==='text')return JSON.stringify(String(v??''));if(t==='num')return fmt(num(v),4);return String(v)};
  const stmt=n=>{const d=B[n.t],a={};for(const k in d.args)a[k]=val(n.a[k],d.args[k].t);return d.cpp(a,n,g)};
  const setup=g.body(p.setup),loop=g.body(p.loop);let top='',init='',fn='';
  const vars=new Set(p.vars||[]);walkBlocks(p,n=>{if('v'in n.a&&B[n.t].args.v.t==='var')vars.add(n.a.v)});
  if(isBot){return`// Robot program (readable listing of your blocks)\n#include "OhmBot.h"   // your own driver for the robot's ports\nOhmBot bot;\n\n${[...vars].map(v=>`float ${g.id(v)} = 0;`).join('\n')}\n\nvoid setup() {\n  bot.begin();\n${need.serial?'  Serial.begin(115200);\n':''}${setup}}\n\nvoid loop() {\n${loop}  bot.update();\n}\n`}
  if(need.servo){top+='#include <Servo.h>\n';for(const s of need.servo){init+=`  servo_${s}.attach(${g.pin(s)});\n`}}
  if(need.oled||need.accel)top+='#include <Wire.h>\n';if(need.oled)top+='#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n';if(need.seg4)top+='#include <TM1637Display.h>\n';
  if(need.ring)top+='#include <Adafruit_NeoPixel.h>\n';if(top)top+='\n';
  if(need.servo)for(const s of need.servo)top+=`Servo servo_${s};\n`;
  if(need.oled){top+='Adafruit_SSD1306 oled(128, 64, &Wire, -1);\nString lines[4];\n';init+='  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);\n';fn+='\nvoid drawLines() {\n  oled.clearDisplay();\n  oled.setTextColor(SSD1306_WHITE);\n  for (int i = 0; i < 4; i++) {\n    oled.setCursor(0, i * 16);\n    oled.print(lines[i]);\n  }\n  oled.display();\n}\n\nvoid showLine(int n, String text) {\n  n = constrain(n, 1, 4) - 1;\n  if (lines[n] == text) return;\n  lines[n] = text;\n  drawLines();\n}\n\nvoid clearScreen() {\n  for (int i = 0; i < 4; i++) lines[i] = "";\n  drawLines();\n}\n'}
  if(need.ring){const r=[...need.ring][0];top+=`Adafruit_NeoPixel ring(12, ${g.pin(r)}, NEO_GRB + NEO_KHZ800);\n`;init+='  ring.begin();\n';fn+='\nvoid ringPixel(int i, float hue, float glow) {\n  uint32_t c = ring.ColorHSV((uint16_t)(hue / 360.0 * 65535), 255, constrain(glow, 0, 100) * 2.55);\n  if (i == 0) ring.fill(c); else ring.setPixelColor(i - 1, c);\n  ring.show();\n}\n'}
  if(need.seg7){for(const f of need.seg7){const L=segPins(board,f);if(L.length<7)top+=`// Not enough pins in a row from ${f} for seven segments.\n`;L.forEach(q=>outs.add(q));top+=`const uint8_t seg_${f}[7] = {${L.map(g.pin).join(', ')}};   // segments A to G\n`}fn+='\nvoid showDigit(const uint8_t* pins, int n) {\n  static const uint8_t shape[10] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};\n  uint8_t bits = n < 0 ? 0 : shape[n % 10];\n  for (int i = 0; i < 7; i++) digitalWrite(pins[i], (bits >> i) & 1);\n}\n'}
  if(need.seg4){for(const f of need.seg4){const [ck,io]=f.split(' ');top+=`TM1637Display display_${ck}_${io}(${g.pin(ck)}, ${g.pin(io)});\n`;init+=`  display_${ck}_${io}.setBrightness(5);\n`}fn+='\nvoid showNumber(TM1637Display& d, float v) {\n  static const uint8_t dashes[4] = {0x40, 0x40, 0x40, 0x40};\n  long n = lround(v);\n  if (n > 9999 || n < -999) d.setSegments(dashes); else d.showNumberDec(n, false);\n}\n'}
  if(need.accel){top+='enum AccelValue { ACC_X, ACC_Y, ACC_Z, ACC_PITCH, ACC_ROLL, ACC_SHAKE };\n';init+='  Wire.begin();\n  Wire.beginTransmission(0x68);   // MPU-6050: wake it up\n  Wire.write(0x6B);\n  Wire.write(0);\n  Wire.endTransmission();\n';fn+='\nfloat accelerometer(int what) {\n  float a[3];\n  Wire.beginTransmission(0x68);\n  Wire.write(0x3B);\n  Wire.endTransmission(false);\n  Wire.requestFrom(0x68, 6);\n  for (int i = 0; i < 3; i++) {\n    uint8_t hi = Wire.read();\n    uint8_t lo = Wire.read();\n    a[i] = (int16_t)((hi << 8) | lo) / 16384.0;\n  }\n  if (what <= ACC_Z) return a[what];\n  if (what == ACC_PITCH) return atan2(a[0], sqrt(a[1] * a[1] + a[2] * a[2])) * 57.2958;\n  if (what == ACC_ROLL) return atan2(a[1], a[2]) * 57.2958;\n  return fabs(sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) - 1);\n}\n'}
  if(need.radio){fn+='\n// Connect these two functions to the radio library you use (for example ESP-NOW).\nvoid radioSend(const char* name, float value) {}\nfloat radioValue(const char* name) { return 0; }\n'}
  if(need.pct)fn+='\nint pct(float p) { return (int)(constrain(p, 0, 100) * 2.55); }\n';
  if(need.motor)fn+='\nvoid motor(int a, int b, float speed) {\n  analogWrite(a, speed > 0 ? pct(speed) : 0);\n  analogWrite(b, speed < 0 ? pct(-speed) : 0);\n}\n';
  if(need.map)fn+='\nfloat mapf(float v, float a, float b, float c, float d) { return a == b ? c : c + (v - a) * (d - c) / (b - a); }\n';
  if(need.dist)fn+='\nfloat distanceCm(int trig, int echo) {\n  digitalWrite(trig, LOW); delayMicroseconds(2);\n  digitalWrite(trig, HIGH); delayMicroseconds(10);\n  digitalWrite(trig, LOW);\n  long us = pulseIn(echo, HIGH, 25000);\n  return us ? us / 58.0 : 400;\n}\n';
  if(need.temp)fn+=`\nfloat temperatureC(int pin) { return (analogRead(pin) * ${fmt(board.logic,1)}${board.logic%1?'':'.0'} / ${board.adc} - 0.5) * 100; }\n`;
  const protos=[...fn.matchAll(/^(?:void|int|float) \w+\([^)]*\)(?= \{)/gm)].map(m=>m[0]+';').join('\n');
  for(const [x,m] of ins)if(!outs.has(x))init+=`  pinMode(${g.pin(x)}, ${m});\n`;for(const x of outs)init+=`  pinMode(${g.pin(x)}, OUTPUT);\n`;if(need.serial)init='  Serial.begin(115200);\n'+init;
  return`// ${board.name} sketch generated by Ohmforge\n${top}${[...vars].map(v=>`float ${g.id(v)} = 0;`).join('\n')}\n${protos?'\n'+protos+'\n':''}\nvoid setup() {\n${init}${setup}}\n\nvoid loop() {\n${loop}}\n${fn}`}

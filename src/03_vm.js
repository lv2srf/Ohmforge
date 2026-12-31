/* ===== Block language: definitions, interpreter, C++ listing ===== */
const B={},BCATS=[['flow','Flow','#f0b429'],['pins','Pins','#5cc8ff'],['drive','Drive','#5cc8ff'],['motion','Motion','#ff8a5c'],['sense','Sensors','#b79bff'],['show','Display','#4fd6a8'],['math','Math & logic','#8fd14f'],['vars','Variables','#ff7fb0'],['comms','Messages','#9fb4c7']];
const BCOL=Object.fromEntries(BCATS.map(c=>[c[0],c[2]]));
/* arg spec: name:type:default   types: num,bool,text,pin,dpin,apin,pwm,port:M|S|P,var,opt(a|b),name */
function blk(id,cat,kind,text,args,run,cpp,o={}){B[id]=Object.assign({id,cat,kind,text,args,run,cpp},o)}
/* small helpers for the C++ listing */
const isLit=v=>v===null||typeof v!=='object',INTY=new Set(['aread','millis','rand']),floaty=v=>!isLit(v)&&B[v.t].kind==='n'&&!INTY.has(v.t),dot=s=>/[.e]/.test(s)?s:s+'.0';
const wrapped=s=>{if(s[0]!=='(')return false;let k=0,q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='\\')i++;else if(c==='"')q=false;continue}if(c==='"')q=true;else if(c==='(')k++;else if(c===')'&&!--k)return i===s.length-1}return false},bare=s=>wrapped(s)?s.slice(1,-1):s,paren=s=>wrapped(s)||/^[\w.]+$/.test(s)?s:`(${s})`;
/* year, month, day, weekday (1 is Sunday), hour, minute, second and a stamp, so that a board sets its clock once for each flash */
const clockBytes=ahead=>{const t=new Date(Date.now()+ahead*1000);return[t.getFullYear()%100,t.getMonth()+1,t.getDate(),t.getDay()+1,t.getHours(),t.getMinutes(),t.getSeconds(),1+Math.floor(Math.random()*250)]};
const N=(d)=>({t:'num',d}),BOOL={t:'bool',d:null},T=d=>({t:'text',d}),O=(d,...o)=>({t:'opt',o,d}),PORT=(k,d)=>({t:'port',k,d}),PIN=(k,d)=>({t:'pin',k,d}),VAR={t:'var',d:'x'};
const bothc={},conly={on:'c'},ronly={on:'r'};
// --- flow
blk('wait','flow','s','wait %ms ms',{ms:N(500)},(v,a)=>Math.max(0,a.ms),(a,n)=>isLit(n.a.ms)?`delay(${a.ms});`:`delay(fmax(0, ${a.ms}));`);
blk('if','flow','c','if %c then',{c:BOOL},null,(a,n,g)=>`if (${bare(a.c)}) {\n${g.body(n.do)}}`,{bodies:['do']});
blk('ifelse','flow','c','if %c then',{c:BOOL},null,(a,n,g)=>`if (${bare(a.c)}) {\n${g.body(n.do)}} else {\n${g.body(n.else)}}`,{bodies:['do','else']});
blk('repeat','flow','c','repeat %n times',{n:N(3)},null,(a,n,g)=>{const i='i'+(g.k=(g.k||0)+1);return(isLit(n.a.n)?`for (int ${i} = 0; ${i} < ${Math.max(0,Math.floor(num(n.a.n)))}; ${i}++)`:`for (long ${i} = (long)${paren(a.n)}; ${i} > 0; ${i}--)`)+` {\n${g.body(n.do)}}`},{bodies:['do']});
blk('while','flow','c','while %c',{c:BOOL},null,(a,n,g)=>`while (${bare(a.c)}) {\n${g.body(n.do)}}`,{bodies:['do']});
blk('until','flow','c','wait until %c',{c:BOOL},null,a=>`while (!${paren(a.c)}) delay(1);`);
blk('note','flow','s','note: %t',{t:T('what this part does')},()=>0,(a,n)=>'// '+String(typeof n.a.t==='string'?n.a.t:'note').replace(/\n/g,' '));
// --- pins (bench boards)
blk('dwrite','pins','s','set pin %p %v',{p:PIN('d','D13'),v:O('HIGH','HIGH','LOW')},(v,a)=>{v.h.write(a.p,a.v==='HIGH'?1:0)},(a,n,g)=>g.write(n.a.p,n.a.v),conly);
blk('dset','pins','s','set pin %p on if %c',{p:PIN('d','D13'),c:BOOL},(v,a)=>{v.h.write(a.p,a.c?1:0)},(a,n,g)=>g.write(n.a.p,bare(a.c)),conly);
blk('pwm','pins','s','set pin %p to %v % power',{p:PIN('w','D9'),v:N(50)},(v,a)=>{v.h.write(a.p,a.v/100)},(a,n,g)=>g.led48(n.a.p)?`setLed48(${paren(a.v)} / 100.0);`:(g.use('pct'),`analogWrite(${g.pin(n.a.p)}, pct(${a.v}));`),conly);
blk('toggle','pins','s','flip pin %p',{p:PIN('d','D13')},(v,a)=>{const q=v.h.pin(a.p,'out');v.h.write(a.p,q.v>.5?0:1)},(a,n,g)=>g.led48(n.a.p)?'setLed48(!led48);':`digitalWrite(${g.pin(n.a.p)}, !digitalRead(${g.pin(n.a.p)}));`,conly);
blk('dread','pins','b','pin %p is HIGH',{p:PIN('d','D2')},(v,a)=>v.h.read(a.p,'in'),(a,n,g)=>`(digitalRead(${g.pin(n.a.p)}) == HIGH)`,conly);
blk('button','pins','b','button on %p pressed',{p:PIN('d','D2')},(v,a)=>!v.h.read(a.p,'up'),(a,n,g)=>`(digitalRead(${g.pin(n.a.p)}) == LOW)`,conly);
blk('aread','pins','n','analog %p',{p:PIN('a','A0')},(v,a)=>v.h.analog(a.p),(a,n,g)=>(g.ana=1,`analogRead(${g.pin(n.a.p)})`),conly);
blk('apct','pins','n','analog %p as %',{p:PIN('a','A0')},(v,a)=>v.h.analog(a.p)/v.h.d.adc*100,(a,n,g)=>(g.ana=1,`(analogRead(${g.pin(n.a.p)}) * 100.0 / ${g.adc})`),conly);
// --- bench motion, sensors, display
blk('servo','motion','s','turn servo on %p to %a °',{p:PIN('w','D9'),a:N(90)},(v,a)=>{v.h.servo(a.p,a.a)},(a,n,g)=>(g.use('servo'),`turnServo(${g.pin(n.a.p)}, ${a.a});`),conly);
blk('hbridge','motion','s','motor driver %p %q speed %v %',{p:PIN('w','D5'),q:PIN('w','D6'),v:N(80)},(v,a)=>{const s=clamp(a.v,-100,100)/100;v.h.write(a.p,s>0?s:0);v.h.write(a.q,s<0?-s:0)},(a,n,g)=>(g.use('motor'),`motor(${g.pin(n.a.p)}, ${g.pin(n.a.q)}, ${a.v});`),conly);
blk('dist','sense','n','distance cm trig %t echo %e',{t:PIN('d','D7'),e:PIN('d','D8')},(v,a)=>v.h.distance(a.t,a.e),(a,n,g)=>(g.use('dist'),`distanceCm(${g.pin(n.a.t)}, ${g.pin(n.a.e)})`),conly);
blk('temp','sense','n','temperature °C on %p',{p:PIN('a','A0')},(v,a)=>{v.h.pin(a.p,'in');return(v.h.analog(a.p)/v.h.d.adc*v.h.d.logic-.5)*100},(a,n,g)=>(g.ana=1,g.use('temp'),`temperatureC(${g.pin(n.a.p)})`),conly);
blk('accel','sense','n','accelerometer %k',{k:O('pitch','pitch','roll','x','y','z','shake')},(v,a)=>v.h.accel(a.k),(a,n,g)=>(g.use('accel'),`motionSensor(ACC_${String(n.a.k).toUpperCase()}, ${g.mpu})`),conly);
blk('digit','show','s','show digit %n on 7 pins from %p',{n:N(0),p:PIN('d','D2')},(v,a)=>{v.h.digit(a.p,a.n)},(a,n,g)=>(g.use('seg7'),`showDigit(${g.pins7(n.a.p)}, ${a.n});`),conly);
blk('number','show','s','4-digit display clk %c dio %d show %v',{c:PIN('d','D11'),d:PIN('d','D12'),v:N(0)},(v,a)=>{v.h.number(a.c,a.d,a.v)},(a,n,g)=>(g.use('seg4'),`showNumber(${g.pin(n.a.c)}, ${g.pin(n.a.d)}, ${a.v});`),conly);
blk('show','show','s','screen line %n show %t',{n:N(1),t:T('Hello')},(v,a)=>{v.h.show(a.n,a.t)},(a,n,g)=>(g.use('oled'),`showLine(${a.n}, ${g.cstr(n.a.t,a.t)});`),conly);
blk('cls','show','s','clear screen',{},v=>{v.h.clear()},(a,n,g)=>(g.use('oled'),'clearScreen();'),conly);
blk('tone','show','s','play %f Hz on %p',{f:N(440),p:PIN('d','D8')},(v,a)=>{v.h.tone(a.p,Math.max(0,a.f))},(a,n,g)=>(g.use('tone'),`play(${g.pin(n.a.p)}, ${a.f});`),conly);
blk('notone','show','s','stop sound on %p',{p:PIN('d','D8')},(v,a)=>{v.h.tone(a.p,0)},(a,n,g)=>(g.use('tone'),`play(${g.pin(n.a.p)}, 0);`),conly);
blk('pixel','show','s','light ring %p pixel %i hue %h glow %b %',{p:PIN('d','D6'),i:N(0),h:N(180),b:N(60)},(v,a)=>{v.h.pixel(a.p,Math.round(a.i),a.h,a.b)},(a,n,g)=>(g.use('ring'),`ringPixel(${g.pin(n.a.p)}, (int)${paren(a.i)}, ${a.h}, ${a.b});`),conly);
// --- sensor kit
blk('dht','sense','n','DHT11 %k on %p',{k:O('temperature','temperature','humidity'),p:PIN('d','D2')},(v,a)=>v.h.dht(a.p,a.k==='humidity'),(a,n,g)=>(g.use('dht'),`dht11(${g.pin(n.a.p)}, ${n.a.k==='humidity'})`),conly);
blk('ds18','sense','n','DS18B20 temperature on %p',{p:PIN('d','D2')},(v,a)=>v.h.ds18(a.p),(a,n,g)=>(g.use('ds18'),`ds18b20(${g.pin(n.a.p)})`),conly);
blk('ntc','sense','n','thermistor °C on %p',{p:PIN('a','A0')},(v,a)=>{const r=clamp(v.h.analog(a.p)/v.h.d.adc,.001,.999);return 1/(1/298.15+Math.log(r/(1-r))/3950)-273.15},(a,n,g)=>(g.ana=1,g.use('ntc'),`thermistorC(${g.pin(n.a.p)})`),conly);
blk('gyro','sense','n','gyroscope %k °/s',{k:O('z','x','y','z')},(v,a)=>v.h.accel('g'+a.k),(a,n,g)=>(g.use('accel'),`motionSensor(GYRO_${String(n.a.k).toUpperCase()}, ${g.mpu})`),conly);
blk('ircode','sense','n','new IR code on %p',{p:PIN('d','D11')},(v,a)=>v.h.ircode(a.p),(a,n,g)=>(g.use('irrx'),`irCode(${g.pin(n.a.p)})`),conly);
blk('irsend','comms','s','send IR code %v on %p',{v:N(12),p:PIN('d','D3')},(v,a)=>{v.h.irsend(a.p,a.v);return 108},(a,n,g)=>(g.use('irtx'),`irSend(${g.pin(n.a.p)}, ${a.v});`),conly);
blk('encoder','sense','n','encoder clicks CLK %c DT %d',{c:PIN('d','D2'),d:PIN('d','D3')},(v,a)=>v.h.encoder(a.c,a.d),(a,n,g)=>(g.use('encoder'),`encoderCount(${g.pin(n.a.c)}, ${g.pin(n.a.d)})`),conly);
blk('keypad','sense','n','new keypad key, R1 on %p',{p:PIN('d','D9')},(v,a)=>v.h.keypad(a.p),(a,n,g)=>(g.use('keypad'),`keypadPress(${g.pins8(n.a.p)})`),conly);
blk('keyis','sense','b','keypad key %k held, R1 on %p',{k:O('1','1','2','3','A','4','5','6','B','7','8','9','C','*','0','#','D'),p:PIN('d','D9')},(v,a)=>v.h.padkey(a.p)===PADVAL[a.k],(a,n,g)=>(g.use('keypad'),`(keypadHeld(${g.pins8(n.a.p)}) == ${PADVAL[n.a.k]})`),conly);
blk('clock','sense','n','clock %k',{k:O('hour','hour','minute','second','day','month','year','weekday')},(v,a)=>v.h.clock(a.k),(a,n,g)=>(g.use('rtc'),`clockValue(CLOCK_${String(n.a.k).toUpperCase()})`),conly);
blk('clockset','sense','s','set clock to the time now',{},v=>{v.h.clockset()},(a,n,g)=>{g.use('rtc');const t=clockBytes(0);return`clockSet(${2000+t[0]}, ${t.slice(1).join(', ')});   // the moment you exported this`},conly);
blk('lcdpins','show','s','LCD1602 pins RS %r E %e D4 %a D5 %b D6 %c D7 %d',{r:PIN('d','D7'),e:PIN('d','D8'),a:PIN('d','D9'),b:PIN('d','D10'),c:PIN('d','D11'),d:PIN('d','D12')},(v,a)=>{v.h.lcdpins(['r','e','a','b','c','d'].map(k=>a[k]))},(a,n,g)=>(g.use('lcd'),`lcdPins(${['r','e','a','b','c','d'].map(k=>g.pin(n.a[k])).join(', ')});`),conly);
blk('lcd','show','s','LCD1602 line %n show %t',{n:N(1),t:T('Hello')},(v,a)=>{v.h.lcd(a.n,a.t)},(a,n,g)=>(g.use('lcd'),`lcdLine(${a.n}, ${g.cstr(n.a.t,a.t)});`),conly);
blk('lcdcls','show','s','LCD1602 clear',{},v=>{v.h.lcdcls()},(a,n,g)=>(g.use('lcd'),'lcdClear();'),conly);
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
blk('math','math','n','%a %o %b',{a:N(1),o:O('+',...Object.keys(OPS)),b:N(1)},(v,a)=>(OPS[a.o]||OPS['+'])(a.a,a.b),(a,n,g)=>{const o=n.a.o,l=n.a.a,r=n.a.b;if(o==='min'||o==='max')return`f${o}(${a.a}, ${a.b})`;if(o==='mod'){g.use('mod');return`modf2(${a.a}, ${a.b})`}if(o==='÷'){if(isLit(r)&&num(r))return`(${a.a} / ${dot(a.b)})`;g.use('divide');return`divide(${a.a}, ${a.b})`}
  const s={'−':'-','×':'*'}[o]||'+';return floaty(l)||floaty(r)?`(${a.a} ${s} ${a.b})`:isLit(r)?`(${a.a} ${s} ${dot(a.b)})`:isLit(l)?`(${dot(a.a)} ${s} ${a.b})`:`((float)${a.a} ${s} ${a.b})`});
blk('cmp','math','b','%a %o %b',{a:N(0),o:O('<',...Object.keys(CMP)),b:N(50)},(v,a)=>(CMP[a.o]||CMP['<'])(a.a,a.b),(a,n)=>{const l=n.a.a,r=n.a.b,un=v=>!isLit(v)&&v.t==='millis',o={'=':'==','≤':'<=','≥':'>=','≠':'!='}[n.a.o]||n.a.o;let x=a.a,y=a.b;if((un(l)||un(r))&&!floaty(l)&&!floaty(r)){if(isLit(r))y=dot(y);else if(isLit(l))x=dot(x);else x='(float)'+x}return`(${x} ${o} ${y})`});
blk('logic','math','b','%a %o %b',{a:BOOL,o:O('and','and','or'),b:BOOL},(v,a)=>a.o==='and'?!!(a.a&&a.b):!!(a.a||a.b),(a,n)=>`(${a.a} ${n.a.o==='and'?'&&':'||'} ${a.b})`);
blk('not','math','b','not %a',{a:BOOL},(v,a)=>!a.a,a=>`!${paren(a.a)}`);
blk('map','math','n','map %v from %a–%b to %c–%d',{v:N(0),a:N(0),b:N(1023),c:N(0),d:N(100)},(v,a)=>a.b===a.a?a.c:a.c+(a.v-a.a)*(a.d-a.c)/(a.b-a.a),(a,n,g)=>(g.use('map'),`mapf(${a.v}, ${a.a}, ${a.b}, ${a.c}, ${a.d})`));
blk('limit','math','n','keep %v between %a and %b',{v:N(0),a:N(0),b:N(100)},(v,a)=>clamp(a.v,Math.min(a.a,a.b),Math.max(a.a,a.b)),(a,n,g)=>(g.use('limit'),`limit(${a.v}, ${a.a}, ${a.b})`));
blk('abs','math','n','size of %v',{v:N(-5)},(v,a)=>Math.abs(a.v),a=>`fabs(${a.v})`);
blk('rand','math','n','random %a to %b',{a:N(1),b:N(6)},(v,a)=>{const lo=Math.min(a.a,a.b),hi=Math.max(a.a,a.b);return Math.floor(lo+Math.random()*(hi-lo+1))},(a,n)=>isLit(n.a.a)&&isLit(n.a.b)?`random(${Math.floor(Math.min(num(n.a.a),num(n.a.b)))}, ${Math.floor(Math.max(num(n.a.a),num(n.a.b)))+1})`:`random(${a.a}, ${a.b} + 1)`);
blk('millis','math','n','time ms',{},v=>Math.floor(v.clock),()=>'millis()');
// --- variables, messages
blk('var','vars','n','%v',{v:VAR},(v,a)=>v.vars[a.v]??0,(a,n,g)=>g.id(n.a.v));
blk('setvar','vars','s','set %v to %x',{v:VAR,x:N(0)},(v,a)=>{v.vars[a.v]=a.x},(a,n,g)=>`${g.id(n.a.v)} = ${a.x};`);
blk('addvar','vars','s','change %v by %x',{v:VAR,x:N(1)},(v,a)=>{v.vars[a.v]=num(v.vars[a.v])+a.x},(a,n,g)=>`${g.id(n.a.v)} += ${a.x};`);
blk('print','comms','s','print %t',{t:T('hello')},(v,a)=>{v.h.print(a.t)},(a,n,g)=>(g.serial=1,`Serial.println(${bare(a.t)});`));
blk('graph','comms','s','graph %n = %v',{n:{t:'name',d:'value'},v:N(0)},(v,a)=>{v.h.plot(a.n,a.v)},(a,n,g)=>(g.serial=1,g.use('text'),`Serial.println(String(${JSON.stringify(n.a.n+':')}) + text(${a.v}));`));
blk('join','comms','t','join %a %b',{a:T('Temp '),b:T('')},(v,a)=>a.a+a.b,(a,n)=>`(${isLit(n.a.a)||B[n.a.a.t].kind==='b'?`String(${a.a})`:a.a} + ${a.b})`);
blk('round','comms','t','%v with %d decimals',{v:N(0),d:N(1)},(v,a)=>a.v.toFixed(clamp(Math.round(a.d),0,4)).replace(/^-(0(\.0+)?)$/,'$1'),(a,n)=>`String((float)${paren(a.v)}, ${isLit(n.a.d)?clamp(Math.round(num(n.a.d)),0,4):`(int)constrain(${a.d}, 0, 4)`})`);
blk('send','comms','s','radio send %c = %v',{c:{t:'name',d:'signal'},v:N(1)},(v,a)=>{v.h.send(a.c,a.v)},(a,n,g)=>g.radio?(g.use('radio'),`radioSend(radioName(${JSON.stringify(n.a.c)}), ${a.v});`):'// This board has no radio, so nothing is sent here.',conly);
blk('recv','comms','n','radio value %c',{c:{t:'name',d:'signal'}},(v,a)=>v.h.recv(a.c),(a,n,g)=>g.radio?(g.use('radio'),`radioValue(radioName(${JSON.stringify(n.a.c)}))`):'0',conly);

const newProgram=()=>({setup:[],loop:[],vars:['x']});
/* b('dwrite',{p:'D13',v:'HIGH'}) or b('if',{c:...},[...],[...]) */
const b=(t,a={},...bodies)=>{const d=B[t];if(!d)throw Error('no block '+t);const n={id:uid('b'),t,a:{}};for(const k in d.args)n.a[k]=a[k]!==undefined?a[k]:d.args[k].d;(d.bodies||[]).forEach((x,i)=>n[x]=bodies[i]||[]);return n};
const prog=(setup,loop,vars=['x'])=>({setup,loop,vars});
function walkBlocks(p,fn){const go=(n,list)=>{fn(n,list);for(const k in n.a)if(n.a[k]&&typeof n.a[k]==='object')go(n.a[k],null);for(const x of B[n.t]?.bodies||[])(n[x]||[]).forEach(m=>go(m,n[x]))};for(const l of [p?.setup,p?.loop])(l||[]).forEach(n=>go(n,l))}
const countBlocks=p=>{let c=0;walkBlocks(p,()=>c++);return c};
/* what the program does with every pin: in, up (input with pull-up) or out */
const PINUSE={dread:['p:in'],aread:['p:in'],apct:['p:in'],temp:['p:in'],ntc:['p:in'],button:['p:up'],dist:['t:out','e:in'],number:['c:out','d:out'],hbridge:['p:out','q:out'],dht:['p:in'],ds18:['p:in'],ircode:['p:in'],irsend:['p:out'],encoder:['c:up','d:up'],lcdpins:['r:out','e:out','a:out','b:out','c:out','d:out']};
for(const k of ['dwrite','dset','pwm','toggle','servo','tone','notone','pixel'])PINUSE[k]=['p:out'];
function scanPins(p,d,plain){const m=new Map(),set=(pn,x)=>{const o=m.get(pn);if(o==='out'||(o==='up'&&x==='in'))return;m.set(pn,x)};
  walkBlocks(p,n=>{if(plain&&!plain.has(n.t))return;for(const u of PINUSE[n.t]||[]){const [k,x]=u.split(':');set(n.a[k],x)}
    if(n.t==='digit')(d?segPins(d,n.a.p):[n.a.p]).forEach(q=>set(q,'out'));if((n.t==='keypad'||n.t==='keyis')&&d)downPins(d,n.a.p).forEach((q,i)=>set(q,i<4?'out':'up'))});return m}
/* the pins that setup has to prepare. The other drivers look after their own pins */
const PLAIN=new Set(['dread','button','dist','hbridge','irsend','dwrite','dset','pwm','toggle','digit']);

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

/* The drivers are kept in sections. A sketch gets the sections it uses, in the order of the file */
const SECTIONS=(()=>{const o={};for(const t of DRIVERS_H.split(/^\/\/@/m).slice(1)){const i=t.indexOf('\n'),[id,...deps]=t.slice(0,i).trim().split(/\s+/);o[id]={deps,code:t.slice(i+1).trimEnd()}}return o})();
const NOTVAR=new Set(('alignas asm auto bool break byte case catch char class const constexpr continue default delete do double else enum explicit extern false float for friend goto if inline int long mutable namespace new nullptr operator private protected public register return short signed sizeof static struct switch template this throw true try typedef typeid typename union unsigned using virtual void volatile while and or not xor word boolean String Serial Servo Wire setup loop pinMode map min max abs round random tone delay millis micros bit sq sin cos tan log exp pow sqrt floor ceil time clock index signal read write open close send recv listen connect select remove rename abort exit pause sleep alarm times link yield wait kill pipe div y0 y1 j0 j1 yn jn gamma stdin stdout interrupts radians degrees constrain std label page on off '+DRIVERS_H.split('\n').flatMap(l=>{const m=/^(?:[\w:<>]+[ *]+)+(\w+)(?=\(| =|;|\[)/.exec(l);return m?[m[1]]:[]}).join(' ')).split(/\s+/));
/* C++ listing. Bench programs export as a complete Arduino sketch */
function toCpp(p,board,ctx={}){
  const isBot=!board,used=new Set(),ids=new Map(),tables=[],ind=s=>s.replace(/^(?=.)/gm,'  ');
  const use=k=>{if(used.has(k))return;SECTIONS[k].deps.forEach(use);used.add(k)},s3=board&&board.id==='esp32s3';
  const table=(nm,L)=>{const t=`const uint8_t ${nm}[${L.length}] = {${L.map(g.pin).join(', ')}};   // ${L.join(', ')}`;if(!tables.includes(t))tables.push(t);return nm};
  const g={adc:board?board.adc:1023,mpu:ctx.mpu===0x69?'0x69':'0x68',radio:board&&board.radio,use,pin:x=>board?String(board.pinMap[x]?.real??x):x,led48:x=>s3&&x==='IO48',write:(x,v)=>g.led48(x)?(use('led48'),`setLed48(${v});`):`digitalWrite(${g.pin(x)}, ${v});`,
    pins7:x=>table('seg_'+x,segPins(board,x)),pins8:x=>table('keys_'+x,downPins(board,x)),cstr:(v,s)=>isLit(v)||B[v.t].kind==='b'?s:s+'.c_str()',
    id:s=>{if(!ids.has(s)){let k=String(s).replace(/\W/g,'_').replace(/^(\d)/,'_$1');if(NOTVAR.has(k)||/^[A-Z][A-Z0-9_]*$/.test(k)||/^(seg|keys)_/.test(k)||/^i\d+$/.test(k))k+='_';while([...ids.values()].includes(k))k+='_';ids.set(s,k)}return ids.get(s)},
    body:l=>ind((l||[]).map(stmt).join('\n'))+((l||[]).length?'\n':'')};
  const val=(v,t)=>{if(!isLit(v)){const s=stmt(v),k=B[v.t].kind;if(t!=='text'||k==='t')return s;if(k==='b')return`(${s} ? "true" : "false")`;use('text');return`text(${s})`}if(t==='bool')return'false';if(t==='text')return JSON.stringify(typeof v==='number'?fmt(v,2):String(v??''));if(t==='num')return fmt(num(v),4);return String(v)};
  const stmt=n=>{const d=B[n.t],a={};for(const k in d.args)a[k]=val(n.a[k],d.args[k].t);return d.cpp(a,n,g)};
  walkBlocks(p,n=>{if((n.t==='pwm'||n.t==='toggle')&&g.led48(n.a.p))use('led48')});
  const setup=g.body(p.setup),loop=g.body(p.loop),vars=[...ids.values()].map(v=>`float ${v} = 0;`).join('\n');
  const lib=Object.keys(SECTIONS).filter(k=>used.has(k)).map(k=>SECTIONS[k].code).join('\n\n');
  if(isBot)return`// Robot program (readable listing of your blocks)\n#include "OhmBot.h"   // your own driver for the robot's ports\nOhmBot bot;\n\n${lib?lib+'\n\n':''}${vars}\n\nvoid setup() {\n  bot.begin();\n${g.serial?'  Serial.begin(115200);\n':''}${setup}}\n\nvoid loop() {\n${loop}  bot.update();\n}\n`;
  let init=g.serial?'  Serial.begin(115200);\n':'';if(g.ana&&board.id==='pico')init+='  analogReadResolution(12);\n';
  for(const [x,m] of scanPins(p,board,PLAIN))if(board.pinMap[x]&&!g.led48(x))init+=`  pinMode(${g.pin(x)}, ${{in:'INPUT',up:'INPUT_PULLUP',out:'OUTPUT'}[m]});\n`;
  const libs=used.has('servo')&&!s3&&board.id!=='nova32'?'// It needs the Servo library, which you can add in the Library Manager.\n':'';
  return`// ${board.name} sketch made with Ohmforge\n${libs}${lib?'\n// ---- Helpers ----\n'+lib+'\n':''}\n// ---- Your program ----\n${tables.length?tables.join('\n')+'\n':''}${vars}\n\nvoid setup() {\n${init}${setup}}\n\nvoid loop() {\n${loop}}\n`}

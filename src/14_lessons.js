/* ===== Guided lessons: every step is checked live, spoken aloud, and can be demonstrated ===== */
const CS=CircuitScreen,RS=RobotScreen;
const rectOf=s=>{const e=typeof s==='string'?$(s):s;if(!e||!e.isConnected)return null;const r=e.getBoundingClientRect();return r.width?{x:r.left,y:r.top,w:r.width,h:r.height}:null};
const spot=(x,y,r=34)=>({x:x-r,y:y-r,w:r*2,h:r*2});
const L_={
  find:t=>CS.circuit.parts.find(p=>p.type===t),count:t=>CS.circuit.parts.filter(p=>p.type===t).length,
  net(a,pa,c,pc){const s=CS.sim||new CircuitSim(CS.circuit,{quiet:true});return CS.circuit.parts.some(p=>p.type===a&&CS.circuit.parts.some(q=>q.type===c&&q!==p&&s.nd(p,pa)===s.nd(q,pc)))},
  pinSpot(t,p){const c=L_.find(t);if(!c)return null;const [x,y]=pinPos(c,p),q=CS.bench.toPage(x,y);return spot(q[0],q[1],15)},
  card:id=>rectOf(`.screen.on .pcard[data-part="${id}"]`),run:()=>rectOf('.screen.on .btn.run'),tab:k=>rectOf(`.screen.on [data-tab="${k}"]`)};
/* step makers for the bench */
const add=(type,x,y,t,props)=>({t,ok:()=>L_.count(type)>0,hi:()=>{if(CS.mode!=='bench')return[L_.tab('bench')];CS.pal.reveal(type);const q=CS.bench.toPage(x,y);return[L_.card(type),spot(q[0],q[1],40)]},act:()=>{CS.bench.addPart(type,x,y);if(props){Object.assign(L_.find(type).props,props);CS.structure();CS.renderInsp()}}});
const wire=(a,pa,c,pc,t,at)=>at?wireAt(a,pa,c,pc,t,at):({t,ok:()=>L_.net(a,pa,c,pc),hi:()=>CS.mode!=='bench'?[L_.tab('bench')]:[L_.pinSpot(a,pa),L_.pinSpot(c,pc)],act:()=>CS.bench.connect([L_.find(a).id,pa],[L_.find(c).id,pc])});
/* the same for one exact part out of several alike: at = [id or null, id or null] */
const wireAt=(a,pa,c,pc,t,at)=>{const who=(k,type)=>k?CS.circuit.parts.find(p=>p.id===k):L_.find(type),A=()=>who(at[0],a),Z=()=>who(at[1],c),sp=(p,q)=>{if(!p)return null;const [x,y]=pinPos(p,q),o=CS.bench.toPage(x,y);return spot(o[0],o[1],15)};
  return{t,ok:()=>{const x=A(),z=Z(),k=CS.sim||new CircuitSim(CS.circuit,{quiet:true});return!!x&&!!z&&k.nd(x,pa)===k.nd(z,pc)},hi:()=>CS.mode!=='bench'?[L_.tab('bench')]:[sp(A(),pa),sp(Z(),pc)],act:()=>CS.bench.connect([A().id,pa],[Z().id,pc])}};
const info=(t,hi)=>({t,next:true,hi});
const has=(scr,f)=>{let r=false;const p=scr.ed.get();if(p)walkBlocks(p,n=>{if(f(n))r=true});return r};
const inLoop=(scr,f)=>{const p=scr.ed.get();return!!p&&p.loop.some(f)};
const code=(scr,cat,id,t,ok,act,target)=>({t,ok:()=>ok(),hi:()=>{if(scr.mode!=='code')return[L_.tab('code')];if(scr.ed.cat!==cat)return[rectOf(`.screen.on .bk-cat[data-cat="${cat}"]`)];const c=$$('.screen.on .bk-pal>.bk').find(e=>e._n.t===id);return[rectOf(c),target?target():rectOf('.screen.on .hat:nth-child(2) .bk-list')]},act:()=>{if(scr.mode!=='code')scr.setMode('code');act(scr.ed.get());scr.progChanged();scr.ed.render()}});
const slotRect=(scr,id,k)=>{const e=$$('.screen.on .bk-ws .slot').find(s=>s._slot&&s._slot[0].t===id&&s._slot[1]===k);return e?rectOf(e):null};
const valRect=(id,k)=>{const e=$$('.screen.on .bk-ws .bk').find(s=>s._n&&s._n.t===id);if(!e)return null;const i=[...$$('input,select',e)].find(x=>x.getAttribute('aria-label')===k);return rectOf(i)};
const tweak=(scr,id,k,t,ok,act)=>({t,ok,hi:()=>scr.mode!=='code'?[L_.tab('code')]:[valRect(id,k)],act:()=>{act(scr.ed.get());scr.progChanged();scr.ed.render()}});
const runStep=(scr,t,cond=()=>true,o={})=>({t,ok:()=>!!scr.sim&&scr.sim.t>(o.sec||1.2)&&cond(),hi:()=>scr.sim?(o.hi?o.hi():[]):[L_.run()],act:()=>{if(!scr.sim)scr.start();o.act&&o.act()},slow:true});
const node=(p,id)=>{let r=null;walkBlocks(p,n=>{if(!r&&n.t===id)r=n});return r};
const envRect=k=>{const e=CS.envRows.find(r=>r[1].k===k);return e?rectOf(e[2]):null};
/* step makers for the robot bay */
const RB={n:t=>RS.bot.parts.filter(p=>p.type===t).length,first:t=>RS.bot.parts.find(p=>p.type===t),
  sock(pt,sid){const p=RB.first(pt);if(!p||!RS.L||!RS.L.F[p.id]||!GL3.VP)return null;const s=R[pt].skt[sid],f=RS.L.F[p.id],m=M4.mul(M4.mul(RS.base(),s.j?f.J:f.M),socketM(s)),q=GL3.proj([m[12],m[13],m[14]]),r=RS.stage.getBoundingClientRect();return q?spot(q[0]+r.left,q[1]+r.top,17):null}};
const put=(type,pt,sid,t,want=1)=>({t,ok:()=>RB.n(type)>=want,hi:()=>{if(RS.mode!=='build')return[L_.tab('build')];RS.pal.reveal(type);const c=rectOf(RS.stage);return[L_.card(type),pt?RB.sock(pt,sid):spot(c.x+c.w/2,c.y+c.h/2,50)]},act:()=>{if(RS.mode!=='build')RS.setMode('build');if(!pt){RS.setRoot(type);return}const p=RB.first(pt);const q=RS.bot.parts.find(x=>x.type===pt&&!childAt(RS.bot,x.id,sid))||p;RS.attach(type,q,sid)}});
const wireAll=t=>({t,ok:()=>devices(RS.bot).length>0&&devices(RS.bot).every(p=>RS.bot.wires[p.id])&&RS.mode==='wire',hi:()=>RS.mode!=='wire'?[L_.tab('wire')]:[rectOf('.screen.on .hbar .btn')],act:()=>{RS.setMode('wire');autoWire(RS.bot);RS.changed()}});

const LESSONS=[
 {id:'light',name:'First light',kind:'c',min:3,desc:'Battery, resistor, LED. Your first working circuit.',steps:[
  info('Welcome to the bench. Every circuit is a loop. Electricity leaves the plus side of a battery, does some work, and returns to the minus side. Let us build one.'),
  add('bat5',-130,20,'Drag the <b>5 V power pack</b> from the parts list onto the bench.'),
  add('res',10,-70,'Now add a <b>resistor</b>. It limits the current, so the light is not damaged.'),
  add('led',130,-10,'Add an <b>LED</b>. The leg marked A is plus. The leg marked K is minus.'),
  wire('bat5','+','res','1','Drag from the gold pin <b>+</b> on the power pack to the left end of the resistor. That makes a wire.'),
  wire('res','2','led','A','Connect the other end of the resistor to leg <b>A</b> of the LED.'),
  wire('led','K','bat5','−','Close the loop. Connect leg <b>K</b> back to the <b>−</b> pin of the power pack.'),
  runStep(CS,'Press <b>Run</b> and watch the light.',()=>CS.circuit.parts.some(p=>p.type==='led'&&CS.sim.st[p.id].lit>.2)),
  {t:'It works. The moving dots show the current. Click the <b>LED</b> to see its live voltage and current.',init:()=>CS.bench.select(null),ok:()=>{const l=L_.find('led');return l&&CS.bench.sel.has(l.id)},hi:()=>{const l=L_.find('led');if(!l)return[];const q=CS.bench.toPage(l.x,l.y);return[spot(q[0],q[1],38)]},act:()=>CS.bench.select(L_.find('led').id)},
  info('About 14 milliamps flow through it, which is just right. You built a safe, working circuit.')]},
 {id:'blink',name:'Your first program',kind:'c',min:4,desc:'Meet the microprocessor and make a light blink.',steps:[
  add('uno',0,90,'This time a program will control the light. Drag an <b>Elegoo Uno R3</b> onto the bench. It is the blue board from the Elegoo kits.'),
  add('res',-60,-100,'Add a <b>resistor</b>.'),add('led',40,-140,'And an <b>LED</b>.'),
  wire('uno','D13','res','1','Wire pin <b>D13</b> to the resistor. A program can switch this pin on and off.'),
  wire('res','2','led','A','Wire the resistor to leg <b>A</b> of the LED.'),
  wire('led','K','uno','GND','Wire leg <b>K</b> to a <b>GND</b> pin. GND is the minus side of the board.'),
  code(CS,'pins','toggle','Open <b>Code</b>, choose <b>Pins</b>, and drag <b>flip pin</b> into “Repeat forever”.',()=>inLoop(CS,n=>n.t==='toggle'&&n.a.p==='D13'),p=>p.loop.push(b('toggle',{p:'D13'}))),
  code(CS,'flow','wait','Without a pause it would flicker too fast to see. From <b>Flow</b>, drag <b>wait</b> below it.',()=>inLoop(CS,n=>n.t==='wait'),p=>p.loop.push(b('wait',{ms:500}))),
  runStep(CS,'Press <b>Run</b>. The glowing outline shows which block is running.',()=>true,{sec:2.500}),
  info('That is a real program, and a real Uno runs it just the same. Try changing 500 to 100 while it runs.')]},
 {id:'button',name:'Making decisions',kind:'c',min:4,desc:'Read a button and react to it.',steps:[
  add('uno',0,100,'Add an <b>Elegoo Uno R3</b>.'),add('button',130,-110,'Add a <b>push button</b>. It joins its two pins while you hold it.'),add('buzzer',-70,-120,'Add a <b>buzzer</b>.'),
  wire('button','1','uno','D2','Wire one side of the button to pin <b>D2</b>.'),wire('button','2','uno','GND','Wire the other side to <b>GND</b>.'),
  wire('buzzer','+','uno','D13','Wire the buzzer <b>+</b> to pin <b>D13</b>.'),wire('buzzer','−','uno','GND','Wire the buzzer <b>−</b> to <b>GND</b>.'),
  code(CS,'pins','dset','In <b>Code</b>, drag <b>set pin D13 on if</b> into “Repeat forever”.',()=>inLoop(CS,n=>n.t==='dset'&&n.a.p==='D13'),p=>p.loop.push(b('dset',{p:'D13'}))),
  code(CS,'pins','button','Drag <b>button on D2 pressed</b> into the empty <b>condition</b> slot.',()=>has(CS,n=>n.t==='dset'&&n.a.c&&n.a.c.t==='button'&&n.a.c.a.p==='D2'),p=>{node(p,'dset').a.c=b('button',{p:'D2'})},()=>slotRect(CS,'dset','c')),
  runStep(CS,'Press <b>Run</b>, then hold the button on the bench. You have built a doorbell.',()=>CS.circuit.parts.some(p=>p.type==='button'&&(CS.sim.st[p.id].down||CS._demoBtn))&&CS.circuit.parts.some(p=>p.type==='buzzer'&&CS.sim.st[p.id].freq>0),{sec:.3,hi:()=>{if(CS.mode!=='bench'){const r=rectOf('.screen.on .btn.hold');return r?[r]:[L_.tab('bench')]}const c=L_.find('button'),q=CS.bench.toPage(c.x,c.y);return[spot(q[0],q[1],36)]},act:()=>{const s=CS.sim.st[L_.find('button').id];s.down=true;setTimeout(()=>s.down=false,1500)}}),
  info('The program asks a question again and again: is the button pressed? That is how all gadgets react to the world.')]},
 {id:'light2',name:'Sensing light',kind:'c',min:5,desc:'A night light that turns itself on.',steps:[
  info('Sensors turn the world into a voltage. We will build a lamp that switches on when it gets dark.'),
  add('uno',0,-30,'Add an <b>Elegoo Uno R3</b>.'),add('ldr',10,190,'Add a <b>light sensor</b> below the board. In bright light it lets more current through.'),add('res',140,190,'Add a <b>resistor</b> beside it.'),
  {t:'Click the resistor and set it to <b>10 kΩ</b>. Together with the sensor it splits the voltage.',ok:()=>CS.circuit.parts.some(p=>p.type==='res'&&p.props.ohm===10000),hi:()=>{const l=L_.find('res');if(!l)return[];if(!CS.bench.sel.has(l.id)){const q=CS.bench.toPage(l.x,l.y);return[spot(q[0],q[1],30)]}return[rectOf('.screen.on .inspector select')]},act:()=>{const r=L_.find('res');CS.setProp(r,'ohm',10000,true);CS.bench.select(r.id)}},
  wire('ldr','1','uno','5V','Wire one leg of the light sensor to <b>5V</b>.'),wire('ldr','2','uno','A0','Wire its other leg to <b>A0</b>. Pins that start with A can measure voltage.'),wire('res','1','uno','A0','Wire the resistor to <b>A0</b> as well.'),wire('res','2','uno','GND','Wire the other end of the resistor to <b>GND</b>.'),
  code(CS,'pins','dset','The board has its own small light on D13. In <b>Code</b>, drag in <b>set pin D13 on if</b>.',()=>inLoop(CS,n=>n.t==='dset'&&n.a.p==='D13'),p=>p.loop.push(b('dset',{p:'D13'}))),
  code(CS,'math','cmp','From <b>Math & logic</b>, drag the <b>&lt;</b> comparison into the condition slot.',()=>has(CS,n=>n.t==='dset'&&n.a.c&&n.a.c.t==='cmp'),p=>{node(p,'dset').a.c=b('cmp',{a:0,o:'<',b:50})},()=>slotRect(CS,'dset','c')),
  code(CS,'pins','aread','From <b>Pins</b>, drag <b>analog A0</b> into the left side of the comparison.',()=>has(CS,n=>n.t==='cmp'&&n.a.a&&n.a.a.t==='aread'&&n.a.a.a.p==='A0'),p=>{node(p,'cmp').a.a=b('aread',{p:'A0'})},()=>slotRect(CS,'cmp','a')),
  tweak(CS,'cmp','b','Type <b>400</b> on the right side. Readings run from 0 to 1023, and a dark room gives a low number.',()=>has(CS,n=>n.t==='cmp'&&num(n.a.b)>=200&&num(n.a.b)<=700),p=>{node(p,'cmp').a.b=400}),
  runStep(CS,'Press <b>Run</b>, then drag the <b>Light level</b> slider down to make it dark.',()=>{const m=L_.find('uno'),q=CS.sim.st[m.id].pins.D13;return L_.find('ldr').props.light<30&&q&&q.v>0},{sec:.5,hi:()=>[envRect('light')],act:()=>{L_.find('ldr').props.light=8;CS.syncEnv()}}),
  info('Look at the small amber light on the board. Your night light works. An LED on D13 would make it brighter.')]},
 {id:'dist',name:'Measuring distance',kind:'c',min:4,desc:'An ultrasonic sensor that sounds a warning.',steps:[
  add('uno',0,100,'Add an <b>Elegoo Uno R3</b>.'),add('sonar',60,-130,'Add a <b>distance sensor</b>. It chirps, then listens for the echo.'),add('buzzer',-130,-120,'Add a <b>buzzer</b>.'),
  wire('sonar','VCC','uno','5V','Give the sensor power. Wire <b>VCC</b> to <b>5V</b>.'),wire('sonar','GND','uno','GND','Wire its <b>GND</b> to the board <b>GND</b>.'),wire('sonar','TRIG','uno','D7','Wire <b>TRIG</b> to <b>D7</b>. The board uses it to say: chirp now.'),wire('sonar','ECHO','uno','D8','Wire <b>ECHO</b> to <b>D8</b>. The answer comes back here.'),
  wire('buzzer','+','uno','D13','Wire the buzzer <b>+</b> to <b>D13</b>.'),wire('buzzer','−','uno','GND','Wire the buzzer <b>−</b> to <b>GND</b>.'),
  code(CS,'pins','dset','In <b>Code</b>, drag in <b>set pin D13 on if</b>.',()=>inLoop(CS,n=>n.t==='dset'&&n.a.p==='D13'),p=>p.loop.push(b('dset',{p:'D13'}))),
  code(CS,'math','cmp','Put a <b>&lt;</b> comparison in the condition slot.',()=>has(CS,n=>n.t==='dset'&&n.a.c&&n.a.c.t==='cmp'),p=>{node(p,'dset').a.c=b('cmp',{a:0,o:'<',b:50})},()=>slotRect(CS,'dset','c')),
  code(CS,'sense','dist','From <b>Sensors</b>, drag <b>distance</b> into the left side.',()=>has(CS,n=>n.t==='cmp'&&n.a.a&&n.a.a.t==='dist'&&n.a.a.a.t==='D7'&&n.a.a.a.e==='D8'),p=>{node(p,'cmp').a.a=b('dist',{t:'D7',e:'D8'})},()=>slotRect(CS,'cmp','a')),
  runStep(CS,'Press <b>Run</b>, then slide <b>Object distance</b> below 50 centimetres.',()=>CS.circuit.parts.some(p=>p.type==='buzzer'&&CS.sim.st[p.id].freq>0),{sec:.4,hi:()=>[envRect('dist')],act:()=>{L_.find('sonar').props.dist=18;CS.syncEnv()}}),
  info('Cars use the same idea to help you park. Next, try the Parking helper mission.')]},
 {id:'servo',name:'Moving things',kind:'c',min:4,desc:'Turn a servo with a knob.',steps:[
  add('pico',0,20,'Time for another board. Add a <b>Raspberry Pi Pico</b>. It is small, fast, and its pins work at 3.3 volts.'),add('pot',40,190,'Add a <b>knob</b>.'),add('servo',-20,-170,'Add a <b>servo motor</b>. It turns to an exact angle and holds it.'),
  wire('pot','+','pico','3V3','Wire the knob <b>+</b> to <b>3V3</b>. A Pico pin must never get 5 volts.'),wire('pot','OUT','pico','GP26','Wire <b>OUT</b> to <b>GP26</b>. Only GP26, GP27 and GP28 can measure voltage.'),wire('pot','−','pico','GND','Wire the knob <b>−</b> to <b>GND</b>.'),
  wire('servo','V+','pico','VBUS','Now the servo. It needs 5 volts, so wire <b>V+</b> to <b>VBUS</b>, which comes straight from the USB cable.'),wire('servo','GND','pico','GND','Wire its <b>GND</b> to <b>GND</b>.'),wire('servo','SIG','pico','GP9','Wire <b>SIG</b> to <b>GP9</b>. Any pin of the Pico can steer a servo.'),
  code(CS,'motion','servo','In <b>Code</b>, open <b>Motion</b> and drag in <b>turn servo on GP9</b>.',()=>inLoop(CS,n=>n.t==='servo'&&n.a.p==='GP9'),p=>p.loop.push(b('servo',{p:'GP9',a:90}))),
  code(CS,'math','map','The Pico reads the knob as 0 to 4095, but a servo wants 0 to 180. Drag <b>map</b> into the angle slot.',()=>has(CS,n=>n.t==='servo'&&n.a.a&&n.a.a.t==='map'),p=>{node(p,'servo').a.a=b('map')},()=>slotRect(CS,'servo','a')),
  code(CS,'pins','aread','Drag <b>analog GP26</b> into the first slot of the map block.',()=>has(CS,n=>n.t==='map'&&n.a.v&&n.a.v.t==='aread'&&n.a.v.a.p==='GP26'),p=>{node(p,'map').a.v=b('aread',{p:'GP26'})},()=>slotRect(CS,'map','v')),
  tweak(CS,'map','b','Change 1023 to <b>4095</b>, the highest reading of a Pico.',()=>has(CS,n=>n.t==='map'&&num(n.a.b)===4095),p=>{node(p,'map').a.b=4095}),
  tweak(CS,'map','d','Change the last number from 100 to <b>180</b>.',()=>has(CS,n=>n.t==='map'&&num(n.a.d)===180),p=>{node(p,'map').a.d=180}),
  runStep(CS,'Press <b>Run</b> and turn the knob, or use its slider.',()=>{const p=L_.find('pot').props.pos,s=CS.sim.st[L_.find('servo').id];return(p<25||p>75)&&Math.abs(s.ang-p*1.8)<12},{sec:.6,hi:()=>[envRect('pos')],act:()=>{L_.find('pot').props.pos=88;CS.syncEnv()}}),
  info('Robot arms and walking robots are built from servos just like this one.')]},
 {id:'motor',name:'Big power',kind:'c',min:4,desc:'Drive a motor from a tiny pin, safely.',steps:[
  info('A board pin is weak. It can light an LED, but a motor would overload it. A MOSFET lets the weak pin control a strong battery.'),
  add('esp32s3',60,0,'Add an <b>ESP32-S3</b>. It is the strongest board here, and it has Wi-Fi and Bluetooth. Its pins are just as weak.'),add('mosfet',-60,170,'Add a <b>MOSFET switch</b> below the board.'),add('bat9',-300,170,'Add a <b>9 V battery</b>.'),add('motor',-300,-20,'Add a <b>DC motor</b>.'),
  wire('bat9','+','motor','+','Battery <b>+</b> goes straight to the motor <b>+</b>.'),wire('motor','−','mosfet','D','The motor <b>−</b> goes to <b>D</b> on the MOSFET.'),wire('mosfet','S','bat9','−','<b>S</b> on the MOSFET returns to the battery <b>−</b>.'),wire('mosfet','S','esp32s3','GND','The board must share that ground. Wire <b>S</b> to the board <b>GND</b> too.'),wire('mosfet','G','esp32s3','IO9','Wire the gate <b>G</b> to <b>IO9</b>.'),
  code(CS,'pins','pwm','In <b>Code</b>, drag in <b>set pin IO9 to 50 % power</b>.',()=>inLoop(CS,n=>n.t==='pwm'&&n.a.p==='IO9'),p=>p.loop.push(b('pwm',{p:'IO9',v:50}))),
  runStep(CS,'Press <b>Run</b>. The motor spins at half power.',()=>CS.sim.st[L_.find('motor').id].run,{sec:1.500}),
  info('The pin gives almost nothing, while the battery does the heavy work. Change 50 to 100 to go faster.')]},
 {id:'flash',name:'Onto a real board',kind:'c',min:4,desc:'Send your blocks through the USB cable.',steps:[
  info('Everything so far ran inside the game. The same blocks also run on a real Elegoo Uno R3, ESP32-S3 or Raspberry Pi Pico. You need a USB data cable, and Chrome or Edge.'),
  add('uno',0,40,'Add the board that you own. This lesson uses the <b>Elegoo Uno R3</b>. It needs no other parts.'),
  code(CS,'pins','toggle','The board has a small light on D13. In <b>Code</b>, drag <b>flip pin D13</b> into “Repeat forever”.',()=>inLoop(CS,n=>n.t==='toggle'&&n.a.p==='D13'),p=>p.loop.push(b('toggle',{p:'D13'}))),
  code(CS,'flow','wait','Add a <b>wait</b> below it.',()=>inLoop(CS,n=>n.t==='wait'),p=>p.loop.push(b('wait',{ms:500}))),
  code(CS,'comms','print','From <b>Messages</b>, add <b>print</b>, so that the board can talk back.',()=>inLoop(CS,n=>n.t==='print'),p=>p.loop.push(b('print',{t:'hello'}))),
  runStep(CS,'Always try it here first. Press <b>Run</b>.',()=>CS.sim.serial.length>1,{sec:1}),
  {t:'Now press <b>Flash</b> at the top. The window tells you what to plug in and warns you about pins that need care.',ok:()=>!!Flash.shown,hi:()=>[rectOf(CS.flashB)],act:()=>CS.flashB.click(),init:()=>{Flash.shown=false}},
  info('In that window, choose the port of your board and the program is written in a few seconds. Its messages and graphs then appear in the game. The board remembers the program, even without the computer.')]},
 {id:'rover',name:'Build a rover',kind:'r',min:6,desc:'Assemble, wire and drive your first robot.',steps:[
  put('puck',null,null,'Welcome to the robotics bay. Every robot starts with a frame. Drag the <b>Round base</b> into the build area.'),
  {t:'Turn on <b>Mirror</b>. Now anything you add to one side also appears on the other.',ok:()=>RS.sym,hi:()=>[rectOf(RS.symB)],act:()=>{RS.sym=true;RS.symUI()}},
  put('motor','puck','r2','Drag a <b>gear motor</b> to the mount on the side. You get two.',2),
  put('wheelL','motor','s','Drag a <b>large wheel</b> onto a motor shaft.',2),
  put('caster','puck','d3','Two wheels would tip over. Add a <b>caster ball</b> underneath, at the back. Drag the empty background if you need to see below.'),
  put('caster','puck','d1','Add a second <b>caster ball</b> underneath, at the front.',2),
  put('brainS','puck','tb','Every robot needs a brain. Put an <b>Uno robot board</b> on top.'),
  put('batS','puck','tc','Add a <b>battery pack</b>.'),
  wireAll('Open <b>Wire</b> and press <b>Auto-wire</b>. You can also drag each plug to a port yourself.'),
  code(RS,'drive','drive','Open <b>Code</b> and drag <b>drive forward</b> into “Repeat forever”.',()=>inLoop(RS,n=>n.t==='drive'),p=>p.loop.push(b('drive',{f:60,t:0}))),
  code(RS,'sense','rfwd','Let the remote decide the speed. From <b>Sensors</b>, drag <b>remote forward</b> into the first slot.',()=>has(RS,n=>n.t==='drive'&&n.a.f&&n.a.f.t==='rfwd'),p=>{node(p,'drive').a.f=b('rfwd',{k:'forward'})},()=>slotRect(RS,'drive','f')),
  {...code(RS,'sense','rfwd','Drag a second <b>remote</b> block into the turn slot, and set it to <b>turn</b>.',()=>has(RS,n=>n.t==='drive'&&n.a.t&&n.a.t.t==='rfwd'&&n.a.t.a.k==='turn'),p=>{node(p,'drive').a.t=b('rfwd',{k:'turn'})},()=>{const d=RS.ed.get()&&node(RS.ed.get(),'drive');return d&&d.a.t&&d.a.t.t==='rfwd'?rectOf($$('.screen.on .bk-ws select').pop()):slotRect(RS,'drive','t')})},
  runStep(RS,'Press <b>Run</b>. Drive with the arrow keys or the round pad on the screen.',()=>RS.sim.dist>3,{sec:.5,hi:()=>[rectOf('.screen.on .joy')],act:()=>{RS.padV=[1,.2];setTimeout(()=>RS.padV=null,2500)}}),
  info('You built a robot. Next, give it eyes, or enter the Checkpoint dash.')]},
 {id:'eyes',name:'Give it eyes',kind:'r',min:4,desc:'Make a rover avoid walls by itself.',setup:()=>{const x=BP.dodger.make();x.parts=x.parts.filter(p=>!['us','im','ey','e2'].includes(p.id));for(const k of ['us','im','ey','e2'])delete x.wires[k];x.prog=newProgram();return x},steps:[
  info('Here is a rover with no program. A remote is fun, but a real robot makes its own choices.'),
  put('sonar','puck','f1','Drag a <b>distance sensor</b> to the mount at the front.'),
  wireAll('Open <b>Wire</b> and connect the sensor. Auto-wire will use port P1.'),
  code(RS,'flow','ifelse','In <b>Code</b>, drag an <b>if … else</b> block into “Repeat forever”.',()=>inLoop(RS,n=>n.t==='ifelse'),p=>p.loop.push(b('ifelse'))),
  code(RS,'math','cmp','Put a <b>&lt;</b> comparison in its condition slot.',()=>has(RS,n=>n.t==='ifelse'&&n.a.c&&n.a.c.t==='cmp'),p=>{node(p,'ifelse').a.c=b('cmp',{a:0,o:'<',b:50})},()=>slotRect(RS,'ifelse','c')),
  code(RS,'sense','rsonar','Drag <b>distance</b> into the left side. The question is now: is something closer than 50 cm?',()=>has(RS,n=>n.t==='cmp'&&n.a.a&&n.a.a.t==='rsonar'),p=>{node(p,'cmp').a.a=b('rsonar',{p:'P1'})},()=>slotRect(RS,'cmp','a')),
  code(RS,'drive','drive','If so, turn. Drag <b>drive</b> into the first gap, then set forward to <b>0</b> and turn to <b>50</b>.',()=>has(RS,n=>n.t==='ifelse'&&n.do.some(m=>m.t==='drive'&&num(m.a.f)<=20&&Math.abs(num(m.a.t))>=25)),p=>{const n=node(p,'ifelse');n.do=[b('drive',{f:0,t:50})]},()=>rectOf($$('.screen.on .bk-ws .k-c .bk-list')[0])),
  code(RS,'drive','drive','Otherwise, go. Drag another <b>drive</b> into the else gap.',()=>has(RS,n=>n.t==='ifelse'&&n.else.some(m=>m.t==='drive'&&num(m.a.f)>20)),p=>{node(p,'ifelse').else=[b('drive',{f:50,t:0})]},()=>rectOf($$('.screen.on .bk-ws .k-c .bk-list').pop())),
  runStep(RS,'Press <b>Run</b> and do not touch anything. Watch it find its own way.',()=>RS.sim.dist>12,{sec:3}),
  info('The blue beam shows what it sees. The Obstacle run mission needs exactly this skill.')]},
 {id:'arm',name:'Robot arm',kind:'r',min:5,desc:'Stack servos and beams into a moving arm.',steps:[
  put('base',null,null,'Arms need something solid to stand on. Drag the <b>Pedestal</b> into the build area.'),
  put('turn','base','tc','Put a <b>turntable servo</b> on top. It turns the whole arm left and right.'),
  put('hinge','turn','j','Add a <b>hinge servo</b> on the turntable. This is the shoulder.'),
  put('beamL','hinge','j','Add a <b>long beam</b> for the upper arm.'),
  put('gripper','beamL','j','Finish with a <b>gripper</b>.'),
  put('brainP','base','b1','Mount a <b>Pico robot board</b> on the back of the pedestal.'),put('batS','base','r2','And a <b>battery pack</b> on the side.'),
  wireAll('Open <b>Wire</b> and connect everything.'),
  code(RS,'motion','wave','In <b>Code</b>, drag <b>servo swing</b> into “Repeat forever”. It moves a servo back and forth by itself.',()=>inLoop(RS,n=>n.t==='wave'),p=>p.loop.push(b('wave',{s:'S1',a:40,p:2500,o:0}))),
  runStep(RS,'Press <b>Run</b> and watch it move.',()=>Object.values(RS.sim.J).some(v=>Math.abs(v)>.2),{sec:1.200}),
  info('For exact work there is a reach block. It works out every joint angle for you. See the Picker blueprint for an arm that sorts balls.')]},
 {id:'walk',name:'Learning to walk',kind:'r',min:3,desc:'Bring a six-legged robot to life.',setup:()=>{const x=BP.hexapod.make();x.prog=newProgram();return x},steps:[
  info('This walker has twelve servos. In each leg, one hinge swings the leg and the other lifts it. Three feet always stay on the ground.'),
  code(RS,'drive','walk','In <b>Code</b>, open <b>Drive</b> and drag <b>walk forward</b> into “Repeat forever”.',()=>inLoop(RS,n=>n.t==='walk'),p=>p.loop.push(b('walk',{f:80,t:0}))),
  runStep(RS,'Press <b>Run</b>. The legs move in two groups of three.',()=>RS.sim.dist>3,{sec:2}),
  tweak(RS,'walk','t','Now make it curve. Change <b>turn</b> to <b>40</b>.',()=>has(RS,n=>n.t==='walk'&&Math.abs(num(n.a.t))>=20),p=>{node(p,'walk').a.t=40}),
  info('Any legs you build from hinge servos and Leg parts can use the walk block. Try four legs on a Rover deck.')]}
];

/* --- Sensor kit labs, made from the demos --- */
const partSpot=t=>{const c=L_.find(t);if(!c)return null;const q=CS.bench.toPage(c.x,c.y);return spot(q[0],q[1],38)};
/* a part placed by hand starts with the settings of the lab too, for example a dark room */
const setUp=(p,step)=>{let done=false;return{...step,init:()=>{done=false},ok:()=>{const q=L_.find(p.type);if(!q)return false;if(!done){done=true;if(Object.entries(p.props||{}).some(([k,v])=>q.props[k]!==v)){Object.assign(q.props,p.props);CS.structure();CS.renderInsp()}}return true}}};
function kitLab(D){const C=kitCircuit(D),q=P[D.k],id=Object.fromEntries(C.parts.map(p=>[p.id,p])),pre=new Set(D.pre||[]),steps=[],inPre=w=>[w.a[0],w.b[0]].every(k=>k==='m'||pre.has(k)),bd={uno:'Elegoo Uno R3',esp32s3:'ESP32-S3',pico:'Raspberry Pi Pico'}[D.board];
  const show=pn=>pn.replace(/^GND\d$/,'GND');
  steps.push(info(`<b>${q.name}</b>. ${q.info}`));
  if(!pre.size)steps.push(add(D.board,id.m.x,id.m.y,`Drag an <b>${bd}</b> onto the bench.`.replace('an <b>R','a <b>R')));else steps.push(info(`The <b>${bd}</b> is on the bench. ${D.preText}`));
  for(const p of C.parts)if(p.id!=='m'&&!pre.has(p.id))steps.push(setUp(p,add(p.type,p.x,p.y,p.id==='s'?`Add the <b>${q.name}</b>. You find it in the list under Elegoo 37 sensor kit.`:`Add the <b>${P[p.type].name}</b> too.`,p.props)));
  for(const w of C.wires)if(!inPre(w)){const [a,z]=[w.a,w.b],ta=id[a[0]].type,tz=id[z[0]].type;const part=([k,pn],t)=>{if(k==='s')return` of the module`;if(k==='m')return'';const o=pre.has(k)&&C.wires.map(q=>q.a[0]===k&&q.b[0]==='m'?q.b[1]:q.b[0]===k&&q.a[0]==='m'?q.a[1]:null).find(Boolean);return o?` of the ${P[t].name.toLowerCase()} on ${show(o)}`:` of the ${P[t].name}`};
    steps.push(wire(ta,a[1],tz,z[1],`Wire <b>${show(a[1])}</b>${part(a,ta)} to <b>${show(z[1])}</b>${part(z,tz)}.`,[a,z].some(k=>pre.has(k[0]))?[a,z].map(k=>pre.has(k[0])?k[0]:null):null))}
  const want=[];walkBlocks(C.parts[0].prog,n=>{const pins=Object.entries(B[n.t].args).filter(([,v])=>v.t==='pin').map(([k])=>[k,n.a[k]]);if(pins.length)want.push([n.t,pins])});
  const good=()=>{const p=CS.ed.get();return!!p&&want.every(([t,pins])=>has(CS,n=>n.t===t&&pins.every(([k,v])=>n.a[k]===v)))&&countBlocks(p)>=countBlocks(C.parts[0].prog)};
  steps.push({t:'Now the program. Open <b>Code</b> and build it as shown, or press <b>Show me</b> and it snaps together by itself.',x:progWords(C.parts[0].prog),ok:good,hi:()=>CS.mode!=='code'?[L_.tab('code')]:[],act:()=>{if(CS.mode!=='code')CS.setMode('code');const p=CS.ed.get();if(!p)return;const n=kitCircuit(D).parts[0].prog;p.setup=n.setup;p.loop=n.loop;p.vars=n.vars;CS.progChanged();CS.ed.render()}});
  const aim=()=>L_.find(id[D.press&&D.press!==1?D.press:(D.try&&D.try[2])||'s'].type);
  steps.push({...runStep(CS,`Press <b>Run</b>. ${D.go}`,()=>{const m=CS.circuit.parts.find(p=>P[p.type].mcu),A={};for(const p of C.parts){const r=L_.find(p.type);if(r)A[p.id]=CS.sim.st[r.id]}return D.ok(CS.sim,CS.sim.st[m.id],A.s,A)},{sec:.5,hi:()=>{if(CS.mode!=='bench'&&!D.try)return D.press?[L_.tab('bench')]:[];const p=aim();return D.try?[envRect(D.try[0])]:D.press&&p?[partSpot(p.type)]:[]},
    act:()=>{const p=aim();if(!p)return;if(D.try){p.props[D.try[0]]=D.try[1];CS.syncEnv();CS.bench.dirty=true}else if(D.press){const s=CS.sim.st[p.id],d=P[p.type],f=v=>CS.sim&&(d.hold?d.hold(s,v):d.press(s,v,p,undefined,undefined,CS.sim));setTimeout(()=>f(true),400);setTimeout(()=>f(false),1500)}}}),init:()=>{if(D.press&&CS.mode!=='bench')CS.setMode('bench')}});
  steps.push(info(D.end));
  return{id:'kit_'+D.k,name:D.name,kind:'k',no:q.kit,part:D.k,min:Math.max(2,Math.round(steps.length/3)),xp:20,desc:`${q.name}, with ${{uno:'the Uno R3',esp32s3:'the ESP32-S3',pico:'the Pico'}[D.board]}`,view:C,setup:pre.size?()=>kitCircuit(D,[...pre]):null,steps}}
LESSONS.push(...KD.map(kitLab));

const Coach={on:false,
  start(id){const L=LESSONS.find(l=>l.id===id);this.L=L;this.i=0;const cs=L.kind!=='r',scr=cs?CS:RS;this.scr=scr;App.go(cs?'circuit':'robot',cs?{name:'Lesson: '+L.name,data:L.setup?L.setup():undefined}:{name:'Lesson: '+L.name,data:L.setup?L.setup():undefined,mode:'build'});scr.lesson=L;scr.title.textContent='Lesson: '+L.name;if(cs)requestAnimationFrame(()=>requestAnimationFrame(()=>{CS.bench.resize();const w=CS.bench.W;CS.bench.cam={x:-40,y:30,z:clamp(Math.min(w/760,CS.bench.H/640),.55,1.2)};if(L.view)CS.bench.aim(L.view.parts,150);CS.bench.dirty=true}));else RS.sym=false,RS.symUI();this.on=true;this.build();this.show()},
  build(){if(this.root)this.root.remove();this.root=h('div',{class:'coach',role:'region','aria-label':'Lesson guide'},h('div',{class:'coach-h'},h('b',null,this.L.name),this.cnt=h('span'),h('span',{class:'grow'}),btn('','voice',()=>this.speak(true),'ghost small','Say it again'),btn('','x',()=>this.hide(),'ghost small','Close the guide, keep the project')),this.bar=h('div',{class:'coach-bar'},h('i')),this.txt=h('p',{'aria-live':'polite'}),h('div',{class:'brow'},this.demoB=btn('Show me','play',()=>this.demo(),''),h('span',{class:'grow'}),this.nextB=btn('Next','next',()=>this.next(),'primary')));this.r1=h('div',{class:'coach-ring'});this.r2=h('div',{class:'coach-ring two'});this.hand=h('div',{class:'coach-hand'});document.body.append(this.root,this.r1,this.r2,this.hand)},
  get step(){return this.L.steps[this.i]},
  show(){const s=this.step,last=this.i===this.L.steps.length-1;this.t0=App.t;this.passed=false;if(s.init)s.init();this.cnt.textContent=`${this.i+1} / ${this.L.steps.length}`;$('i',this.bar).style.width=this.i/this.L.steps.length*100+'%';this.txt.innerHTML=s.t;if(s.x)this.txt.append(h('pre',{class:'coach-code'},s.x));this.nextB.style.display=s.next?'':'none';this.nextB.replaceChildren(icon(last?'check':'next'),h('span',null,last?'Finish':'Next'));this.demoB.style.display=s.act?'':'none';this.root.classList.remove('good');this.speak()},
  speak(f){Voice.say(this.step.t,{force:f})},
  demo(){const s=this.step;if(!s.act||this.passed)return;try{s.act()}catch(e){console.error(e);toast('That step could not be shown. Try it by hand.','warn')}},
  next(){if(this.i>=this.L.steps.length-1){this.finish();return}this.i++;this.show()},
  finish(){if(!Flash.busy)for(const m of [..._modals])m.close();const g=award('lessons',this.L.id,this.L.xp||50,1),scr=this.scr,L=this.L;scr.stop();const nx=LESSONS[LESSONS.indexOf(L)+1];this.close();scr.lesson=null;scr.project.name=L.name;scr.title.textContent=L.name;Sfx.good();Voice.say('Lesson complete. Well done.');
    modal({title:'Lesson complete',body:h('div',null,h('p',null,L.name+' is done.'+(g?` You earned ${g} XP.`:'')),h('p',{class:'muted'},'Your build stays on the bench. You can keep changing it, or save it as a project.')),actions:[{label:'Keep building',cls:'ghost',fn:()=>scr.save(true)},{label:'All lessons',fn:()=>App.go('learn')},nx?{label:'Next: '+nx.name,cls:'primary',icon:'next',fn:()=>Coach.start(nx.id)}:{label:'Go to missions',cls:'primary',fn:()=>App.go('missions')}]})},
  /* put the guide away. The bench stays exactly as it is, and from here on it is saved like any other project */
  hide(){if(this.hidden)return;this.hidden=true;Voice.stop();this.root.style.display='none';for(const k of ['r1','r2','hand'])this[k].style.opacity=0;this.scr.lesson=null;this.scr.save(true);
    this.pill=btn('Show lesson guide','cap',()=>this.unhide(),'coach-pill');document.body.append(this.pill);this.pill.focus({preventScroll:true})},
  unhide(){if(!this.hidden)return;this.hidden=false;this.pill.remove();this.pill=null;this.root.style.display='';this.t0=App.t;this.speak()},
  close(){this.on=false;this.hidden=false;for(const k of ['root','r1','r2','hand','pill'])if(this[k]){this[k].remove();this[k]=null}Voice.stop()},
  frame(t){if(!this.on||this.hidden||!this.step)return;const s=this.step;if(!s.next&&!this.passed&&t-this.t0>.25&&(this._c=(this._c||0)+1)%6===0){let ok=false;try{ok=s.ok()}catch(e){}if(ok){this.passed=true;Sfx.tone(780,.09,'triangle',.18);Sfx.tone(1170,.14,'triangle',.18,0,.09);this.root.classList.add('good');const i=this.i;setTimeout(()=>{if(this.on&&!this.hidden&&this.i===i)this.next();else if(this.hidden)this.passed=false},s.slow?1500:650)}}
    let hs=[];try{hs=(!this.passed&&s.hi?s.hi():[]).filter(Boolean)}catch(e){}if(_modals.length)hs=[];const put2=(e,r)=>{if(!r){e.style.opacity=0;return}const p=5+Math.sin(t*5)*2.500;e.style.opacity=1;e.style.transform=`translate(${r.x-p}px,${r.y-p}px)`;e.style.width=r.w+p*2+'px';e.style.height=r.h+p*2+'px'};put2(this.r1,hs[0]);put2(this.r2,hs[1]);
    if(hs[0]&&hs[1]&&!document.body.classList.contains('dragging')&&Settings.motion){const k=clamp(((t-this.t0)%2.4)/1.700,0,1),e=k*k*(3-2*k),c=r=>[r.x+r.w/2,r.y+r.h/2],a=c(hs[0]),z=c(hs[1]);this.hand.style.opacity=k>0&&k<1?1:0;this.hand.style.transform=`translate(${lerp(a[0],z[0],e)}px,${lerp(a[1],z[1],e)}px)`}else this.hand.style.opacity=0;
    // keep the guide clear of what it points at
    const box=this.root.getBoundingClientRect(),hit=hs.some(r=>r.y+r.h>innerHeight-box.height-34&&r.x<box.right+10&&r.x+r.w>box.left-10);if(hit!==this._up&&t-(this._ut||0)>.8){this._up=hit;this._ut=t;this.root.classList.toggle('up',hit)}}
};

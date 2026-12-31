#!/usr/bin/env python3
"""The Flash dialog against stand-ins for the bootloaders of the three boards, and everything that can go wrong with a cable."""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Chrome
GAME = 'file://' + os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'Ohmforge.html')
c = Chrome(size=(1280, 800), args=['--use-angle=gl-egl', '--ignore-gpu-blocklist']); c.goto(GAME, 2); c.js("OHM.Settings.tts=false;OHM.Settings.sfx=0")
fails = 0
def check(name, ok, detail=''):
    global fails
    if not ok: fails += 1
    print(('  ok   ' if ok else '  FAIL ') + name + (f'  [{detail}]' if detail != '' else ''))

c.js(r"""(()=>{
const lost=()=>new DOMException('The device has been lost.','NetworkError');
window.fakePort=(dev,info)=>{const p={plug:true,openNow:false,log:[],getInfo:()=>info,readable:null,writable:null,
 put(a){if(p.rx)p.rx.enqueue(Uint8Array.from(a))},
 pull(){p.plug=false;const r=p.rx;p.rx=null;p.openNow=false;r&&r.error(lost())},
 async open(o){if(p.openNow)throw new DOMException('The port is already open.','InvalidStateError');if(!p.plug||p.busy)throw new DOMException('Failed to open serial port.','NetworkError');p.openNow=true;p.log.push(o.baudRate);p.readable=new ReadableStream({start(c){p.rx=c},cancel(){p.rx=null}});p.writable=new WritableStream({write(u){if(!p.plug)throw lost();dev.rx(u,p)}})},
 async close(){p.openNow=false;p.rx=null;p.readable=p.writable=null},async setSignals(s){dev.sig&&dev.sig(s,p)}};dev.port=p;return p};
window.useSerial=(port,asked=[])=>Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async o=>{asked.push(o);if(!port)throw new DOMException('No port selected by the user.','NotFoundError');return port},getPorts:async()=>port&&port.plug?[port]:[]}});
const say=(d,t)=>d.port.put(new TextEncoder().encode(t));
/* Uno: STK500 version 1 */
window.UnoDev=class{constructor(sig=[0x1E,0x95,0x0F]){this.sg=sig;this.mem=new Uint8Array(32768).fill(255);this.boot=false;this.b=[];this.writes=0}
 sig(s){if(s.dataTerminalReady&&this.dtr===false&&!this.dead){this.boot=true;this.b=[];clearTimeout(this.t);this.t=setTimeout(()=>this.run(),900)}this.dtr=s.dataTerminalReady}
 run(){this.boot=false;this.ran=true;say(this,'#ohmforge uno 1\r\nhello\r\nheat:21.5\r\n')}
 rx(u){if(this.dead)return;if(!this.boot){if([...u].includes(5))say(this,'#ohmforge uno 1\r\n');return}clearTimeout(this.t);this.t=setTimeout(()=>this.run(),900);this.b.push(...u);const b=this.b,ok=(d=[])=>this.port.put([0x14,...d,0x10]);
  for(;;){const n=b[0]===0x55?4:b[0]===0x74?5:b[0]===0x64?5+(b[1]<<8|b[2]):2;if(!b.length||b.length<n)return;const q=b.splice(0,n);if(q[n-1]!==0x20){clearTimeout(this.t);this.run();return}if(this.cut&&++this.k>this.cut){this.port.pull();return}
   if(q[0]===0x55){this.at=(q[1]|q[2]<<8)*2;ok()}else if(q[0]===0x75)ok(this.sg);else if(q[0]===0x74)ok([...this.mem.subarray(this.at,this.at+128)]);else if(q[0]===0x64){this.writes++;for(let i=0;i<128;i++)this.mem[this.at+i]=q[4+i]^(this.bad&&i===3?1:0);ok()}else ok()}}k=0};
/* ESP32-S3: the ROM loader */
const u32=(b,i)=>(b[i]|b[i+1]<<8|b[i+2]<<16|b[i+3]<<24)>>>0;
window.S3Dev=class{constructor(id=9){this.id=id;this.mem=new Uint8Array(4<<20).fill(255);this.dl=false;this.f=null;this.wrote=[]}
 sig({dataTerminalReady:d,requestToSend:r}){const en=!(r&&!d),io0=!(d&&!r);if(en&&this.en===false){this.dl=!io0;if(io0){this.ran=true;setTimeout(()=>say(this,'ESP-ROM:esp32s3\r\n#ohmforge esp32s3 1\r\n'),150)}}this.en=en}
 rx(u){if(!this.dl){if([...u].includes(5)&&this.ran)say(this,'#ohmforge esp32s3 1\r\n');return}for(const x of u){if(x===0xC0){if(this.f&&this.f.length){const f=this.f;this.f=null;this.q=(this.q||Promise.resolve()).then(()=>this.cmd(f))}else this.f=[];this.e=0}else if(this.f){if(x===0xDB)this.e=1;else{this.f.push(this.e?(x===0xDC?0xC0:0xDB):x);this.e=0}}}}
 ans(op,v,d=[]){const o=[0xC0];for(const x of[1,op,(d.length+4)&255,0,v&255,v>>8&255,v>>16&255,v>>>24,...d,0,0,0,0])x===0xC0?o.push(0xDB,0xDC):x===0xDB?o.push(0xDB,0xDD):o.push(x);o.push(0xC0);this.port.put(o)}
 async cmd(f){const op=f[1],d=f.slice(8);if(op===0x08){for(let i=0;i<8;i++)this.ans(op,0);return}if(op===0x14){const r=Array(20).fill(0);r[12]=this.id;return this.ans(op,0,r)}
  if(op===0x13)return this.ans(op,0,[...OHM.md5(this.mem.subarray(u32(d,0),u32(d,0)+u32(d,4)))].map(c=>c.charCodeAt(0)));
  if(op===0x10){this.job={left:u32(d,4),at:u32(d,12),z:[],n:u32(d,0)};return this.ans(op,0)}
  if(op===0x11){let k=0xEF;for(const x of d.slice(16))k^=x;if(k!==u32(f,4))throw Error('checksum');this.job.z.push(...d.slice(16));if(!--this.job.left){const o=new Uint8Array(await new Response(new Blob([Uint8Array.from(this.job.z)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());this.mem.set(o,this.job.at);this.wrote.push(this.job.at)}return this.ans(op,0)}
  this.ans(op,0)}};
/* Pico with the runtime */
window.PicoDev=class{constructor(known=true){this.known=known;this.b=[];this.prog=null}
 rx(u){if(!this.known)return;this.b.push(...u);while(this.b[0]===5){this.b.shift();say(this,'#ohmforge pico 1\r\n')}const b=this.b;if(b.length>6&&b[0]===1){const n=b[4]|b[5]<<8;if(b.length>=n+8){const p=b.splice(0,n+8).slice(6,6+n),s=p.reduce((a,x)=>a+x,0)&65535;this.prog=p;say(this,'#saved\r\n');this.port.sent=s;setTimeout(()=>{this.port.pull();setTimeout(()=>{this.port.plug=true},700)},120)}}}};
window.flashIt=(k,type)=>{const C=OHM.CEX[k].make(),m=C.parts.find(p=>OHM.P[p.type].flash===type);window.BY=OHM.toBytes(m.prog,OHM.P[m.type],OHM.boardCtx(C,m)).bytes;OHM.Flash.open(C,k,m);OHM.Flash.now.go();return 1};
window.stateNow=()=>{const s=document.querySelector('.fl-state');return s?[s.className.replace('fl-state','').trim(),s.textContent]:null};
window.holds=(mem,at,d)=>d.every((x,i)=>mem[at+i]===x);
})()""")
FIRST = {t: c.js("Object.keys(OHM.CEX).filter(k=>OHM.CEX[k].make().parts.some(p=>OHM.P[p.type].flash==='%s'))" % t) for t in ('uno', 'esp32s3', 'pico')}
def wait(want=('good', 'bad'), sec=90):
    t = time.time()
    while time.time() - t < sec:
        c.pump(.1); s = c.js("stateNow()")
        if s and (s[0] in want or (s[0] == '' and s[1] in want)): return s
    return ['timeout', c.js("stateNow()")]
def close(): c.js("document.querySelector('.modal [aria-label=Close]').click()"); c.pump(.15)

print('\nUno R3')
c.js("window.D=new UnoDev();useSerial(fakePort(D,{usbVendorId:0x2341,usbProductId:0x43}))"); c.js("flashIt('blink','uno')"); s = wait()
check('empty board gets the runtime and the program', s[0] == 'good' and 'running' in s[1] and c.js("(async()=>{const [f]=await OHM.firmware('uno');return holds(D.mem,0,f.data)&&holds(D.mem,0x6C00,BY)})()"), s)
c.pump(.5); check('text from the board is shown', 'hello' in c.js("document.querySelector('.fl-con').textContent"), c.js("document.querySelector('.fl-con').textContent")); close()
c.js("D.writes=0;flashIt('%s','uno')" % FIRST['uno'][3]); s = wait(); check('second program: only the program is written', s[0] == 'good' and c.js("D.writes===Math.ceil(BY.length/128)&&holds(D.mem,0x6C00,BY)"), [s, c.js("D.writes")]); close()
for name, setup, text in (
    ('a silent board', "D=new UnoDev();D.dead=true;useSerial(fakePort(D,{usbVendorId:0x2341}))", 'did not answer'),
    ('a board with another chip', "D=new UnoDev([0x1E,0x98,0x01]);useSerial(fakePort(D,{usbVendorId:0x2341}))", 'different chip'),
    ('memory that does not keep its data', "D=new UnoDev();D.bad=true;useSerial(fakePort(D,{usbVendorId:0x2341}))", 'could not be written'),
    ('a cable pulled halfway', "D=new UnoDev();D.cut=60;useSerial(fakePort(D,{usbVendorId:0x2341}))", 'unplugged'),
    ('a port that another program uses', "D=new UnoDev();const q=fakePort(D,{usbVendorId:0x2341});q.busy=true;useSerial(q)", 'could not be opened')):
    c.js("(()=>{" + setup.replace('D=new', 'window.D=new') + "})()"); c.js("flashIt('blink','uno')"); s = wait()
    check(name + ' is explained', s[0] == 'bad' and text in s[1], s); check('  and the dialog works again', c.js("[...document.querySelectorAll('.flash button')].every(b=>!b.disabled)&&!OHM.Flash.busy")); close()
c.js("useSerial(null)"); c.js("flashIt('blink','uno')"); s = wait(('No port was chosen.',), 3); check('no port chosen', s[1] == 'No port was chosen.', s); close()
c.js("window.D=new UnoDev();useSerial(fakePort(D,{usbVendorId:0x2341}))"); c.js("flashIt('blink','uno')"); c.pump(1.2); close(); c.pump(2.5); check('closing the dialog in the middle frees the port', c.js("!D.port.openNow&&!OHM.Flash.busy"))

print('\nESP32-S3')
c.js("window.D=new S3Dev();useSerial(fakePort(D,{usbVendorId:0x10C4,usbProductId:0xEA60}))"); c.js("flashIt('%s','esp32s3')" % FIRST['esp32s3'][0]); s = wait()
check('empty board gets four parts and the program', s[0] == 'good' and c.js("(async()=>{const f=await OHM.firmware('esp32s3');return f.every(p=>holds(D.mem,p.at,p.data))&&holds(D.mem,0x290000,BY)&&D.wrote.length===5})()"), [s, c.js("D.wrote"), c.js("D.port.log")]); close()
c.js("D.wrote=[];D.ran=false;flashIt('%s','esp32s3')" % FIRST['esp32s3'][1]); s = wait(); check('second program: only the program is written', s[0] == 'good' and c.js("D.wrote.join()") == str(0x290000) and c.js("holds(D.mem,0x290000,BY)"), [s, c.js("D.wrote")]); close()
c.js("window.D=new S3Dev(5);useSerial(fakePort(D,{usbVendorId:0x10C4}))"); c.js("flashIt('%s','esp32s3')" % FIRST['esp32s3'][0]); s = wait(); check('another ESP32 chip is refused and not written', s[0] == 'bad' and 'not an ESP32-S3' in s[1] and c.js("D.wrote.length") == 0, s); close()

print('\nRaspberry Pi Pico')
c.js("window.D=new PicoDev();useSerial(fakePort(D,{usbVendorId:0x2E8A,usbProductId:10}))"); c.js("flashIt('%s','pico')" % FIRST['pico'][0]); s = wait(); check('the program is sent, the Pico restarts and is found again', s[0] == 'good' and 'running' in s[1] and c.js("BY.length===D.prog.length&&holds(D.prog,0,BY)"), s); close()
c.js("window.D=new PicoDev(false);useSerial(fakePort(D,{usbVendorId:0x2E8A,usbProductId:10}))"); c.js("flashIt('%s','pico')" % FIRST['pico'][0]); t = time.time()
while time.time() - t < 9 and 'RPI-RP2' not in c.js("stateNow()[1]"): c.pump(.2)
check('a Pico without Ohmforge goes to its drive mode', 'RPI-RP2' in c.js("stateNow()[1]") and c.js("D.port.log.at(-1)") == 1200, c.js("stateNow()")); close()
r = c.js("""(async()=>{const u=await OHM.picoUf2(BY),v=new DataView(u.buffer),n=u.length/512;let ok=u.length%512===0;for(let i=0;i<n;i++)ok=ok&&v.getUint32(i*512,true)===0x0A324655&&v.getUint32(i*512+4,true)===0x9E5D5157&&v.getUint32(i*512+508,true)===0x0AB16F30&&v.getUint32(i*512+28,true)===0xE48BFF56&&v.getUint32(i*512+20,true)===i&&v.getUint32(i*512+24,true)===n;return[ok,n]})()""")
check('the file for the drive is a valid UF2 file', r[0], r[1])

print('\nBrowsers and boards that cannot flash')
c.js("Object.defineProperty(navigator,'serial',{configurable:true,value:undefined});delete navigator.serial;const N=Object.getPrototypeOf(navigator);window.SER=Object.getOwnPropertyDescriptor(N,'serial');delete N.serial;0")
c.js("(()=>{const C=OHM.CEX.blink.make();OHM.Flash.open(C,'x')})()"); check('without Web Serial: Flash is off and the reason is given', c.js("[...document.querySelectorAll('.flash button')].find(b=>b.textContent.trim()==='Flash').disabled&&/Chrome, Edge or Opera/.test(document.querySelector('.fl-how').textContent)")); close()
c.js("Object.defineProperty(Object.getPrototypeOf(navigator),'serial',SER);0")
c.js("(()=>{const C=OHM.CEX.blink.make();C.parts.find(p=>p.type==='uno').type='nova32';OHM.Flash.open(C,'x')})()"); check('a board that exists only in the game says so', 'exists only in the game' in c.js("document.querySelector('.fl-notes').textContent") and c.js("document.querySelectorAll('.flash button').length") == 0); close()
c.js("(()=>{const C=OHM.CEX.blink.make();C.parts.find(p=>p.type==='uno').prog={setup:[],loop:[],vars:[]};OHM.Flash.open(C,'x')})()"); check('no program yet: Flash is off', 'no program yet' in c.js("document.querySelector('.fl-notes').textContent") and c.js("[...document.querySelectorAll('.flash button')][0].disabled")); close()
check('no stray text in the dialog', c.js("(()=>{OHM.Flash.open(OHM.CEX.blink.make(),'x');const m=document.querySelector('.modal'),r=[...m.childNodes].every(n=>n.nodeType===1);document.querySelector('.modal [aria-label=Close]').click();return r})()"))
logs = [l for l in c.logs if 'did not answer' not in l and not l.startswith('CON ')]; check('no script errors', not logs, logs[:3])
c.close(); print(f'\n{fails} failure(s)'); sys.exit(1 if fails else 0)

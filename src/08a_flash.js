/* ===== Real boards over USB: blocks to compact code, three flashing protocols, live readings =====
   The game cannot compile C++, so each board gets a small ready-made runtime (firmware/) once, and your blocks as a list of its commands. */
const OPC='END K8 K16 KF LD ST ADDV ADD SUB MUL DIV MOD MIN MAX LT GT EQ LE GE NE AND OR NOT MAP LIM ABS RND MS JMP JZ REP WAIT TCLR TLIT TNUM TDEC TBOOL PRINT PLOT PINM DW PWM TOG DR BTN AR APCT SERVO HB DIST TMP NTC ACC DIG SEG4 OLED OCLR TONE RING DHT DS18 IRTX IRRX ENC RTC RTCSET LCDP LCDT LCDC KEY KEYIS RTX RRX'.split(' ');
const OPN=Object.fromEntries(OPC.map((k,i)=>[k,i])),ACCK=['x','y','z','pitch','roll','shake','gx','gy','gz'],CLKK=['hour','minute','second','day','month','year','weekday'];
/* limits of each runtime, and where its program lives */
const FLASHB={uno:{name:'Uno R3',stack:20,vars:32,max:4608,at:0x6C00},esp32s3:{name:'ESP32-S3',stack:64,vars:64,max:32768,at:0x290000},pico:{name:'Raspberry Pi Pico',stack:64,vars:64,max:4096,at:0x10100000}};
const utf8=s=>new TextEncoder().encode(s),u32=v=>[v&255,v>>>8&255,v>>>16&255,v>>>24&255],u16=v=>[v&255,v>>>8&255];
const fnv=s=>{let x=2166136261;for(const c of utf8(s))x=Math.imul(x^c,16777619)>>>0;return x};
function toBytes(p,board,ctx={}){
  const F=FLASHB[board.flash],out=[],vars=new Map(),errs=[];let depth=0,deep=0;
  const err=t=>{if(!errs.includes(t))errs.push(t)},pin=x=>{const r=board.pinMap[x]?.real;if(r===undefined){err(`${board.name} has no pin ${x}.`);return 0}return typeof r==='number'?r:14+ +r.slice(1)};
  const op=(k,d=0,...by)=>{out.push(OPN[k],...by);depth+=d;deep=Math.max(deep,depth)},va=n=>{if(!vars.has(n))vars.set(n,vars.size);return vars.get(n)};
  const jump=(k,d,to)=>{op(k,d,...u16(to||0));return out.length-2},land=i=>{const a=u16(out.length);out[i]=a[0];out[i+1]=a[1]};
  const lit=v=>{if(Number.isInteger(v)&&v>=-128&&v<128)op('K8',1,v&255);else if(Number.isInteger(v)&&v>=-32768&&v<32768)op('K16',1,...u16(v&65535));else op('KF',1,...new Uint8Array(new Float32Array([v]).buffer))};
  const num1=v=>isLit(v)?lit(typeof v==='boolean'?+v:num(v)):expr(v);
  const say=v=>{if(isLit(v)){let b2=utf8(typeof v==='number'?fmt(v,2):String(v??''));while(b2.length){op('TLIT',0,Math.min(b2.length,80),...b2.slice(0,80));b2=b2.slice(80)}return}const k=B[v.t].kind;if(v.t==='join'){say(v.a.a);say(v.a.b)}else if(v.t==='round'){num1(v.a.v);num1(v.a.d);op('TDEC',-2)}else{expr(v);op(k==='b'?'TBOOL':'TNUM',-1)}};
  const text=v=>{op('TCLR');say(v)},seven=(L,n,x)=>{if(L.length<n){err(x);return Array(n).fill(0)}return L.map(pin)};
  const pads=x=>seven(downPins(board,x),8,`A keypad needs eight pins counting down from ${x}.`),MO={'+':'ADD','−':'SUB','×':'MUL','÷':'DIV',mod:'MOD',min:'MIN',max:'MAX','<':'LT','>':'GT','=':'EQ','≤':'LE','≥':'GE','≠':'NE',and:'AND',or:'OR'};
  const expr=n=>{const a=n.a;switch(n.t){
    case'dread':op('DR',1,pin(a.p));break;case'button':op('BTN',1,pin(a.p));break;case'aread':op('AR',1,pin(a.p));break;case'apct':op('APCT',1,pin(a.p));break;
    case'temp':op('TMP',1,pin(a.p));break;case'ntc':op('NTC',1,pin(a.p));break;case'dist':op('DIST',1,pin(a.t),pin(a.e));break;
    case'accel':op('ACC',1,ACCK.indexOf(a.k),ctx.mpu||0x68);break;case'gyro':op('ACC',1,ACCK.indexOf('g'+a.k),ctx.mpu||0x68);break;
    case'dht':op('DHT',1,pin(a.p),a.k==='humidity'?1:0);break;case'ds18':op('DS18',1,pin(a.p));break;case'ircode':op('IRRX',1,pin(a.p));break;case'encoder':op('ENC',1,pin(a.c),pin(a.d));break;
    case'keypad':op('KEY',1,...pads(a.p));break;case'keyis':op('KEYIS',1,...pads(a.p),PADVAL[a.k]);break;case'clock':op('RTC',1,CLKK.indexOf(a.k));break;
    case'math':case'cmp':case'logic':num1(a.a);num1(a.b);op(MO[a.o],-1);break;case'not':num1(a.a);op('NOT');break;case'abs':num1(a.v);op('ABS');break;
    case'map':for(const k of 'vabcd')num1(a[k]);op('MAP',-4);break;case'limit':for(const k of 'vab')num1(a[k]);op('LIM',-2);break;case'rand':num1(a.a);num1(a.b);op('RND',-1);break;
    case'millis':op('MS',1);break;case'var':op('LD',1,va(a.v));break;case'recv':op('RRX',1,...u32(fnv(a.c)));break;
    default:err(`The block “${B[n.t].text.replace(/%\w/g,'…')}” cannot be used as a number on a real board.`);lit(0)}};
  const body=l=>(l||[]).forEach(stmt);
  const stmt=n=>{const a=n.a;switch(n.t){
    case'note':break;case'wait':num1(a.ms);op('WAIT',-1);break;
    case'if':{num1(a.c);const e=jump('JZ',-1);body(n.do);land(e);break}
    case'ifelse':{num1(a.c);const e=jump('JZ',-1);body(n.do);const z=jump('JMP',0);land(e);body(n.else);land(z);break}
    case'repeat':{num1(a.n);const top=out.length,e=jump('REP',0);body(n.do);jump('JMP',0,top);land(e);depth--;break}
    case'while':{const top=out.length;num1(a.c);const e=jump('JZ',-1);body(n.do);jump('JMP',0,top);land(e);break}
    case'until':{const top=out.length;num1(a.c);op('NOT');const e=jump('JZ',-1);lit(1);op('WAIT',-1);jump('JMP',0,top);land(e);break}
    case'dwrite':lit(a.v==='HIGH'?1:0);op('DW',-1,pin(a.p));break;case'dset':num1(a.c);op('DW',-1,pin(a.p));break;case'pwm':num1(a.v);op('PWM',-1,pin(a.p));break;case'toggle':op('TOG',0,pin(a.p));break;
    case'servo':num1(a.a);op('SERVO',-1,pin(a.p));break;case'hbridge':num1(a.v);op('HB',-1,pin(a.p),pin(a.q));break;case'digit':num1(a.n);op('DIG',-1,...seven(segPins(board,a.p),7,`The digit block needs seven pins in a row from ${a.p}.`));break;
    case'number':num1(a.v);op('SEG4',-1,pin(a.c),pin(a.d));break;case'show':num1(a.n);text(a.t);op('OLED',-1);break;case'cls':op('OCLR');break;case'tone':num1(a.f);op('TONE',-1,pin(a.p));break;case'notone':lit(0);op('TONE',-1,pin(a.p));break;
    case'pixel':num1(a.i);num1(a.h);num1(a.b);op('RING',-3,pin(a.p));break;case'irsend':num1(a.v);op('IRTX',-1,pin(a.p));break;case'clockset':op('RTCSET',0,...clockBytes(ctx.ahead??5));break;
    case'lcdpins':op('LCDP',0,...['r','e','a','b','c','d'].map(k=>pin(a[k])));break;case'lcd':num1(a.n);text(a.t);op('LCDT',-1);break;case'lcdcls':op('LCDC');break;
    case'setvar':num1(a.x);op('ST',-1,va(a.v));break;case'addvar':num1(a.x);op('ADDV',-1,va(a.v));break;case'print':text(a.t);op('PRINT');break;case'graph':op('TCLR');say(a.n+':');num1(a.v);op('PLOT',-1);break;
    case'send':num1(a.v);op('RTX',-1,...u32(fnv(a.c)));break;default:err(`The block “${B[n.t].text.replace(/%\w/g,'…')}” only works in the game.`)}};
  out.push(79,72,77,49,0,0,0,0,0,0,0,0,0,0,0,0);
  for(const [x,m] of scanPins(p,board,PLAIN))op('PINM',0,pin(x),{in:0,out:1,up:2}[m]);
  body(p.setup);const loop=out.length;body(p.loop);op('END');
  if(vars.size>F.vars)err(`The program has ${vars.size} variables. ${F.name} has room for ${F.vars}.`);if(deep>F.stack)err('One calculation is nested too deeply. Split it up with variables.');if(out.length>F.max)err(`The program is ${out.length} bytes long. ${F.name} has room for ${F.max}.`);
  const set=(i,v)=>{const q=u16(v);out[i]=q[0];out[i+1]=q[1]};set(4,out.length);set(8,loop);set(6,out.slice(8).reduce((a,c)=>a+c,0)&65535);
  return{bytes:new Uint8Array(out),errs,size:out.length}}

/* things that the simulation allows but the real board does not */
function realNotes(p,d){const L=[],T={},add=t=>{if(!L.includes(t))L.push(t)},use=scanPins(p,d),on=(...x)=>x.filter(q=>use.has(q));walkBlocks(p,n=>{(T[n.t]=T[n.t]||new Set()).add(n.a.p||n.a.c||'')});
  const many=(t,s)=>{if(T[t]&&T[t].size>1)add(`A flashed board can read only one ${s} at a time. Use one of them in the program.`)};many('dht','DHT11');many('ds18','DS18B20');many('ircode','IR receiver');many('encoder','rotary encoder');
  if(T.pixel&&[...T.pixel].filter(x=>x!==d.led).length>1)add('A flashed board can drive one light ring.');const sounds=new Set([...(T.tone||[])]);if(sounds.size>1&&d.id!=='x')add('A real board plays one note at a time, so two buzzers cannot sound together.');
  if((T.send||T.recv)&&!d.radio)add(`${d.name} has no radio. The radio blocks do nothing on the real board.`);
  if(d.flash==='uno'){const u=on('D0','D1');if(u.length)add(`${u.join(' and ')} also carr${u.length>1?'y':'ies'} the USB data. Unplug ${u.length>1?'those wires':'that wire'} while flashing, or better, use another pin.`);
    const w=new Set([...(T.pwm||[]),...(T.hbridge||[])]);walkBlocks(p,n=>{if(n.t==='hbridge')w.add(n.a.q)});if(T.servo&&(w.has('D9')||w.has('D10')))add('On an Uno a servo switches off PWM on D9 and D10. Move the other wire to D3, D5, D6 or D11.');if(T.tone&&(w.has('D3')||w.has('D11')))add('On an Uno a note switches off PWM on D3 and D11. Move that wire to D5, D6, D9 or D10.')}
  if(d.flash!=='esp32s3'&&T.servo&&T.servo.size>4)add('A flashed '+FLASHB[d.flash].name+' can turn up to four servos.');
  if(d.flash==='esp32s3'){const u=on('IO19','IO20');if(u.length)add(`${u.join(' and ')} belong to the USB socket. Use another pin.`);const s=on('IO0','IO3','IO45','IO46');if(s.length)add(`${s.join(', ')} decide${s.length>1?'':'s'} how the board starts. A part that pulls on ${s.length>1?'them':'it'} can stop the board from starting.`);
    const m=on('IO35','IO36','IO37');if(m.length)add(`${m.join(', ')} ${m.length>1?'are':'is'} taken by the memory on boards marked R8. Use another pin there.`);const t=on('IO43','IO44');if(t.length)add(`${t.join(' and ')} carry the data of the UART socket.`);
    if((T.send||T.recv)&&[...use].some(([x,q])=>q==='in'&&/^IO1[1-9]$|^IO20$/.test(x)&&['aread','apct','temp','ntc'].some(k=>T[k]&&T[k].has(x))))add('While the radio is on, analog values work only on IO1 to IO10.');
    if(d.led&&use.has(d.led))add('IO48 is the colour light on most boards. On version 1.1 of the DevKitC that light is on IO38.')}
  return L}

/* --- bytes in the page --- */
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),viaStream=async(u,S)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
async function firmware(k){const f=FIRMWARE[k],b2=await viaStream(unb64(f.z),new DecompressionStream('gzip'));let i=0;return f.i.map(([at,n])=>({at,data:b2.slice(i,i+=n)}))}
function md5(u){const K=[],S=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21],n=u.length,m=new Uint8Array(((n+8>>6)+1)*64);for(let i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296)|0;m.set(u);m[n]=128;const dv=new DataView(m.buffer);dv.setUint32(m.length-8,n*8>>>0,true);dv.setUint32(m.length-4,Math.floor(n/536870912),true);
  let a0=0x67452301,b0=0xefcdab89|0,c0=0x98badcfe|0,d0=0x10325476;const M=new Int32Array(16);for(let o=0;o<m.length;o+=64){for(let i=0;i<16;i++)M[i]=dv.getInt32(o+i*4,true);let a=a0,b2=b0,c=c0,d=d0;for(let i=0;i<64;i++){let f,g;if(i<16){f=b2&c|~b2&d;g=i}else if(i<32){f=d&b2|~d&c;g=5*i+1&15}else if(i<48){f=b2^c^d;g=3*i+5&15}else{f=c^(b2|~d);g=7*i&15}f=f+a+K[i]+M[g]|0;a=d;d=c;c=b2;const r=S[(i>>4)*4+(i&3)];b2=b2+(f<<r|f>>>32-r)|0}a0=a0+a|0;b0=b0+b2|0;c0=c0+c|0;d0=d0+d|0}
  return[a0,b0,c0,d0].flatMap(u32).map(x=>x.toString(16).padStart(2,'0')).join('')}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* --- a serial port with timeouts --- */
class SerialLink{
  constructor(port){this.port=port;this.q=[];this.info=port.getInfo?port.getInfo():{}}
  async open(baud){await this.port.open({baudRate:baud,bufferSize:32768});this.baud=baud;this.live=true;this.gone=false;this.q=[];this.pump=this.loop()}
  async loop(){while(this.live&&this.port.readable){const r=this.rd=this.port.readable.getReader();try{for(;;){const {value,done}=await r.read();if(done)break;for(const x of value)this.q.push(x);this.wake&&this.wake()}}catch(e){if(/lost|disconnect/i.test(e.message+e.name)){this.gone=true;this.live=false}}finally{r.releaseLock()}}this.live=false;this.gone=this.gone||!this.port.readable;this.wake&&this.wake()}
  async want(n,ms){const end=performance.now()+ms;while(this.q.length<n){const left=end-performance.now();if(this.gone)throw Error('gone');if(left<=0)throw Error('timeout');await new Promise(r=>{this.wake=r;setTimeout(r,left)})}this.wake=null}
  async read(n,ms){await this.want(n,ms);return this.q.splice(0,n)}
  async write(u){const w=this.port.writable.getWriter();try{await w.write(u instanceof Uint8Array?u:new Uint8Array(u))}finally{w.releaseLock()}}
  lines(dtr,rts){return this.port.setSignals({dataTerminalReady:dtr,requestToSend:rts})}
  async close(){this.live=false;try{await this.rd.cancel()}catch(e){}try{await this.pump}catch(e){}try{await this.port.close()}catch(e){}}
}
const FlashErr=(m)=>Object.assign(Error(m),{user:true});

/* --- Uno R3: the STK500 protocol of its bootloader --- */
async function flashUno(link,prog,tell){
  const ask1=async(b2,n=0,ms=900)=>{await link.write([...b2,0x20]);const r=await link.read(n+2,ms);if(r[0]!==0x14||r[n+1]!==0x10)throw Error('reply');return r.slice(1,n+1)};
  tell(0,'Waking the board');await link.open(115200);let ok=false;
  for(let t=0;t<4&&!ok;t++){await link.lines(false,false);await sleep(250);await link.lines(true,true);await sleep(60);for(let i=0;i<8&&!ok;i++){link.q.length=0;await link.write([0x30,0x20]);try{const r=await link.read(2,180);ok=r[0]===0x14&&r[1]===0x10}catch(e){if(e.message==='gone')throw e}}}
  if(!ok)throw FlashErr('The Uno did not answer. Check that this is the port of your Uno, and unplug anything on D0 and D1.');await sleep(60);link.q.length=0;
  const sig=await ask1([0x75],3);if(sig[0]!==0x1E||sig[1]!==0x95||(sig[2]!==0x0F&&sig[2]!==0x16))throw FlashErr('This board has a different chip than an Uno R3, so nothing was written.');
  await ask1([0x50]);const [fw]=await firmware('uno'),page=(u,i)=>{const p=new Uint8Array(128).fill(255);p.set(u.subarray(i,i+128));return p};
  const jobs=[];for(let i=0;i<fw.data.length;i+=128)jobs.push([i,page(fw.data,i),true]);for(let i=0;i<prog.length;i+=128)jobs.push([FLASHB.uno.at+i,page(prog,i),false]);
  const seek=a=>ask1([0x55,...u16(a>>1)]),get=async a=>{await seek(a);return ask1([0x74,0,128,0x46],128,1500)},same=(a,b2)=>a.every((x,i)=>x===b2[i]);let old=true;
  for(let j=0;j<jobs.length;j++){const [a,d,rt]=jobs[j];tell(j/jobs.length,rt&&old?'Checking the runtime':rt?'Writing the runtime':'Writing your program');if(rt&&old&&same(await get(a),d))continue;if(rt)old=false;
    let done=false;for(let t=0;t<3&&!done;t++){await seek(a);await ask1([0x64,0,128,0x46,...d],0,1500);done=same(await get(a),d)}if(!done)throw FlashErr('A part of the memory could not be written. Try another USB cable.')}
  tell(1,'Starting your program');await ask1([0x51]).catch(()=>{});await sleep(30);await link.lines(false,false);await sleep(120);link.q.length=0;await link.lines(true,true)}

/* --- ESP32-S3: the serial loader in its ROM --- */
class EspRom{
  constructor(link){this.l=link;this.jtag=link.info.usbVendorId===0x303A&&link.info.usbProductId===0x1001}
  async frame(ms){const end=performance.now()+ms,nx=async()=>(await this.l.read(1,Math.max(1,end-performance.now())))[0];for(;;){while(await nx()!==0xC0);let o=[],c;while((c=await nx())===0xC0);for(;c!==0xC0;c=await nx()){if(c===0xDB){c=await nx();o.push(c===0xDC?0xC0:0xDB)}else o.push(c);if(o.length>4096)break}if(o.length>=8)return o}}
  async cmd(op,data=[],o={}){const {chk=0,ms=3000,n=0}=o,p=[0,op,...u16(data.length),...u32(chk),...data],s=[0xC0];for(const x of p)x===0xC0?s.push(0xDB,0xDC):x===0xDB?s.push(0xDB,0xDD):s.push(x);s.push(0xC0);await this.l.write(s);const end=performance.now()+ms;
    for(;;){const f=await this.frame(Math.max(1,end-performance.now()));if(f[0]!==1||f[1]!==op)continue;const d=f.slice(8);if(d.length<n+2||d[n])throw Error('refused '+op.toString(16)+' '+(d[n+1]??d[1]));return{v:(f[4]|f[5]<<8|f[6]<<16|f[7]<<24)>>>0,d:d.slice(0,n)}}}
  reg(a){return this.cmd(0x0A,u32(a)).then(r=>r.v)}set(a,v,mask=0xFFFFFFFF){return this.cmd(0x09,[...u32(a),...u32(v),...u32(mask),...u32(0)])}
  async boot(kind){const l=this.l;if(kind==='jtag'){await l.lines(false,false);await sleep(100);await l.lines(true,false);await sleep(100);await l.lines(false,true);await sleep(100);await l.lines(false,false)}
    else{await l.lines(false,true);await sleep(100);await l.lines(true,false);await sleep(kind==='slow'?550:50);await l.lines(false,false)}}
  async sync(){for(let i=0;i<6;i++)try{this.l.q.length=0;await this.cmd(0x08,[7,7,0x12,0x20,...Array(32).fill(0x55)],{ms:150});await sleep(60);this.l.q.length=0;return true}catch(e){if(e.message==='gone')throw e}return false}
  async connect(){for(const k of this.jtag?['jtag','jtag','fast','slow']:['fast','slow','jtag','fast','slow']){await this.boot(k);await sleep(60);if(await this.sync())return}
    throw FlashErr('The ESP32-S3 did not answer. Hold its BOOT button, press and release RST, let go of BOOT, and try again.')}
  async check(){let id;try{const r=await this.cmd(0x14,[],{n:20});id=r.d[12]|r.d[13]<<8}catch(e){if(e.message==='gone')throw e;id=(await this.reg(0x40001000))===9?9:-1}if(id!==9)throw FlashErr('This is not an ESP32-S3, so nothing was written.');
    if(this.jtag){await this.set(0x600080B0,0x50D83AA1);await this.set(0x60008098,0);await this.set(0x600080B0,0);await this.set(0x600080B8,0x8F1D312A);await this.set(0x600080B4,((await this.reg(0x600080B4))|0x80000000)>>>0);await this.set(0x600080B8,0)}
    await this.cmd(0x0D,Array(8).fill(0));await this.cmd(0x0B,[0,0x400000,0x10000,0x1000,0x100,0xFFFF].flatMap(u32))}
  async faster(baud){if(this.jtag)return;await this.cmd(0x0F,[...u32(baud),...u32(0)]);const p=this.l;await sleep(20);await p.close();await sleep(60);await p.open(baud);await sleep(60);p.q.length=0;if(!await this.sync())throw FlashErr('The connection became unreliable. Try another USB cable or socket.')}
  async sum(at,n){const r=await this.cmd(0x13,[at,n,0,0].flatMap(u32),{n:32,ms:4000+n/60});return String.fromCharCode(...r.d)}
  async put(at,data,tell){const z=await viaStream(data,new CompressionStream('deflate')),B2=0x400,k=Math.ceil(z.length/B2);await this.cmd(0x10,[Math.ceil(data.length/B2)*B2,k,B2,at,0].flatMap(u32),{ms:12000+data.length/20});
    for(let i=0;i<k;i++){const d=z.subarray(i*B2,(i+1)*B2);let c=0xEF;for(const x of d)c^=x;await this.cmd(0x11,[...u32(d.length),...u32(i),...u32(0),...u32(0),...d],{chk:c,ms:12000});tell(d.length)}
    if(await this.sum(at,data.length)!==md5(data))throw FlashErr('The board stored something else than was sent. Try another USB cable.')}
  async run(){await this.set(0x6000812C,0,1).catch(()=>{});await this.l.lines(false,true);await sleep(150);this.l.q.length=0;await this.l.lines(false,false)}
}
async function flashS3(link,prog,tell){
  tell(0,'Waking the board');await link.open(115200);const e=new EspRom(link);await e.connect();await e.check();await e.faster(460800);
  const parts=await firmware('esp32s3'),todo=[];tell(.02,'Checking the runtime');for(const p of parts)if(await e.sum(p.at,p.data.length)!==md5(p.data))todo.push(p);
  const pad=new Uint8Array(Math.ceil(prog.length/4)*4).fill(255);pad.set(prog);const len=u=>viaStream(u,new CompressionStream('deflate')).then(z=>z.length);let all=0,n=0;for(const p of todo)all+=await len(p.data);all+=await len(pad);
  const t=s=>k=>{n+=k;tell(.03+.95*n/all,s)};for(const p of todo){tell(.03+.95*n/all,'Clearing memory');await e.put(p.at,p.data,t('Writing the runtime'))}
  tell(.03+.95*n/all,'Writing your program');await e.put(FLASHB.esp32s3.at,pad,t('Writing your program'));if(link.baud!==115200){await e.set(0x6000812C,0,1).catch(()=>{});await link.close();await sleep(60);await link.open(115200)}
  tell(1,'Starting your program');await e.run()}

/* --- Pico: a UF2 file the first time, then only the program over serial --- */
async function picoUf2(prog){const parts=[...await firmware('pico'),{at:FLASHB.pico.at,data:prog}],B2=[];for(const p of parts)for(let i=0;i<p.data.length;i+=256){const d=new Uint8Array(256);d.set(p.data.subarray(i,i+256));B2.push([p.at+i,d])}
  const u=new Uint8Array(B2.length*512),v=new DataView(u.buffer);B2.forEach(([a,d],i)=>{const o=i*512;[0x0A324655,0x9E5D5157,0x2000,a,256,i,B2.length,0xE48BFF56].forEach((x,k)=>v.setUint32(o+k*4,x,true));u.set(d,o+32);v.setUint32(o+508,0x0AB16F30,true)});return u}
async function hello(link,ms){const end=performance.now()+ms;let s='',next=0;while(performance.now()<end){if(performance.now()>next){next=performance.now()+400;await link.write([5])}try{s+=String.fromCharCode(...await link.read(1,120));s+=String.fromCharCode(...link.q.splice(0))}catch(e){if(e.message==='gone')throw e}const m=/#ohmforge (\w+) (\d+)/.exec(s);if(m)return{board:m[1],v:+m[2],text:s}}return null}
async function flashPico(link,prog,tell){
  tell(.1,'Looking for Ohmforge on the Pico');await link.open(115200);await link.lines(true,true);const w=await hello(link,2500);if(!w||w.board!=='pico'||w.v!==1)return false;
  tell(.5,'Writing your program');link.q.length=0;const sum=prog.reduce((a,c)=>a+c,0)&65535,pk=new Uint8Array([1,79,72,77,...u16(prog.length),...prog,...u16(sum)]);for(let i=0;i<pk.length;i+=512){await link.write(pk.subarray(i,i+512));await sleep(4)}
  const end=performance.now()+4000;let s='';while(!/#(saved|err)/.test(s)){if(performance.now()>end)throw FlashErr('The Pico did not confirm the program. Unplug it, plug it in and try again.');try{s+=String.fromCharCode(...await link.read(1,200));s+=String.fromCharCode(...link.q.splice(0))}catch(e){if(e.message==='gone'){if(/#saved/.test(s))break;throw e}}}
  if(/#err/.test(s))throw FlashErr('The program arrived damaged. Try again.');tell(1,'Starting your program');return true}
async function picoBootsel(port){try{await port.open({baudRate:1200});await port.setSignals({dataTerminalReady:false});await sleep(200);await port.close()}catch(e){}}

/* ===== The dialog ===== */
const USBIDS={uno:[0x2341,0x2A03,0x1A86,0x0403,0x10C4,0x067B],esp32s3:[0x303A,0x10C4,0x1A86,0x0403],pico:[0x2E8A]};
const Flash={busy:false,
  open(circuit,name,part){this.shown=true;const all=circuit.parts.filter(p=>P[p.type].mcu);if(!all.length){toast('Add a microprocessor first.');return}let m=part||all[0],link=null,closed=false,stopLive=false,every=false;
    const st=h('p',{class:'fl-state',role:'status'}),bar=h('i'),prog=h('div',{class:'fl-bar',role:'progressbar','aria-label':'Progress','aria-valuemin':'0','aria-valuemax':'100'},bar),notes=h('div',{class:'fl-notes doctor'}),con=new Console(),howto=h('div',{class:'fl-how'}),acts=h('div',{class:'brow'});con.root.classList.add('fl-con');
    const tell=(f,t)=>{bar.style.width=Math.round(f*100)+'%';prog.setAttribute('aria-valuenow',Math.round(f*100));prog.classList.add('on');st.className='fl-state';st.textContent=t+(f>0&&f<1?`  ${Math.round(f*100)}%`:'')},fail=t=>{st.className='fl-state bad';st.textContent=t;prog.classList.remove('on');Sfx.bad();Voice.say(t)},good=t=>{st.className='fl-state good';st.textContent=t;prog.classList.remove('on')};
    const sel=h('select',{class:'field','aria-label':'Board',onchange:()=>{m=all[+sel.value];draw()}},all.map((p,i)=>h('option',{value:String(i),selected:p===m},P[p.type].name+(all.length>1?' '+(i+1):'')+(p.props.label?' “'+p.props.label+'”':''))));
    const code=()=>toBytes(m.prog,P[m.type],boardCtx(circuit,m));
    const draw=()=>{const d=P[m.type],k=d.flash,web='serial'in navigator;st.className='fl-state';st.textContent='';prog.classList.remove('on');
      if(!k){notes.replaceChildren(h('p',null,`${d.name} exists only in the game. Swap it for an Elegoo Uno R3, an ESP32-S3 or a Raspberry Pi Pico to run this on a real board.`));howto.replaceChildren();acts.replaceChildren();return}
      const r=code(),L=[...r.errs.map(t=>[t,'bad']),...(countBlocks(m.prog)?[]:[['This board has no program yet. Open Code to give it one.','bad']]),...realNotes(m.prog,d).map(t=>[t,'warn'])];
      notes.replaceChildren(...L.map(([t,l])=>h('div',{class:'dx '+l},t)));const no=r.errs.length||!countBlocks(m.prog);
      howto.replaceChildren(h('ol',null,...({uno:['Plug the Uno into this computer with its USB cable.','Press Flash and choose its port. It is often called USB Serial, Arduino or CH340.'],esp32s3:['Plug a USB data cable into either socket of the board.','Press Flash and choose its port. It is often called USB JTAG, CP2102 or CH343.','If the board does not answer, hold BOOT, tap RST and let go of BOOT.'],pico:['The first time: hold BOOTSEL while you plug the Pico in. A drive called RPI-RP2 appears.','Press Save to Pico drive and save the file on that drive. The drive disappears and your program starts.','After that, press Flash and choose the port called Pico. No button is needed any more.']}[k]).map(t=>h('li',null,t))),
        web?'':h('p',{class:'bad'},k==='pico'?'This browser cannot talk to USB ports, but saving the file to the Pico drive works everywhere.':'This browser cannot talk to USB ports. Open the game in Chrome, Edge or Opera on a computer. You can also save the C++ sketch and use the Arduino IDE.'),
        k==='uno'||k==='esp32s3'?h('p',{class:'muted'},'Flashing replaces the program that is on the board now.'):'');
      const f=btn('Flash','usb',()=>go(),'primary');f.disabled=!!no||!web;const u=k==='pico'?btn('Save to Pico drive','down',()=>saveUf2(),web?'':'primary'):null;if(u)u.disabled=!!no;
      acts.replaceChildren(f,...(u?[u]:[]),btn('C++ sketch','code',()=>codeDialog('C++ sketch',toCpp(m.prog,d,boardCtx(circuit,m)),safeName(name)+'.ino')),web?h('label',{class:'fl-all'},h('input',{type:'checkbox',checked:every,onchange:e=>{every=e.target.checked}}),'Show every port'):'')};
    const lock=v=>{this.busy=v;for(const b2 of $$('button,select,input',box))b2.disabled=v};
    const saveUf2=async()=>{const u=await picoUf2(code().bytes),file=safeName(name)+'.uf2';if(window.showSaveFilePicker){let f;try{f=await showSaveFilePicker({suggestedName:file,types:[{description:'Pico program',accept:{'application/octet-stream':['.uf2']}}]})}catch(e){return}
        try{const w=await f.createWritable();await w.write(u);await w.close()}catch(e){/* the Pico restarts as soon as it has every byte, often before the browser is done */}good('The file is saved. If you saved it on the RPI-RP2 drive, your program is running now.')}else{download(file,u,'application/octet-stream');good('The file is in your downloads. Drag it onto the RPI-RP2 drive.')}};
    const pick=async k=>{try{return await navigator.serial.requestPort(every?{}:{filters:USBIDS[k].map(usbVendorId=>({usbVendorId}))})}catch(e){if(e.name==='NotFoundError')return null;throw e}};
    const again=async old=>{const i=old.info,end=performance.now()+9000;await old.close();while(performance.now()<end&&!closed){const L=(await navigator.serial.getPorts()).filter(p=>{const q=p.getInfo();return p===old.port||(q.usbVendorId===i.usbVendorId&&q.usbVendorId!==undefined)});for(const p of L){const n=new SerialLink(p);try{await n.open(115200);await n.lines(true,true);return n}catch(e){}}await sleep(350)}return null};
    const go=async()=>{const k=P[m.type].flash,t0=performance.now();await stop();let port;try{port=await pick(k)}catch(e){fail('The browser refused to show the USB ports: '+e.message);return}if(!port){st.textContent='No port was chosen.';return}
      lock(true);con.clear();link=new SerialLink(port);
      try{const b2=code().bytes;if(k==='uno')await flashUno(link,b2,tell);else if(k==='esp32s3')await flashS3(link,b2,tell);else if(!await flashPico(link,b2,tell)){await link.close();await picoBootsel(port);link=null;lock(false);st.className='fl-state';prog.classList.remove('on');st.textContent='This Pico does not have Ohmforge yet. A drive called RPI-RP2 should appear now. Press Save to Pico drive and save the file there.';return}
        let w=null;if(k==='pico')await sleep(500);else w=await hello(link,5000).catch(()=>null);for(let t=0;t<3&&!w&&!closed;t++){tell(1,'Waiting for the board to start');const n=await again(link);if(!n)break;link=n;w=await hello(link,4000).catch(()=>null)}
        if(closed)return;lock(false);const s=Math.round((performance.now()-t0)/1000);if(w&&!/#no program/.test(w.text)){good(`Your program is running on the ${FLASHB[k].name}. It took ${s} second${s===1?"":"s"}.`);Sfx.good();Voice.say('Your program is running on the real board.')}else if(w)fail('The board started, but it could not read the program. Try again.');else good('The program is written. Press the reset button of the board if nothing happens.');
        if(link)live(link,w?w.text.slice(w.text.indexOf('#ohmforge')):'')}
      catch(e){lock(false);const g=link;link=null;if(g)await g.close();if(closed)return;console.warn(e);fail(e.user?e.message:/open/i.test(e.message)||e.name==='NetworkError'||e.name==='InvalidStateError'?'The port could not be opened. Close other programs that use it, such as the Arduino IDE. On Linux, your user must be in the group dialout.':e.message==='gone'?'The board was unplugged.':'The board stopped answering. Unplug it, plug it in and try again.')}};
    /* text and graphs from the real board */
    const live=async(l,first)=>{stopLive=false;const t0=performance.now(),dec=new TextDecoder(),ser=[],plot={};let s=first,n=0;con.root.classList.add('show');while(!closed&&!stopLive&&link===l){if(!s.includes('\n'))try{await l.want(1,250)}catch(e){if(e.message==='gone'){st.className='fl-state';st.textContent='The board was unplugged.';break}continue}
        s+=dec.decode(new Uint8Array(l.q.splice(0)),{stream:true});const L=s.split('\n');s=L.pop().slice(-400);const t=(performance.now()-t0)/1000;for(const r of L){const x=r.replace(/\r$/,'');if(!x||x[0]==='#')continue;const g=/^([^:]{1,24}):(-?\d+(?:\.\d+)?)$/.exec(x);if(g){const a=plot[g[1]]=plot[g[1]]||[];a.push([t,+g[2]]);if(a.length>600)a.shift()}else{ser.push({t,txt:x});n++;if(ser.length>300)ser.shift()}}con.update(ser,n,plot,t)}};
    const stop=async()=>{stopLive=true;const l=link;link=null;if(l)await l.close();con.root.classList.remove('show')};
    const box=h('div',{class:'flash'},all.length>1?h('label',{class:'frow'},h('span',null,'Board'),sel):h('p',{class:'fl-name'},P[m.type].name),notes,howto,acts,prog,st,con.root);draw();
    modal({title:'Flash a real board',wide:true,body:box,onclose:()=>{closed=true;this.busy=false;stop()}});this.now={go,code,con,get link(){return link}}}
};

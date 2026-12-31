'use strict';
/* ===== Core helpers, storage, sound, voice, dialogs ===== */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const TAU=Math.PI*2, DEG=Math.PI/180;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
let _uid=0; const uid=p=>(p||'i')+Date.now().toString(36).slice(-5)+(_uid++).toString(36);
const clone=o=>JSON.parse(JSON.stringify(o));
const num=x=>{if(typeof x==='number')return isFinite(x)?x:0;if(x===true)return 1;if(!x)return 0;const n=parseFloat(x);return isFinite(n)?n:0};
const fmt=(v,d=2)=>{if(typeof v!=='number')return String(v);let s=v.toFixed(d);if(d&&s.includes('.'))s=s.replace(/\.?0+$/,'');return s==='-0'?'0':s};
const fmtA=i=>{const a=Math.abs(i);return a<.00005?'0 mA':a<1?fmt(i*1000,a<.01?1:0)+' mA':fmt(i,2)+' A'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function h(tag,attrs,...kids){
  const e=document.createElement(tag);
  for(const k in attrs||{}){const v=attrs[k];if(v==null||v===false)continue;
    if(k==='class')e.className=v;else if(k==='html')e.innerHTML=v;else if(k==='style')e.style.cssText=v;
    else if(k==='data')Object.assign(e.dataset,v);
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k in e&&typeof v!=='string')e[k]=v;else e.setAttribute(k,v===true?'':v)}
  for(const c of kids.flat(9))if(c!=null&&c!==false)e.append(c.nodeType?c:document.createTextNode(c));
  return e}

const ICON={ // 24px stroke icons
 play:'M7 4l13 8-13 8z',stop:'M6 6h12v12H6z',undo:'M9 7L4 12l5 5M4 12h10a6 6 0 010 12',redo:'M15 7l5 5-5 5M20 12H10a6 6 0 000 12',
 home:'M3 11l9-8 9 8M6 9v11h12V9',save:'M5 3h11l3 3v15H5zM8 3v6h7V3M8 21v-7h8v7',trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
 rot:'M20 12a8 8 0 11-3-6.2M20 3v5h-5',copy:'M8 8h12v12H8zM4 16V4h12',voice:'M4 9v6h4l6 5V4L8 9zM17 9a4 4 0 010 6M19.500 6a8 8 0 010 12',mute:'M4 9v6h4l6 5V4L8 9zM17 9l5 6M22 9l-5 6',
 gear:'M12 8a4 4 0 100 8 4 4 0 000-8M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',check:'M4 12l6 6L20 6',x:'M5 5l14 14M19 5L5 19',
 fit:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',code:'M8 7l-5 5 5 5M16 7l5 5-5 5',chip:'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
 bot:'M5 9h14v10H5zM12 9V4M9 13v2M15 13v2M2 13v3M22 13v3',cap:'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5',flag:'M5 21V4h13l-3 4 3 4H5',folder:'M3 6h6l2 3h10v11H3z',book:'M4 4h7a2 2 0 012 2v14a2 2 0 00-2-2H4zM20 4h-5a2 2 0 00-2 2v14a2 2 0 012-2h5z',
 usb:'M12 21V4M9 7l3-3 3 3M12 17l-5-3v-3M12 14l5-3V8M7 11m-1.5 0a1.5 1.5 0 103 0 1.500 1.500 0 10-3 0M15.500 6h3v3h-3zM12 21m-1.500 0a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0',
 plug:'M9 3v5M15 3v5M6 8h12v4a6 6 0 01-12 0zM12 18v4',cube:'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',down:'M12 4v12M6 11l6 6 6-6M4 21h16',up:'M12 20V8M6 13l6-6 6 6M4 3h16',
 plus:'M12 4v16M4 12h16',pulse:'M2 12h5l3-8 4 16 3-8h5',star:'M12 3l2.700 6 6.300.700-4.700 4.300 1.300 6.500L12 17.300 6.400 20.500l1.300-6.500L3 9.700 9.300 9z',next:'M5 12h14M13 6l6 6-6 6',cam:'M3 7h12v10H3zM15 11l6-3v8l-6-3',mirror:'M12 3v18M9 7l-6 10h6zM15 7l6 10h-6z',help:'M9 9a3 3 0 116 0c0 2-3 2.500-3 5M12 18v.500'};
const icon=(n,s=18)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox','0 0 24 24');e.setAttribute('width',s);e.setAttribute('height',s);e.setAttribute('class','ic');e.setAttribute('aria-hidden','true');
  e.innerHTML=`<path d="${ICON[n]||''}"/>`;return e};
const btn=(label,ic,fn,cls='',title)=>h('button',{class:'btn '+cls,onclick:fn,title:title||(!label?ic:null),'aria-label':title||label||ic,type:'button'},ic&&icon(ic),label&&h('span',null,label));

/* ---- persistence (falls back to memory when storage is blocked) ---- */
const Store={mem:{},ok:true,
  get(k,d){try{const v=localStorage.getItem('ohm.'+k);if(v!=null)return JSON.parse(v)}catch(e){this.ok=false}return k in this.mem?clone(this.mem[k]):d},
  set(k,v){this.mem[k]=clone(v);try{localStorage.setItem('ohm.'+k,JSON.stringify(v));return true}catch(e){this.ok=false;return false}}};
const Settings=Object.assign({tts:true,voice:'',rate:1,vol:.9,sfx:.5,quality:'auto',fps:false,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches},Store.get('settings',{}));
const saveSettings=()=>Store.set('settings',Settings);
const Progress=Object.assign({xp:0,lessons:{},missions:{}},Store.get('progress',{}));
const RANKS=[[0,'Apprentice'],[150,'Tinkerer'],[400,'Circuit Wright'],[800,'Systems Builder'],[1300,'Robot Engineer'],[2000,'Chief Inventor'],[2900,'Forge Master']];
function rank(){let r=RANKS[0],n=null;for(const x of RANKS){if(Progress.xp>=x[0])r=x;else{n=x;break}}return{name:r[1],from:r[0],next:n&&n[0],nextName:n&&n[1]}}
function award(kind,id,xp,stars=1){
  const book=Progress[kind],prev=book[id]||0;let gain=0;const before=rank().name;
  if(!prev)gain=xp;if(stars>prev){gain+=(stars-Math.max(prev,1))*25;book[id]=stars}
  Progress.xp+=gain;Store.set('progress',Progress);
  if(rank().name!==before)setTimeout(()=>{toast('Promoted to '+rank().name,'good');Voice.say('Promotion. You are now a '+rank().name+'.',{queue:true})},900);
  return gain}
const Projects={
  all(){return Object.values(Store.get('projects',{})).sort((a,b)=>b.updated-a.updated)},
  get(id){return Store.get('projects',{})[id]},
  put(p){const a=Store.get('projects',{});p.updated=Date.now();a[p.id]=clone(p);return Store.set('projects',a)},
  del(id){const a=Store.get('projects',{});delete a[id];Store.set('projects',a)}};

/* ---- synthesised sound effects ---- */
const Sfx={ctx:null,
  init(){if(this.ctx)return;const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{this.ctx=new C();this.out=this.ctx.createGain();this.out.connect(this.ctx.destination);this.setVol()}catch(e){}},
  setVol(){if(this.out)this.out.gain.value=Settings.sfx},
  tone(f,d=.08,type='sine',v=.2,slide=0,when=0){if(!this.ctx||!Settings.sfx)return;const t=this.ctx.currentTime+when,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(this.out);o.start(t);o.stop(t+d+.02)},
  click(){this.tone(900,.04,'triangle',.12)},pick(){this.tone(420,.06,'sine',.15,200)},drop(){this.tone(260,.09,'triangle',.25,-90)},
  wire(){this.tone(620,.05,'square',.05);this.tone(1240,.09,'sine',.12,0,.045)},del(){this.tone(300,.14,'sawtooth',.08,-200)},
  on(){this.tone(220,.2,'sine',.18,440);this.tone(880,.12,'sine',.08,0,.16)},off(){this.tone(500,.2,'sine',.15,-330)},
  good(){[523,659,784,1047].forEach((f,i)=>this.tone(f,.16,'triangle',.17,0,i*.08))},bad(){this.tone(180,.2,'sawtooth',.1,-60);this.tone(140,.25,'sawtooth',.1,-50,.12)},
  zap(){this.tone(1800,.12,'sawtooth',.14,-1600);this.tone(90,.25,'square',.1,-40,.03)},
  drones:{},drone(id,f,v,type='square'){ // sustained tone (buzzers, motors)
    if(!this.ctx)return;let d=this.drones[id];if(!f||!v){if(d){d.g.gain.setTargetAtTime(0,this.ctx.currentTime,.015);d.o.stop(this.ctx.currentTime+.1);delete this.drones[id]}return}
    if(!d){const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;g.gain.value=0;o.connect(g).connect(this.out);o.start();d=this.drones[id]={o,g}}
    if(d.f!==f){d.o.frequency.setTargetAtTime(clamp(f,20,12000),this.ctx.currentTime,.01);d.f=f}if(d.v!==v){d.g.gain.setTargetAtTime(v,this.ctx.currentTime,.02);d.v=v}},
  hush(){for(const k in this.drones)this.drone(k,0,0)}};

/* ---- voice: Web Speech, the engine built into Chromium (which VS Code itself runs on) ---- */
const Voice={ok:'speechSynthesis' in window,list:[],tok:0,failed:{},speaking:false,last:'',warned:false,
  init(){if(!this.ok)return;const load=()=>{this.list=speechSynthesis.getVoices();if(this.onlist)this.onlist()};load();speechSynthesis.addEventListener&&speechSynthesis.addEventListener('voiceschanged',load)},
  pick(){const L=this.list.filter(v=>!this.failed[v.name]);const chosen=L.find(v=>v.name===Settings.voice);if(chosen)return chosen;
    const en=L.filter(v=>/^en/i.test(v.lang));for(const re of [/Natural/i,/Google US English/i,/Samantha|Aria|Jenny|Zira/i,/^en.US/i])for(const v of en)if(re.test(v.name)||(re.source==='^en.US'&&re.test(v.lang)))return v;return en[0]||L[0]||null},
  say(text,o={}){
    text=String(text).replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'and').replace(/→/g,' to ').replace(/Ω/g,' ohm').replace(/\s+/g,' ').trim();this.last=text;
    if(!this.ok||(!Settings.tts&&!o.force)||!text)return false;
    if(!o.queue)this.stop();const tok=this.tok;
    // short chunks: Chromium can cut off a single long utterance
    const parts=(text.match(/[^.!?]+[.!?]*/g)||[text]).map(s=>s.trim()).filter(Boolean);
    const go=()=>{if(tok!==this.tok)return;for(const p of parts)this.utter(p,tok)};
    if(o.queue)go();else setTimeout(go,60);return true},
  utter(p,tok){const u=new SpeechSynthesisUtterance(p),v=this.pick();if(v){u.voice=v;u.lang=v.lang}else u.lang='en-US';u.rate=Settings.rate;u.volume=Settings.vol;
    u.onstart=()=>{this.speaking=true;this.stateCb&&this.stateCb(true)};u.onend=()=>{if(tok===this.tok&&!speechSynthesis.pending){this.speaking=false;this.stateCb&&this.stateCb(false)}};
    u.onerror=e=>{if(e.error==='canceled'||e.error==='interrupted'||tok!==this.tok)return;this.speaking=false;this.stateCb&&this.stateCb(false);
      if(v&&!this.failed[v.name]&&e.error!=='not-allowed'){this.failed[v.name]=1;if(this.pick()){this.utter(p,tok);return}}
      if(!this.warned){this.warned=true;toast('Voice is not available right now. Every line is still shown as text.','warn')}};
    this.cur=u;try{speechSynthesis.speak(u)}catch(e){}},
  stop(){this.tok++;this.speaking=false;if(this.ok)try{speechSynthesis.cancel()}catch(e){}this.stateCb&&this.stateCb(false)}};

/* ---- toasts and dialogs ---- */
function toast(msg,kind=''){const box=$('#toasts');if(!box)return;const old=[...box.children].find(x=>x.textContent===msg);if(old)old.remove();
  const t=h('div',{class:'toast '+kind,role:'status'},msg);box.append(t);while(box.children.length>4)box.firstChild.remove();setTimeout(()=>{t.classList.add('out');setTimeout(()=>t.remove(),300)},4200)}
let _modals=[];
function modal({title,body,actions=[],wide,onclose}){
  const prev=document.activeElement;let done=false;
  const close=()=>{if(done)return;done=true;wrap.remove();_modals=_modals.filter(m=>m.close!==close);prev&&prev.focus&&prev.isConnected&&prev.focus();onclose&&onclose()};
  const wrap=h('div',{class:'modal-wrap',onpointerdown:e=>{if(e.target===wrap)close()}},
    h('div',{class:'modal'+(wide?' wide':''),role:'dialog','aria-modal':'true','aria-label':title},
      h('header',null,h('h2',null,title),btn('','x',close,'ghost','Close')),h('div',{class:'modal-body'},body),
      actions.length>0&&h('footer',null,actions.map(a=>btn(a.label,a.icon,()=>{if(!a.fn||a.fn()!==false)close()},a.cls||'')))));
  wrap.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const f=$$('button,input,select,textarea,[tabindex="0"]',wrap).filter(x=>!x.disabled&&x.offsetParent);if(!f.length)return;
    if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus()}});
  document.body.append(wrap);_modals.push({close,wrap});const f=$('footer .primary',wrap)||$('.modal-body input',wrap)||$('button',wrap);f&&f.focus();return close}
const ask=(title,text,yes='OK',cls='primary')=>new Promise(res=>{let r=false;modal({title,body:h('p',null,text),actions:[{label:'Cancel',cls:'ghost'},{label:yes,cls,fn:()=>{r=true}}],onclose:()=>res(r)})});
const askText=(title,val,yes='Save')=>new Promise(res=>{let r=null;const i=h('input',{class:'field',value:val,maxlength:'60','aria-label':title});let close;
  i.addEventListener('keydown',e=>{if(e.key==='Enter'){r=i.value.trim();close()}});close=modal({title,body:i,actions:[{label:'Cancel',cls:'ghost'},{label:yes,cls:'primary',fn:()=>{r=i.value.trim()}}],onclose:()=>res(r)});i.focus();i.select()});

/* ---- undo history of JSON snapshots ---- */
class History{constructor(get,set){this.get=get;this.set=set;this.reset()}
  reset(){this.stack=[JSON.stringify(this.get())];this.i=0}
  push(){const s=JSON.stringify(this.get());if(s===this.stack[this.i])return false;this.stack.length=this.i+1;this.stack.push(s);if(this.stack.length>120)this.stack.shift();this.i=this.stack.length-1;return true}
  go(d){const j=this.i+d;if(j<0||j>=this.stack.length)return false;this.i=j;this.set(JSON.parse(this.stack[j]));return true}
  undo(){return this.go(-1)}redo(){return this.go(1)}}

function download(name,text,type='application/json'){const a=h('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
const safeName=s=>(s||'project').replace(/[^\w-]+/g,'_').slice(0,50);

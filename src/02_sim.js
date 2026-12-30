/* ===== Circuit simulation: nets, nodal analysis with PWM averaging, live parts ===== */
const TICK=.01;
class CircuitSim{
  constructor(c,opts={}){this.c=c;this.quiet=opts.quiet;this.t=0;this.st={};this.V=new Float64Array(0);this.serial=[];this.serialN=0;this.plot={};this.radio={};this.warns=new Map();this.pinI={};this.wireI={};this.rebuild();
    for(const p of c.parts)if(P[p.type].mcu)this.boot(p)}
  boot(p){const s=this.st[p.id];s.pins={};s.vm=new VM(p.prog||newProgram(),new CircuitHost(this,p));s.trip={};s.pinHeat={};s.settled=false;
    for(const [pn,m] of scanPins(p.prog,P[p.type]))if(P[p.type].pinMap[pn])s.pins[pn]={m,v:0}}
  /* union-find over pins joined by wires or by the part itself */
  rebuild(){
    const par={},find=k=>{while(par[k]!==k)k=par[k]=par[par[k]];return k};this.parts={};
    for(const p of this.c.parts){this.parts[p.id]=p;for(const q of P[p.type].pins)par[p.id+'.'+q.n]=p.id+'.'+q.n;if(!this.st[p.id]){this.st[p.id]={};if(P[p.type].init)P[p.type].init(this.st[p.id],p);if(P[p.type].mcu&&this.t>0)this.boot(p)}}
    for(const id in this.st)if(!this.parts[id])delete this.st[id];
    const edges=[],wired=new Set();
    for(const p of this.c.parts)for(const L of P[p.type].links||[])for(let i=1;i<L.length;i++)edges.push([p.id+'.'+L[0],p.id+'.'+L[i],null]);
    for(const w of this.c.wires){const a=w.a.join('.'),b=w.b.join('.');if(par[a]===undefined||par[b]===undefined)continue;edges.push([a,b,w.id]);wired.add(a);wired.add(b)}
    for(const [a,b] of edges){const x=find(a),y=find(b);if(x!==y)par[x]=y}
    this.node={};const idx={};let n=0;this.netPins=[];
    for(const k in par){const r=find(k);if(idx[r]===undefined){idx[r]=n++;this.netPins.push([])}this.node[k]=idx[r];this.netPins[idx[r]].push(k)}
    this.nNets=n;this.V=new Float64Array(n);this.wiredNet=new Uint8Array(n);wired.forEach(k=>this.wiredNet[this.node[k]]=1);
    // spanning forest, used to work out how much current each wire carries
    const adj={};for(const e of edges){(adj[e[0]]=adj[e[0]]||[]).push([e[1],e[2],1]);(adj[e[1]]=adj[e[1]]||[]).push([e[0],e[2],-1])}
    const seen=new Set();this.tree=[];for(const k in adj){if(seen.has(k))continue;const q=[k];seen.add(k);const ord=[];while(q.length){const x=q.shift();for(const [y,w,d] of adj[x])if(!seen.has(y)){seen.add(y);ord.push([y,x,w,d]);q.push(y)}}for(let i=ord.length;i--;)this.tree.push(ord[i])}
    // nets held at a fixed voltage never carry a sound signal
    this.supply=new Set();for(const p of this.c.parts){const d=P[p.type];if(d.mcu||d.cat==='power')for(const q of d.pins)if(!q.io)this.supply.add(this.node[p.id+'.'+q.n])}
    this.prev=null}
  /* a note played on one net is also heard behind a resistor, knob, capacitor, transistor or amplifier */
  spreadTones(){const T=this.tones;for(let k=0;k<5;k++){let more=false;const give=(p,a,b2)=>{const x=this.nd(p,a),y=this.nd(p,b2);if(T[x]&&!T[y]&&y!==undefined&&!this.supply.has(y)){T[y]=T[x];more=true}};
      for(const p of this.c.parts)switch(p.type){case'res':give(p,'1','2');give(p,'2','1');break;case'capac':give(p,'+','−');give(p,'−','+');break;case'pot':give(p,'+','OUT');break;case'mosfet':give(p,'G','D');break;case'amp':if(this.st[p.id].pow)give(p,'IN','OUT')}if(!more)return}}
  nd(p,pin){return this.node[p.id+'.'+pin]}
  vp(p,pin){const n=this.nd(p,pin);return n===undefined?0:this.V[n]}
  wired(p,pin){const n=this.nd(p,pin);return n!==undefined&&!!this.wiredNet[n]}
  cur(p,tag){const e=this.byTag&&this.byTag[p.id+':'+tag];return e?e.i:0}
  warn(p,key,text,lvl='warn'){const k=p.id+key;let w=this.warns.get(k);if(!w){w={part:p.id,text,lvl,at:this.t};this.warns.set(k,w);this.onwarn&&this.onwarn(w)}w.seen=this.t}
  print(p,txt){this.serial.push({t:this.t,p:p.id,txt:String(txt)});this.serialN++;if(this.serial.length>400)this.serial.shift()}
  tick(dt=TICK){
    this.t+=dt;this.tones={};this.servos={};
    for(const p of this.c.parts){const d=P[p.type];if(d.mcu){const s=this.st[p.id];if(s.pow){if(s.settled)s.vm.run(dt*1000);s.settled=true}}}
    for(const p of this.c.parts)if(P[p.type].mcu){const s=this.st[p.id];if(!s.pow)continue;for(const pn in s.pins){const q=s.pins[pn];if(q.tone)this.tones[this.nd(p,pn)]=q.tone;if(q.servo!=null)this.servos[this.nd(p,pn)]=q.servo}}
    for(const _ in this.tones){this.spreadTones();break}
    this.solve(dt);
    for(const p of this.c.parts){const d=P[p.type];if(d.after)d.after(this,p,this.st[p.id],dt)}}
  build(dt){
    const els=[],self=this;let p,s;
    const mk=(k,a,b,tag,o)=>{const na=self.nd(p,a),nb=self.nd(p,b);if(na===undefined||nb===undefined)return;els.push(Object.assign({k,a:na,b:nb,pid:p.id,pa:a,pb:b,tag,x:0,y:0,z:1,i:0},o))};
    const E={R:(a,b,r,tag='r')=>mk(0,a,b,tag,{x:1/r}),V:(a,b,v,r,duty=1,tag='v')=>mk(1,a,b,tag,{x:1/r,y:v,z:duty}),D:(a,b,vf,rd,tag='d')=>mk(2,a,b,tag,{x:1/rd,y:vf}),M:(d,src,gate,ron,tag='m')=>mk(3,d,src,tag,{x:1/ron,y:self.nd(p,gate)}),I:(a,b,i,tag='i')=>mk(4,a,b,tag,{y:i}),C:(a,b,c,vc,tag='c')=>mk(1,a,b,tag,{x:c/dt,y:vc}),dt};
    for(p of this.c.parts){const d=P[p.type];if(d.el){s=this.st[p.id];d.el(E,p,s,this)}}
    return els}
  solve(dt){
    const els=this.build(dt),pv=this.prev;
    if(pv&&pv.length===els.length){let same=true;for(let i=0;i<els.length;i++){const a=els[i],b=pv[i];if(a.k!==b.k||a.x!==b.x||a.y!==b.y||a.z!==b.z||a.a!==b.a||a.b!==b.b){same=false;break}}if(same)return}
    // compact node numbering
    const map=new Map(),use=n=>{let i=map.get(n);if(i===undefined){i=map.size;map.set(n,i)}return i};
    for(const e of els){e.na=use(e.a);e.nb=use(e.b);if(e.k===3)e.ng=use(e.y);e.i=0;e.on=pv&&pv.length===els.length?pv[els.indexOf(e)]?.on||false:false}
    const n=map.size;let ref=-1;for(const p of this.c.parts){const d=P[p.type];if(d.mcu||d.ref){const m=map.get(this.nd(p,d.mcu?'GND':d.ref));if(m!==undefined&&(ref<0||d.mcu)){ref=m;if(d.mcu)break}}}
    const cuts=[...new Set(els.filter(e=>e.k===1&&e.z>0&&e.z<1).map(e=>Math.round(e.z*200)/200))].sort((a,b)=>a-b);let from=0;const avg=new Float64Array(n);
    for(const cut of [...cuts,1]){const w=cut-from;if(w<=0)continue;const v=this.nodal(els,n,ref,(from+cut)/2);for(let i=0;i<n;i++)avg[i]+=v[i]*w;for(const e of els)e.i+=e.ii*w;from=cut}
    this.V.fill(0);map.forEach((i,k)=>this.V[k]=avg[i]);this.prev=els;this.nodes=n;
    const pi=this.pinI={};this.byTag={};for(const e of els){this.byTag[e.pid+':'+e.tag]=e;const a=e.pid+'.'+e.pa,b=e.pid+'.'+e.pb;pi[a]=(pi[a]||0)+e.i;pi[b]=(pi[b]||0)-e.i}
    const sub=Object.assign({},pi);this.wireI={};for(const [c,par,w,d] of this.tree){const f=sub[c]||0;if(w)this.wireI[w]=f*d;sub[par]=(sub[par]||0)+f}}
  nodal(els,n,ref,phase){
    const N=n+1;if(!this.buf||this.buf.length<n*N)this.buf=new Float64Array(n*N);const A=this.buf,v=new Float64Array(n);
    for(let it=0;it<40;it++){
      A.fill(0,0,n*N);for(let i=0;i<n;i++)A[i*N+i]=1e-9;if(ref>=0)A[ref*N+ref]+=1;
      for(const e of els){let g=0,j=0;const {na:a,nb:b}=e; // j = current pushed into node a by the element's source
        if(e.k===0)g=e.x;else if(e.k===1){g=e.x;j=(phase<e.z?e.y:0)*g}else if(e.k===2){if(e.on){g=e.x;j=e.y*g}else g=1e-9}else if(e.k===3)g=e.on?e.x:1e-9;else j=-e.y;
        if(a===b)continue;A[a*N+a]+=g;A[b*N+b]+=g;A[a*N+b]-=g;A[b*N+a]-=g;A[a*N+n]+=j;A[b*N+n]-=j}
      for(let c=0;c<n;c++){let p=c,m=Math.abs(A[c*N+c]);for(let r=c+1;r<n;r++){const q=Math.abs(A[r*N+c]);if(q>m){m=q;p=r}}if(m<1e-14)continue;
        if(p!==c)for(let k=c;k<N;k++){const t=A[c*N+k];A[c*N+k]=A[p*N+k];A[p*N+k]=t}
        for(let r=c+1;r<n;r++){const f=A[r*N+c]/A[c*N+c];if(f)for(let k=c;k<N;k++)A[r*N+k]-=f*A[c*N+k]}}
      for(let r=n;r--;){let s=A[r*N+n];for(let k=r+1;k<n;k++)s-=A[r*N+k]*v[k];const d=A[r*N+r];v[r]=Math.abs(d)<1e-14?0:s/d}
      let worst=null,wv=0;
      for(const e of els){const u=v[e.na]-v[e.nb];let flip=0;
        if(e.k===2){if(e.on){const i=(u-e.y)*e.x;if(i<-1e-9)flip=-i*10}else if(u>e.y+1e-6)flip=u-e.y}else if(e.k===3){const on=v[e.ng]-v[e.nb]>2;if(on!==e.on)flip=5}
        if(flip){if(it<8)e.on=!e.on;worst=worst&&wv>flip?worst:e;wv=Math.max(wv,flip)}}
      if(!worst)break;if(it>=8)worst.on=!worst.on}
    for(const e of els){const u=v[e.na]-v[e.nb];e.ii=e.k===0?u*e.x:e.k===1?(u-(phase<e.z?e.y:0))*e.x:e.k===2?(e.on?(u-e.y)*e.x:0):e.k===3?(e.on?u*e.x:0):e.y}
    return v}
  /* which part of a given type has `pin` on the same net as this pin of the board */
  onNet(p,pn,type,pin){const n=this.nd(p,pn);if(n===undefined)return null;for(const q of this.c.parts)if((type===q.type||(Array.isArray(type)&&type.includes(q.type)))&&this.nd(q,pin)===n)return q;return null}
}

/* What a program running on a bench board can do */
class CircuitHost{
  constructor(sim,p){this.sim=sim;this.p=p;this.d=P[p.type]}
  get s(){return this.sim.st[this.p.id]}
  pin(pn,m){const s=this.s;if(!this.d.pinMap[pn])return{};let q=s.pins[pn];if(!q)q=s.pins[pn]={m,v:0};return q}
  write(pn,v){const q=this.pin(pn,'out');q.m='out';q.v=clamp(v,0,1);q.tone=0;q.servo=null}
  volts(pn){const sim=this.sim,q=this.s.pins[pn];if(!sim.wired(this.p,pn))return q&&q.m==='up'?this.d.logic:q&&q.m==='out'?q.v*this.d.logic:0;return sim.vp(this.p,pn)-sim.vp(this.p,'GND')}
  read(pn,mode){const q=this.pin(pn,mode);if(q.m!=='out')q.m=mode;return this.volts(pn)>this.d.logic*.5}
  analog(pn){const q=this.pin(pn,'in');if(q.m!=='out')q.m='in';return Math.round(clamp(this.volts(pn)/this.d.logic,0,1)*this.d.adc)}
  tone(pn,f){const q=this.pin(pn,'out');q.m='out';q.v=f?.5:0;q.tone=f;q.servo=null}
  servo(pn,a){const q=this.pin(pn,'out');q.m='out';q.v=0;q.tone=0;q.servo=clamp(a,0,180)}
  distance(tr,ec){this.pin(tr,'out').m='out';this.pin(ec,'in');const q=this.sim.onNet(this.p,tr,'sonar','TRIG');if(!q||this.sim.nd(q,'ECHO')!==this.sim.nd(this.p,ec)||!this.sim.st[q.id].pow)return 400;this.sim.st[q.id].ping=this.sim.t;return q.props.dist}
  oled(){const pd=this.d.pins,a=pd.find(x=>x.sda),b=pd.find(x=>x.scl);if(!a)return null;const q=this.sim.onNet(this.p,a.n,'oled','SDA');return q&&this.sim.nd(q,'SCL')===this.sim.nd(this.p,b.n)&&this.sim.st[q.id].pow?this.sim.st[q.id]:null}
  show(line,txt){const o=this.oled();if(o)o.lines[clamp(Math.round(line),1,4)-1]=String(txt).slice(0,18)}
  clear(){const o=this.oled();if(o)o.lines=['','','','']}
  pixel(pn,i,hue,br){this.pin(pn,'out').m='out';const q=this.sim.onNet(this.p,pn,'ring','DIN');if(!q||!this.sim.st[q.id].pow)return;const s=this.sim.st[q.id];const set=k=>s.px[k]=[((hue%360)+360)%360,clamp(br,0,100)];if(i===0)for(let k=0;k<12;k++)set(k);else if(i>=1&&i<=12)set(Math.round(i)-1)}
  /* finds a two-wire part on the board's SDA and SCL pins */
  bus(type){const pd=this.d.pins,a=pd.find(x=>x.sda),b2=pd.find(x=>x.scl),q=a&&this.sim.onNet(this.p,a.n,type,'SDA');return q&&this.sim.nd(q,'SCL')===this.sim.nd(this.p,b2.n)?q:null}
  accel(k){const q=this.bus('accel'),s=q&&this.sim.st[q.id];if(!s||!s.pow)return 0;const [x,y,z]=s.a;return Math.round(({x,y,z,pitch:Math.atan2(x,Math.hypot(y,z))/DEG,roll:Math.atan2(y,z)/DEG,shake:s.sh}[k]??0)*1e3)/1e3}
  digit(pn,v){const L=segPins(this.d,pn);if(L.length<7){this.sim.warn(this.p,'seg',`The digit block needs seven pins in a row, but ${this.d.name} does not have that many from ${pn}. Start at a lower pin, or use the 4-digit display.`);return}v=Math.round(v);const on=v<0?'':SEGC[v%10];L.forEach((q,i)=>this.write(q,on.includes(SEGS[i])?1:0))}
  number(ck,io,v){this.pin(ck,'out').m='out';this.pin(io,'out').m='out';const q=this.sim.onNet(this.p,ck,'seg4','CLK');if(q&&this.sim.nd(q,'DIO')===this.sim.nd(this.p,io)&&this.sim.st[q.id].pow)this.sim.st[q.id].txt=segText(v)}
  print(t){this.sim.print(this.p,t)}
  plot(name,v){const a=this.sim.plot[name]=this.sim.plot[name]||[];a.push([this.sim.t,v]);if(a.length>600)a.shift()}
  send(ch,v){if(!this.d.radio){this.sim.warn(this.p,'radio',this.d.name+' has no radio. Use a Nova-32 to send messages.');return}this.sim.radio[ch]=v;this.s.tx=this.sim.t}
  recv(ch){if(!this.d.radio){this.sim.warn(this.p,'radio',this.d.name+' has no radio. Use a Nova-32 to receive messages.');return 0}return this.sim.radio[ch]??0}
}

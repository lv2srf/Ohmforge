/* ===== Bench canvas: drawing, wiring, drag and drop ===== */
const WCOL={red:'#ff5147',black:'#59646e',yellow:'#ffd23f',green:'#3ddc84',blue:'#4aa8ff',orange:'#ff9a3d',purple:'#b184ff',white:'#e9f0f4'};
const SIGCOL=['yellow','green','blue','orange','purple','white'];
class Bench{
  constructor(scr){this.scr=scr;this.cv=h('canvas',{class:'bench-canvas',tabindex:'0','aria-label':'Circuit bench. Drag parts here and drag between pins to connect them.'});this.g=this.cv.getContext('2d',{alpha:false});
    this.cam={x:0,y:0,z:1};this.sel=new Set();this.selW=null;this.hover=null;this.sprites=new Map();this.dirty=true;this.ptrs=new Map();this.dash=0;this.bind()}
  get c(){return this.scr.circuit}get sim(){return this.scr.sim}
  resize(){const r=this.cv.parentElement.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,Quality.level>1?2:1.25);const w=Math.max(50,Math.round(r.width)),hh=Math.max(50,Math.round(r.height));if(this.W!==w||this.H!==hh||this.dpr!==d){this.W=w;this.H=hh;this.dpr=d;this.cv.width=w*d;this.cv.height=hh*d;this.cv.style.width=w+'px';this.cv.style.height=hh+'px';this.bg=null;this.dirty=true}}
  toW(sx,sy){return[(sx-this.W/2)/this.cam.z+this.cam.x,(sy-this.H/2)/this.cam.z+this.cam.y]}
  toS(x,y){return[(x-this.cam.x)*this.cam.z+this.W/2,(y-this.cam.y)*this.cam.z+this.H/2]}
  toPage(x,y){const r=this.cv.getBoundingClientRect(),s=this.toS(x,y);return[s[0]+r.left,s[1]+r.top]}
  ev(e){const r=this.cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
  size(c){const d=P[c.type];return c.rot%2?[d.h,d.w]:[d.w,d.h]}
  fit(){this.resize();this.aim(this.c.parts)}
  /* looks at a list of parts. low keeps room for the lesson guide */
  aim(ps,low=0){if(!ps.length){this.cam={x:0,y:0,z:1.15};this.dirty=true;return}let a=1e9,b2=1e9,c=-1e9,d=-1e9;for(const p of ps){const [w,hh]=this.size(p);a=Math.min(a,p.x-w/2);c=Math.max(c,p.x+w/2);b2=Math.min(b2,p.y-hh/2);d=Math.max(d,p.y+hh/2)}this.cam={x:(a+c)/2,y:(b2+d)/2,z:clamp(Math.min((this.W-90)/(c-a+40),(this.H-110-low)/(d-b2+40)),.3,1.8)};this.cam.y+=low/2/this.cam.z;this.dirty=true}
  zoom(f,sx=this.W/2,sy=this.H/2){const [x,y]=this.toW(sx,sy);this.cam.z=clamp(this.cam.z*f,.25,3.5);const [x2,y2]=this.toW(sx,sy);this.cam.x+=x-x2;this.cam.y+=y-y2;this.dirty=true}
  partAt(x,y){for(let i=this.c.parts.length;i--;){const c=this.c.parts[i],[w,hh]=this.size(c);if(Math.abs(x-c.x)<=w/2+2&&Math.abs(y-c.y)<=hh/2+2)return c}return null}
  pinAt(x,y,touch){const R=(touch?20:11)/Math.min(this.cam.z,1.4);let best=null,bd=R;for(let i=this.c.parts.length;i--;){const c=this.c.parts[i];for(const p of P[c.type].pins){if(p.hid)continue;const [px,py]=pinPos(c,p),d=Math.hypot(px-x,py-y);if(d<bd){bd=d;best=[c.id,p.n]}}}return best}
  byId(id){return this.c.parts.find(p=>p.id===id)}
  wirePts(w){const a=this.byId(w.a[0]),c=this.byId(w.b[0]);if(!a||!c)return null;const [x0,y0]=pinPos(a,w.a[1]),[x3,y3]=pinPos(c,w.b[1]);return this.curve(x0,y0,pinDir(a,w.a[1]),x3,y3,pinDir(c,w.b[1]),a,c)}
  curve(x0,y0,d0,x3,y3,d3,A,B){const D=Math.hypot(x3-x0,y3-y0),L=clamp(D*.42,18,130);
    // a pin that faces away from its target bends round the part, so the wire never doubles back on itself
    const c=(x,y,d,ox,oy,o)=>{const k=d[0]*(ox-x)+d[1]*(oy-y);if(k>=-.25*D||D<30)return[x+d[0]*L,y+d[1]*L];const px=-d[1],py=d[0],off=o?px*(x-o.x)+py*(y-o.y):0,s=(Math.abs(off)>2?off:px*(ox-x)+py*(oy-y))<0?-1:1,m=clamp(D*.3,24,56);return[x+d[0]*m+px*s*m*1.3,y+d[1]*m+py*s*m*1.3]};
    return[x0,y0,...c(x0,y0,d0,x3,y3,A),...c(x3,y3,d3,x0,y0,B),x3,y3]}
  bez(p,t){const u=1-t,a=u*u*u,b2=3*u*u*t,c=3*u*t*t,d=t*t*t;return[a*p[0]+b2*p[2]+c*p[4]+d*p[6],a*p[1]+b2*p[3]+c*p[5]+d*p[7]]}
  wireAt(x,y){let best=null,bd=8/this.cam.z;for(const w of this.c.wires){const p=this.wirePts(w);if(!p)continue;let o=this.bez(p,0);for(let i=1;i<=20;i++){const q=this.bez(p,i/20),dx=q[0]-o[0],dy=q[1]-o[1],t=clamp(((x-o[0])*dx+(y-o[1])*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(o[0]+dx*t-x,o[1]+dy*t-y);if(d<bd){bd=d;best=w}o=q}}return best}
  /* --- edits --- */
  addPart(type,x,y,props){const c=newPart(type,Math.round(x/10)*10,Math.round(y/10)*10,props);this.c.parts.push(c);this.select(c.id);this.scr.changed();Sfx.drop();return c}
  wireColor(a,b2){for(const e of [a,b2]){const c=this.byId(e[0]),n=e[1];if(/^(GND|−|G$|VSS|K$)/.test(n))return'black'}for(const e of [a,b2]){const n=e[1];if(/^(5V|3V3|VIN|VCC|VM|V\+|\+|VBUS|VSYS|VDD)/.test(n))return'red'}return SIGCOL[this.c.wires.length%SIGCOL.length]}
  connect(a,b2){if(a[0]===b2[0]&&a[1]===b2[1])return null;if(this.c.wires.some(w=>(w.a.join()===a.join()&&w.b.join()===b2.join())||(w.b.join()===a.join()&&w.a.join()===b2.join()))){toast('Those pins are already connected.');return null}const w={id:uid('w'),a,b:b2,color:this.wireColor(a,b2)};this.c.wires.push(w);this.scr.changed();Sfx.wire();return w}
  remove(){if(!this.sel.size&&!this.selW)return false;if(this.selW)this.c.wires=this.c.wires.filter(w=>w.id!==this.selW);if(this.sel.size){this.c.parts=this.c.parts.filter(p=>!this.sel.has(p.id));this.c.wires=this.c.wires.filter(w=>!this.sel.has(w.a[0])&&!this.sel.has(w.b[0]))}this.sel.clear();this.selW=null;this.scr.changed();this.scr.selChanged();Sfx.del();return true}
  rotate(){if(!this.sel.size)return;for(const id of this.sel){const c=this.byId(id);if(c)c.rot=(c.rot+1)%4}this.scr.changed();Sfx.pick()}
  duplicate(){if(!this.sel.size)return;const map={},add=[];for(const id of this.sel){const c=this.byId(id);if(!c)continue;const n=clone(c);n.id=uid('p');n.x+=40;n.y+=40;map[id]=n.id;add.push(n)}const ws=this.c.wires.filter(w=>map[w.a[0]]&&map[w.b[0]]).map(w=>({id:uid('w'),a:[map[w.a[0]],w.a[1]],b:[map[w.b[0]],w.b[1]],color:w.color}));this.c.parts.push(...add);this.c.wires.push(...ws);this.sel=new Set(add.map(x=>x.id));this.scr.changed();this.scr.selChanged();Sfx.drop()}
  select(id,add){if(!add)this.sel.clear();if(id)this.sel.add(id);this.selW=null;this.dirty=true;this.scr.selChanged()}
  /* --- input --- */
  bind(){const cv=this.cv;
    cv.addEventListener('pointerdown',e=>this.down(e));cv.addEventListener('pointermove',e=>this.move(e));cv.addEventListener('pointerup',e=>this.up(e));cv.addEventListener('pointercancel',e=>this.up(e,true));
    cv.addEventListener('wheel',e=>{e.preventDefault();const [x,y]=this.ev(e);this.zoom(Math.exp(-clamp(e.deltaY,-120,120)*.0016),x,y)},{passive:false});cv.addEventListener('contextmenu',e=>e.preventDefault());cv.addEventListener('pointerleave',()=>{if(this.hover){this.hover=null;this.dirty=true}})}
  down(e){Sfx.init();this.cv.focus({preventScroll:true});const [sx,sy]=this.ev(e),[x,y]=this.toW(sx,sy);this.ptrs.set(e.pointerId,[sx,sy]);try{this.cv.setPointerCapture(e.pointerId)}catch(_){}
    if(this.ptrs.size===2){this.endPress();this.act={k:'pinch',d:this.pd()};return}
    const touch=e.pointerType==='touch';if(e.button===1||e.button===2){this.act={k:'pan',sx,sy,cx:this.cam.x,cy:this.cam.y};return}
    const pn=this.pinAt(x,y,touch);
    if(this.act&&this.act.k==='wire'&&this.act.sticky){if(pn){const a=this.act.from;this.act=null;if(pn.join()!==a.join())this.connect(a,pn)}else this.act=null;this.dirty=true;return}
    if(pn){this.act={k:'wire',from:pn,x,y,sx,sy};this.dirty=true;return}
    const c=this.partAt(x,y);
    if(c){const d=P[c.type];if(this.sim){if(d.press){const s=this.sim.st[c.id],[lx,ly]=this.local(c,x,y);d.press(s,true,c,lx,ly,this.sim);this.act={k:'press',c};this.select(c.id);Sfx.click();return}if(d.knob&&Math.hypot(x-c.x,y-c.y)<26){this.act={k:'knob',c,y:sy,x:sx,v:c.props[d.knob]};this.select(c.id);return}if(d.turn&&Math.hypot(...this.local(c,x,y+0).map((q,i)=>q+(i?19:0)))<26){this.act={k:'turn',c,y:sy,x:sx,v:c.props[d.turn]};this.select(c.id);return}if(d.stick&&Math.hypot(x-c.x,y-c.y)<40){this.act={k:'stick',c,x:sx,y:sy};this.select(c.id);return}}
      if(!this.sel.has(c.id))this.select(c.id,e.shiftKey);else if(e.shiftKey){this.sel.delete(c.id);this.scr.selChanged()}
      this.act={k:'drag',x,y,org:[...this.sel].map(id=>{const p=this.byId(id);return[p,p.x,p.y]}),moved:false};this.dirty=true;return}
    const w=this.wireAt(x,y);if(w){this.sel.clear();this.selW=w.id;this.scr.selChanged();this.dirty=true;this.act=null;return}
    if(e.shiftKey){this.act={k:'box',x,y,x2:x,y2:y};return}
    this.act={k:'pan',sx,sy,cx:this.cam.x,cy:this.cam.y,tap:true}}
  pd(){const p=[...this.ptrs.values()];return[Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]),(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2]}
  move(e){const [sx,sy]=this.ev(e),[x,y]=this.toW(sx,sy);if(this.ptrs.has(e.pointerId))this.ptrs.set(e.pointerId,[sx,sy]);const a=this.act;
    if(!a||(a.k==='wire'&&a.sticky)){const hp=this.pinAt(x,y),hc=hp?this.byId(hp[0]):this.partAt(x,y);const key=(hp||[]).join('.')+(hc?hc.id:'');if(key!==this.hk){this.hk=key;this.hover={pin:hp,c:hc};this.dirty=true;this.cv.style.cursor=hp?'crosshair':hc?(this.sim&&(P[hc.type].press||P[hc.type].knob||P[hc.type].stick||P[hc.type].turn)?'pointer':'grab'):'default'}if(a){a.x=x;a.y=y;this.dirty=true}return}
    this.dirty=true;
    if(a.k==='pinch'){if(this.ptrs.size<2)return;const n=this.pd();this.zoom(n[0]/(a.d[0]||1),n[1],n[2]);this.cam.x-=(n[1]-a.d[1])/this.cam.z;this.cam.y-=(n[2]-a.d[2])/this.cam.z;a.d=n}
    else if(a.k==='pan'){if(Math.hypot(sx-a.sx,sy-a.sy)>4)a.tap=false;this.cam.x=a.cx-(sx-a.sx)/this.cam.z;this.cam.y=a.cy-(sy-a.sy)/this.cam.z}
    else if(a.k==='wire'){a.x=x;a.y=y;const p=this.pinAt(x,y,true);a.to=p&&p.join()!==a.from.join()?p:null}
    else if(a.k==='drag'){const dx=Math.round((x-a.x)/10)*10,dy=Math.round((y-a.y)/10)*10;if(dx||dy)a.moved=true;for(const [p,ox,oy] of a.org){p.x=ox+dx;p.y=oy+dy}}
    else if(a.k==='box'){a.x2=x;a.y2=y}
    else if(a.k==='knob'){const k=P[a.c.type].knob;a.c.props[k]=clamp(Math.round(a.v+(a.y-sy)*.6+(sx-a.x)*.6),0,100);this.scr.propTouched()}
    else if(a.k==='stick'){if(!a.moved&&Math.hypot(sx-a.x,sy-a.y)<4)return;a.moved=true;const q=P[a.c.type].stick,[lx,ly]=this.local(a.c,x,y);a.c.props[q.x]=clamp(Math.round(q.mid+(lx-q.cx)*q.k),q.lo,q.hi);a.c.props[q.y]=clamp(Math.round(q.mid-(q.flip?-1:1)*(ly-(q.cy||0))*q.k),q.lo,q.hi);this.scr.propTouched()}
    else if(a.k==='turn'){const v=Math.round((a.y-sy)*.12+(sx-a.x)*.12);if(v)a.moved=true;a.c.props[P[a.c.type].turn]=clamp(a.v+v,-40,40);this.scr.propTouched()}}
  /* a point on the bench, seen from a part */
  local(c,x,y){const t=-(c.rot||0)*Math.PI/2,wx=x-c.x,wy=y-c.y;return[wx*Math.cos(t)-wy*Math.sin(t),wx*Math.sin(t)+wy*Math.cos(t)]}
  endPress(){const a=this.act;if(a&&a.k==='press'){const s=this.sim&&this.sim.st[a.c.id];if(s)P[a.c.type].press(s,false,a.c)}if(a&&a.k==='stick'){const q=P[a.c.type].stick,s=this.sim&&this.sim.st[a.c.id];if(q.tap&&!a.moved&&s)s.tap=.25;a.c.props[q.x]=a.c.props[q.y]=q.mid;this.scr.propTouched()}if(a&&a.k==='turn'&&!a.moved){const s=this.sim&&this.sim.st[a.c.id];if(s)s.tap=.25}}
  up(e,cancel){this.ptrs.delete(e.pointerId);const a=this.act,[sx,sy]=this.ev(e);this.dirty=true;if(!a)return;
    if(a.k==='pinch'){if(!this.ptrs.size)this.act=null;return}
    this.endPress();
    if(a.k==='wire'){if(!cancel&&a.to){this.act=null;this.connect(a.from,a.to);return}if(!cancel&&Math.hypot(sx-a.sx,sy-a.sy)<6){a.sticky=true;return}}
    else if(a.k==='drag'){if(a.moved){this.scr.changed(true);Sfx.drop()}}
    else if(a.k==='box'){const x0=Math.min(a.x,a.x2),x1=Math.max(a.x,a.x2),y0=Math.min(a.y,a.y2),y1=Math.max(a.y,a.y2);this.sel=new Set(this.c.parts.filter(p=>p.x>x0&&p.x<x1&&p.y>y0&&p.y<y1).map(p=>p.id));this.scr.selChanged()}
    else if(a.k==='pan'&&a.tap){this.select(null)}
    else if(['knob','stick','press','turn'].includes(a.k))this.scr.propTouched(true);
    this.act=null}
  /* --- drawing --- */
  sprite(c){const d=P[c.type],k=c.type+(d.spr?'|'+d.spr(c):'');let s=this.sprites.get(k);if(!s){const q=Quality.level>1?3:2,pad=8;s=document.createElement('canvas');s.width=(d.w+pad*2)*q;s.height=(d.h+pad*2)*q;const g=s.getContext('2d');g.scale(q,q);g.translate(d.w/2+pad,d.h/2+pad);d.draw.call(d,g,c);s.pad=pad;this.sprites.set(k,s);if(this.sprites.size>150)this.sprites.delete(this.sprites.keys().next().value)}return s}
  background(){const c=document.createElement('canvas');c.width=this.W*this.dpr;c.height=this.H*this.dpr;const g=c.getContext('2d');g.scale(this.dpr,this.dpr);const q=g.createRadialGradient(this.W/2,this.H*.4,40,this.W/2,this.H/2,Math.max(this.W,this.H)*.75);q.addColorStop(0,'#17212b');q.addColorStop(1,'#0b1016');g.fillStyle=q;g.fillRect(0,0,this.W,this.H);this.bg=c}
  render(t,dt){this.resize();const sim=this.sim;if(!sim&&!this.dirty&&!this.guide)return;this.dirty=false;const g=this.g,z=this.cam.z;if(!this.bg)this.background();g.setTransform(1,0,0,1,0,0);g.drawImage(this.bg,0,0);g.setTransform(this.dpr,0,0,this.dpr,0,0);
    // mat grid
    const st=z<.55?100:20,[wx,wy]=this.toW(0,0);g.lineWidth=1;for(const [s,a] of [[st,.05],[100,.09]]){g.strokeStyle=`rgba(140,200,220,${a})`;g.beginPath();for(let x=Math.floor(wx/s)*s;;x+=s){const q=Math.round((x-this.cam.x)*z+this.W/2)+.5;if(q>this.W)break;g.moveTo(q,0);g.lineTo(q,this.H)}for(let y=Math.floor(wy/s)*s;;y+=s){const q=Math.round((y-this.cam.y)*z+this.H/2)+.5;if(q>this.H)break;g.moveTo(0,q);g.lineTo(this.W,q)}g.stroke()}
    g.translate(this.W/2,this.H/2);g.scale(z,z);g.translate(-this.cam.x,-this.cam.y);
    const x0=wx-120,y0=wy-120,x1=wx+this.W/z+120,y1=wy+this.H/z+120;
    for(const c of this.c.parts){if(c.x<x0-100||c.x>x1+100||c.y<y0||c.y>y1)continue;const d=P[c.type],s=this.sprite(c),[w,hh]=this.size(c);
      if(c.type!=='label'){g.fillStyle='rgba(0,0,0,.33)';rr(g,c.x-w/2+5,c.y-hh/2+8,w,hh,8);g.fill()}
      g.save();g.translate(c.x,c.y);g.rotate((c.rot||0)*Math.PI/2);g.drawImage(s,-d.w/2-s.pad,-d.h/2-s.pad,d.w+s.pad*2,d.h+s.pad*2);if(d.dyn)d.dyn(g,c,sim&&sim.st[c.id],sim,t);g.restore();
      if(this.sel.has(c.id)){g.strokeStyle='#5ce1c6';g.lineWidth=1.6/z;g.setLineDash([6/z,4/z]);rr(g,c.x-w/2-7,c.y-hh/2-7,w+14,hh+14,6);g.stroke();g.setLineDash([])}
      const cap=c.props.label||(d.cap&&z>.6?d.cap(c):'');if(cap)txt(g,cap,c.x,c.y+hh/2+(c.type==='res'?8:12)+(c.props.label?2:0),8.5,'#9db4c2')}
    this.dash=(this.dash+dt*30)%1000;
    for(const w of this.c.wires)this.drawWire(g,w,sim,z);
    // pins
    const wa=this.act&&this.act.k==='wire'?this.act:null;
    for(const c of this.c.parts){const hot=wa||(this.hover&&this.hover.c===c)||this.sel.has(c.id);for(const p of P[c.type].pins){if(p.hid)continue;const [x,y]=pinPos(c,p);if(x<x0||x>x1||y<y0||y>y1)continue;circ(g,x,y,3.6);g.fillStyle='#e5bd57';g.fill();circ(g,x,y,1.7);g.fillStyle='#151a1f';g.fill();if(hot&&wa){circ(g,x,y,6.5);g.strokeStyle='rgba(92,225,198,.55)';g.lineWidth=1.2;g.stroke()}}}
    if(wa){const c=this.byId(wa.from[0]);if(c){const [x,y]=pinPos(c,wa.from[1]);let ex=wa.x,ey=wa.y,ed=[0,0];if(wa.to){const q=this.byId(wa.to[0]);[ex,ey]=pinPos(q,wa.to[1]);ed=pinDir(q,wa.to[1])}const p=this.curve(x,y,pinDir(c,wa.from[1]),ex,ey,ed);g.lineCap='round';g.strokeStyle='#5ce1c6';g.lineWidth=3;g.beginPath();g.moveTo(p[0],p[1]);g.bezierCurveTo(...p.slice(2));g.stroke();if(wa.to){circ(g,ex,ey,9);g.lineWidth=2;g.stroke();this.pinTag(g,wa.to,z)}this.pinTag(g,wa.from,z)}else this.act=null}
    else if(this.hover&&this.hover.pin)this.pinTag(g,this.hover.pin,z);
    if(this.act&&this.act.k==='box'){const a=this.act;g.strokeStyle='#5ce1c6';g.fillStyle='rgba(92,225,198,.1)';g.lineWidth=1/z;g.fillRect(a.x,a.y,a.x2-a.x,a.y2-a.y);g.strokeRect(a.x,a.y,a.x2-a.x,a.y2-a.y)}
    if(this.mark&&t<this.mark.until){const c=this.byId(this.mark.id);if(c){const [w,hh]=this.size(c),k=(Math.sin(t*8)+1)/2;g.strokeStyle=`rgba(255,179,71,${.4+k*.6})`;g.lineWidth=3/z;rr(g,c.x-w/2-10,c.y-hh/2-10,w+20,hh+20,8);g.stroke();this.dirty=true}}}
  pinTag(g,pn,z){const c=this.byId(pn[0]);if(!c)return;const [x,y]=pinPos(c,pn[1]),[dx,dy]=pinDir(c,pn[1]),s=this.sim;let t=pn[1].replace(/^GND\d$/,'GND').replace(/^([+−])\d+$/,'$1');if(s){t+='  '+fmt(s.vp(c,pn[1]),2)+' V';const i=Math.abs(s.pinI[pn.join('.')]||0);if(i>.0001)t+='  '+fmtA(i)}const f=Math.max(1,1/z);g.save();g.translate(x+dx*20*f,y+(dy||-1)*18*f);g.scale(f,f);g.font='700 12px Ubuntu,"Segoe UI",sans-serif';const w=g.measureText(t).width+14;rr(g,-w/2,-10,w,20,4);g.fillStyle='#e9fbf6';g.fill();txt(g,t,0,1,12,'#0b1a1a','center','700');g.restore()}
  drawWire(g,w,sim,z){const p=this.wirePts(w);if(!p)return;const c=WCOL[w.color]||w.color,path=()=>{g.beginPath();g.moveTo(p[0],p[1]);g.bezierCurveTo(p[2],p[3],p[4],p[5],p[6],p[7])};g.lineCap='round';
    g.save();g.translate(2,4);path();g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=5;g.stroke();g.restore();if(this.selW===w.id){path();g.strokeStyle='rgba(92,225,198,.55)';g.lineWidth=11;g.stroke()}
    path();g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=5.6;g.stroke();g.strokeStyle=c;g.lineWidth=4;g.stroke();g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=1.1;g.stroke();
    if(sim&&Settings.motion){const i=sim.wireI[w.id]||0,a=Math.abs(i);if(a>.0004){path();g.setLineDash([.1,15]);const sp=clamp(Math.log10(a*4000)*.7,.3,2.600);w._o=((w._o||0)-Math.sign(i)*sp*1.1)%15.1;g.lineDashOffset=w._o;g.strokeStyle='#fffbe0';g.lineWidth=3.2;g.stroke();g.setLineDash([]);g.lineDashOffset=0}}}
}
/* ===== Circuit doctor: static wiring checks ===== */
function diagnose(c){const out=[],sim=new CircuitSim(c,{quiet:true}),add=(p,t,l='warn')=>out.push({part:p.id,text:t,lvl:l}),wired=(p,n)=>sim.wired(p,n);
  if(!c.parts.length)return[{text:'The bench is empty. Drag a part from the left to begin.',lvl:'info'}];
  const same=(p,a,q,b2)=>sim.nd(p,a)===sim.nd(q,b2);
  for(const p of c.parts){const d=P[p.type],nm=d.name;
    if(d.pinMap.VCC&&d.pinMap.GND){if(!wired(p,'VCC')||!wired(p,'GND'))add(p,`${nm} has no power. Connect VCC and GND.`)}
    if(p.type==='servo'&&(!wired(p,'V+')||!wired(p,'GND')||!wired(p,'SIG')))add(p,'Servo needs all three wires: V+, GND and SIG.');
    if(p.type==='ring'&&(!wired(p,'5V')||!wired(p,'GND')||!wired(p,'DIN')))add(p,'Light ring needs 5V, GND and DIN.');
    const lone=(L,t)=>{const m=L.filter(n=>!wired(p,n));if(m.length)add(p,`${nm} is not finished. Connect ${m.join(' and ')}${t}.`)};
    if(p.type==='amp')lone(['IN','OUT'],', the signal going in and coming out');if(p.type==='beeper')lone(['SIG'],' to a board pin');if(p.type==='seg4')lone(['CLK','DIO'],' to two board pins');if(p.type==='accel')lone(['SDA','SCL'],' to the board pins with the same names');if(p.type==='seg7'&&!wired(p,'GND'))add(p,`${nm} needs its GND pin connected.`);
    {const m=kitMissing(sim,p);if(m.length)add(p,`${nm} is not finished. Connect ${m.length>1?m.slice(0,-1).join(', ')+' and ':''}${m[m.length-1]}.`)}
    if(p.type==='k_lcd'&&wired(p,'RW')&&!sim.netPins[sim.nd(p,'RW')].some(k=>/\.(GND\d?|G|−\w*|VSS)$/.test(k)))add(p,'RW of the LCD1602 must go to GND, because the program only writes to it.');
    if(p.type==='speaker'&&['+','−'].some(n=>sim.netPins[sim.nd(p,n)].some(k=>{const [i,q]=k.split('.'),e=P[sim.parts[i].type];return e.mcu&&e.pinMap[q].io})))add(p,'A board pin is too weak for a loudspeaker. Put an amplifier between them.');
    if(['bat9','bat5'].includes(p.type)&&same(p,'+',p,'−'))add(p,`${nm} plus and minus are joined. That is a short circuit.`,'bad');
    if(d.mcu&&same(p,d.v5,p,'GND'))add(p,`${nm} ${d.v5} and GND are joined. That is a short circuit.`,'bad');
    if(['led','res','motor','fan','pump','buzzer','speaker','ldr','diode','button'].includes(p.type)){const a=d.pins[0].n,k=d.pins[1].n;if(!wired(p,a)||!wired(p,k))add(p,`${nm} has a loose leg. Both ends must be wired.`);else if(same(p,a,p,k))add(p,`${nm} has both legs on the same wire, so nothing flows through it.`)}
    if(p.type==='led'&&wired(p,'A')&&wired(p,'K')){const hasR=[['A'],['K']].some(([q])=>sim.netPins[sim.nd(p,q)].some(k=>{const o=sim.parts[k.split('.')[0]];return o.type==='res'||o.type==='pot'||o.type==='ldr'}));if(!hasR)add(p,'This LED has no resistor next to it. It may burn out.');
      const kn=sim.netPins[sim.nd(p,'K')],an=sim.netPins[sim.nd(p,'A')];const src=k=>{const e=P[sim.parts[k.split('.')[0]].type];return e.mcu||['bat9','bat5','k_psu'].includes(e.id)};if(kn.some(k=>/\.(5V|3V3|VBUS|\+[LR\d]*)$/.test(k)&&src(k))||an.some(k=>/\.(GND\d?|−[LR\d]*)$/.test(k)&&src(k)))add(p,'This LED looks backwards. A goes toward plus and K goes toward minus.')}
    if(d.mcu){let lcdSet=false;const host=new CircuitHost(sim,p),pins=scanPins(p.prog,d);if(!countBlocks(p.prog))add(p,`${nm} has no program yet. Open Code to give it one.`,'info');for(const [pn] of pins)if(d.pinMap[pn]&&!wired(p,pn)&&pn!==d.led)add(p,`The program uses pin ${pn}, but nothing is wired to it.`);else if(!d.pinMap[pn])add(p,`The program uses pin ${pn}, which ${nm} does not have.`,'bad');
      if(!p.props.usb&&!wired(p,d.v5)&&!(d.vin&&wired(p,d.vin)))add(p,`${nm} has no power. Turn on USB power or wire ${d.vin||d.v5} and GND.`);if(d.flash)for(const t of realNotes(p.prog,d))add(p,t,'info');
      walkBlocks(p.prog,n=>{const a=n.a,pw=(x)=>d.pinMap[x]&&!d.pinMap[x].pwm;if((n.t==='pwm'||n.t==='servo')&&pw(a.p))add(p,`Pin ${a.p} cannot do PWM. Pick one marked with ~.`);if(['aread','apct','temp','ntc'].includes(n.t)&&d.pinMap[a.p]&&!d.pinMap[a.p].ana)add(p,`Pin ${a.p} cannot read analog voltages.`);
        if(n.t==='dist'){const q=sim.nearNet(p,a.t,'sonar','TRIG');if(!q||!sim.near(p,a.e,q,'ECHO'))add(p,`The distance block expects TRIG on ${a.t} and ECHO on ${a.e}.`)}
        if(n.t==='digit'){const L=segPins(d,a.p),q=c.parts.filter(x=>x.type==='seg7').find(x=>L.some((pn,i)=>sim.nd(p,pn)===sim.nd(x,SEGS[i])));if(L.length<7)add(p,`The digit block needs seven pins in a row, but there are not enough from ${a.p}.`,'bad');else{const i=q?L.findIndex((pn,j)=>sim.nd(p,pn)!==sim.nd(q,SEGS[j])):0;if(i>=0)add(p,`The digit block expects segment ${SEGS[i]} on ${L[i]}. Wire A to G to ${L[0]} to ${L[6]} in order.`)}}
        if(n.t==='number'){const q=sim.onNet(p,a.c,'seg4','CLK');if(!q||sim.nd(q,'DIO')!==sim.nd(p,a.d))add(p,`The 4-digit display block expects CLK on ${a.c} and DIO on ${a.d}.`)}
        const two=(t,w)=>{const s1=d.pins.find(x=>x.sda),s2=d.pins.find(x=>x.scl);if(!host.bus(t)&&!sim.warns.size)add(p,`${w} needs a part with SDA on ${s1.n} and SCL on ${s2.n}.`)},one=(t,w,pn=a.p)=>{if(!sim.nearNet(p,pn,t,'S'))add(p,`${w} expects the S pin of the ${P[t].name} on ${pn}.`)};
        if(n.t==='accel'||n.t==='gyro')two(MPU,'The motion sensor block');if(n.t==='show'||n.t==='cls')two('oled','The screen block');if(n.t==='clock'||n.t==='clockset')two('k_rtc','The clock block');
        if(n.t==='dht')one('k_dht','The DHT11 block');if(n.t==='ds18')one('k_ds18','The DS18B20 block');if(n.t==='ircode')one('k_irrx','The IR code block');if(n.t==='irsend')one('k_irtx','The send IR code block');
        if(n.t==='encoder'){const q=sim.onNet(p,a.c,'k_enc','CLK');if(!q||sim.nd(q,'DT')!==sim.nd(p,a.d))add(p,`The encoder block expects CLK on ${a.c} and DT on ${a.d}.`)}
        if(n.t==='keypad'||n.t==='keyis'){const L=downPins(d,a.p);if(L.length<8)add(p,`A keypad needs eight pins counting down from ${a.p}, and there are not enough. Pick a higher one.`,'bad');else if(!host.padOf(a.p))add(p,`The keypad block expects R1 to R4 on ${L.slice(0,4).join(', ')} and C1 to C4 on ${L.slice(4).join(', ')}.`)}
        if((n.t==='lcd'||n.t==='lcdcls')&&!lcdSet){let L=null;walkBlocks(p.prog,m=>{if(m.t==='lcdpins')L=['r','e','a','b','c','d'].map(k=>m.a[k])});L=L||[7,8,9,10,11,12].map(k=>(d.pins.find(q=>q.real===k)||{}).n);lcdSet=true;const q=c.parts.find(x=>x.type==='k_lcd'),bad=q&&['RS','E','D4','D5','D6','D7'].findIndex((x,i)=>sim.nd(q,x)!==sim.nd(p,L[i]));if(!q)add(p,'The LCD1602 blocks need an LCD1602 display on the bench.');else if(bad>=0)add(p,`The program expects ${['RS','E','D4','D5','D6','D7'][bad]} of the LCD1602 on ${L[bad]}. The LCD1602 pins block can change that.`)}})}}
  // boards that talk to externally powered parts need a shared ground
  const gnd=c.parts.find(p=>P[p.type].mcu);if(gnd)for(const p of c.parts)if(['driver','mosfet','amp','k_psu'].includes(p.type)){const q=p.type==='mosfet'?'S':p.type==='k_psu'?'−L':'GND';if(wired(p,q)&&sim.nd(p,q)!==sim.nd(gnd,'GND'))add(p,`${P[p.type].name} and the board do not share a ground. Join their GND pins.`)}
  for(const w of sim.warns.values())if(sim.parts[w.part])add(sim.parts[w.part],w.text);
  const seen=new Set();return out.filter(o=>!seen.has(o.part+o.text)&&seen.add(o.part+o.text))}

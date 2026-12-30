/* ===== Robot physics, sensors and robot program host =====
   The robot is one rigid body whose limbs are moved by servos. Wheels, tracks and feet push on the
   ground through spring contacts with real friction, so walking and driving come from the contacts. */
const GRAV=25,CM=10; // 1 unit = 10 cm
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qmat=(q,p)=>{const [x,y,z,w]=q;return[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,p[0],p[1],p[2],1]};
const inv3=m=>{const [a,b,c,d,e,f,g,hh,i]=m,A=e*i-f*hh,B2=-(d*i-f*g),C=d*hh-e*g,D=1/(a*A+b*B2+c*C);return[A*D,(c*hh-b*i)*D,(b*f-c*e)*D,B2*D,(a*i-c*g)*D,(c*d-a*f)*D,C*D,(b*g-a*hh)*D,(a*e-b*d)*D]};
const mv3=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];

const GAIT4=[1.05,.45,22,22,.76]; // four legs: slow crawl, three feet always down
class BotSim{
  constructor(bot,arena,o={}){this.bot=clone(bot);this.arena=arena;this.o=o;this.t=0;this.serial=[];this.serialN=0;this.plotD={};this.J={};this.tgt={};this.spin={};this.mspd={};this.mcmd={};this.gripT={};this.st={grip:{},lamp:{},num:{},buzz:{}};this.waves={};this.walkC=[0,0];this.phase=0;this.leanC=[0,0,0];this.keys={};this.rem={forward:0,turn:0,lift:0};this.sen={};this.warnSet=new Set();
    const L=layout(this.bot);this.ord=L.ord;this.port={};for(const id in this.bot.wires){const p=partOf(this.bot,id);if(p&&portKind(this.bot.wires[id])===R[p.type].dev)this.port[this.bot.wires[id]]=p}
    this.brain=brainOf(this.bot);this.bat=this.port.PWR;this.cap=this.bat?R[this.bat.type].cap:0;this.energy=this.cap;this.root=this.ord[0];this.fixed=!!(this.root&&R[this.root.type].fixed);
    for(const p of this.ord)if(R[p.type].grip){this.st.grip[p.id]=1;this.gripT[p.id]=1}
    this.F=fk(this.ord,this.J);this.mass();this.contacts();this.findLegs();this.drivers();
    // stand the robot on the floor
    let lo=0;for(const c of this.cp)lo=Math.min(lo,c.l[1]-c.r);const s=arena.start||[0,0,0];this.q=[0,Math.sin((s[2]||0)*DEG/2),0,Math.cos((s[2]||0)*DEG/2)];const rootY=this.fixed?(R[this.root.type].h0||0):-lo+.02+arena.height(s[0],s[1]);this.R=qmat(this.q,[0,0,0]);this.p=V3.add([s[0],rootY,s[1]],M4.d(this.R,this.com));this.v=[0,0,0];this.w=[0,0,0];this.start=this.p.slice();this.pose();
    this.obj=(arena.objects||[]).map(ob=>Object.assign({v:[0,0,0]},clone(ob)));this.vm=this.brain?new VM(this.bot.prog,this.host=new BotHost(this)):null;this.dist=0}
  get powered(){return!!(this.brain&&this.bat&&this.energy>0)}
  pose(){this.R=qmat(this.q,[0,0,0]);const o=V3.sub(this.p,M4.d(this.R,this.com));this.base=[...this.R.slice(0,12),o[0],o[1],o[2],1]}
  mass(){let m=0,c=[0,0,0];const L=[];for(const p of this.ord){const d=R[p.type],b2=d._c||(d._c=(()=>{const q=partMesh(p.type,'b',d.paint?defaultCol(d):'');return{c:V3.lerp(q.lo,q.hi,.5),s:V3.sub(q.hi,q.lo)}})()),x=M4.p(this.F[p.id].M,b2.c);L.push([d.mass,x,b2.s]);m+=d.mass;c=V3.ma(c,x,d.mass)}c=V3.s(c,1/m);const I=[0,0,0,0,0,0,0,0,0];for(const [k,x,s] of L){const r=V3.sub(x,c),e=(s[0]*s[0]+s[1]*s[1]+s[2]*s[2])/14;I[0]+=k*(r[1]*r[1]+r[2]*r[2]+e);I[4]+=k*(r[0]*r[0]+r[2]*r[2]+e);I[8]+=k*(r[0]*r[0]+r[1]*r[1]+e);I[1]-=k*r[0]*r[1];I[2]-=k*r[0]*r[2];I[5]-=k*r[1]*r[2]}I[3]=I[1];I[6]=I[2];I[7]=I[5];this.m=m;this.com=c;this.Ii=inv3(I)}
  contacts(){const old=this.cp;this.cp=[];let i=0;const add=(p,l,r,o)=>{const q=old&&old[i];const c=q||{p,s:{},r,o:o||{},w:null,mu:(o&&o.mu)??.7};c.pl=q?q.l:l;c.l=l;c.lv=[0,0,0];this.cp.push(c);i++;return c};
    for(const p of this.ord){const d=R[p.type],F=this.F[p.id];for(const a of d.pts)add(p,M4.p(a[4]&&a[4].j?F.J:F.M,a),a[3],a[4]);
      if(d.wheel){const c=add(p,M4.p(F.M,[0,d.wheel.w/2+.02,0]),d.wheel.r,{mu:1.05});c.w={m:p.parent,ax:V3.n(M4.d(F.M,[0,1,0])),omni:d.wheel.omni}}
      if(d.drive)for(const z of [-.75,-.25,.25,.75]){const c=add(p,M4.p(F.M,[-.15,.38,z]),.36,{mu:1.2});c.w={m:p.id,ax:V3.n(M4.d(F.M,[0,1,0]))}}}
    this.nc=this.cp.length}
  /* moving limbs: refresh contact positions and their speeds */
  refresh(dt){this.F=fk(this.ord,this.J,this.F);const c0=this.com;this.mass();if(!this.fixed){const root=V3.sub(this.p,M4.d(this.R,c0));this.p=V3.add(root,M4.d(this.R,this.com))}else this.p=V3.add([this.base[12],this.base[13],this.base[14]],M4.d(this.R,this.com));this.contacts();for(const c of this.cp){c.lv=V3.s(V3.sub(c.l,c.pl),1/dt)}}
  rearmDrivers(){} 
  drivers(){this.drv=[];for(const k in this.port){const p=this.port[k];if(k[0]!=='M')continue;const F=this.F[p.id],ax=M4.d(F.M,[0,1,0]),ch=childAt(this.bot,p.id,'s'),rot=ch&&ch.type==='rotor';const dir=(rot?1:ax[2]>0?-1:1)*(p.props&&p.props.rev?-1:1);const z=F.M[14]+ax[2]*.5;p._dir=dir;this.drv.push({port:k,p,rot,side:z>=0?'R':'L',wheel:!!(ch&&R[ch.type].wheel)||!!R[p.type].drive})}}
  findLegs(){this.legs=[];const spd={};for(const p of this.ord)if(R[p.type].foot){const ch=[];let q=p;while(q&&q.parent){const u=partOf(this.bot,q.parent);if(u&&R[u.type].joint&&this.bot.wires[u.id])ch.unshift(u);q=u}if(!ch.length)continue;const foot=J2=>M4.p(fk(this.ord,J2)[p.id].M,[0,1.22,0]),f0=foot({}),g=ch.map(s=>{const f1=foot({[s.id]:.12});return{s,dx:(f1[0]-f0[0])/.12,dy:(f1[1]-f0[1])/.12,dz:(f1[2]-f0[2])/.12}});
      const hip=g.slice().sort((a,b2)=>Math.hypot(b2.dx,b2.dz)*(Math.abs(b2.dy)<.35?2:.5)-Math.hypot(a.dx,a.dz)*(Math.abs(a.dy)<.35?2:.5))[0],lift=g.filter(x=>x!==hip).sort((a,b2)=>Math.abs(b2.dy)-Math.abs(a.dy))[0];this.legs.push({f0,hip,lift,side:f0[2]>=0?1:-1})}
    for(const s of [1,-1]){const L=this.legs.filter(l=>l.side===s).sort((a,b2)=>b2.f0[0]-a.f0[0]);L.forEach((l,i)=>{l.ph=((i+(s>0?0:1))%2)*.5;l.pc=(s>0?[.25,0]:[.75,.5])[i%2]})}}
  warn(t){if(this.warnSet.has(t))return;this.warnSet.add(t);this.onwarn&&this.onwarn(t)}
  /* what an accelerometer at rest in the robot's frame would feel, in g, smoothed a little */
  feel(dt){const pv=this.pv||this.v;this.felt=V3.lerp(this.felt||[0,1,0],V3.add([0,1,0],V3.s(V3.sub(this.v,pv),1/(dt*GRAV))),.3);this.pv=this.v.slice();this.shk=Math.max(Math.abs(V3.l(this.felt)-1),(this.shk||0)*(1-dt*4))}
  tick(dt=1/60){
    this.feel(dt);
    this.t+=dt;if(this.powered&&this.vm){this.sense();this.vm.run(dt*1000)}else if(this.t>.2&&!this._pw){this._pw=1;this.warn(!this.brain?'This robot has no microprocessor, so it cannot think.':!this.bat?'The battery is not wired to PWR.':'The battery is empty.');this.host&&this.host.stopAll()}
    // actuators
    let draw=this.powered?.25:0;const on=this.powered;
    for(const d of this.drv){const c=on?clamp(this.mcmd[d.port]||0,-100,100)/100:0,s=this.mspd[d.p.id]||0;this.mspd[d.p.id]=s+(c-s)*Math.min(1,dt*(d.rot?14:9));draw+=Math.abs(c)*(d.rot?1.5:.55);this.J[d.p.id]=((this.J[d.p.id]||0)+this.mspd[d.p.id]*d.p._dir*(d.rot?34:11)*dt)%TAU}
    if(on){for(const k in this.waves){const w=this.waves[k];if(this.port[k])this.tgt[k]=w[0]*Math.sin(TAU*(this.t*1000/w[1]+w[2]/100))}this.gait(dt)}
    let moved=false;
    if(on)for(const k in this.port){if(k[0]!=='S')continue;const p=this.port[k],d=R[p.type];if(d.grip){const g=this.gripT[p.id],c=this.st.grip[p.id];if(Math.abs(g-c)>.001){this.st.grip[p.id]=c+clamp(g-c,-3*dt,3*dt);draw+=.4}continue}if(this.tgt[k]===undefined)continue;const t=clamp(this.tgt[k],-d.joint.lim,d.joint.lim)*DEG,c=this.J[p.id]||0,e=t-c;if(Math.abs(e)>1e-4){this.J[p.id]=c+clamp(e,-6*dt,6*dt);moved=true;draw+=.12}}
    this.energy=Math.max(0,this.energy-draw*dt);this.draw=draw;
    if(moved||this.wasMoved)this.refresh(dt);this.wasMoved=moved;
    const N2=8,h2=dt/N2;this.touch=0;this.bumps={};for(let i=0;i<N2;i++)this.step(h2,i,N2);
    this.grips();this.dist+=Math.hypot(this.v[0],this.v[2])*dt;
    if(!isFinite(this.p[0]+this.p[1]+this.q[0])||this.p[1]<-20){this.p=this.start.slice();this.v=[0,0,0];this.w=[0,0,0];this.q=[0,0,0,1];this.pose()}
    const up=this.R[5];this.flip=up<.15?(this.flip||0)+dt:0}
  gait(dt){const [f,t]=this.walkC;if(!this.legs.length)return;const amt=Math.min(1,Math.max(Math.abs(f),Math.abs(t))/100);const portOf=s=>this.bot.wires[s.id];if(amt<.02){if(this.wk){this.wk=0;for(const l of this.legs){if(l.hip)this.tgt[portOf(l.hip.s)]=0;if(l.lift)this.tgt[portOf(l.lift.s)]=0}}return}this.wk=1;const few=this.legs.length<6,gp=GAIT4;this.phase=(this.phase+dt*(few?gp[0]+amt*gp[1]:.9+amt*.9))%1;const A=few?gp[2]:26;
    for(const l of this.legs){const u=(this.phase+(few?l.pc:l.ph))%1,duty=few?gp[4]:.55;let s,up;if(u<duty){s=1-2*u/duty;up=0}else{const k=(u-duty)/(1-duty);s=-Math.cos(k*Math.PI);up=Math.sin(k*Math.PI)}
      const hsg=Math.sign(l.hip.dx)||1,yaw=(l.hip.dz*l.f0[0]-l.hip.dx*l.f0[2])>0?1:-1;this.tgt[portOf(l.hip.s)]=clamp(A*s*(f/100*hsg+t/100*yaw),-45,45);if(l.lift)this.tgt[portOf(l.lift.s)]=Math.sign(l.lift.dy)*(few?gp[3]:24)*up}}
  step(dt,i,n){
    const m=this.m,G=GRAV,Rm=this.R,f=[0,-m*G,0],tq=[0,0,0];const push=(F,r)=>{f[0]+=F[0];f[1]+=F[1];f[2]+=F[2];tq[0]+=r[1]*F[2]-r[2]*F[1];tq[1]+=r[2]*F[0]-r[0]*F[2];tq[2]+=r[0]*F[1]-r[1]*F[0]};
    const k=m*G/.06,cd=2*Math.sqrt(k*m*.3)*.55,A=this.arena,fr=(i+1)/n;
    for(const c of this.cp){const lp=c.lv[0]||c.lv[1]||c.lv[2]?V3.lerp(c.pl,c.l,fr):c.l,r=M4.d(Rm,V3.sub(lp,this.com)),x=V3.add(this.p,r);const hits=A.hits(x,c.r);
      for(const ht of hits){const nn=ht.n,rc=V3.ma(r,nn,-c.r+ht.pen*.5),lv=c.lv[0]||c.lv[1]||c.lv[2]?M4.d(Rm,c.lv):null;let vx=this.v[0]+this.w[1]*rc[2]-this.w[2]*rc[1],vy=this.v[1]+this.w[2]*rc[0]-this.w[0]*rc[2],vz=this.v[2]+this.w[0]*rc[1]-this.w[1]*rc[0];if(lv){vx+=lv[0];vy+=lv[1];vz+=lv[2]}
        const vn=vx*nn[0]+vy*nn[1]+vz*nn[2],Fn=Math.min(k*ht.pen-cd*vn,m*G*12);if(Fn<=0){delete c.s[ht.id];continue}
        if(c.o.bump&&nn[1]<.6)this.bumps[c.p.id]=1;if(nn[1]<.5&&!c.o.bump&&ht.id!=='g')this.touch=1;
        let tx=vx-vn*nn[0],ty=vy-vn*nn[1],tz=vz-vn*nn[2],mu=c.mu,roll=null;
        if(c.w){const ax=M4.d(Rm,c.w.ax),mot=partOf(this.bot,c.w.m),sp=(this.mspd[c.w.m]||0)*(mot&&mot._dir||0)*11,sv=V3.s(V3.x(ax,V3.s(nn,-c.r)),sp);tx+=sv[0];ty+=sv[1];tz+=sv[2];roll=V3.n(V3.x(ax,nn));if(nn[1]<.5)mu*=.55;if(c.w.omni){const q=tx*roll[0]+ty*roll[1]+tz*roll[2];tx=roll[0]*q;ty=roll[1]*q;tz=roll[2]*q}}
        const s=c.s[ht.id]||(c.s[ht.id]=[0,0,0]);s[0]+=tx*dt;s[1]+=ty*dt;s[2]+=tz*dt;const sn=s[0]*nn[0]+s[1]*nn[1]+s[2]*nn[2];s[0]-=sn*nn[0];s[1]-=sn*nn[1];s[2]-=sn*nn[2];const kt=k*.6,ct=cd*.7;let Fx=-(kt*s[0]+ct*tx),Fy=-(kt*s[1]+ct*ty),Fz=-(kt*s[2]+ct*tz);const L=Math.hypot(Fx,Fy,Fz),mx=mu*Fn;if(L>mx){const q=mx/L;Fx*=q;Fy*=q;Fz*=q;s[0]=-(Fx+ct*tx)/kt;s[1]=-(Fy+ct*ty)/kt;s[2]=-(Fz+ct*tz)/kt;const sl=Math.hypot(s[0],s[1],s[2]),sm=mx/kt;if(sl>sm){s[0]*=sm/sl;s[1]*=sm/sl;s[2]*=sm/sl}}
        push([nn[0]*Fn+Fx,nn[1]*Fn+Fy,nn[2]*Fn+Fz],rc)}
      for(const key in c.s)if(!hits.some(q=>q.id==key))delete c.s[key];
      // loose objects
      for(const ob of this.obj){if(ob.held)continue;const d=V3.sub(x,ob.p),L=V3.l(d),pen=c.r+ob.r-L;if(pen>0&&L>.001){const nn=V3.s(d,1/L),vr=V3.d(V3.sub(this.v,ob.v),nn),F=Math.max(0,500*ob.m*pen*4-ob.m*30*vr);push(V3.s(nn,F),r);ob.v=V3.ma(ob.v,nn,-F*dt/ob.m);if(c.o.bump)this.bumps[c.p.id]=1}}}
    // rotors, gyro, drag
    for(const d of this.drv)if(d.rot){const ch=childAt(this.bot,d.p.id,'s'),Fm=this.F[ch.id].M,s=this.mspd[d.p.id]||0,ax=M4.d(Rm,[Fm[4],Fm[5],Fm[6]]),r=M4.d(Rm,V3.sub([Fm[12],Fm[13],Fm[14]],this.com));push(V3.s(ax,R.rotor.rotor.t*s*Math.abs(s)*(d.p.props&&d.p.props.rev?-1:1)),r)}
    if(this.powered){const g=this.port&&Object.values(this.port).find(p=>R[p.type].gyro);if(g){const air=this.v[1]*0+1,hd=Math.atan2(-Rm[2],Rm[0]);const fw=[Math.cos(hd),0,-Math.sin(hd)],rt2=[Math.sin(hd),0,Math.cos(hd)],up=[Rm[4],Rm[5],Rm[6]],want=V3.n(V3.add([0,1,0],V3.add(V3.s(fw,Math.tan(clamp(this.leanC[0],-30,30)*DEG)),V3.s(rt2,Math.tan(clamp(this.leanC[1],-30,30)*DEG))))),e=V3.x(up,want),J0=m*.9;const wy=-clamp(this.leanC[2],-100,100)/100*2.4;tq[0]+=J0*(e[0]*70-this.w[0]*13)*air;tq[2]+=J0*(e[2]*70-this.w[2]*13)*air;tq[1]+=J0*(e[1]*70*0+(wy-this.w[1])*8)}}
    if(this.fixed){this.v=[0,0,0];this.w=[0,0,0]}else{const dr=.35*m;f[0]-=this.v[0]*dr;f[1]-=this.v[1]*dr;f[2]-=this.v[2]*dr;const kv=dt/m;this.v[0]+=f[0]*kv;this.v[1]+=f[1]*kv;this.v[2]+=f[2]*kv;const dw=M4.d(Rm,mv3(this.Ii,M4.dt(Rm,tq)));for(let j=0;j<3;j++)this.w[j]=clamp((this.w[j]+dw[j]*dt)*(1-.6*dt),-25,25);this.p=V3.ma(this.p,this.v,dt);const q=qmul([this.w[0]*dt/2,this.w[1]*dt/2,this.w[2]*dt/2,0],this.q);let l=0;for(let j=0;j<4;j++){this.q[j]+=q[j];l+=this.q[j]*this.q[j]}l=1/Math.sqrt(l);for(let j=0;j<4;j++)this.q[j]*=l}
    this.pose();
    for(const ob of this.obj)if(!ob.held){ob.v[1]-=G*dt;let gr=false;for(const ht of A.hits(ob.p,ob.r)){ob.p=V3.ma(ob.p,ht.n,ht.pen);const vn=V3.d(ob.v,ht.n);if(vn<0)ob.v=V3.ma(ob.v,ht.n,-vn*(ob.k==='ball'&&vn<-1.5?1.35:1));if(ht.n[1]>.7)gr=true}
      for(const o2 of this.obj){if(o2===ob||o2.held)continue;const d=V3.sub(ob.p,o2.p),L=V3.l(d),pen=ob.r+o2.r-L;if(pen>0&&L>.001){const nn=V3.s(d,1/L);ob.p=V3.ma(ob.p,nn,pen/2);o2.p=V3.ma(o2.p,nn,-pen/2);const vr=V3.d(V3.sub(ob.v,o2.v),nn);if(vr<0){ob.v=V3.ma(ob.v,nn,-vr/2);o2.v=V3.ma(o2.v,nn,vr/2)}}}
      if(gr){const s=Math.hypot(ob.v[0],ob.v[2]),dec=(ob.k==='ball'?2.2:.55*G)*dt,q=s>dec?(s-dec)/s:0;ob.v[0]*=q;ob.v[2]*=q}ob.p=V3.ma(ob.p,ob.v,dt)}}
  gripPoint(p){return M4.p(this.base,M4.p(this.F[p.id].M,[0,.6,0]))}
  grips(){for(const p of this.ord)if(R[p.type].grip){const w=this.st.grip[p.id],g=this.gripPoint(p),ob=this.obj.find(o=>o.held===p.id);if(ob){if(w>.75){ob.held=null;ob.v=V3.add(this.v,[.25*Math.sin(this.t*7),0,.25*Math.cos(this.t*7)])}else ob.p=g}else if(w<.55&&this.gripT[p.id]<.5){const c=this.obj.filter(o=>!o.held&&V3.l(V3.sub(o.p,g))<.5).sort((a,b2)=>V3.l(V3.sub(a.p,g))-V3.l(V3.sub(b2.p,g)))[0];if(c){c.held=p.id;if(!this.o.quiet)Sfx.tone(700,.06,'triangle',.15)}}}}
  /* --- sensing --- */
  eye(p){const F=M4.mul(this.base,this.F[p.id].M);return{o:M4.p(F,[.12,.22,0]),d:M4.d(F,[1,0,0]),M:F}}
  sonar(p){const e=this.eye(p),z=V3.n([e.M[8],e.M[9],e.M[10]]),y=V3.n([e.M[4],e.M[5],e.M[6]]);let best=40;for(const [a,b2] of [[0,0],[.13,0],[-.13,0],[.06,0],[-.06,0],[0,.06]]){const d=V3.n(V3.ma(V3.ma(e.d,z,a),y,b2));best=Math.min(best,this.arena.ray(e.o,d,40,this.obj))}this.beams=this.beams||{};this.beams[p.id]={o:e.o,d:e.d,l:best,t:this.t};return best*CM}
  light(p){const e=this.eye(p);let s=this.arena.ambient??12;for(const l of this.arena.lights||[]){const d=V3.sub(l.p,e.o),r=V3.l(d),u=V3.s(d,1/r),c=V3.d(u,e.d);if(this.arena.ray(e.o,u,r,[])<r-.3)continue;s+=l.k*Math.max(0,.25+.75*c)*30/(r*r*.25+3)}return clamp(s,0,100)}
  lineEyes(p){const F=M4.mul(this.base,this.F[p.id].M),o={};for(const [n,s] of [['left',-1],['center',0],['right',1]]){let best=null;const a=M4.p(F,[0,.1,.24]),b2=M4.p(F,[0,.1,-.24]);const rgt=[this.R[8],this.R[9],this.R[10]];const isA=V3.d(V3.sub(a,b2),rgt)>0;const q=s===0?M4.p(F,[0,.1,0]):(s>0)===isA?a:b2;o[n]=q[1]<2&&this.arena.onLine(q[0],q[2])}return o}
  heading(){return-Math.atan2(-this.R[2],this.R[0])/DEG}
  see(p,what){const e=this.eye(p),L=[];if(['red','green','blue'].includes(what))for(const o of this.obj)if(!o.held&&!o.done&&o.c===what)L.push(o.p);if(what==='bin')for(const z of this.arena.zones||[])if(z.k==='bin')L.push([z.x,.3,z.z]);if(what==='beacon')for(const l of this.arena.lights||[])L.push(l.p);let best=null;for(const q of L){const d=V3.sub(q,e.o),r=V3.l(d);if(r>30)continue;const u=V3.s(d,1/r);const lx=M4.dt(this.R,d);const a=Math.atan2(lx[2],lx[0])/DEG;if(Math.abs(a)>(this.fixed?170:80))continue;if(this.arena.ray(e.o,u,r,[])<r-.6)continue;if(!best||r<best.r){const b2=M4.dt(this.R,V3.sub(q,[this.base[12],this.base[13],this.base[14]]));best={r,a,p:q,f:b2[0],s:b2[2]}}}return best}
  sense(){}
  /* inverse kinematics for the gripper: damped least squares on the servo chain */
  reach(x,y,z){const g=this.ord.find(p=>R[p.type].grip);if(!g)return;const ch=[];let q=g;while(q&&q.parent){q=partOf(this.bot,q.parent);if(q&&R[q.type].joint&&this.bot.wires[q.id])ch.unshift(q)}if(!ch.length)return;const key=[x,y,z].map(v=>Math.round(v*2)).join();if(key===this.ikKey)return;this.ikKey=key;
    const h0=this.fixed?R[this.root.type].h0||0:this.base[13],T=[x/CM,y/CM-h0,z/CM],J={};const chain=[];q=g;while(q){chain.unshift(q);q=q.parent&&partOf(this.bot,q.parent)}
    let ow=.35;const ev=()=>{const F=fk(chain,J)[g.id].M,p=M4.p(F,[0,.6,0]);return[p[0],p[1],p[2],F[4]*ow,(F[5]+1)*ow,F[6]*ow]},goal=[T[0],T[1],T[2],0,0,0];let best=1e9,bj=null;
    const seeds=[[.5,.9,.9],[-.2,1.4,1.4],[1,.7,.6],[-.8,1.5,1.4],[.2,.5,1.5],[-1.2,1.5,1.5],[1.2,-.6,1]];for(const sd of seeds){if(best<.25)break;let hi=0;ch.forEach(c=>J[c.id]=c.type==='turn'?-Math.atan2(T[2],T[0]):sd[hi++%3]);for(let it=0;it<90;it++){ow=it<40?.35:it<65?.12:.03;const e0=ev(),er=goal.map((v,i)=>v-e0[i]),Jm=ch.map(c=>{const o=J[c.id];J[c.id]=o+.001;const e1=ev();J[c.id]=o;return e1.map((v,i)=>(v-e0[i])/.001)}),n=ch.length,A=[];for(let a=0;a<n;a++){A.push([]);for(let b2=0;b2<n;b2++)A[a].push(Jm[a].reduce((s2,v,i)=>s2+v*Jm[b2][i],0)+(a===b2?.01:0));A[a].push(Jm[a].reduce((s2,v,i)=>s2+v*er[i],0))}
        for(let c=0;c<n;c++){for(let r=c+1;r<n;r++){const f=A[r][c]/A[c][c];for(let k=c;k<=n;k++)A[r][k]-=f*A[c][k]}}const dx=new Array(n).fill(0);for(let r=n;r--;){let s2=A[r][n];for(let k=r+1;k<n;k++)s2-=A[r][k]*dx[k];dx[r]=s2/A[r][r]}ch.forEach((c,i)=>{const lim=R[c.type].joint.lim*DEG;J[c.id]=clamp(J[c.id]+clamp(dx[i],-.3,.3),-lim,lim)})}
      ow=1;const e=ev(),pe=Math.hypot(e[0]-T[0],e[1]-T[1],e[2]-T[2]),cost=pe*6+Math.hypot(e[3],e[4],e[5])*.4;if(cost<best){best=cost;bj=Object.assign({},J);this.ikErr=pe}}
    if(this.ikErr>.35)this.warn('The arm cannot reach that point. Try something closer.');for(const c of ch){const k=this.bot.wires[c.id];delete this.waves[k];this.tgt[k]=bj[c.id]/DEG}}
}
class BotHost{
  constructor(s){this.s=s}
  dev(pt,f,what){const p=this.s.port[pt];if(!p||(f&&!f(R[p.type],p))){this.s.warn(`${pt} has no ${what} plugged in.`);return null}return p}
  motor(m,v){if(this.dev(m,null,'motor'))this.s.mcmd[m]=clamp(v,-100,100)}
  drive(f,t){for(const d of this.s.drv)if(!d.rot&&d.wheel)this.s.mcmd[d.port]=clamp(f+(d.side==='L'?t:-t),-100,100)}
  rotors(v){for(const d of this.s.drv)if(d.rot)this.s.mcmd[d.port]=clamp(v,0,100)}
  lean(f,r,t){this.s.leanC=[f,r,t]}
  walk(f,t){if((f||t)&&!this.s.legs.length)this.s.warn('Walking needs legs: hinge servos that end in a Leg part, all wired up.');this.s.walkC=[clamp(f,-100,100),clamp(t,-100,100)]}
  stopAll(){this.drive(0,0);this.rotors(0);this.walk(0,0)}
  servo(p,a){const q=this.dev(p,d=>!!d.joint,'servo');if(q){delete this.s.waves[p];this.s.ikKey=null;this.s.tgt[p]=a}}
  wave(p,a,per,o){if(this.dev(p,d=>!!d.joint,'servo'))this.s.waves[p]=[a,Math.max(100,per),o]}
  grip(p,open){const q=this.dev(p,d=>d.grip,'gripper');if(q)this.s.gripT[q.id]=open?1:0}
  reach(x,y,z){this.s.reach(x,y,z)}
  sonar(p){const q=this.dev(p,(d,x)=>x.type==='sonar','distance sensor');return q?this.rec(p,this.s.sonar(q)):400}
  line(p,e){const q=this.dev(p,(d,x)=>x.type==='line','line sensor');return q?!!this.rec(p,this.s.lineEyes(q))[e]:false}
  light(p){const q=this.dev(p,(d,x)=>x.type==='light','light sensor');return q?this.rec(p,this.s.light(q)):0}
  imu(p,k){const q=this.dev(p,(d,x)=>x.type==='imu','motion sensor');if(!q)return 0;const s=this.s,m=s.R;const v={heading:s.heading(),pitch:Math.asin(clamp(m[1],-1,1))/DEG,roll:Math.asin(clamp(-m[9],-1,1))/DEG,height:(s.base[13]-s.arena.height(s.p[0],s.p[2]))*CM,speed:(s.v[0]*m[0]+s.v[2]*m[2])*CM};this.rec(p,v);return v[k]??0}
  accel(p,k){const q=this.dev(p,(d,x)=>x.type==='accel','accelerometer');if(!q)return 0;const s=this.s,M=M4.mul(s.base,s.F[q.id].M),f=s.felt,x=f[0]*M[0]+f[1]*M[1]+f[2]*M[2],z=f[0]*M[4]+f[1]*M[5]+f[2]*M[6],y=-(f[0]*M[8]+f[1]*M[9]+f[2]*M[10]);
    const v={x,y,z,pitch:Math.atan2(x,Math.hypot(y,z))/DEG,roll:Math.atan2(y,z)/DEG,shake:s.shk};this.rec(p,`${fmt(v.pitch,0)}° ${fmt(v.roll,0)}° ${fmt(v.shake,1)} g`);return v[k]??0}
  number(p,v){const q=this.dev(p,(d,x)=>x.type==='numdisp','number display');if(q){this.s.st.num[q.id]=segText(v);this.rec(p,Math.round(v))}}
  buzz(p,on){const q=this.dev(p,(d,x)=>x.type==='buzz','buzzer');if(q){this.s.st.buzz[q.id]=on;this.rec(p,on?'on':'off')}}
  get loud(){return this.s.bot.parts.some(p=>p.type==='amp')?2.5:1}
  bump(p){const q=this.dev(p,(d,x)=>x.type==='bumper','bumper');return q?this.rec(p,!!(this.s.bumps&&this.s.bumps[q.id])):false}
  vision(p,k,c){const q=this.dev(p,(d,x)=>x.type==='vision','camera');if(!q)return k==='angle'?999:0;const r=this.s.see(q,c);this.rec(p,r?`${c} ${fmt(r.a,0)}° ${fmt(r.r*CM,0)} cm`:'nothing');if(!r)return 999;return{angle:r.a,distance:r.r*CM,forward:r.f*CM,right:r.s*CM}[k]??0}
  remote(k){return this.s.rem[k]||0}key(k){return!!this.s.keys[k]}battery(){return this.s.cap?this.s.energy/this.s.cap*100:0}
  lamp(p,c){const q=this.dev(p,d=>d.lamp,'lamp');if(q)this.s.st.lamp[q.id]=c}
  beep(p,f,d){if(this.dev(p,(k,x)=>x.type==='speaker','speaker')&&!this.s.o.quiet)Sfx.tone(clamp(f,40,8000),clamp(d,20,2000)/1000,'square',.12*this.loud)}
  rec(p,v){this.s.sen[p]=v;return v}
  print(t){const s=this.s;s.serial.push({t:s.t,txt:String(t)});s.serialN++;if(s.serial.length>400)s.serial.shift()}
  plot(n,v){const a=this.s.plotD[n]=this.s.plotD[n]||[];a.push([this.s.t,v]);if(a.length>600)a.shift()}
}

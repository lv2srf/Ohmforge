/* ===== Small 3D engine: WebGL with shadows, and a 2D canvas fallback ===== */
const M4={
  id:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
  mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
  t:(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],s:(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1],
  rx(a){const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]},ry(a){const c=Math.cos(a),s=Math.sin(a);return[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]},rz(a){const c=Math.cos(a),s=Math.sin(a);return[c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]},
  persp(f,a,n,r){const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0]},ortho:(w,h2,n,f)=>[1/w,0,0,0,0,1/h2,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1],
  look(e,c,u){const z=V3.n(V3.sub(e,c)),x=V3.n(V3.x(u,z)),y=V3.x(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.d(x,e),-V3.d(y,e),-V3.d(z,e),1]},
  p:(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]],
  d:(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]],
  dt:(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[4]*v[0]+m[5]*v[1]+m[6]*v[2],m[8]*v[0]+m[9]*v[1]+m[10]*v[2]],
  inv(m){const t=[m[12],m[13],m[14]],q=M4.dt(m,t);return[m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0,-q[0],-q[1],-q[2],1]}, // rigid only
  basis:(x,y,z,p)=>[...x,0,...y,0,...z,0,...p,1]};
const V3={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],s:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],ma:(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],d:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],x:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l:a=>Math.hypot(a[0],a[1],a[2]),n(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp:(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]};
const hex3=c=>{if(Array.isArray(c))return c;const n=parseInt(c.slice(1),16);return[(n>>16)/255,(n>>8&255)/255,(n&255)/255]};
class Mesh{ // builder: 11 floats per vertex (pos, normal, colour, gloss, emission)
  constructor(){this.v=[];this.m=[M4.id()]}
  get M(){return this.m[this.m.length-1]}push(m){this.m.push(M4.mul(this.M,m));return this}pop(){this.m.pop();return this}
  at(x,y,z,fn,r){this.push(r?M4.mul(M4.t(x,y,z),r):M4.t(x,y,z));fn(this);return this.pop()}
  tri(a,b,c,na,nb,nc,col,g,e){const M=this.M;for(const [p,n] of [[a,na],[b,nb],[c,nc]]){const q=M4.p(M,p),k=V3.n(M4.d(M,n));this.v.push(q[0],q[1],q[2],k[0],k[1],k[2],col[0],col[1],col[2],g,e)}}
  quad(a,b,c,d,n,col,g,e){this.tri(a,b,c,n,n,n,col,g,e);this.tri(a,c,d,n,n,n,col,g,e)}
  box(w,hh,d,c,o={}){const col=hex3(c),g=o.g??.35,e=o.e||0,x=w/2,y=hh/2,z=d/2,b2=Math.min(o.b??.03,x*.9,y*.9,z*.9);
    const f=(ax,s)=>{const n=[0,0,0];n[ax]=s;const u=(ax+1)%3,v=(ax+2)%3,H=[x,y,z],P2=(a,b3)=>{const p=[0,0,0];p[ax]=s*H[ax];p[u]=a*(H[u]-b2);p[v]=b3*(H[v]-b2);return p};s>0?this.quad(P2(-1,-1),P2(1,-1),P2(1,1),P2(-1,1),n,col,g,e):this.quad(P2(-1,-1),P2(-1,1),P2(1,1),P2(1,-1),n,col,g,e)};
    for(let a=0;a<3;a++){f(a,1);f(a,-1)}
    if(b2>.001){const H=[x,y,z],lc=col.map(q=>Math.min(1,q*1.12+.02));for(let a=0;a<3;a++){const u=(a+1)%3,v=(a+2)%3;for(const su of [1,-1])for(const sv of [1,-1]){const n=[0,0,0];n[u]=su;n[v]=sv;const p=(s,k)=>{const q=[0,0,0];q[a]=s*(H[a]-b2);q[u]=su*(H[u]-(k?b2:0));q[v]=sv*(H[v]-(k?0:b2));return q};const fl=su*sv>0;fl?this.quad(p(-1,0),p(1,0),p(1,1),p(-1,1),V3.n(n),lc,g,e):this.quad(p(-1,0),p(-1,1),p(1,1),p(1,0),V3.n(n),lc,g,e)}}
      for(const sx of [1,-1])for(const sy of [1,-1])for(const sz of [1,-1]){const n=V3.n([sx,sy,sz]),A=[sx*x,sy*(y-b2),sz*(z-b2)],B2=[sx*(x-b2),sy*y,sz*(z-b2)],C=[sx*(x-b2),sy*(y-b2),sz*z];sx*sy*sz>0?this.tri(A,B2,C,n,n,n,lc,g,e):this.tri(A,C,B2,n,n,n,lc,g,e)}}return this}
  /* solid of revolution around Y: profile [[radius,y],...] bottom to top */
  lathe(pr,seg,c,o={}){const col=hex3(c),g=o.g??.4,e=o.e||0;for(let k=0;k<pr.length-1;k++){const [r0,y0]=pr[k],[r1,y1]=pr[k+1],dl=Math.hypot(r1-r0,y1-y0)||1,ny=-(r1-r0)/dl,nr=(y1-y0)/dl;for(let i=0;i<seg;i++){const a=i/seg*TAU,b2=(i+1)/seg*TAU,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b2),sb=Math.sin(b2);const p0=[r0*ca,y0,r0*sa],p1=[r1*ca,y1,r1*sa],p2=[r1*cb,y1,r1*sb],p3=[r0*cb,y0,r0*sb],na=[nr*ca,ny,nr*sa],nb=[nr*cb,ny,nr*sb];if(r1>1e-6)this.tri(p0,p1,p2,na,na,nb,col,g,e);if(r0>1e-6)this.tri(p0,p2,p3,na,nb,nb,col,g,e)}}return this}
  cyl(r,hh,c,o={}){const b2=Math.min(o.b??.02,r*.5,hh*.3),y=hh/2;return this.lathe([[0,-y],[r-b2,-y],[r,-y+b2],[r,y-b2],[r-b2,y],[0,y]],o.s||16,c,o)}
  sph(r,c,o={}){const n=o.s||10,p=[];for(let i=0;i<=n/2;i++){const a=-Math.PI/2+i/(n/2)*Math.PI;p.push([r*Math.cos(a),r*Math.sin(a)])}return this.lathe(p,n,c,o)}
  torus(R,r,c,o={}){const p=[],k=o.k||8;for(let i=0;i<=k;i++){const a=-Math.PI/2+i/k*TAU;p.push([R+r*Math.cos(a),r*Math.sin(a)])}return this.lathe(p,o.s||18,c,o)}
  tube(a,b2,r,c,o={}){const d=V3.sub(b2,a),l=V3.l(d),y=V3.n(d),t=Math.abs(y[1])>.9?[1,0,0]:[0,1,0],x=V3.n(V3.x(y,t)),z=V3.x(x,y);this.push(M4.basis(x,y,z,V3.lerp(a,b2,.5)));this.cyl(r,l,c,o);return this.pop()}
  done(){this.data=new Float32Array(this.v);this.n=this.data.length/11;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<this.data.length;i+=11)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],this.data[i+k]);hi[k]=Math.max(hi[k],this.data[i+k])}this.lo=lo;this.hi=hi;this.v=null;this.buf=null;return this}}
const mesh=fn=>{const m=new Mesh();fn(m);return m.done()};

/* Adaptive quality: 0 low … 3 high. Aims to stay well above 30 fps. */
const Quality={level:2,scale:1,fps:60,ms:[],auto:true,hold:0,
  init(){const q=Settings.quality;this.auto=q==='auto';this.level={low:0,medium:1,high:3}[q]??2;this.scale=this.level===0?.7:1},
  frame(dt){this.ms.push(dt);if(this.ms.length>45)this.ms.shift();const a=this.ms.reduce((x,y)=>x+y,0)/this.ms.length;this.fps=1/Math.max(a,.001);if(!this.auto||document.hidden)return;this.hold-=dt;if(this.hold>0||this.ms.length<45)return;
    if(this.fps<42){if(this.scale>.62)this.scale=Math.max(.6,this.scale-.15);else if(this.level>0)this.level--;this.hold=1.5;this.ms=[];this.bad=(this.bad||0)+1}else if(this.fps>56&&(this.bad||0)<4){if(this.level<2){this.level++;this.hold=5}else if(this.scale<1){this.scale=Math.min(1,this.scale+.15);this.hold=5}}}};

const GL3={cv:null,gl:null,soft:false,items:[],lines:[],glows:[],
  init(force2d){this.cv=h('canvas',{class:'gl-canvas'});let gl=null;if(!force2d)try{gl=this.cv.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'})||this.cv.getContext('experimental-webgl')}catch(e){}
    if(gl){this.gl=gl;try{this.setup()}catch(e){console.warn('WebGL setup failed: '+e.message);this.gl=null;this.cv=h('canvas',{class:'gl-canvas'})}}
    if(!this.gl){this.soft=true;this.g=this.cv.getContext('2d',{alpha:false})}
    else{this.cv.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});this.cv.addEventListener('webglcontextrestored',()=>{this.gen=(this.gen||0)+1;this.setup();this.lost=false})}
    this.ov=h('canvas',{class:'gl-over'});this.og=this.ov.getContext('2d')},
  sh(vs,fs){const gl=this.gl,mk2=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(o));return o},p=gl.createProgram();gl.attachShader(p,mk2(gl.VERTEX_SHADER,vs));gl.attachShader(p,mk2(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'aP');gl.bindAttribLocation(p,1,'aN');gl.bindAttribLocation(p,2,'aC');gl.bindAttribLocation(p,3,'aM');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(p));const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a]=gl.getUniformLocation(p,a)}return{p,u}},
  setup(){const gl=this.gl;const pack='vec4 pk(float d){vec4 e=fract(d*vec4(1.,255.,65025.,16581375.));return e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}';
    this.main=this.sh(`attribute vec3 aP,aN,aC;attribute vec2 aM;uniform mat4 uM,uVP,uS;varying vec3 vW,vN,vC;varying vec2 vM;varying vec3 vS;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM[0].xyz,uM[1].xyz,uM[2].xyz)*aN;vC=aC;vM=aM;vec4 s=uS*vec4(w.xyz+normalize(vN)*.03,1.);vS=s.xyz*.5+.5;gl_Position=uVP*w;}`,
    `precision highp float;varying vec3 vW,vN,vC,vS;varying vec2 vM;uniform vec3 uEye,uL,uFog;uniform vec4 uTint;uniform float uA,uSh,uT,uGrid,uFar;uniform sampler2D uD;
    float up(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}
    float shadow(float nl){if(uSh<.5||vS.x<.0||vS.x>1.||vS.y<.0||vS.y>1.)return 1.;float b=.0016+.002*(1.-nl),s=0.;float t=1./uT;for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-.6:.6,i<2?-.6:.6)*t;s+=step(vS.z-b,up(texture2D(uD,vS.xy+o)));}return s*.25;}
    vec3 sky(vec3 r){float y=r.y;vec3 c=mix(vec3(.06,.08,.10),vec3(.30,.40,.47),smoothstep(-.3,.5,y));c+=vec3(.95,.97,1.)*smoothstep(.55,.75,y)*smoothstep(.95,.8,abs(r.x))*.8;c+=vec3(1.,.72,.42)*smoothstep(.86,.98,dot(r,normalize(vec3(-.7,.25,-.6))))*.8;return c;}
    void main(){vec3 N=normalize(vN),V=normalize(uEye-vW);if(dot(N,V)<0.)N=-N;vec3 c=vC;float g=vM.x;
    if(uGrid>.5){vec2 q=vW.xz;float f1=length(fwidth2(q));vec2 a=abs(fract(q*.5-.5)-.5)*2.,b=abs(fract(q*.1-.5)-.5)*10.;float l1=1.-smoothstep(.0,.035+f1,min(a.x,a.y)),l2=1.-smoothstep(.0,.05+f1,min(b.x,b.y));c+=vec3(.10,.17,.18)*l1*.55*clamp(1.-f1*2.,0.,1.)+vec3(.16,.40,.36)*l2*.7;}
    float nl=max(dot(N,uL),0.),s=shadow(nl);vec3 H=normalize(uL+V);float hd=max(dot(N,H),0.);
    vec3 amb=mix(vec3(.17,.16,.16),vec3(.42,.50,.56),N.y*.5+.5);vec3 o=c*(amb+vec3(1.05,1.0,.92)*nl*s);
    float fr=pow(1.-max(dot(N,V),0.),4.);vec3 r=reflect(-V,N);o+=sky(r)*(g*g*.55+fr*.35*g)*(.55+.45*s)*mix(vec3(1.),c*1.4,.45);o+=vec3(1.,.96,.88)*pow(hd,12.+g*90.)*g*.9*s;
    o+=c*vM.y*1.5;o=mix(o,uTint.rgb,uTint.a);float d=length(uEye-vW);o=mix(o,uFog,smoothstep(uFar*.45,uFar,d));o=o/(1.+max(max(o.r,max(o.g,o.b))-.85,0.));gl_FragColor=vec4(o,uA);}`.replace('float up(vec4','vec2 fwidth2(vec2 q){return vec2(length(uEye-vW)*.0022);}\n    float up(vec4'));
    this.dep=this.sh(`attribute vec3 aP;uniform mat4 uM,uS;varying float z;void main(){vec4 p=uS*uM*vec4(aP,1.);z=p.z*.5+.5;gl_Position=p;}`,`precision highp float;varying float z;${pack}void main(){gl_FragColor=pk(clamp(z,0.,.99999));}`);
    this.add=this.sh(`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uVP;varying vec3 c;varying vec2 q;void main(){c=aC;q=aN.xy;gl_Position=uVP*vec4(aP,1.);}`,`precision mediump float;varying vec3 c;varying vec2 q;uniform float uK;void main(){float a=uK>.5?pow(max(0.,1.-length(q)),2.2):1.;gl_FragColor=vec4(c*a,1.);}`);
    this.dyn=gl.createBuffer();this.mkShadow(1024)},
  mkShadow(n){const gl=this.gl;if(this.sT&&!this.lost){gl.deleteTexture(this.sT);gl.deleteFramebuffer(this.sF);gl.deleteRenderbuffer(this.sR)}this.sN=n;this.sT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.sT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);this.sF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.sF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.sT,0);this.sR=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,this.sR);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,n,n);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.sR);gl.bindFramebuffer(gl.FRAMEBUFFER,null)},
  mount(el){el.append(this.cv,this.ov);this.W=0},
  size(){const p=this.cv.parentElement;if(!p)return false;const w=p.clientWidth,hh=p.clientHeight;if(w<10||hh<10)return false;const d=Math.min(devicePixelRatio||1,1.5)*(this.soft?.75:1)*Quality.scale;const cw=Math.round(w*d),ch=Math.round(hh*d);if(this.cv.width!==cw||this.cv.height!==ch){this.cv.width=cw;this.cv.height=ch}if(this.ov.width!==w||this.ov.height!==hh){this.ov.width=w;this.ov.height=hh}this.W=w;this.H=hh;return true},
  begin(cam){this.items.length=0;this.lines.length=0;this.glows.length=0;this.cam=cam;const a=this.W/this.H;this.V=M4.look(cam.eye,cam.at,[0,1,0]);this.VP=M4.mul(M4.persp(cam.fov||.85,a,.1,cam.far||140),this.V);this.og.clearRect(0,0,this.ov.width,this.ov.height)},
  draw(m,M,o){this.items.push({m,M,o:o||null})},
  line(a,b2,c,k=1){const q=hex3(c);this.lines.push(a[0],a[1],a[2],0,0,0,q[0]*k,q[1]*k,q[2]*k,0,0,b2[0],b2[1],b2[2],0,0,0,q[0]*k,q[1]*k,q[2]*k,0,0)},
  glow(p,r,c,k=1){this.glows.push([p,r,hex3(c),k])},
  proj(p){const m=this.VP,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];if(w<=.05)return null;return[((m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5)*this.W,(.5-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5)*this.H,w]},
  ray(sx,sy){const f=Math.tan((this.cam.fov||.85)/2),x=(sx/this.W*2-1)*f*this.W/this.H,y=(1-sy/this.H*2)*f,v=this.V;return{o:this.cam.eye,d:V3.n([v[0]*x+v[1]*y-v[2],v[4]*x+v[5]*y-v[6],v[8]*x+v[9]*y-v[10]])}},
  buf(m){const gl=this.gl;if(!m.buf||m.gen!==this.gen){m.buf=gl.createBuffer();m.gen=this.gen;gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.bufferData(gl.ARRAY_BUFFER,m.data,gl.STATIC_DRAW)}else gl.bindBuffer(gl.ARRAY_BUFFER,m.buf)},
  attr(full){const gl=this.gl;gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,44,0);for(const [i,n,o] of [[1,3,12],[2,3,24],[3,2,36]])if(full){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,o)}else gl.disableVertexAttribArray(i)},
  end(){if(this.soft)return this.end2d();const gl=this.gl;if(this.lost)return;const L=V3.n(this.cam.light||[.45,.85,-.35]),fog=this.cam.fog||[.045,.063,.082],ext=this.cam.ext||9,shOn=Quality.level>0;
    const want=Quality.level>=3?2048:1024;if(want!==this.sN)this.mkShadow(want);const at=this.cam.focus||this.cam.at,S=M4.mul(M4.ortho(ext,ext,1,60),M4.look(V3.ma(at,L,30),at,[0,1,.01]));
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
    if(shOn){gl.bindFramebuffer(gl.FRAMEBUFFER,this.sF);gl.viewport(0,0,this.sN,this.sN);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.dep.p);gl.uniformMatrix4fv(this.dep.u.uS,false,S);for(const it of this.items){if(it.o&&(it.o.noShadow||it.o.a<1))continue;this.buf(it.m);this.attr(false);gl.uniformMatrix4fv(this.dep.u.uM,false,it.M);gl.drawArrays(gl.TRIANGLES,0,it.m.n)}gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
    gl.viewport(0,0,this.cv.width,this.cv.height);gl.clearColor(fog[0],fog[1],fog[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const p=this.main,u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,this.VP);gl.uniformMatrix4fv(u.uS,false,S);gl.uniform3fv(u.uEye,this.cam.eye);gl.uniform3fv(u.uL,L);gl.uniform3fv(u.uFog,fog);gl.uniform1f(u.uFar,this.cam.fogFar||80);gl.uniform1f(u.uSh,shOn?1:0);gl.uniform1f(u.uT,this.sN);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.sT);gl.uniform1i(u.uD,0);
    const pass=al=>{for(const it of this.items){const o=it.o,a=o&&o.a!==undefined?o.a:1;if((a<1)!==al)continue;this.buf(it.m);this.attr(true);gl.uniformMatrix4fv(u.uM,false,it.M);const t=o&&o.tint;gl.uniform4f(u.uTint,t?t[0]:0,t?t[1]:0,t?t[2]:0,t?t[3]:0);gl.uniform1f(u.uA,a);gl.uniform1f(u.uGrid,o&&o.grid?1:0);gl.drawArrays(gl.TRIANGLES,0,it.m.n)}};
    pass(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);pass(true);
    if(this.lines.length||this.glows.length){gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(this.add.p);gl.uniformMatrix4fv(this.add.u.uVP,false,this.VP);gl.bindBuffer(gl.ARRAY_BUFFER,this.dyn);
      if(this.lines.length){gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.lines),gl.DYNAMIC_DRAW);this.attr(true);gl.uniform1f(this.add.u.uK,0);gl.drawArrays(gl.LINES,0,this.lines.length/11)}
      if(this.glows.length){const v=this.V,x=[v[0],v[4],v[8]],y=[v[1],v[5],v[9]],a=[];for(const [c,r,col,k] of this.glows)for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){const q=V3.ma(V3.ma(c,x,i*r),y,j*r);a.push(q[0],q[1],q[2],i,j,0,col[0]*k,col[1]*k,col[2]*k,0,0)}gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW);this.attr(true);gl.uniform1f(this.add.u.uK,1);gl.drawArrays(gl.TRIANGLES,0,a.length/11)}}
    gl.depthMask(true)},
  /* painter's algorithm for machines without WebGL */
  end2d(){const g=this.g,W=this.cv.width,H=this.cv.height,k=W/this.W,fog=this.cam.fog||[.045,.063,.082],L=V3.n(this.cam.light||[.45,.85,-.35]),m=this.VP,eye=this.cam.eye;g.fillStyle=`rgb(${fog.map(x=>x*255|0)})`;g.fillRect(0,0,W,H);
    const T=this._t||(this._t=[]);let n=0;const far=this.cam.fogFar||80;
    for(const it of this.items){const o=it.o;if(o&&o.grid){const s=2,cx=Math.round(eye[0]/s)*s,cz=Math.round(eye[2]/s)*s;g.strokeStyle='rgba(92,225,198,.16)';g.lineWidth=1;g.beginPath();for(let i=-24;i<=24;i+=s)for(const [a,b2] of [[[cx+i,0,cz-24],[cx+i,0,cz+24]],[[cx-24,0,cz+i],[cx+24,0,cz+i]]]){let pr=null;for(let q=0;q<=6;q++){const p=this.proj(V3.lerp(a,b2,q/6));if(p&&pr){g.moveTo(pr[0]*k,pr[1]*k);g.lineTo(p[0]*k,p[1]*k)}pr=p}}g.stroke();continue}
      const D=it.m.data,M=it.M,t=o&&o.tint,al=o&&o.a!==undefined?o.a:1,q=M4.mul(m,M);
      for(let i=0;i<D.length;i+=33){const nx=M[0]*D[i+3]+M[4]*D[i+4]+M[8]*D[i+5],ny=M[1]*D[i+3]+M[5]*D[i+4]+M[9]*D[i+5],nz=M[2]*D[i+3]+M[6]*D[i+4]+M[10]*D[i+5],wx=M[0]*D[i]+M[4]*D[i+1]+M[8]*D[i+2]+M[12],wy=M[1]*D[i]+M[5]*D[i+1]+M[9]*D[i+2]+M[13],wz=M[2]*D[i]+M[6]*D[i+1]+M[10]*D[i+2]+M[14];
        if(nx*(eye[0]-wx)+ny*(eye[1]-wy)+nz*(eye[2]-wz)<=0)continue;const s=T[n]||(T[n]={p:[0,0,0,0,0,0]});let ok=true,z=0;for(let j=0;j<3;j++){const a=D[i+j*11],b2=D[i+j*11+1],c=D[i+j*11+2],w=q[3]*a+q[7]*b2+q[11]*c+q[15];if(w<.15){ok=false;break}s.p[j*2]=((q[0]*a+q[4]*b2+q[8]*c+q[12])/w*.5+.5)*W;s.p[j*2+1]=(.5-(q[1]*a+q[5]*b2+q[9]*c+q[13])/w*.5)*H;z+=w}if(!ok)continue;
        const ar=(s.p[2]-s.p[0])*(s.p[5]-s.p[1])-(s.p[4]-s.p[0])*(s.p[3]-s.p[1]);if(Math.abs(ar)<1.2)continue;let li=.38+.12*ny+.62*Math.max(0,nx*L[0]+ny*L[1]+nz*L[2])+D[i+10]*1.2;const f=clamp((z/3-far*.45)/(far*.55),0,1);const cc=[0,1,2].map(j=>{let v=D[i+6+j]*li;if(t)v=lerp(v,t[j],t[3]);return Math.min(255,lerp(v,fog[j],f)*255)|0});s.c=al<1?`rgba(${cc},${al})`:`rgb(${cc})`;s.z=z;n++}}
    const A=T.slice(0,n).sort((a,b2)=>b2.z-a.z);g.lineWidth=.7;for(const s of A){g.fillStyle=g.strokeStyle=s.c;g.beginPath();g.moveTo(s.p[0],s.p[1]);g.lineTo(s.p[2],s.p[3]);g.lineTo(s.p[4],s.p[5]);g.closePath();g.fill();if(s.c[3]!=='a')g.stroke()}
    g.globalCompositeOperation='lighter';for(let i=0;i<this.lines.length;i+=22){const l=this.lines,a=this.proj([l[i],l[i+1],l[i+2]]),b2=this.proj([l[i+11],l[i+12],l[i+13]]);if(a&&b2){g.strokeStyle=`rgb(${[6,7,8].map(j=>Math.min(255,l[i+j]*255)|0)})`;g.lineWidth=1.4;g.beginPath();g.moveTo(a[0]*k,a[1]*k);g.lineTo(b2[0]*k,b2[1]*k);g.stroke()}}
    for(const [c,r,col,kk] of this.glows){const p=this.proj(c);if(!p)continue;const R=r/p[2]*H*1.1,s=col.map(x=>x*255*Math.min(1,kk)|0),q=g.createRadialGradient(p[0]*k,p[1]*k,0,p[0]*k,p[1]*k,R);q.addColorStop(0,`rgb(${s})`);q.addColorStop(1,'rgb(0,0,0)');g.fillStyle=q;g.beginPath();g.arc(p[0]*k,p[1]*k,R,0,TAU);g.fill()}g.globalCompositeOperation='source-over'}
};
/* orbit camera shared by the builder, the arena and the home screen */
class Orbit{constructor(o){Object.assign(this,{yaw:.7,pitch:.45,dist:8,at:[0,.6,0],min:2.5,max:40},o)}
  get(){const c=Math.cos(this.pitch);return{eye:[this.at[0]-Math.cos(this.yaw)*c*this.dist*-1,this.at[1]+Math.sin(this.pitch)*this.dist,this.at[2]+Math.sin(this.yaw)*c*this.dist],at:this.at}}
  drag(dx,dy){this.yaw+=dx*.008;this.pitch=clamp(this.pitch+dy*.007,-.25,1.5)}
  pan(dx,dy){const k=this.dist*.0016,r=[Math.sin(this.yaw),0,-Math.cos(this.yaw)],f=[Math.cos(this.yaw),0,Math.sin(this.yaw)];this.at=V3.ma(V3.ma(this.at,r,-dx*k),f,-dy*k)}
  zoom(f){this.dist=clamp(this.dist*f,this.min,this.max)}}

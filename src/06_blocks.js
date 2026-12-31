/* ===== Block editor: drag, snap, nest ===== */
class BlockEditor{
  constructor(o){Object.assign(this,o);/* get(): program|null, changed(), pins(kind), ports(kind), mode */ this.cat=null;this.sel=null;this.build()}
  build(){this.root=h('div',{class:'blocks'},this.side=h('div',{class:'bk-side'},this.cats=h('div',{class:'bk-cats',role:'tablist'}),this.pal=h('div',{class:'bk-pal'})),this.ws=h('div',{class:'bk-ws',tabindex:'0','aria-label':'Program workspace'}));
    this.root.addEventListener('pointerdown',e=>this.down(e));this.ws.addEventListener('keydown',e=>{if(e.target.matches('input,select'))return;if((e.key==='Delete'||e.key==='Backspace')&&this.sel){e.preventDefault();e.stopPropagation();this.removeSel()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&this.sel){e.preventDefault();e.stopPropagation();this.dupSel()}})}
  defs(cat){return Object.values(B).filter(d=>d.cat===cat&&(!d.on||d.on===this.mode)&&!d.hide)}
  render(){const cats=BCATS.filter(c=>this.defs(c[0]).length);if(!cats.some(c=>c[0]===this.cat))this.cat=cats[0][0];
    this.cats.replaceChildren(...cats.map(([k,n,col])=>h('button',{class:'bk-cat'+(k===this.cat?' on':''),type:'button',role:'tab','aria-selected':k===this.cat?'true':'false',style:`--c:${col}`,data:{cat:k},onclick:()=>{this.cat=k;this.render()}},h('i'),n)));
    this.pal.replaceChildren(...this.defs(this.cat).map(d=>this.node(b(d.id,this.defaults(d)),true)),this.cat==='vars'?btn('New variable','plus',()=>this.newVar(),'small'):'',h('p',{class:'bk-hint'},'Drag a block into the program, or press Enter on it to add it at the end.'));
    this.draw()}
  defaults(d){const o={};for(const k in d.args){const a=d.args[k];if(a.t==='pin'){const L=this.pins(a.k).filter(x=>!Object.values(o).includes(x)),no=/\d+$/.exec(a.d)[0],led=a.d==='D13'&&this.led&&this.led();o[k]=L.includes(a.d)?a.d:led&&L.includes(led)?led:(a.k!=='a'&&L.find(x=>/^[A-Z]+/.exec(x)[0]!=='A'&&/\d+$/.exec(x)[0]===no))||L[0]||a.d}if(a.t==='port'){const L=this.ports(a.k);if(L.length)o[k]=(L.find(x=>x.fit&&x.fit(d.id))||L[0]).v}if(a.t==='var'){const p=this.get();o[k]=p&&p.vars[0]||'x'}}return o}
  draw(){const p=this.get(),y=this.ws.scrollTop;if(!p){this.ws.replaceChildren(h('div',{class:'empty'},this.emptyText||'Add a microprocessor to write a program for it.'));return}
    const stack=(k,title,sub)=>h('section',{class:'hat'},h('header',null,h('b',null,title),h('span',null,sub)),this.list(p[k],k));
    this.ws.replaceChildren(stack('setup','When powered on','runs once'),stack('loop','Repeat forever','runs again and again'));this.ws.scrollTop=y}
  list(arr,key){const e=h('div',{class:'bk-list',data:{key}});e._arr=arr;for(const n of arr)e.append(this.node(n));if(!arr.length)e.append(h('div',{class:'bk-drop'},'Drop blocks here'));return e}
  node(n,pal){const d=B[n.t],e=h('div',{class:`bk k-${d.kind}`+(this.sel===n.id?' sel':''),style:`--c:${BCOL[d.cat]}`,data:{id:n.id}});e._n=n;e._pal=pal;
    if(pal){e.tabIndex=0;e.setAttribute('role','button');e.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target===e){ev.preventDefault();this.quickAdd(n)}})}
    const line=h('div',{class:'bk-line'});for(const tok of d.text.split(/(%[a-z]+)/)){const m=/^%([a-z]+)$/.exec(tok);if(m&&d.args[m[1]])line.append(this.slot(n,m[1],d.args[m[1]],pal));else if(tok.trim())line.append(h('span',null,tok.trim()))}
    e.append(line);(d.bodies||[]).forEach((x,i)=>{if(i)e.append(h('div',{class:'bk-line'},h('span',null,'else')));if(!pal)e.append(this.list(n[x],x));else e.append(h('div',{class:'bk-stub'}))});
    if(d.bodies&&!pal)e.append(h('div',{class:'bk-foot'}));return e}
  slot(n,k,a,pal){const v=n.a[k],set=x=>{n.a[k]=x;this.edited()};
    if(v&&typeof v==='object'){const s=h('span',{class:'slot full'},this.node(v,false));s._slot=[n,k,a];return s}
    if(a.t==='num'||a.t==='text'||a.t==='name'){const i=h('input',{class:'lit '+a.t,value:v??'',type:'text',inputmode:a.t==='num'?'decimal':'text',spellcheck:'false','aria-label':k,tabindex:pal?'-1':'0',readOnly:!!pal});const fit=()=>i.style.width=`calc(${clamp(i.value.length+.6,2,22)}ch + 18px)`;fit();
      if(!pal){i.addEventListener('input',()=>{fit();n.a[k]=a.t==='num'?num(i.value):i.value.slice(0,40);this.edited(true)});i.addEventListener('change',()=>{if(a.t==='num')i.value=fmt(n.a[k],4);if(a.t==='name'&&!i.value.trim()){i.value=n.a[k]=a.d}fit();this.edited()});i.addEventListener('keydown',ev=>{if(ev.key==='Enter')i.blur()})}
      const s=h('span',{class:'slot '+a.t},i);if(a.t!=='name')s._slot=[n,k,a];return s}
    if(a.t==='bool'){const s=h('span',{class:'slot bool'},'condition');s._slot=[n,k,a];return s}
    let opts;if(a.t==='opt')opts=a.o.map(o=>[o,o]);else if(a.t==='pin')opts=this.pins(a.k).map(o=>[o,o]);else if(a.t==='port')opts=this.ports(a.k).map(o=>[o.v,o.label]);else{const p=this.get();opts=(p?p.vars:['x']).map(o=>[o,o]);if(!pal)opts.push(['\u0001','new…'])}
    if(!opts.some(o=>o[0]===v))opts.unshift([v,v+' ?']);
    const s=h('select',{class:'lit sel-'+a.t,'aria-label':k,tabindex:pal?'-1':'0',onchange:async()=>{if(s.value==='\u0001'){const nv=await this.newVar();if(nv)set(nv);this.draw()}else set(s.value)}},opts.map(o=>h('option',{value:o[0],selected:o[0]===v},o[1])));return h('span',{class:'slot opt'},s)}
  async newVar(){const n=await askText('Name the variable','count','Create');if(!n)return null;const v=n.replace(/[^\w ]/g,'').trim().slice(0,16);if(!v)return null;const p=this.get();if(!p)return null;if(!p.vars.includes(v))p.vars.push(v);this.edited();this.render();return v}
  edited(soft){this.changed(soft)}
  quickAdd(n){const p=this.get();if(!p)return;const d=B[n.t];if(d.kind==='s'||d.kind==='c'){const m=this.copy(n);p.loop.push(m);this.sel=m.id;this.edited();this.draw();Sfx.drop()}else toast('Drag this one into a slot of another block.')}
  copy(n){const m=clone(n);const re=x=>{x.id=uid('b');for(const k in x.a)if(x.a[k]&&typeof x.a[k]==='object')re(x.a[k]);for(const q of B[x.t].bodies||[])(x[q]||[]).forEach(re)};re(m);return m}
  find(id){let r=null;const p=this.get();if(!p)return null;walkBlocks(p,(n,list)=>{if(n.id===id)r={n,list}});if(r&&!r.list)walkBlocks(p,m=>{for(const k in m.a)if(m.a[k]===r.n)r.own=[m,k]});return r}
  detach(id){const f=this.find(id);if(!f)return null;if(f.list)f.list.splice(f.list.indexOf(f.n),1);else if(f.own)f.own[0].a[f.own[1]]=B[f.own[0].t].args[f.own[1]].d;return f.n}
  removeSel(){if(this.detach(this.sel)){this.sel=null;this.edited();this.draw();Sfx.del()}}
  dupSel(){const f=this.find(this.sel);if(f&&f.list){const m=this.copy(f.n);f.list.splice(f.list.indexOf(f.n)+1,0,m);this.sel=m.id;this.edited();this.draw();Sfx.drop()}}
  down(e){if(e.button)return;const el=e.target.closest('.bk');if(!el||!this.root.contains(el)){if(this.ws.contains(e.target)&&this.sel){this.sel=null;$$('.bk.sel',this.ws).forEach(x=>x.classList.remove('sel'))}return}
    if(!el._pal&&e.target.matches('input,select,option'))return;Sfx.init();
    if(!el._pal){this.sel=el._n.id;$$('.bk.sel',this.ws).forEach(x=>x.classList.remove('sel'));el.classList.add('sel');this.ws.focus({preventScroll:true})}
    const r=el.getBoundingClientRect(),d={el,n:el._n,pal:el._pal,sx:e.clientX,sy:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,id:e.pointerId};if(e.pointerType==='touch'&&el._pal)el.style.touchAction='none';e.preventDefault();
    const mv=ev=>{if(ev.pointerId!==d.id)return;if(!d.on){if(Math.hypot(ev.clientX-d.sx,ev.clientY-d.sy)<5)return;if(!this.get())return;this.startDrag(d)}this.dragTo(d,ev.clientX,ev.clientY)},up=ev=>{if(ev.pointerId!==d.id)return;removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);if(d.on)this.endDrag(d,ev.type==='pointercancel')};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)}
  startDrag(d){d.on=true;Sfx.pick();const g=d.el.cloneNode(true);g.classList.add('ghost');g.style.width='max-content';$$('select',d.el).forEach((s,i)=>$$('select',g)[i].value=s.value);document.body.append(g);d.ghost=g;if(!d.pal)d.el.classList.add('lifting');document.body.classList.add('dragging');this.mark=h('div',{class:'bk-mark'})}
  dragTo(d,x,y){d.ghost.style.transform=`translate(${x-d.ox}px,${y-d.oy}px)`;const kind=B[d.n.t].kind,stmt=kind==='s'||kind==='c';this.mark.remove();$$('.slot.hit',this.ws).forEach(s=>s.classList.remove('hit'));d.to=null;
    const r=this.ws.getBoundingClientRect();if(x>r.left&&x<r.right){if(y<r.top+40)this.ws.scrollTop-=9;else if(y>r.bottom-40)this.ws.scrollTop+=9}
    if(x<r.left||x>r.right||y<r.top||y>r.bottom){d.ghost.classList.toggle('kill',!d.pal);return}d.ghost.classList.remove('kill');
    const own=q=>!d.pal&&d.el.contains(q);
    if(stmt){// find the deepest list near the pointer
      const px=x-d.ox+16,py=y-d.oy+8;let best=null;for(const l of $$('.bk-list',this.ws)){if(own(l))continue;const q=l.getBoundingClientRect();if(py>=q.top-12&&py<=q.bottom+12&&px>=q.left-60&&px<=q.right+40){const a=q.width*q.height;if((!best||a<best.a)&&(px>=q.left-14||l.dataset.key==='loop'||l.dataset.key==='setup'))best={l,a}}}
      if(!best){const ls=$$('.hat>.bk-list',this.ws);best={l:ls[ls.length-1]}}
      const kids=[...best.l.children].filter(k=>k.classList.contains('bk')&&k!==d.el);let i=0;for(const k of kids){const q=k.getBoundingClientRect();if(py>q.top+Math.min(q.height/2,24))i++}
      if(kids[i])kids[i].before(this.mark);else best.l.append(this.mark);d.to={list:best.l._arr,before:kids[i]?kids[i]._n:null}}
    else{let best=null;for(const s of $$('.slot',this.ws)){if(!s._slot||own(s))continue;if(!this.fits(kind,s._slot[2].t))continue;const q=s.getBoundingClientRect(),dx=Math.max(q.left-x,0,x-q.right),dy=Math.max(q.top-y,0,y-q.bottom),dist=Math.min(Math.hypot(dx,dy),Math.hypot(Math.max(q.left-(x-d.ox+8),0,(x-d.ox+8)-q.right),Math.max(q.top-y,0,y-q.bottom)));if(dist<34){const k=dist+q.width*q.height*.0002;if(!best||k<best.k)best={s,k}}}if(best){best.s.classList.add('hit');d.to={slot:best.s._slot}}}}
  fits(kind,t){return t==='num'?kind==='n'||kind==='b':t==='bool'?kind==='b'||kind==='n':t==='text'?true:false}
  endDrag(d,cancel){d.ghost.remove();this.mark.remove();document.body.classList.remove('dragging');d.el.classList.remove('lifting');$$('.slot.hit',this.ws).forEach(s=>s.classList.remove('hit'));if(cancel){this.draw();return}
    const kill=d.ghost.classList.contains('kill');if(!d.to&&!kill){this.draw();return}
    let n=d.n;if(d.pal)n=this.copy(n);else{if(kill){this.detach(n.id);this.sel=null;this.edited();this.draw();Sfx.del();return}this.detach(n.id)}
    if(d.to.list){const i=d.to.before?d.to.list.indexOf(d.to.before):-1;if(i<0)d.to.list.push(n);else d.to.list.splice(i,0,n)}else{const [m,k]=d.to.slot;m.a[k]=n}
    this.sel=n.id;this.edited();this.draw();Sfx.drop()}
  highlight(id){if(this.hl===id)return;this.hl=id;const o=$('.bk.run',this.ws);if(o)o.classList.remove('run');if(id){const e=this.ws.querySelector(`[data-id="${id}"]`);if(e)e.classList.add('run')}}
}

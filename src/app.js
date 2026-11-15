(function(){
'use strict';
/* iTOP Pavers site script. Every module enhances static HTML rendered by build.py and only runs if its markup is on the page. */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let DATA={}; try{const n=$('#site-data');if(n)DATA=JSON.parse(n.textContent);}catch(_){}
const COLLS=DATA.colls||[], BORD=DATA.bord||[];
const texSrc=(cid,col,t)=>`/img/pavers/${cid}-${col}${t==='p'?'-p':t?'-t':''}.webp`;
const design=COLLS.length?{coll:COLLS[0],color:COLLS[0].c[0],border:BORD[0],pat:(COLLS[0].pats||[])[0],used:false}:null;
const designText=()=>design?`${design.coll.name} · ${design.color[1]}${design.pat&&DATA.patn?` · ${DATA.patn[design.pat]}`:''} · ${design.border.name} border`:'';
const labApi={pending:null};  /* paver picker -> 3D paver studio */
const sx3d={};
try{const s=sessionStorage.getItem('itop-design');if(s&&design){const d=JSON.parse(s);const c=COLLS.find(x=>x.id===d.c);if(c){design.coll=c;design.color=c.c.find(x=>x[0]===d.col)||c.c[0];design.border=BORD.find(b=>b.id===d.b)||BORD[0];design.pat=d.p||design.pat;design.used=!!d.u;}}}catch(_){}
const saveDesign=()=>{try{sessionStorage.setItem('itop-design',JSON.stringify({c:design.coll.id,col:design.color[0],b:design.border.id,p:design.pat,u:design.used}));}catch(_){}};

/* ---------------- paver pattern thumbnails (canvas[data-pat]) ---------------- */
function layout(kind,x0,x1,y0,y1){
  const out=[], m=1.6, keep=(x,y)=>x>x0-m&&x<x1+m&&y>y0-m&&y<y1+m;
  if(kind==='h45'||kind==='h90'){
    const rot=kind==='h45', c=Math.SQRT1_2;
    let R=Math.max(Math.abs(x0),Math.abs(x1),Math.abs(y0),Math.abs(y1))+4; if(rot)R*=1.5; R=Math.ceil(R);
    const sR=Math.ceil(R/2)+1;
    for(let s=-sR;s<=sR;s++)for(let k=-R-2;k<=R+2;k++){const ox=k+2*s, oy=k-2*s;
      for(let q=0;q<2;q++){const x=q?ox+.5:ox+1, y=q?oy+2:oy+.5, r=q?Math.PI/2:0;let X=x,Y=y,Rr=r; if(rot){X=c*(x-y);Y=c*(x+y);Rr=r+Math.PI/4;} if(keep(X,Y))out.push({x:X,y:Y,rot:Rr});}}
  }else if(kind==='bond'){
    for(let r=Math.floor(y0)-2;r<=Math.ceil(y1)+2;r++){const off=((r%2)+2)%2;for(let c=Math.floor(x0/2)-2;c<=Math.ceil(x1/2)+2;c++){const x=2*c+off+1,y=r+.5;if(keep(x,y))out.push({x,y,rot:0});}}
  }else{
    for(let i=Math.floor(x0/2)-2;i<=Math.ceil(x1/2)+2;i++)for(let j=Math.floor(y0/2)-2;j<=Math.ceil(y1/2)+2;j++){
      const P=((i+j)%2+2)%2===0?[[2*i+1,2*j+.5,0],[2*i+1,2*j+1.5,0]]:[[2*i+.5,2*j+1,Math.PI/2],[2*i+1.5,2*j+1,Math.PI/2]];
      for(const [x,y,r] of P) if(keep(x,y))out.push({x,y,rot:r});}
  }
  return out;
}
function shadeRGB(hex,f){const n=parseInt(hex.slice(1),16);const t=v=>clamp(Math.round(v*f),0,255);return `rgb(${t(n>>16)},${t(n>>8&255)},${t(n&255)})`;}
function drawPattern(cv){
  const w=cv.clientWidth, h=cv.clientHeight; if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,2); cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr);
  const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0);
  const u=+cv.dataset.u||11, col=cv.dataset.col;
  g.fillStyle=shadeRGB(col,.5); g.fillRect(0,0,w,h);
  const pts=layout(cv.dataset.pat,-w/u/2-1,w/u/2+1,-h/u/2-1,h/u/2+1);
  let seed=7; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
  g.save(); g.translate(w/2,h/2);
  for(const p of pts){g.save();g.translate(p.x*u,p.y*u);g.rotate(p.rot);const x=-u+.7,y=-u/2+.7,pw=2*u-1.4,ph=u-1.4;
    g.fillStyle=shadeRGB(col,.86+rnd()*.2);g.fillRect(x,y,pw,ph);g.fillStyle='rgba(255,255,255,.14)';g.fillRect(x,y,pw,1);g.fillRect(x,y,1,ph);
    g.fillStyle='rgba(0,0,0,.22)';g.fillRect(x,y+ph-1,pw,1);g.fillRect(x+pw-1,y,1,ph);g.restore();}
  g.restore();
}
const redrawPatterns=()=>$$('canvas[data-pat]').forEach(drawPattern);
if($('canvas[data-pat]')){redrawPatterns();let rpT;addEventListener('resize',()=>{clearTimeout(rpT);rpT=setTimeout(redrawPatterns,150);});}

/* ---------------- navigation ---------------- */
const hdr=$('#hdr'), scrim=$('.scrim'), burger=$('.burger'), mnav=$('#mnav');
let openId=null, closeT=null, openT=null;
const btnFor=id=>document.querySelector('[data-mega="'+id+'"]');
function openMega(id){clearTimeout(closeT);if(openId===id)return;if(openId){$('#'+openId).classList.remove('open');btnFor(openId).setAttribute('aria-expanded','false');}
  openId=id;$('#'+id).classList.add('open');btnFor(id).setAttribute('aria-expanded','true');hdr.classList.add('mega-open');scrim.classList.add('on');}
function closeMega(){clearTimeout(openT);if(!openId)return;$('#'+openId).classList.remove('open');btnFor(openId).setAttribute('aria-expanded','false');openId=null;hdr.classList.remove('mega-open');scrim.classList.remove('on');}
function setMenu(on){burger.setAttribute('aria-expanded',on);burger.setAttribute('aria-label',on?'Close menu':'Open menu');
  if(on){document.documentElement.style.setProperty('--hb',hdr.getBoundingClientRect().bottom+'px');closeMega();}
  mnav.classList.toggle('open',on);document.documentElement.classList.toggle('lock',on);}
if(hdr){
  $$('[data-mega]').forEach(b=>{
    b.addEventListener('click',()=>{openId===b.dataset.mega?closeMega():openMega(b.dataset.mega);});
    b.parentElement.addEventListener('mouseenter',()=>{if(!fine.matches)return;clearTimeout(openT);openT=setTimeout(()=>openMega(b.dataset.mega),openId?0:90);});
    b.parentElement.addEventListener('mouseleave',()=>clearTimeout(openT));
  });
  $$('.menu>li:not(.has-mega), .bar .brand, .bar-r').forEach(el=>el.addEventListener('mouseenter',()=>{if(fine.matches)closeMega();}));
  hdr.addEventListener('mouseleave',()=>{if(fine.matches)closeT=setTimeout(closeMega,200);});
  hdr.addEventListener('mouseenter',()=>clearTimeout(closeT));
  hdr.addEventListener('focusout',e=>{if(!hdr.contains(e.relatedTarget))closeMega();});
  $$('.mega a').forEach(a=>a.addEventListener('click',closeMega));
  scrim&&scrim.addEventListener('click',closeMega);
  burger&&burger.addEventListener('click',()=>setMenu(burger.getAttribute('aria-expanded')!=='true'));
  mnav&&mnav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
  addEventListener('resize',()=>{if(innerWidth>1200&&mnav&&mnav.classList.contains('open'))setMenu(false);});
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(openId){const b=btnFor(openId);closeMega();b.focus();}if(mnav&&mnav.classList.contains('open')){setMenu(false);burger.focus();}});
  /* sliding indicator */
  const ind=$('.nl-ind'), mn=$('.mainnav');
  if(ind&&mn){let hover=false;
    const to=el=>{if(!el||!el.offsetWidth){ind.classList.remove('on');return;}const r=el.getBoundingClientRect(),m=mn.getBoundingClientRect();ind.style.width=r.width+'px';ind.style.transform=`translateX(${(r.left-m.left).toFixed(1)}px)`;ind.classList.add('on');};
    const rest=()=>to($('.nl[aria-expanded="true"]')||$('.nl[data-active="1"]'));
    $$('.menu .nl').forEach(l=>{l.addEventListener('mouseenter',()=>{hover=true;to(l);});l.addEventListener('focus',()=>to(l));});
    mn.addEventListener('mouseleave',()=>{hover=false;rest();});
    new MutationObserver(()=>{if(!hover)rest();}).observe(mn,{subtree:true,attributes:true,attributeFilter:['aria-expanded']});
    addEventListener('resize',()=>{if(!hover)rest();}); if(document.fonts&&document.fonts.ready)document.fonts.ready.then(rest); rest();}
}

/* glass nav: thicken the glass while it floats over a light section so the white links keep their contrast */
function lum(c){const m=c.match(/[\d.]+/g);if(!m||(m[3]!==undefined&&+m[3]<.5))return -1;const [r,g,b]=m.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b;}
function hdrTone(){const w=hdr.querySelector('.bar .wrap');if(!w)return;const r=w.getBoundingClientRect();let lit=0,n=0;
  for(const f of [.015,.28,.5,.72,.985]){const els=document.elementsFromPoint(r.left+r.width*f,r.top+r.height/2);
    let L=-1;for(const e of els){if(hdr.contains(e))continue;if(/^(IMG|VIDEO|CANVAS|PICTURE|svg)$/.test(e.tagName)&&e.getBoundingClientRect().width>120){L=0;break;}
      const cs=getComputedStyle(e);if(cs.backgroundImage.indexOf('url(')>-1){L=0;break;}L=lum(cs.backgroundColor);if(L>=0)break;}
    if(L<0)L=lum(getComputedStyle(document.body).backgroundColor);n++;if(L>.35)lit++;}
  hdr.classList.toggle('on-light',lit>=3);hdr.classList.toggle('on-mixed',lit>0&&lit<3);}
/* ---------------- scroll-linked ---------------- */
const scrollers=[]; let ticking=false;
function onScroll(){ticking=false;const y=scrollY;if(hdr){hdr.classList.toggle('scrolled',y>40);const max=document.documentElement.scrollHeight-innerHeight;hdr.style.setProperty('--p',max>0?Math.min(1,y/max).toFixed(4):0);hdrTone();}scrollers.forEach(f=>f());}
addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(onScroll);}},{passive:true});
addEventListener('resize',()=>requestAnimationFrame(onScroll));
const stepsEl=$('#steps'); if(stepsEl)scrollers.push(()=>{const r=stepsEl.getBoundingClientRect();stepsEl.style.setProperty('--sp',clamp((innerHeight*.85-r.top)/(r.height+innerHeight*.35),0,1).toFixed(3));});
/* reveal-on-scroll is pure CSS (animation-timeline: view()) so it never forces layout */


/* reliable in-page scrolling: sections use content-visibility, so heights settle while scrolling.
   Scroll, then re-check and correct until the target sits just under the floating header. */
function goTo(el,focusSel){
  if(!el)return;
  const off=()=>el.getBoundingClientRect().top-(innerWidth<760?78:96);
  scrollBy({top:off(),behavior:reduce?'auto':'smooth'});
  let n=0;const fix=()=>{const d=off();if(Math.abs(d)>3&&n++<8){scrollBy({top:d,behavior:'auto'});setTimeout(fix,140);}else if(focusSel){const f=el.querySelector(focusSel);f&&f.focus({preventScroll:true});}};
  setTimeout(fix,reduce?60:650);
}
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||a.getAttribute('href').length<2)return;const t=document.querySelector(a.getAttribute('href'));if(!t)return;e.preventDefault();goTo(t);history.replaceState(null,'',a.getAttribute('href'));});
/* ---------------- quote form ---------------- */
function selectType(t){const r=$$('input[name="type"]').find(i=>i.value===t);if(r)r.checked=true;try{sessionStorage.setItem('itop-type',t);}catch(_){}}
document.addEventListener('click',e=>{const a=e.target.closest('[data-q]');if(a)selectType(a.dataset.q);});
function renderDesignBox(){
  const box=$('#designBox'); if(!box)return;
  box.innerHTML=design&&design.used
    ?`<div class="design-chip"><img src="${texSrc(design.coll.id,design.color[0],1)}" alt=""><div><small>Paver selection</small><b>${esc(designText())}</b><a href="/styles/">Change</a></div></div>`
    :`<div class="design-chip"><div><small>No paver style yet</small><b>Want to pick a style and colour first?</b><a href="/styles/">Browse paver styles</a></div></div>`;
}
const qform=$('#qform');
if(qform){
  try{const t=sessionStorage.getItem('itop-type');if(t)selectType(t);}catch(_){}
  renderDesignBox();
  let qStep=1; const qBack=$('#qBack'), qNext=$('#qNext');
  const showStep=(n,focus)=>{qStep=n;$$('#qform fieldset').forEach(f=>f.hidden=+f.dataset.step!==n);$$('#qsteps li').forEach((li,i)=>{li.className=i+1<n?'past':i+1===n?'on':'';});
    qBack.hidden=n===1;qNext.innerHTML=n===3?'Request my estimate <svg aria-hidden="true"><use href="#i-arrow"/></svg>':'Next <svg aria-hidden="true"><use href="#i-right"/></svg>';
    if(n===2)renderDesignBox();if(focus){const c=$('#qcard').getBoundingClientRect();if(c.top<70)scrollTo({top:scrollY+c.top-90,behavior:reduce?'auto':'smooth'});const el=$(`#qform fieldset[data-step="${n}"]`).querySelector('input,textarea');el&&el.focus({preventScroll:true});}};
  const setErr=(id,msg)=>{const el=$('#e-'+id);if(el)el.textContent=msg;const f=$('#f-'+id);if(f){if(msg)f.setAttribute('aria-invalid','true');else f.removeAttribute('aria-invalid');}return !msg;};
  const validate=n=>{const v=id=>$('#'+id).value.trim();
    if(n===1)return setErr('type',$('input[name="type"]:checked')?'':'Choose the project closest to yours.');
    if(n===2)return setErr('time',$('input[name="time"]:checked')?'':'Pick a rough start time. “Just exploring” is fine.');
    let ok=true,first=null;const chk=(id,cond,msg)=>{if(!setErr(id,cond?'':msg)){ok=false;first=first||$('#f-'+id);}};
    chk('name',v('f-name'),'Enter your name so we know who to ask for.');
    const ph=v('f-phone'),d=ph.replace(/\D/g,'');
    chk('phone',/^\+?[\d\s().-]+$/.test(ph)&&d.length>=7&&d.length<=15,'Enter a phone number we can reach you on.');
    chk('addr',v('f-addr').length>=5,'Enter the street address where the work will be done.');
    chk('email',/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('f-email')),'Enter an email like name@example.com.');
    chk('zip',/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(v('f-zip')),'Enter your ZIP or postal code.');
    if(first)first.focus();return ok;};
  qform.addEventListener('submit',e=>{
    e.preventDefault(); if(!validate(qStep))return; if(qStep<3){showStep(qStep+1,true);return;}
    const full=$('#f-name').value.trim(),name=full.split(' ')[0],type=$('input[name="type"]:checked').value;
    const val=n=>{const r=$(`input[name="${n}"]:checked`);return r?r.value:'Not given';};
    /* TODO(client): post to GoHighLevel. Until then the request goes through the visitor's own email app so no lead is lost. */
    const body=[`Project: ${type}`,`Size: ${val('size')}`,`Start: ${val('time')}`,design&&design.used?`Pavers: ${designText()}`:'',`Notes: ${$('#f-msg').value.trim()||'None'}`,'',`Name: ${full}`,`Phone: ${$('#f-phone').value.trim()}`,`Project address: ${$('#f-addr').value.trim()}`,`Email: ${$('#f-email').value.trim()}`,`ZIP / postal code: ${$('#f-zip').value.trim()}`].filter(Boolean).join('\n');
    const mail=`mailto:info@itoppavers.com?subject=${encodeURIComponent('Free estimate request: '+type)}&body=${encodeURIComponent(body)}`;
    $('#qcard').innerHTML=`<div class="done" aria-live="polite"><p class="eyebrow">Almost done</p><h3>Thanks, ${esc(name)}. One last step.</h3><p>Send your request to our office and we’ll call you within one business day to book your free on-site visit.</p>
      <div class="done-sum"><b>${esc(type)}</b>${design&&design.used?`<span>${esc(designText())}</span>`:''}</div>
      <div class="ctas"><a class="btn btn-primary" href="${mail}">Send my request <svg aria-hidden="true"><use href="#i-arrow"/></svg></a><a class="btn btn-ghost" href="tel:+19045259191"><svg aria-hidden="true"><use href="#i-phone"/></svg>Call (904) 525-9191</a></div></div>`;
  });
  qBack.addEventListener('click',()=>showStep(qStep-1,true));
  qform.addEventListener('input',e=>{const t=e.target;if(t.getAttribute('aria-invalid')){t.removeAttribute('aria-invalid');const m=$('#e-'+t.id.slice(2));if(m)m.textContent='';}});
  qform.addEventListener('change',e=>{if(e.target.name==='type')setErr('type','');if(e.target.name==='time')setErr('time','');});
}

/* ---------------- photo galleries: filters + one shared lightbox (projects, design ideas, strips) ---------------- */
const galleries=$$('[data-gallery]');
if(galleries.length){
  const lb=$('#lightbox'), lbImg=$('#lbImg'), lbCap=$('#lbCap'); let cur=[], lbI=0, from=null;
  const show=i=>{lbI=(i+cur.length)%cur.length;const t=cur[lbI];lbImg.src=`/img/${t.dataset.img}${t.dataset.full==='1'?'':'-sm'}.webp${DATA.imgv?'?v='+DATA.imgv:''}`;
    lbImg.alt=t.dataset.ex?`${t.dataset.title} (example design)`:`${t.dataset.title} by iTOP Pavers`;
    lbCap.innerHTML=`<small>${esc(t.dataset.f)} · ${lbI+1} / ${cur.length}</small><b>${esc(t.dataset.title)}</b><span>${esc(t.dataset.sub)}</span>`;};
  const close=()=>{lb.hidden=true;document.documentElement.classList.remove('lock');from&&from.focus();};
  galleries.forEach(g=>{
    const tiles=[...g.querySelectorAll('.proj')], filters=g.querySelector('.filters');
    if(filters)filters.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;filters.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
      const f=b.dataset.f;tiles.forEach(t=>{t.hidden=!(f==='All'||t.dataset.f===f);t.classList.toggle('big',f==='All'&&t.dataset.i==='0'&&t.dataset.big!=='0');});});
    tiles.forEach(t=>{if(!t.classList.contains('big'))t.dataset.big='0';});
    if(lb)g.addEventListener('click',e=>{const t=e.target.closest('.proj');if(!t)return;from=document.activeElement;cur=tiles.filter(x=>!x.hidden);show(cur.indexOf(t));lb.hidden=false;document.documentElement.classList.add('lock');$('#lbClose').focus();});
  });
  if(lb){$('#lbClose').addEventListener('click',close);$('#lbPrev').addEventListener('click',()=>show(lbI-1));$('#lbNext').addEventListener('click',()=>show(lbI+1));
    lb.addEventListener('click',e=>{if(e.target===lb)close();});
    document.addEventListener('keydown',e=>{if(lb.hidden)return;if(e.key==='Escape')close();else if(e.key==='ArrowLeft')show(lbI-1);else if(e.key==='ArrowRight')show(lbI+1);});}
}

/* ---------------- service-area map highlight ---------------- */
if($('#towns')){
  const hl=(n,on)=>$$(`#map [data-town="${n}"], #towns [data-town="${n}"]`).forEach(x=>x.classList.toggle('hl',on));
  $$('#towns li, #map .town').forEach(el=>{const n=el.dataset.town;['mouseenter','focus'].forEach(ev=>el.addEventListener(ev,()=>hl(n,true)));['mouseleave','blur'].forEach(ev=>el.addEventListener(ev,()=>hl(n,false)));});
}

/* ---------------- installation patterns drawn to scale (2D canvas, sizes in inches) ---------------- */
const PATN=DATA.patn||{};
const mkRnd=s=>()=>((s=(s*16807)%2147483647)/2147483647);
/* rects [x,y,w,h] covering [x0,x1]x[y0,y1] (inches) for a pattern made of the collection's real units */
function paveRects(kind,units,x0,y0,x1,y1,seed){
  const r=mkRnd(seed||7),out=[];
  if(kind==='rb'){const u=units[units.length-1],L=Math.max(...u),S=Math.min(...u);
    for(let y=Math.floor(y0/S)*S,i=0;y<y1;y+=S,i++){const off=((Math.round(y/S)%2)+2)%2*L/2;for(let x=Math.floor(x0/L)*L-off;x<x1;x+=L)out.push([x,y,L,S]);}}
  else if(kind==='stack'||kind==='diag'){const u=units.find(u=>u[0]===u[1])||units[0];
    for(let y=Math.floor(y0/u[1])*u[1];y<y1;y+=u[1])for(let x=Math.floor(x0/u[0])*u[0];x<x1;x+=u[0])out.push([x,y,u[0],u[1]]);}
  else if(kind==='rr'){/* rows share the dimension every unit has; lengths vary at random */
    const S=units[0].find(d=>units.every(u=>u.includes(d))),Ls=units.map(u=>u[0]===S?u[1]:u[0]),mx=Math.max(...Ls);
    for(let y=Math.floor(y0/S)*S;y<y1;y+=S){let x=x0-r()*mx,last=-1;while(x<x1){let k=Math.floor(r()*Ls.length);if(k===last)k=(k+1)%Ls.length;last=k;out.push([x,y,Ls[k],S]);x+=Ls[k];}}}
  else if(kind==='herr'||kind==='h90'||kind==='h45'){/* lattice (a,a),(2a,-2a); H brick at 0,0 and V brick at 0,a (verified tiling) */
    const u=units.find(u=>Math.max(...u)===2*Math.min(...u))||units[0],a=Math.min(...u),R=Math.ceil(Math.max(Math.abs(x0),Math.abs(x1),Math.abs(y0),Math.abs(y1))/a)+4;
    for(let i=-2*R;i<=2*R;i++)for(let j=-R;j<=R;j++){const ox=(i+2*j)*a,oy=(i-2*j)*a;
      if(ox>x1+3*a||ox<x0-3*a||oy>y1+3*a||oy<y0-3*a)continue;out.push([ox,oy,2*a,a]);out.push([ox,oy+a,a,2*a]);}}
  else if(kind==='basket'){const u=units[0],a=Math.min(...u),b=2*a;
    for(let by=Math.floor(y0/b);by*b<y1;by++)for(let bx=Math.floor(x0/b);bx*b<x1;bx++){const x=bx*b,y=by*b;
      if(((bx+by)%2+2)%2===0){out.push([x,y,b,a]);out.push([x,y+a,b,a]);}else{out.push([x,y,a,b]);out.push([x+a,y,a,b]);}}}
  else if(kind==='ashlar'){/* greedy packing on a 12 in module with 12x12, 12x24, 24x12 and 24x24 units: never leaves a gap */
    const m=12,cw=Math.ceil((x1-x0)/m)+1,ch=Math.ceil((y1-y0)/m)+1,g=new Uint8Array(cw*ch),opts=[];
    units.forEach(u=>{opts.push([u[0]/m,u[1]/m]);if(u[0]!==u[1])opts.push([u[1]/m,u[0]/m]);});
    const fits=(x,y,w,h)=>{for(let b=0;b<h;b++)for(let a=0;a<w;a++){const X=x+a,Y=y+b;if(X<cw&&Y<ch&&g[Y*cw+X])return false;}return true;};
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){if(g[y*cw+x])continue;
      const o=opts.map(v=>[v,r()]).sort((p,q)=>p[1]-q[1]).map(v=>v[0]);let pick=[1,1];for(const v of o){if(fits(x,y,v[0],v[1])){pick=v;break;}}
      for(let b=0;b<pick[1];b++)for(let a=0;a<pick[0];a++){const X=x+a,Y=y+b;if(X<cw&&Y<ch)g[Y*cw+X]=1;}
      out.push([x0+x*m,y0+y*m,pick[0]*m,pick[1]*m]);}}
  return out;
}
/* colour palette sampled from the real Tremron product photo (skips the dark joint lines) */
const palCache={};
function paveePalette(src){
  if(palCache[src])return palCache[src];
  return palCache[src]=new Promise(res=>{const im=new Image();im.decoding='async';im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=20;const g=c.getContext('2d');
    g.drawImage(im,0,0,20,20);const d=g.getImageData(0,0,20,20).data,px=[];for(let i=0;i<d.length;i+=4)px.push([d[i],d[i+1],d[i+2],.3*d[i]+.59*d[i+1]+.11*d[i+2]]);
    px.sort((a,b)=>a[3]-b[3]);res(px.slice(Math.floor(px.length*.18),Math.floor(px.length*.97)));};im.onerror=()=>res([[205,187,156,180]]);im.src=src;});
}
const patchCache={};
function pavePatch(src){return patchCache[src]||(patchCache[src]=new Promise(res=>{const im=new Image();im.decoding='async';im.onload=()=>res(im);im.onerror=()=>res(null);im.src=src;}));}
/* how many inches of paver one patch square represents (roughly the photo's scale) */
const patchIn=c=>Math.max(4,Math.max(...c.units.flat())*.9);
const isPillow=s=>/pillow|split/i.test(s||'');
let _noise=null;function noiseTile(){if(_noise)return _noise;const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),d=g.createImageData(96,96);
  for(let i=0;i<d.data.length;i+=4){const v=128+(Math.random()-.5)*90;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255;}g.putImageData(d,0,0);return _noise=c;}
/* draw a pattern: o={kind,units,pal,patch,pin,surface,span (inches across),border:{pal,patch,pin,depth}|null}; each paver is cut from the real photo patches */
function paveDraw(cv,o){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const dpr=Math.min(devicePixelRatio||1,2);
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  const k=w/o.span,W=w/k,H=h/k,joint=Math.max(.9,k*.22),pillow=isPillow(o.surface),rad=pillow?Math.min(k*.7,5):Math.min(k*.18,1.6);
  g.fillStyle='#6f675d';g.fillRect(0,0,w,h);
  const r=mkRnd(13),bd=o.border?o.border.depth:0;
  const paver=(x,y,pw,ph,pal,im,pin)=>{
    const X=x*k+joint/2,Y=y*k+joint/2,PW=pw*k-joint,PH=ph*k-joint;if(PW<=0||PH<=0)return;
    if(im){const q=1/Math.max(pin,pw,ph),cw=pw*q,ch=ph*q,P=im.height,n=Math.max(1,Math.round(im.width/P)),idx=Math.floor(r()*n),u=r()*(1-cw),v=r()*(1-ch),f=.95+r()*.1;
      if(pillow){g.save();g.beginPath();g.roundRect?g.roundRect(X,Y,PW,PH,rad):g.rect(X,Y,PW,PH);g.clip();}
      g.drawImage(im,(idx+u)*P,v*P,cw*P,ch*P,X,Y,PW,PH);
      g.fillStyle=f<1?`rgba(0,0,0,${(1-f).toFixed(3)})`:`rgba(255,255,255,${((f-1)*.6).toFixed(3)})`;g.fillRect(X,Y,PW,PH);
      if(pillow)g.restore();}
    else{const c=pal[Math.floor(r()*pal.length)],f=.92+r()*.16;
      g.fillStyle=`rgb(${Math.min(255,c[0]*f)|0},${Math.min(255,c[1]*f)|0},${Math.min(255,c[2]*f)|0})`;
      g.beginPath();g.roundRect?g.roundRect(X,Y,PW,PH,rad):g.rect(X,Y,PW,PH);g.fill();}
    const lw=Math.max(1,k*(pillow?.32:.16));g.fillStyle='rgba(255,255,255,.16)';g.fillRect(X+rad*.5,Y,PW-rad,lw);g.fillRect(X,Y+rad*.5,lw,PH-rad);
    g.fillStyle='rgba(0,0,0,.2)';g.fillRect(X+rad*.5,Y+PH-lw,PW-rad,lw);g.fillRect(X+PW-lw,Y+rad*.5,lw,PH-rad);};
  /* field */
  g.save();g.beginPath();g.rect(bd*k,bd*k,(W-2*bd)*k,(H-2*bd)*k);g.clip();
  const rot=o.kind==='h45'||o.kind==='diag';
  if(rot){const cx=W/2,cy=H/2,D=Math.hypot(W,H)/2+24;g.translate(cx*k,cy*k);g.rotate(Math.PI/4);
    paveRects(o.kind==='h45'?'h90':'stack',o.units,-D,-D,D,D).forEach(q=>paver(q[0],q[1],q[2],q[3],o.pal,o.patch,o.pin));}
  else paveRects(o.kind,o.units,0,0,W,H).forEach(q=>paver(q[0],q[1],q[2],q[3],o.pal,o.patch,o.pin));
  g.restore();
  /* soldier-course border: 4x8 units standing perpendicular to each edge */
  if(o.border){const bp=o.border.pal,bi=o.border.patch,bn=o.border.pin||7.2,s=4;
    for(let x=0;x<W;x+=s){paver(x,0,s,bd,bp,bi,bn);paver(x,H-bd,s,bd,bp,bi,bn);}
    for(let y=bd;y<H-bd;y+=s){paver(0,y,bd,s,bp,bi,bn);paver(W-bd,y,bd,s,bp,bi,bn);}}
  /* fine surface grain */
  g.globalAlpha=o.patch?.05:pillow?.16:.11;g.globalCompositeOperation='multiply';g.fillStyle=g.createPattern(noiseTile(),'repeat');g.fillRect(0,0,w,h);
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
}
const paveSpan=(c,thumb)=>{const L=Math.max(...c.units.flat());return thumb?L*6:clamp(L*13,100,230);};
/* installation-pattern cards on service and styles pages */
if($('canvas[data-pv]')&&COLLS.length){
  const drawAll=()=>$$('canvas[data-pv]').forEach(cv=>{const c=COLLS.find(x=>x.id===cv.dataset.coll);if(!c)return;
    Promise.all([paveePalette(texSrc(c.id,c.c[0][0])),pavePatch(texSrc(c.id,c.c[0][0],'p'))]).then(([pal,patch])=>paveDraw(cv,{kind:cv.dataset.pv,units:c.units,pal,patch,pin:patchIn(c),surface:c.surface,span:paveSpan(c,false)*.62,border:null}));});
  const io='IntersectionObserver' in window?new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();drawAll();}},{rootMargin:'400px 0px'}):null;
  io?io.observe($('.pvs')):drawAll();let pvT;addEventListener('resize',()=>{clearTimeout(pvT);pvT=setTimeout(drawAll,180);});
}

/* ---------------- paver styles explorer ---------------- */
function radioKeys(group,sel,cb){group.addEventListener('keydown',e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!k)return;e.preventDefault();const bs=[...group.querySelectorAll(sel)];const i=(bs.findIndex(b=>b.getAttribute('aria-checked')==='true')+k+bs.length)%bs.length;cb(i,bs[i]);bs[i].focus();});}
const sxColls=$('#sxColls');
if(sxColls&&design){
  const sxSw=$('#sxSw'), sxTex=$('#sxTex'), sxInst=$('#sxInst'), sxBordEl=$('#sxBord'), sxPats=$('#sxPats'), sxPat=$('#sxPat'), stage=$('.sx-stage');
  if(!design.pat||!design.coll.pats.includes(design.pat))design.pat=design.coll.pats[0];
  let drawTok=0;
  const drawPatterns=()=>{const c=design.coll,tok=++drawTok,bt=design.border.tex;
    const bc=bt?COLLS.find(x=>x.id===bt[0]):null;
    const fP=texSrc(c.id,design.color[0],'p'),bP=bt?texSrc(bt[0],bt[1],'p'):fP,bTex=bt?texSrc(bt[0],bt[1]):texSrc(c.id,design.color[0]);
    Promise.all([paveePalette(texSrc(c.id,design.color[0])),paveePalette(bTex),pavePatch(fP),pavePatch(bP)]).then(([pal,bpal,patch,bpatch])=>{if(tok!==drawTok)return;
      const pin=patchIn(c),bpin=bc?patchIn(bc):pin;
      if(stage.classList.contains('mpat'))paveDraw(sxPat,{kind:design.pat,units:c.units,pal,patch,pin,surface:c.surface,span:paveSpan(c),border:{pal:bpal,patch:bpatch,pin:bpin,depth:8}});
      sxPats.querySelectorAll('.sx-p canvas').forEach(cv=>paveDraw(cv,{kind:cv.parentNode.dataset.k,units:c.units,pal,patch,pin,surface:c.surface,span:paveSpan(c,true),border:null}));
      const lo={coll:c,colName:design.color[1],pal,bpal,kind:design.pat,bMatch:!bt,bSurf:bc?bc.surface:c.surface,patch:patch?fP:null,bpatch:bpatch?bP:null,pin,bpin};
      if(labApi.set)labApi.set(lo);else labApi.pending=lo;});};
  let patsFor=null;
  const moreColls=$('#sxMoreColls');
  function openColls(v){if(!moreColls)return;sxColls.classList.toggle('open',v);moreColls.setAttribute('aria-expanded',v);moreColls.textContent=v?'Show fewer collections':`Show all ${COLLS.length} Tremron collections`;}
  if(moreColls){moreColls.addEventListener('click',()=>openColls(!sxColls.classList.contains('open')));}
  const render=()=>{
    const c=design.coll,col=design.color;if(!c.pats.includes(design.pat))design.pat=c.pats[0];
    sxColls.querySelectorAll('.sx-coll').forEach(b=>{const on=COLLS[+b.dataset.i]===c;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1;if(on&&!b.offsetHeight)openColls(true);});
    sxSw.innerHTML=c.c.map(x=>`<button type="button" class="sx-c" role="radio" aria-checked="${x===col}" tabindex="${x===col?0:-1}" aria-label="${esc(x[1])}" title="${esc(x[1])}"><img src="${texSrc(c.id,x[0],1)}" alt=""><i>${esc(x[1])}</i></button>`).join('');
    if(patsFor!==c){patsFor=c;sxPats.innerHTML=c.pats.map(k=>`<button type="button" class="sx-p" role="radio" data-k="${k}"><canvas aria-hidden="true"></canvas><i>${esc(PATN[k]||k)}</i></button>`).join('');}
    sxPats.querySelectorAll('.sx-p').forEach(b=>{const on=b.dataset.k===design.pat;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1;});
    $('#sxPatName').textContent=PATN[design.pat]||'';$('#sxMore').textContent=c.more&&c.more.length?`Also from Tremron: ${c.more.join(', ')}`:'';
    $('#spSizes').textContent=c.sizes;$('#spSurf').textContent=c.surface+(c.finish?` · ${c.finish}`:'');$('#spPats').textContent=c.pats.length+(c.more||[]).length;
    sxTex.classList.add('ld');const im=new Image();im.onload=()=>{sxTex.src=im.src;sxTex.alt=`${c.name} pavers in ${col[1]}, close-up`;sxTex.classList.remove('ld');};im.src=texSrc(c.id,col[0]);
    if(sxInst.dataset.c!==c.id){sxInst.dataset.c=c.id;sxInst.src=`/img/pavers/installed-${c.id}.webp`;sxInst.alt=`${c.name} pavers installed`;}
    $('#sxColl').textContent=`${c.name} · ${PATN[design.pat]||''}`;$('#sxColor').textContent=col[1];$('#sxColorName').textContent=col[1];$('#sxInstCap').textContent=`${c.name}, installed · Photo: Tremron`;
    const bt=b=>b.tex?texSrc(b.tex[0],b.tex[1],1):texSrc(c.id,col[0],1);
    sxBordEl.innerHTML=BORD.map(b=>`<button type="button" class="sx-c" role="radio" aria-checked="${b===design.border}" tabindex="${b===design.border?0:-1}" aria-label="${b.name} border" title="${b.name}"><img src="${bt(b)}" alt=""><i>${b.name}</i></button>`).join('');
    $('#sxBordName').textContent=design.border.name;$('#sumText').textContent=designText();
    drawPatterns();sx3d.set&&sx3d.set();saveDesign();renderDesignBox();
  };
  const setColl=i=>{const c=COLLS[i];if(c===design.coll)return;design.coll=c;design.color=c.c.find(x=>x[1]===design.color[1])||c.c[0];if(!c.pats.includes(design.pat))design.pat=c.pats[0];render();};
  const setCol=i=>{design.color=design.coll.c[i];render();}, setBord=i=>{design.border=BORD[i];render();}, setPat=i=>{design.pat=design.coll.pats[i];render();};
  sxColls.addEventListener('click',e=>{const b=e.target.closest('.sx-coll');if(b)setColl(+b.dataset.i);});
  sxSw.addEventListener('click',e=>{const b=e.target.closest('.sx-c');if(b)setCol([...sxSw.children].indexOf(b));});
  sxPats.addEventListener('click',e=>{const b=e.target.closest('.sx-p');if(b)setPat([...sxPats.children].indexOf(b));});
  sxBordEl.addEventListener('click',e=>{const b=e.target.closest('.sx-c');if(b)setBord([...sxBordEl.children].indexOf(b));});
  radioKeys(sxColls,'.sx-coll',(i,b)=>setColl(+b.dataset.i));radioKeys(sxSw,'.sx-c',setCol);radioKeys(sxPats,'.sx-p',setPat);radioKeys(sxBordEl,'.sx-c',setBord);
  $$('[data-sxv]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.sxv;$$('[data-sxv]').forEach(x=>x.setAttribute('aria-pressed',x===b));
    stage.classList.toggle('m3d',v==='3d');stage.classList.toggle('mpat',v==='pat');if(v==='pat')drawPatterns();sx3d.kick&&sx3d.kick();}));
  $('#useDesign').addEventListener('click',e=>{design.used=true;saveDesign();renderDesignBox();if(qform){e.preventDefault();e.stopPropagation();goTo($('#qcard'),'input,textarea');}});
  const lq=$('#labQuote');if(lq)lq.addEventListener('click',e=>{design.used=true;saveDesign();renderDesignBox();if(qform){e.preventDefault();e.stopPropagation();goTo($('#qcard'),'input,textarea');}});
  /* draw when the section comes near, and again on resize */
  if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();render();}},{rootMargin:'500px 0px'});io.observe(stage);}else render();
  let sxT;addEventListener('resize',()=>{clearTimeout(sxT);sxT=setTimeout(drawPatterns,180);});
}


/* ---------------- paver finder (3 questions -> collection, colour, layout) ---------------- */
const finder=$('#finderForm');
if(finder&&COLLS.length){
  const val=k=>finder.querySelector(`input[name="fd-${k}"]:checked`);
  const pick=()=>{const sp=val('space'),lk=val('look'),tn=val('tone');const c=COLLS.find(x=>x.id===lk.dataset.coll)||COLLS[0];
    const col=tn.dataset.tones.split(',').map(t=>c.c.find(x=>x[0]===t)).find(Boolean)||c.c[0];
    const lay=(c.id==='brick'||c.id==='park-plaza')?sp.dataset.pat:'Multi-size layout, planned with you';
    return {c,col,lay,space:sp.nextElementSibling.textContent,type:sp.dataset.type};};
  const render=()=>{const r=pick();const im=$('#fdImg');im.src=texSrc(r.c.id,r.col[0]);im.alt=`${r.c.name} pavers in ${r.col[1]}`;
    $('#fdName').textContent=`${r.c.name} · ${r.col[1]}`;$('#fdDesc').textContent=r.c.d;$('#fdSpace').textContent=r.space;$('#fdColl').textContent=r.c.name;$('#fdCol').textContent=r.col[1];$('#fdLay').textContent=r.lay;};
  finder.addEventListener('change',render); render();
  const apply=used=>{const r=pick();design.coll=r.c;design.color=r.col;if(used)design.used=true;
    const nm=(r.lay||'').toLowerCase(),key=r.c.id==='brick'?(nm.includes('45')?'h45':nm.includes('90')?'h90':nm.includes('running')?'rb':nm.includes('basket')?'basket':null):r.c.id==='park-plaza'?(nm.includes('herringbone')?'herr':nm.includes('running')?'stack':nm.includes('basket')?'ashlar':null):null;
    design.pat=key&&r.c.pats.includes(key)?key:r.c.pats[0];saveDesign();renderDesignBox();
    const i=COLLS.indexOf(r.c);const cb=document.querySelector(`#sxColls .sx-coll[data-i="${i}"]`);if(cb){cb.click();const j=r.c.c.indexOf(r.col);const sw=document.querySelectorAll('#sxSw .sx-c')[j];sw&&sw.click();}return r;};
  $('#fd3d').addEventListener('click',e=>{apply(false);const tg=$('#lab')||$('#studio');if(tg){e.preventDefault();e.stopPropagation();goTo(tg);}});
  $('#fdAdd').addEventListener('click',e=>{const r=apply(true);selectType(r.type);if($('#quote')){e.preventDefault();e.stopPropagation();goTo($('#qcard'),'input,textarea');}});
}

/* ---------------- hero background video: desktop only, after load, never for reduced motion / data saver ---------------- */
const hv=document.querySelector('.hero-video'), hctl=document.getElementById('heroVctl');
if(hv){
  const ok=()=>!reduce&&!(navigator.connection&&navigator.connection.saveData);
  const start=()=>{if(!ok()||hv.src)return;hv.muted=true;hv.setAttribute('muted','');hv.src=innerWidth<900?hv.dataset.srcSm:hv.dataset.src;hv.addEventListener('playing',()=>{document.querySelector('.hero').classList.add('vplay');hctl.hidden=false;},{once:true});hv.play().catch(()=>{});};
  if(document.readyState==='complete')setTimeout(start,600);else addEventListener('load',()=>setTimeout(start,600));
  hctl.addEventListener('click',()=>{if(hv.paused){hv.play();hctl.setAttribute('aria-label','Pause background video');hctl.classList.remove('paused');}else{hv.pause();hctl.setAttribute('aria-label','Play background video');hctl.classList.add('paused');}});
  document.addEventListener('visibilitychange',()=>{if(!hv.src)return;if(document.hidden)hv.pause();else if(!hctl.classList.contains('paused'))hv.play().catch(()=>{});});
}

/* phone quick-action bar: stays hidden while the page's own CTAs are on screen */
(function(){const bar=document.querySelector('.mbar'),c=document.querySelector('main .ctas');if(!bar)return;
  if(!c||!('IntersectionObserver' in window)){document.body.classList.add('mbar-on');return;}
  new IntersectionObserver(es=>{const e=es[es.length-1];document.body.classList.toggle('mbar-on',!e.isIntersecting&&e.boundingClientRect.top<0);}).observe(c);})();
/* ---------------- hero showcase ---------------- */
const show=$('#show');
if(show){
  const HC=DATA.hero||[], slides=$$('#showSlides .show-slide'), bars=$$('#showBars i'), thumbs=$$('#showThumbs button'), cap=$('#showCap'), live=$('#showLive'), sh3d=$('#show3d'), stage=$('#showStage');
  const DUR=6000; let i0=0, timer=null, paused=false;
  const go=(i,user)=>{i0=(i+HC.length)%HC.length;const c=HC[i0];
    slides.forEach((el,k)=>{el.classList.toggle('on',k===i0);el.setAttribute('aria-hidden',k!==i0);const im=el.querySelector('img');if(Math.abs(k-i0)<=1&&im.loading==='lazy')im.loading='eager';});
    bars.forEach((el,k)=>{el.className=k<i0?'past':(k===i0?'on':'');});
    if(!paused&&!reduce){const b=bars[i0];void b.offsetWidth;b.classList.add('run');}
    thumbs.forEach((el,k)=>el.setAttribute('aria-pressed',k===i0));
    cap.innerHTML=`<small>${esc(c.t)} · Recent iTOP job</small><b>${esc(c.title)}</b><span>${esc(c.sub)}</span><a class="btn btn-primary" href="/get-a-quote/" data-q="${esc(c.q)}">Get an estimate like this <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>`;
    live.textContent=`${c.title}, ${i0+1} of ${HC.length}`; if(user)restart();};
  const restart=()=>{clearInterval(timer);if(reduce||paused)return;timer=setInterval(()=>go(i0+1),DUR);};
  show.style.setProperty('--dur',DUR+'ms');
  if(!reduce){const b=bars[0];b.classList.add('run');} restart();
  $('#showPrev').addEventListener('click',()=>go(i0-1,true)); $('#showNext').addEventListener('click',()=>go(i0+1,true));
  $('#showThumbs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(thumbs.indexOf(b),true);});
  show.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')go(i0-1,true);else if(e.key==='ArrowRight')go(i0+1,true);});
  let sx=null; stage.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;sx=e.clientX;});
  stage.addEventListener('pointerup',e=>{if(sx===null)return;const dx=e.clientX-sx;sx=null;if(Math.abs(dx)>40)go(i0+(dx<0?1:-1),true);}); stage.addEventListener('pointercancel',()=>{sx=null;});
  const pause=v=>{paused=v;if(v){clearInterval(timer);bars[i0].classList.add('hold');}else{bars[i0].classList.remove('hold');go(i0);restart();}};
  show.addEventListener('mouseenter',()=>pause(true)); show.addEventListener('mouseleave',()=>{pause(false);sh3d.style.setProperty('--rx','0deg');sh3d.style.setProperty('--ry','0deg');});
  show.addEventListener('focusin',()=>pause(true)); show.addEventListener('focusout',e=>{if(!show.contains(e.relatedTarget))pause(false);});
  if(fine.matches&&!reduce)sh3d.addEventListener('pointermove',e=>{const r=sh3d.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;sh3d.style.setProperty('--ry',(x*7).toFixed(2)+'deg');sh3d.style.setProperty('--rx',(-y*6).toFixed(2)+'deg');});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInterval(timer);else restart();});
}


/* 3D safety net: if the sample block hasn't drawn a few seconds after it is on screen, show the close-up photo instead */
function sxPhoto(){const st=$('.sx-stage');if(!st||!st.classList.contains('m3d'))return;st.classList.remove('m3d');$$('[data-sxv]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.sxv==='photo'));}
(function(){const st=$('.sx-stage');if(!st||!('IntersectionObserver' in window))return;let tm=0;
  new IntersectionObserver(es=>{const v=es[es.length-1].isIntersecting;clearTimeout(tm);if(v&&st.classList.contains('m3d')&&!st.classList.contains('drawn'))tm=setTimeout(()=>{if(!st.classList.contains('drawn'))sxPhoto();},6500);},{threshold:.3}).observe(st);})();

/* ---------------- full-bleed photo moment: the photo grows from a framed card to full screen as you scroll ---------------- */
(function(){const sec=$('.rshot');if(!sec||reduce||innerWidth<761)return;let q=0;
  const f=()=>{q=0;const r=sec.getBoundingClientRect(),span=Math.max(1,r.height-innerHeight);if(r.bottom<-50||r.top>innerHeight+50)return;
    sec.style.setProperty('--p',Math.min(1,clamp(-r.top/span,0,1)/.6).toFixed(4));};
  sec.style.setProperty('--p',0);sec.classList.add('live');
  addEventListener('scroll',()=>{if(!q)q=requestAnimationFrame(f);},{passive:true});addEventListener('resize',f);f();})();

/* hero camera chips (Aerial / Patio / Pool deck): only meaningful once the 3D runs */
(function(){const bar=$('#camChips');if(!bar)return;bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  $$('#camChips button').forEach(x=>x.setAttribute('aria-pressed',x===b));heroApi.view&&heroApi.view(b.dataset.cam);});})();
/* ---------------- "glitter" navy: sparkle layer on dark sections (client request 2026-11-13) ---------------- */
(function(){const lum=c=>{const m=c.match(/[\d.]+/g);if(!m||(m[3]!==undefined&&+m[3]<.5))return 0;return (.2126*m[0]+.7152*m[1]+.0722*m[2])/255;};
  $$('main>section,footer').forEach(sec=>{if(sec.classList.contains('light')||sec.classList.contains('rshot')||sec.classList.contains('hero3d'))return;
    if(lum(getComputedStyle(sec).backgroundColor)>.45)return;const g=document.createElement('i');g.className='glit';g.setAttribute('aria-hidden','true');sec.classList.add('has-glit');sec.prepend(g);});})();
/* ---------------- carousels: previous / next arrows on horizontal photo strips ---------------- */
$$('.strip-wrap,[data-car]').forEach(tr=>{
  const box=document.createElement('div');box.className='car';tr.parentNode.insertBefore(box,tr);box.appendChild(tr);
  const mk=(dir,label)=>{const b=document.createElement('button');b.type='button';b.className='car-btn car-'+dir;b.setAttribute('aria-label',label);b.innerHTML='<svg aria-hidden="true"><use href="#i-right"/></svg>';box.appendChild(b);return b;};
  const prev=mk('prev','Previous photos'),next=mk('next','Next photos');
  const step=()=>{const it=tr.querySelector('.proj,.lv-slide');return it?it.getBoundingClientRect().width+14:tr.clientWidth*.8;};
  const go=d=>tr.scrollBy({left:d*step(),behavior:reduce?'auto':'smooth'});
  prev.addEventListener('click',()=>go(-1));next.addEventListener('click',()=>go(1));
  const upd=()=>{const max=tr.scrollWidth-tr.clientWidth-4;const edge=Math.min(40,step()*.3);prev.disabled=tr.scrollLeft<=edge;next.disabled=tr.scrollLeft>=max-edge;box.classList.toggle('car-off',max<=0);};
  tr.addEventListener('scroll',()=>requestAnimationFrame(upd),{passive:true});addEventListener('resize',upd);addEventListener('load',upd);upd();
});

/* ---------------- chat widget: message form in a chat panel; no lead is lost ---------------- */
(function(){const box=$('#chat');if(!box)return;
  const crm=box.dataset.crm,hook=box.dataset.hook;
  if(crm){/* CRM widget configured: load it instead of ours, when the browser is idle */
    box.remove();$$('[data-chat]').forEach(b=>b.remove());const load=()=>{const s=document.createElement('script');s.src='https://widgets.leadconnectorhq.com/loader.js';s.setAttribute('data-resources-url','https://widgets.leadconnectorhq.com/chat-widget/loader.js');s.setAttribute('data-widget-id',crm);s.async=true;document.body.appendChild(s);};
    ('requestIdleCallback' in window?requestIdleCallback:setTimeout)(load,2500);return;}
  const btn=$('#chatBtn'),panel=$('#chatPanel'),form=$('#chatForm'),done=$('#chatDone'),err=$('#chatErr'),nm=$('#chatName'),ph=$('#chatPhone'),msg=$('#chatMsg');
  const touch=matchMedia('(hover:none)').matches;
  const open=on=>{panel.hidden=!on;box.classList.toggle('open',on);btn.setAttribute('aria-expanded',on);btn.setAttribute('aria-label',on?'Close chat':'Chat with iTOP Pavers');
    if(on&&!touch)setTimeout(()=>(form.hidden?btn:nm).focus(),60);};
  btn.addEventListener('click',()=>open(panel.hidden));
  $$('[data-chat]').forEach(b=>b.addEventListener('click',()=>open(panel.hidden)));
  $('#chatClose').addEventListener('click',()=>{open(false);btn.focus();});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){open(false);btn.focus();}});
  ph.addEventListener('input',()=>{const d=ph.value.replace(/\D/g,'').replace(/^1/,'').slice(0,10);ph.value=d.length>6?`(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`:d.length>3?`(${d.slice(0,3)}) ${d.slice(3)}`:d;});
  try{const d=JSON.parse(sessionStorage.getItem('itop-chat')||'{}');nm.value=d.n||'';ph.value=d.p||'';msg.value=d.m||'';}catch(_){}
  form.addEventListener('input',()=>{err.textContent='';try{sessionStorage.setItem('itop-chat',JSON.stringify({n:nm.value,p:ph.value,m:msg.value}));}catch(_){}});
  const finish=html=>{form.hidden=true;done.hidden=false;done.innerHTML=html;try{sessionStorage.setItem('itop-chat','{}');}catch(_){}};
  form.addEventListener('submit',e=>{e.preventDefault();
    const name=nm.value.trim(),phone=ph.value,text=msg.value.trim(),bad=(el,m)=>{err.textContent=m;el.focus();return false;};
    if($('#chatCo').value)return;                       /* bot trap */
    if(!name)return bad(nm,'Please add your name.');
    if(phone.replace(/\D/g,'').length!==10)return bad(ph,'Enter a 10-digit mobile number so we can reply.');
    if(!text)return bad(msg,'Type a short message.');
    const first=esc(name.split(' ')[0]),body=`Hi iTOP Pavers, this is ${name} (${phone}). ${text}`;
    const manual=()=>finish(`<p class="chat-msg"><b>Almost there, ${first}.</b> Tap below to send your message to our office by text or email.</p><div class="chat-quick"><a href="sms:+19045259191?&body=${encodeURIComponent(body)}">Send as a text</a><a href="mailto:info@itoppavers.com?subject=${encodeURIComponent('Website chat from '+name)}&body=${encodeURIComponent(body)}">Send by email</a></div>`);
    if(!hook){manual();return;}
    const send=$('#chatSend');send.disabled=true;
    fetch(hook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,first_name:name.split(' ')[0],last_name:name.split(' ').slice(1).join(' '),phone,message:text,page:location.pathname,source:'website_chat'})})
      .then(r=>{if(!r.ok)throw 0;finish(`<p class="chat-msg"><b>Thanks, ${first}.</b> Your message is with our crew. We’ll reply by text or call during business hours.</p>`);})
      .catch(manual).finally(()=>{send.disabled=false;});
  });
})();

/* ---------------- 3D backyard hero: explore panel (works on the static HTML; the 3D scene hooks in via heroApi) ---------------- */
const heroApi={}; let curSpot=null;
const explore=$('#explore');
if(explore){
  const exList=$('#exList'), exitView=$('#exitView'), exNext=$('#exNext');
  const SPOTS=$$('#exList [data-spot]').map(b=>({id:b.dataset.spot,name:b.textContent.replace(/^\d+/,'').trim(),type:b.dataset.type,text:b.dataset.text}));
  heroApi.spots=SPOTS;
  heroApi.show=function showSpot(id){
    $$('#camChips button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.cam===(id||'aerial')));
    const sp=SPOTS.find(x=>x.id===id); curSpot=sp||null; exitView.hidden=!sp;
    if(!sp){explore.classList.remove('detail');heroApi.focus&&heroApi.focus(null);return;}
    explore.classList.add('detail');
    const nx=SPOTS[(SPOTS.indexOf(sp)+1)%SPOTS.length];
    exNext.innerHTML=`Next: ${esc(nx.name)} <svg aria-hidden="true"><use href="#i-right"/></svg>`; exNext.dataset.spot=nx.id;
    $('#exTitle').textContent=sp.name; $('#exText').textContent=sp.text;
    $('#exCta').onclick=()=>selectType(sp.type);
    heroApi.focus&&heroApi.focus(sp);
  };
  exList.addEventListener('click',e=>{const b=e.target.closest('button');if(b)heroApi.show(b.dataset.spot);});
  $('#exBack').addEventListener('click',()=>{heroApi.show(null);const b=exList.querySelector('button');b&&b.focus();});
  exNext.addEventListener('click',()=>heroApi.show(exNext.dataset.spot));
  exitView.addEventListener('click',()=>heroApi.show(null));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&curSpot&&!document.querySelector('.mega.open,#mnav.open')&&(!$('#lightbox')||$('#lightbox').hidden))heroApi.show(null);});
  $$('[data-tod]').forEach(b=>b.addEventListener('click',()=>{$$('[data-tod]').forEach(x=>x.setAttribute('aria-pressed',x===b));heroApi.tod&&heroApi.tod(+b.dataset.tod);}));
}
/* ---------------- 3D: Three.js is loaded only when a 3D canvas is near the viewport ---------------- */
function no3d(){document.documentElement.classList.add('no3d');const h3=$('.hero3d');h3&&h3.classList.remove('tour-on');$$('#buildCanvas,#sxCanvas,#heroCanvas').forEach(c=>c.style.visibility='hidden');sxPhoto();}
const canvases3d=$$('canvas[data-3d]');
if(canvases3d.length){
  let gl=false; try{const t=document.createElement('canvas');gl=!!(t.getContext('webgl')||t.getContext('experimental-webgl'));}catch(_){}
  if(!gl)no3d();
  else{let loaded=false;const load=()=>{if(loaded)return;loaded=true;const s=document.createElement('script');s.src='/assets/vendor/three.min.js';s.async=true;
      s.onload=()=>{try{run3D();document.documentElement.classList.add('has3d');requestAnimationFrame(onScroll);}catch(err){no3d();}};s.onerror=no3d;document.head.appendChild(s);};
    let near=false,intent=false;const tryLoad=()=>{if(near&&intent)load();};
    const mark=()=>{intent=true;tryLoad();['scroll','pointerdown','keydown','touchstart','mousemove'].forEach(ev=>removeEventListener(ev,mark));};
    ['scroll','pointerdown','keydown','touchstart','mousemove'].forEach(ev=>addEventListener(ev,mark,{passive:true,once:true}));
    if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();near=true;tryLoad();}},{rootMargin:'600px 0px'});canvases3d.forEach(c=>io.observe(c));}else{near=true;tryLoad();}}
}
requestAnimationFrame(onScroll);

function run3D(){
const T=window.THREE; if(!T){no3d();return;}
const LAYERS=$$('#layers li').map(li=>({short:li.dataset.short||''}));
const stages=[];
class Stage{
  constructor(canvas,{shadows=false,lazy=false,exposure=1}={}){
    Object.assign(this,{canvas,shadows,exposure,visible:false,running:false,ready:false,t0:0,w:1,h:1});
    if(!lazy)this.init();
    new IntersectionObserver(es=>{const e=es[es.length-1];if(e.isIntersecting&&!this.ready)this.init();this.visible=e.isIntersecting;if(this.visible){this.t0=performance.now();this.kick();}},{rootMargin:'300px 0px'}).observe(canvas);
    if('ResizeObserver' in window)new ResizeObserver(()=>{if(this.ready){this.resize();this.kick();}}).observe(canvas);
    else addEventListener('resize',()=>{if(this.ready){this.resize();this.kick();}});
    stages.push(this);
  }
  init(){
    if(this.ready)return;
    const r=this.renderer=new T.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
    r.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<760?1.5:2));
    r.outputEncoding=T.sRGBEncoding; r.toneMapping=T.ACESFilmicToneMapping; r.toneMappingExposure=this.exposure;
    r.localClippingEnabled=true;
    if(this.shadows){r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;}
    this.ready=true; this.onInit&&this.onInit(); this.resize();
  }
  resize(){const b=this.canvas.getBoundingClientRect();this.w=Math.max(1,b.width);this.h=Math.max(1,b.height);this.renderer.setSize(this.w,this.h,false);this.onResize&&this.onResize(this.w,this.h);}
  kick(){if(this.ready&&this.visible&&!this.running&&!document.hidden){this.running=true;requestAnimationFrame(this._f||(this._f=n=>this.frame(n)));}}
  frame(now){this.running=false;if(!this.visible)return;const dt=Math.min(.05,(now-this.t0)/1000||0);this.t0=now;if(this.onFrame(dt,now))this.kick();}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)stages.forEach(s=>{s.t0=performance.now();s.kick();});});

function Orbit(canvas,o){
  const s={t:new T.Vector3(...o.t),r:o.r,az:o.az,el:o.el,tAz:o.az,tEl:o.el,drag:false,idle:0,lx:0,ly:0,minEl:o.minEl||.15,maxEl:o.maxEl||1.2,onUser:null,kick:null};
  canvas.addEventListener('pointerdown',e=>{s.drag=true;s.lx=e.clientX;s.ly=e.clientY;try{canvas.setPointerCapture(e.pointerId);}catch(_){}s.onUser&&s.onUser();});
  canvas.addEventListener('pointermove',e=>{if(!s.drag)return;s.tAz-=(e.clientX-s.lx)*.006;s.tEl=clamp(s.tEl+(e.clientY-s.ly)*.004,s.minEl,s.maxEl);s.lx=e.clientX;s.ly=e.clientY;s.idle=0;s.kick&&s.kick();});
  const end=()=>{s.drag=false;s.idle=0;}; canvas.addEventListener('pointerup',end); canvas.addEventListener('pointercancel',end);
  s.apply=(cam,dt)=>{const k=Math.min(1,dt*6);s.az+=(s.tAz-s.az)*k;s.el+=(s.tEl-s.el)*k;
    cam.position.set(s.t.x+Math.sin(s.az)*Math.cos(s.el)*s.r,s.t.y+Math.sin(s.el)*s.r,s.t.z+Math.cos(s.az)*Math.cos(s.el)*s.r);cam.lookAt(s.t);
    return Math.abs(s.tAz-s.az)>1e-4||Math.abs(s.tEl-s.el)>1e-4;};
  return s;
}

/* shared materials & geometry helpers */
const std=(c,r=.9,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
function linScene(scene){const seen=new Set();scene.traverse(o=>{if(o.isLight){o.color&&o.color.convertSRGBToLinear();o.groundColor&&o.groundColor.convertSRGBToLinear();}const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];ms.forEach(m=>{if(seen.has(m)||m.userData.lin)return;seen.add(m);m.userData.lin=true;m.color&&m.color.convertSRGBToLinear();m.emissive&&m.emissive.convertSRGBToLinear();});});}
function speckle({base=232,spread=22,n=2600,size=128,dot=1.6,tint=null,rep=1}={}){
  const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');
  g.fillStyle=`rgb(${base},${base},${base})`;g.fillRect(0,0,size,size);
  for(let i=0;i<n;i++){const v=clamp(base+(Math.random()-.5)*2*spread,0,255)|0;g.fillStyle=tint?tint(v):`rgb(${v},${v},${v})`;const d=.6+Math.random()*dot;g.fillRect(Math.random()*size,Math.random()*size,d,d);}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.repeat.set(rep,rep);t.anisotropy=4;return t;
}
function paverGeo(u,h){
  const L=2*u*.95, Wd=u*.92, b=Math.min(u*.09,.028), hw=L/2-b, hd=Wd/2-b;
  const s=new T.Shape(); s.moveTo(-hw,-hd); s.lineTo(hw,-hd); s.lineTo(hw,hd); s.lineTo(-hw,hd); s.lineTo(-hw,-hd);
  const g=new T.ExtrudeGeometry(s,{depth:Math.max(.002,h-2*b),bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:1});
  g.rotateX(-Math.PI/2); g.translate(0,b,0); return g;
}
function PaverField(parent,{x0,x1,z0,z1,u,h,order,y=0}){
  const planes=[new T.Plane(new T.Vector3(1,0,0),-x0),new T.Plane(new T.Vector3(-1,0,0),x1),new T.Plane(new T.Vector3(0,0,1),-z0),new T.Plane(new T.Vector3(0,0,-1),z1)];
  const tex=speckle({rep:1.7/(u/.3)});
  const mat=new T.MeshStandardMaterial({color:0xffffff,map:tex,roughness:.86,metalness:0,clippingPlanes:planes});
  const geo=paverGeo(u,h), c=new T.Color(), dm=new T.Object3D();
  const f={mesh:null,items:[],start:0,mat};
  f.build=(pat,hex,delay=0,animate=true)=>{
    if(f.mesh)parent.remove(f.mesh);
    const pts=layout(pat,x0/u,x1/u,z0/u,z1/u);
    f.items=pts.map(p=>{const it={x:p.x*u,z:p.y*u,rot:p.rot,j:Math.random()};it.d=order(it)+it.j*.12;return it;});
    f.mesh=new T.InstancedMesh(geo,mat,Math.max(1,f.items.length));
    f.mesh.castShadow=true; f.mesh.receiveShadow=true;
    f.recolor(hex); parent.add(f.mesh);
    f.start=performance.now()+delay*1000; f.place(animate&&!reduce?-1:99);
  };
  f.recolor=hex=>{for(let k=0;k<f.items.length;k++){c.set(hex).convertSRGBToLinear();const v=.84+f.items[k].j*.26;c.r*=v;c.g*=v;c.b*=v;f.mesh.setColorAt(k,c);}if(f.mesh.instanceColor)f.mesh.instanceColor.needsUpdate=true;};
  f.place=el=>{let moving=false;
    for(let k=0;k<f.items.length;k++){const it=f.items[k],t=(el-it.d)/.5;if(t<1)moving=true;const tt=clamp(t,0,1),e=1-Math.pow(1-tt,3);
      dm.position.set(it.x,y+(t<=0?40:(1-e)*2.2),it.z);dm.rotation.set(0,-it.rot+(1-tt)*.5,0);dm.scale.setScalar(t<=0?1e-4:1);dm.updateMatrix();f.mesh.setMatrixAt(k,dm.matrix);}
    f.mesh.instanceMatrix.needsUpdate=true;return moving;};
  f.tick=now=>f.place((now-f.start)/1000);
  return f;
}
function soldierRing(parent,segs,u,h,mat,y){
  // segs: [{x0,x1,z,axis:'x'}|{z0,z1,x,axis:'z'}]
  const geo=paverGeo(u,h), list=[];
  segs.forEach(s=>{if(s.axis==='x'){for(let x=s.x0+u/2;x<s.x1;x+=u)list.push([x,s.z,Math.PI/2]);}else{for(let z=s.z0+u/2;z<s.z1;z+=u)list.push([s.x,z,0]);}});
  const m=new T.InstancedMesh(geo,mat,list.length), d=new T.Object3D();
  list.forEach((p,i)=>{d.position.set(p[0],y,p[1]);d.rotation.set(0,p[2],0);d.updateMatrix();m.setMatrixAt(i,d.matrix);});
  m.castShadow=m.receiveShadow=true; parent.add(m); return m;
}
function addBox(parent,w,h,d,mat,x,y,z,cast=true){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;}
let _flameTex=null,_glowTex=null;
function flameTex(){if(_flameTex)return _flameTex;const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d');
  const gr=g.createRadialGradient(32,100,2,32,84,64);gr.addColorStop(0,'rgba(255,248,215,1)');gr.addColorStop(.22,'rgba(255,205,95,.95)');gr.addColorStop(.55,'rgba(255,115,25,.55)');gr.addColorStop(1,'rgba(255,60,0,0)');
  g.fillStyle=gr;g.beginPath();g.moveTo(32,2);g.bezierCurveTo(60,52,62,94,32,126);g.bezierCurveTo(2,94,4,52,32,2);g.fill();
  _flameTex=new T.CanvasTexture(c);_flameTex.encoding=T.sRGBEncoding;return _flameTex;}
function glowTex(){if(_glowTex)return _glowTex;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,170,80,1)');gr.addColorStop(.4,'rgba(255,110,30,.4)');gr.addColorStop(1,'rgba(255,80,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);_glowTex=new T.CanvasTexture(c);_glowTex.encoding=T.sRGBEncoding;return _glowTex;}
function firePit(parent,x,z,r,mat,capMat){
  const g=new T.Group(); g.position.set(x,0,z); parent.add(g);
  const n=14, bl=2*Math.PI*r/n*.92;
  for(let row=0;row<2;row++)for(let i=0;i<n;i++){const a=(i+(row?.5:0))/n*Math.PI*2;const m=addBox(g,bl,.3,.34,mat,Math.cos(a)*r,.2+.15+row*.31,Math.sin(a)*r);m.rotation.y=-a+Math.PI/2;}
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2;const m=addBox(g,bl*1.08,.06,.44,capMat,Math.cos(a)*(r+.02),.84,Math.sin(a)*(r+.02));m.rotation.y=-a+Math.PI/2;}
  const em=new T.Mesh(new T.CylinderGeometry(r-.12,r-.12,.08,24),new T.MeshStandardMaterial({color:0x140a05,emissive:0xff4a00,emissiveIntensity:.55,roughness:1}));em.position.y=.58;g.add(em);
  const logM=new T.MeshStandardMaterial({color:0x2a1d14,emissive:0xff5a10,emissiveIntensity:.25,roughness:1});
  [0,1.05,2.1].forEach(a=>{const l=new T.Mesh(new T.CylinderGeometry(.055,.065,r*1.1,8),logM);l.rotation.z=Math.PI/2;l.rotation.y=a;l.position.y=.67;g.add(l);});
  const sprites=[];
  for(let i=0;i<7;i++){const m=new T.SpriteMaterial({map:flameTex(),blending:T.AdditiveBlending,depthWrite:false,transparent:true});const s=new T.Sprite(m);
    const a=Math.random()*Math.PI*2,rr=Math.random()*r*.32;s.position.set(Math.cos(a)*rr,0,Math.sin(a)*rr);
    s.userData={sx:r*(.32+Math.random()*.18),sy:r*(.65+Math.random()*.45),y:.66,p:Math.random()*6};g.add(s);sprites.push(s);}
  const glow=new T.Sprite(new T.SpriteMaterial({map:glowTex(),color:0xff8a3a,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.45}));glow.scale.set(r*3.4,r*2.4,1);glow.position.y=.8;g.add(glow);
  const update=t=>{sprites.forEach((s,i)=>{const d=s.userData,f=1+Math.sin(t*(8+i*1.7)+d.p)*.18+Math.sin(t*(19+i*2.3)+d.p)*.08;s.scale.set(d.sx*(1.08-.08*f),d.sy*f,1);s.position.y=d.y+d.sy*f*.5;s.material.opacity=.7+.3*Math.sin(t*(11+i)+d.p);});glow.material.opacity=.38+.08*Math.sin(t*9);};
  update(0);
  return {g,update};
}
function canvasTex(size,draw,{rep=1,wrap=true}={}){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new T.CanvasTexture(c);if(wrap){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep,rep);}t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;}
function grassTex(dry,rep){return canvasTex(512,(g,S)=>{g.fillStyle=dry?'#5f6a3e':'#5f7a48';g.fillRect(0,0,S,S);
  for(let i=0;i<34000;i++){const x=Math.random()*S,y=Math.random()*S,l=2+Math.random()*5,a=-Math.PI/2+(Math.random()-.5)*1.1;
    const r=dry?78+Math.random()*62:84+Math.random()*40,gg=dry?88+Math.random()*46:104+Math.random()*42,b=dry?44+Math.random()*22:60+Math.random()*26;
    g.strokeStyle=`rgba(${r|0},${gg|0},${b|0},.6)`;g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
  if(!dry)for(let i=0;i<2;i++){g.fillStyle=i%2?'rgba(255,255,235,.07)':'rgba(10,30,0,.07)';g.fillRect(i*S/2,0,S/2,S);}/* mowing stripes */},{rep});}
function grassClump(parent,x,z,h,n,mat,spread=.12,lean0=.25){
  const pos=[];for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,r=Math.random()*spread,bx=Math.cos(a)*r,bz=Math.sin(a)*r,hh=h*(.55+Math.random()*.45),lean=lean0*(.6+Math.random()*.9),la=a+(Math.random()-.5)*.8,w=.016+Math.random()*.012;
    const tx=bx+Math.cos(la)*hh*lean,tz=bz+Math.sin(la)*hh*lean,px=-Math.sin(la)*w,pz=Math.cos(la)*w;pos.push(bx-px,0,bz-pz,bx+px,0,bz+pz,tx,hh,tz);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  const m=new T.Mesh(geo,mat);m.position.set(x,0,z);m.castShadow=true;parent.add(m);return m;}

function arcWall(parent,cx,cz,R,a0,a1,mat,capMat){
  const len=R*(a1-a0), n=Math.round(len/.56), step=(a1-a0)/n;
  for(let row=0;row<2;row++)for(let i=0;i<n-(row?1:0);i++){const a=a0+step*(i+.5+(row?.5:0));const m=addBox(parent,step*R*.95,.34,.42,mat,cx+Math.cos(a)*R,.2+.17+row*.35,cz+Math.sin(a)*R);m.rotation.y=-a+Math.PI/2;}
  for(let i=0;i<n;i++){const a=a0+step*(i+.5);const m=addBox(parent,step*R*1.02,.07,.56,capMat,cx+Math.cos(a)*R,.93,cz+Math.sin(a)*R);m.rotation.y=-a+Math.PI/2;}
}
function shrub(parent,x,z,s,mat){const m=new T.Mesh(new T.IcosahedronGeometry(s,1),mat);m.position.set(x,s*.75,z);m.scale.y=.8;m.castShadow=true;m.receiveShadow=true;m.rotation.y=Math.random()*3;parent.add(m);return m;}
function palm(parent,x,z,h,lean,rotY,trunkMat,leafMats){
  const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rotY;parent.add(g);
  const seg=8;let px=0,py=0;
  for(let i=0;i<seg;i++){const t1=i/seg,t2=(i+1)/seg,y1=h*t1,y2=h*t2,x1=lean*h*t1*t1,x2=lean*h*t2*t2,len=Math.hypot(x2-x1,y2-y1);
    const m=new T.Mesh(new T.CylinderGeometry(.17-.06*t2,.17-.06*t1,len*1.04,7),trunkMat);m.position.set((x1+x2)/2,(y1+y2)/2,0);m.rotation.z=-Math.atan2(x2-x1,y2-y1);m.castShadow=true;g.add(m);px=x2;py=y2;}
  for(let i=0;i<10;i++){
    const geo=new T.PlaneGeometry(.6,2.7,1,7),pos=geo.attributes.position;
    for(let v=0;v<pos.count;v++){const yy=pos.getY(v)+1.35,t=yy/2.7,xx=pos.getX(v);pos.setXYZ(v,yy,.5*t-1.5*t*t,xx*(1-t*.8));}
    geo.computeVertexNormals();
    const f=new T.Mesh(geo,leafMats[i%2]);f.castShadow=true;f.position.set(px,py,0);f.rotation.y=i/10*Math.PI*2+Math.random()*.2;f.rotation.z=(Math.random()-.5)*.25;g.add(f);
  }
}

/* ============ 3D PAVER STUDIO: one patio, laid paver by paver at true Tremron sizes ============ */
(function lab(){
  const canvas=$('#labCanvas'), stageEl=$('#labStage'); if(!canvas)return;
  const st=new Stage(canvas,{shadows:true,exposure:.98,lazy:true});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.1,500);
  const IN=v=>v/12, JOINT=IN(.16), T_PAV=IN(2.375);
  const small=innerWidth<760;

  /* surfaces: fine concrete grain (also used as bump) */
  const grain=canvasTex(512,(g,S)=>{g.fillStyle='rgb(236,236,236)';g.fillRect(0,0,S,S);
    for(let i=0;i<14000;i++){const v=170+Math.random()*85|0,d=.5+Math.random()*1.6;g.fillStyle=`rgba(${v},${v},${v},${.2+Math.random()*.55})`;g.fillRect(Math.random()*S,Math.random()*S,d,d);}
    for(let i=0;i<420;i++){const v=140+Math.random()*110|0;g.fillStyle=`rgba(${v},${v},${v},.5)`;g.beginPath();g.arc(Math.random()*S,Math.random()*S,.8+Math.random()*2.2,0,7);g.fill();}},{rep:1});
  grain.repeat.set(.55,.55);
  const clip=[];
  const pMat=()=>new T.MeshStandardMaterial({color:0xffffff,map:grain,bumpMap:grain,bumpScale:.0022,roughness:.86,metalness:0});
  const fieldMat=pMat(), borderMat=pMat(); fieldMat.clippingPlanes=clip; fieldMat.clipShadows=true;
  /* each paver samples its own crop of the real photo patch strip, projected from above so the bevels carry the same surface: aPatch = (patch index, crop centre u, v, patch-units per foot) */
  const patchShader=sh=>{sh.vertexShader='attribute vec4 aPatch;\n'+sh.vertexShader.replace('#include <uv_vertex>',
    '#ifdef USE_UV\n vec2 lp=clamp(aPatch.yz+vec2(position.x,-position.z)*aPatch.w,vec2(.01),vec2(.99));vUv=vec2((aPatch.x+lp.x)*.25,lp.y);\n#endif');};
  fieldMat.onBeforeCompile=borderMat.onBeforeCompile=patchShader;
  const loader=new T.TextureLoader(),ptex={};
  const photo=m=>m.map&&m.map!==grain;
  /* calibrated so a sunlit paver renders at the photo's own brightness (measured against the Tremron swatch) */
  const PHOTO_K=.45;
  function loadPatch(src,cb){if(!src)return;if(ptex[src]){if(ptex[src].image)cb(ptex[src]);return;}
    const t=ptex[src]=loader.load(src,()=>cb(t));t.encoding=T.sRGBEncoding;t.anisotropy=8;}
  function applyMaps(){const fs=S.patch,bs=S.bMatch?S.patch:S.bpatch;
    const set=(m,t)=>{m.map=t;m.bumpMap=t;m.bumpScale=.0016;recolor();};
    loadPatch(fs,t=>{if(S.patch===fs)set(fieldMat,t);});loadPatch(bs,t=>{if((S.bMatch?S.patch:S.bpatch)===bs)set(borderMat,t);});}
  /* a geometry per mesh (shared buffers) so each can carry its own per-instance crop attribute */
  function instGeo(base,n,w,h,pin){const g=new T.BufferGeometry();g.index=base.index;for(const k in base.attributes)g.setAttribute(k,base.attributes[k]);
    const a=new Float32Array(n*4),q=12/Math.max(pin,w*12,h*12),hx=Math.min(.5,w/2*q),hy=Math.min(.5,h/2*q);
    for(let i=0;i<n;i++){a[i*4]=Math.floor(rnd()*4);a[i*4+1]=hx+rnd()*(1-2*hx);a[i*4+2]=hy+rnd()*(1-2*hy);a[i*4+3]=q;}
    g.setAttribute('aPatch',new T.InstancedBufferAttribute(a,4));return g;}
  const stone=speckle({base:150,spread:60,n:5200,dot:2.4,rep:3}), sandTex=speckle({base:205,spread:26,n:4200,dot:1.4,rep:4});
  const sandMat=new T.MeshStandardMaterial({color:0xcdb183,map:sandTex,roughness:1});

  /* paver geometry: rounded, bevelled; pillow top gets a soft crown */
  const geoCache={};
  const bevel=surf=>isPillow(surf)?.032:/textured/i.test(surf)?.016:.009;
  function pGeo(w,h,surf){const key=`${w.toFixed(3)}x${h.toFixed(3)}${surf}`;if(geoCache[key])return geoCache[key];
    const pillow=isPillow(surf),tex=/textured/i.test(surf),b=bevel(surf),rc=pillow?.06:tex?.03:.015;
    const hw=w/2-b,hd=h/2-b,r=Math.max(.002,Math.min(rc,hw*.45,hd*.45)),s=new T.Shape();
    s.moveTo(-hw+r,-hd);s.lineTo(hw-r,-hd);s.quadraticCurveTo(hw,-hd,hw,-hd+r);s.lineTo(hw,hd-r);s.quadraticCurveTo(hw,hd,hw-r,hd);
    s.lineTo(-hw+r,hd);s.quadraticCurveTo(-hw,hd,-hw,hd-r);s.lineTo(-hw,-hd+r);s.quadraticCurveTo(-hw,-hd,-hw+r,-hd);
    const g=new T.ExtrudeGeometry(s,{depth:Math.max(.01,T_PAV-2*b),bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:pillow?4:2,curveSegments:3});
    g.rotateX(-Math.PI/2);g.translate(0,b,0);return geoCache[key]=g;}

  /* base build-up visible at the edge (product-display plinth) + joint sand + contact-shadow floor */
  const plinth=new T.Group();scene.add(plinth);
  const sandBed=new T.Mesh(new T.BoxGeometry(1,IN(1),1),new T.MeshStandardMaterial({color:0xcbb68f,map:sandTex,roughness:1}));
  const baseBox=new T.Mesh(new T.BoxGeometry(1,IN(5),1),new T.MeshStandardMaterial({color:0x8d8781,map:stone,roughness:1}));
  sandBed.position.y=-IN(.5);baseBox.position.y=-IN(1)-IN(2.5);[sandBed,baseBox].forEach(m=>{m.castShadow=m.receiveShadow=true;plinth.add(m);});
  const sandFill=new T.Mesh(new T.PlaneGeometry(1,1),sandMat);sandFill.rotation.x=-Math.PI/2;sandFill.position.y=T_PAV-IN(.42);sandFill.receiveShadow=true;scene.add(sandFill);
  const floor=new T.Mesh(new T.PlaneGeometry(120,120),new T.ShadowMaterial({opacity:.26}));floor.rotation.x=-Math.PI/2;floor.position.y=-IN(6)-.002;floor.receiveShadow=true;scene.add(floor);

  /* dimension lines along the front and right edges */
  const dimMat=new T.LineBasicMaterial({color:0xdfe6f0,transparent:true,opacity:.75});
  let dimLines=null;
  function dims(W,D){if(dimLines)scene.remove(dimLines);dimLines=new T.Group();const y=-IN(6)+.01,o=1.1,tk=.35,pts=[];
    const L=(a,b)=>pts.push(new T.Vector3(...a),new T.Vector3(...b));
    L([-W/2,y,D/2+o],[W/2,y,D/2+o]);L([-W/2,y,D/2+o-tk],[-W/2,y,D/2+o+tk]);L([W/2,y,D/2+o-tk],[W/2,y,D/2+o+tk]);
    L([W/2+o,y,-D/2],[W/2+o,y,D/2]);L([W/2+o-tk,y,-D/2],[W/2+o+tk,y,-D/2]);L([W/2+o-tk,y,D/2],[W/2+o+tk,y,D/2]);
    dimLines.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),dimMat));scene.add(dimLines);}

  /* light: hemisphere + sun with crisp soft shadows across the bevels */
  const hemi=new T.HemisphereLight(0xdfe9ff,0x6a5a48,.55);scene.add(hemi);
  const sun=new T.DirectionalLight(0xffffff,2);sun.castShadow=true;const sm=small?1024:2048;sun.shadow.mapSize.set(sm,sm);
  Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:90});sun.shadow.bias=-.00025;sun.shadow.normalBias=.012;
  scene.add(sun);scene.add(sun.target);

  linScene(scene);
  /* state shared with the paver picker */
  const S={coll:null,colName:'',pal:[[205,190,165]],bpal:null,bMatch:false,bSurf:'Flat top',kind:'rr',patch:null,bpatch:null,pin:8,bpin:7.2,W:16,D:12,sun:10,wet:0,wetT:0};
  const SAND={tan:'#cdb183',grey:'#a9a9a4',charcoal:'#3e3d3b'};
  let meshes=[],items=[],layStart=0,laying=false,paverCount=0;
  const dummy=new T.Object3D(),col=new T.Color();
  const rnd=mkRnd(29);
  const pick=(pal,m)=>{if(m&&photo(m))return col.setScalar(PHOTO_K*(.94+rnd()*.12));const c=pal[Math.floor(rnd()*pal.length)],f=.9+rnd()*.18;return col.setRGB(c[0]/255,c[1]/255,c[2]/255).convertSRGBToLinear().multiplyScalar(f);};

  function lay(animate){
    meshes.forEach(m=>{scene.remove(m);m.geometry.dispose();});meshes=[];items=[];if(!S.coll)return;
    const c=S.coll,bd=IN(8),W=S.W,D=S.D,iw=W-2*bd,idp=D-2*bd;
    clip.length=0;clip.push(new T.Plane(new T.Vector3(1,0,0),iw/2),new T.Plane(new T.Vector3(-1,0,0),iw/2),new T.Plane(new T.Vector3(0,0,1),idp/2),new T.Plane(new T.Vector3(0,0,-1),idp/2));
    sandFill.position.y=T_PAV-bevel(c.surface)*.7-.002;
    sandBed.scale.set(W,1,D);baseBox.scale.set(W+.7,1,D+.7);sandFill.scale.set(W,D,1);dims(W,D);
    /* field: the same pattern generator as the 2D previews, in inches */
    const rot=S.kind==='h45'||S.kind==='diag',base=S.kind==='h45'?'h90':S.kind==='diag'?'stack':S.kind,Wi=iw*12,Di=idp*12;
    let rects;
    if(rot){const R=Math.hypot(Wi,Di)/2+24,cs=Math.SQRT1_2;rects=paveRects(base,c.units,-R,-R,R,R,11).map(q=>{const cx=q[0]+q[2]/2,cy=q[1]+q[3]/2;return [cx*cs-cy*cs,cx*cs+cy*cs,q[2],q[3],Math.PI/4];});}
    else rects=paveRects(base,c.units,0,0,Wi,Di,11).map(q=>[q[0]+q[2]/2-Wi/2,q[1]+q[3]/2-Di/2,q[2],q[3],0]);
    const groups={};let inside=0;
    rects.forEach(([cx,cy,w,h,r])=>{const x=IN(cx),z=IN(cy),ext=IN(Math.max(w,h))*.75;
      if(Math.abs(x)>iw/2+ext||Math.abs(z)>idp/2+ext)return;
      if(Math.abs(x)<iw/2&&Math.abs(z)<idp/2)inside++;
      let gw=IN(w),gh=IN(h),rr=r;if(gw<gh){[gw,gh]=[gh,gw];rr+=Math.PI/2;}
      const key=`${gw.toFixed(3)}x${gh.toFixed(3)}`;(groups[key]=groups[key]||{gw,gh,list:[]}).list.push([x,z,rr]);});
    const order=(x,z)=>((x+W/2)/W*.55+(z+D/2)/D*.45);
    Object.values(groups).forEach(g=>{const m=new T.InstancedMesh(instGeo(pGeo(g.gw-JOINT,g.gh-JOINT,c.surface),g.list.length,g.gw,g.gh,S.pin),fieldMat,g.list.length);
      m.castShadow=m.receiveShadow=true;g.list.forEach(([x,z,r],i)=>{m.setColorAt(i,pick(S.pal,fieldMat));items.push({m,i,x,z,r,d:order(x,z)*1.8+rnd()*.25});});
      m.instanceColor.needsUpdate=true;scene.add(m);meshes.push(m);});
    /* soldier-course border: 4x8 units standing perpendicular to every edge */
    const bp=S.bMatch?S.pal:(S.bpal||S.pal),bs=S.bMatch?c.surface:S.bSurf,step=IN(4),list=[];
    for(let x=-W/2+step/2;x<W/2;x+=step){list.push([x,-D/2+bd/2,0]);list.push([x,D/2-bd/2,0]);}
    for(let z=-D/2+bd+step/2;z<D/2-bd;z+=step){list.push([-W/2+bd/2,z,Math.PI/2]);list.push([W/2-bd/2,z,Math.PI/2]);}
    const bm=new T.InstancedMesh(instGeo(pGeo(IN(4)-JOINT,IN(8)-JOINT,bs),list.length,IN(4),IN(8),S.bMatch?S.pin:S.bpin),borderMat,list.length);bm.castShadow=bm.receiveShadow=true;
    list.forEach(([x,z,r],i)=>{bm.setColorAt(i,pick(bp,borderMat));items.push({m:bm,i,x,z,r,d:order(x,z)*1.8+.35+rnd()*.2});});bm.instanceColor.needsUpdate=true;scene.add(bm);meshes.push(bm);
    paverCount=inside+list.length;
    laying=animate&&!reduce;layStart=performance.now();place(laying?0:99);hud();st.kick();
  }
  function place(el){let moving=false;const dirty=new Set();
    for(const it of items){const t=clamp((el-it.d)/.5,0,1);if(t<1)moving=true;const e=1-Math.pow(1-t,3);
      dummy.position.set(it.x,(1-e)*3.2,it.z);dummy.rotation.set((1-e)*.35,it.r+(1-e)*.6,0);dummy.scale.setScalar(t<=0?1e-4:1);dummy.updateMatrix();
      it.m.setMatrixAt(it.i,dummy.matrix);dirty.add(it.m);}
    dirty.forEach(m=>m.instanceMatrix.needsUpdate=true);return moving;}
  function recolor(){const byMesh=new Map();items.forEach(it=>{const border=it.m.material===borderMat;it.m.setColorAt(it.i,pick(border?(S.bMatch?S.pal:(S.bpal||S.pal)):S.pal,it.m.material));byMesh.set(it.m,1);});
    byMesh.forEach((_,m)=>m.instanceColor.needsUpdate=true);hud();st.kick();}
  function hud(){if(!S.coll)return;$('#labName').textContent=`${S.coll.name} · ${S.colName}`;
    $('#labSpec').textContent=`${PATN[S.kind]||''} · ${S.D} × ${S.W} ft · ${S.W*S.D} sq ft · about ${Math.round(paverCount/10)*10} pavers`;
    const d=$$('#labDims span');d[0].textContent=`${S.W} ft`;d[1].textContent=`${S.D} ft`;}

  /* sun: time of day sets angle, warmth and the backdrop */
  const sCol=new T.Color(),warm=new T.Color('#ffb06a'),noon=new T.Color('#fff3e2');
  function setSun(){const k=(S.sun-6.5)/(19.75-6.5),el=Math.max(.07,Math.sin(Math.PI*k)*1.12),az=-1.85+k*3.7,R=50;
    sun.position.set(Math.cos(el)*Math.sin(az)*R,Math.sin(el)*R,-Math.cos(el)*Math.cos(az)*R*.6+12);
    const hi=clamp((el-.07)/.9,0,1);sCol.copy(warm).lerp(noon,Math.pow(hi,.6));sun.color.copy(sCol).convertSRGBToLinear();
    sun.intensity=.95+1.35*Math.pow(hi,.5);hemi.intensity=.3+.2*hi;
    const top=hi>.55?'#d6e3ee':hi>.25?'#e9dccb':'#f0c9a4',bot=hi>.55?'#eef1f3':hi>.25?'#f3ece3':'#f6e6d6';
    stageEl.style.setProperty('--lab-top',top);stageEl.style.setProperty('--lab-bot',bot);
    const h=Math.floor(S.sun),m=Math.round((S.sun-h)*60);$('#labSunOut').textContent=`${((h+11)%12)+1}:${String(m).padStart(2,'0')} ${h<12?'am':'pm'}`;st.kick();}
  /* sealed / wet look: glossier surface catches the sun as a sheen, colours deepen */
  function setWet(w){[fieldMat,borderMat].forEach(m=>{m.roughness=.86-.58*w;m.color.setScalar(1-.22*w);});}

  /* camera: orbit + presets */
  const orbit=Orbit(canvas,{t:[0,0,.4],r:31,az:.72,el:.6,minEl:.06,maxEl:1.5});orbit.kick=()=>st.kick();
  const VIEWS={angle:{t:[0,0,.4],r:31,az:.72,el:.6},top:{t:[0,0,0],r:30,az:0,el:1.48},eye:{t:[0,1.5,0],r:19,az:.45,el:.12},close:{t:[2.2,0,1.6],r:7,az:.9,el:.5}};
  let tw=null;
  function flyTo(v){const a={t:orbit.t.clone(),r:orbit.r,az:orbit.az,el:orbit.el};let az=v.az;while(az-a.az>Math.PI)az-=Math.PI*2;while(a.az-az>Math.PI)az+=Math.PI*2;
    tw={a,b:{t:new T.Vector3(...v.t),r:v.r*(narrowFit()),az,el:v.el},s:performance.now(),d:reduce?1:1100};st.kick();}
  const narrowFit=()=>st.w/st.h<1.1?1.45:st.w/st.h<1.5?1.15:1;
  let touched=false;
  orbit.onUser=()=>{touched=true;tw=null;$$('.lab-cams button').forEach(b=>b.setAttribute('aria-pressed','false'));};
  st.onResize=(w,h)=>{cam.aspect=w/h;cam.updateProjectionMatrix();if(!touched&&!tw)orbit.r=VIEWS.angle.r*narrowFit();};

  /* projected dimension labels */
  const pv=new T.Vector3();
  function labels(){const d=$$('#labDims span'),y=-IN(6);[[0,y,S.D/2+1.9],[S.W/2+1.9,y,0]].forEach((p,i)=>{pv.set(...p).project(cam);
    const x=(pv.x+1)/2*st.w,yy=(1-pv.y)/2*st.h,ok=pv.z<1&&x>10&&x<st.w-10&&yy>10&&yy<st.h-10;d[i].style.opacity=ok?1:0;d[i].style.transform=`translate(${x.toFixed(1)}px,${yy.toFixed(1)}px)`;});}

  st.onInit=()=>{
    setSun();if(S.coll){lay(true);applyMaps();}};
  labApi.set=o=>{const relay=!S.coll||o.coll!==S.coll||o.kind!==S.kind||o.bSurf!==S.bSurf||o.bMatch!==S.bMatch;Object.assign(S,o);
    if(!st.ready)return;relay?lay(true):recolor();applyMaps();};
  if(labApi.pending)labApi.set(labApi.pending);

  /* controls */
  $('#labSun').addEventListener('input',e=>{S.sun=+e.target.value;setSun();});
  $$('.lab-ctrl .seg2').forEach(g=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
    const k=g.dataset.k,v=b.dataset.v;
    if(k==='finish'){S.wetT=v==='sealed'?1:0;}
    else if(k==='sand'){sandMat.color.set(SAND[v]).convertSRGBToLinear();}
    else if(k==='size'){const [a2,b2]=v.split('x').map(Number);S.W=Math.max(a2,b2);S.D=Math.min(a2,b2);lay(true);}
    st.kick();}));
  $$('.lab-cams button').forEach(b=>b.addEventListener('click',()=>{$$('.lab-cams button').forEach(x=>x.setAttribute('aria-pressed',x===b));flyTo(VIEWS[b.dataset.v]);}));
  $$('.lab-zoom button').forEach(b=>b.addEventListener('click',()=>{tw=null;orbit.r=clamp(orbit.r*(b.dataset.z==='in'?.8:1.25),4,48);st.kick();}));
  $('#labRelay').addEventListener('click',()=>lay(true));

  st.onFrame=(dt,now)=>{let more=false;
    if(tw){const k=clamp((now-tw.s)/tw.d,0,1),e=ease(k);orbit.t.lerpVectors(tw.a.t,tw.b.t,e);orbit.r=lerp(tw.a.r,tw.b.r,e);orbit.az=orbit.tAz=lerp(tw.a.az,tw.b.az,e);orbit.el=orbit.tEl=lerp(tw.a.el,tw.b.el,e);if(k>=1)tw=null;more=true;}
    else if(!reduce&&!orbit.drag&&!laying){orbit.idle+=dt;if(orbit.idle>4){orbit.tAz+=dt*.045;more=true;}}
    if(orbit.apply(cam,dt))more=true;
    if(laying){laying=place((now-layStart)/1000);more=true;}
    if(Math.abs(S.wet-S.wetT)>.004){S.wet+=(S.wetT-S.wet)*Math.min(1,dt*5);setWet(S.wet);more=true;}
    st.renderer.render(scene,cam);labels();
    if(!stageEl.classList.contains('drawn'))stageEl.classList.add('drawn');
    return more;};
})();

/* ============ HERO: dusk backyard ============ */
(function hero(){
  const canvas=$('#heroCanvas'), pinsEl=$('#heroPins'), heroEl=$('.hero3d'); if(!canvas||!explore)return;
  const st=new Stage(canvas,{shadows:true,exposure:1.12});
  const POS={patio:{pos:[-1.2,.35,-4.8],view:{t:[-1.5,0,-4.6],r:20,az:.3,el:.58}},pool:{pos:[6.6,.4,1.8],view:{t:[6.6,0,1.8],r:19,az:.9,el:.55}},kitchen:{pos:[-6.8,1.7,-7.4],view:{t:[-7.1,1.1,-7],r:13.5,az:.55,el:.1}},fire:{pos:[-5.2,1.15,1.8],view:{t:[-5.2,.4,1.4],r:14.5,az:-.45,el:.5}}};
  const SPOTS=heroApi.spots.map(x=>Object.assign({},x,POS[x.id]||POS.patio));
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(33,1,.1,700);
  const M={stucco:std(0xe7e1d6,.95),trim:std(0x2c3646,.55),roof:std(0x4a5466,.8),base:std(0xb3a280,1),lawn:new T.MeshStandardMaterial({color:0xffffff,roughness:1}),fence:std(0x3b3029,.82),metal:std(0x2b2927,.45,.35),
    stone:std(0x8c8174,.95),block:std(0xd6cdbf,.9),cap:std(0x3a3633,.7),granite:std(0x1d1d1d,.3),steel:std(0xc0c4c8,.3,.85),coping:std(0xece6db,.75),
    white:std(0xf1eee8,.8),wood:std(0x7a5a3f,.75),canvas:std(0xd8d0c2,.95),trunk:std(0x80705f,1),border:std(0x34322f,.8),hedge:new T.MeshStandardMaterial({color:0x7c8656,roughness:.9,side:T.DoubleSide}),
    leaf:new T.MeshStandardMaterial({color:0x5a6a42,roughness:.9,side:T.DoubleSide}),leaf2:new T.MeshStandardMaterial({color:0x4b5a37,roughness:.9,side:T.DoubleSide}),
    glass:new T.MeshStandardMaterial({color:0x4d6373,roughness:.1,metalness:.5,emissive:0xffa75e,emissiveIntensity:0}),
    tile:new T.MeshStandardMaterial({color:0x86b4ba,roughness:.4,emissive:0x0f6a78,emissiveIntensity:0}),
    water:new T.MeshStandardMaterial({color:0x3f8f9c,roughness:.06,metalness:.25,transparent:true,opacity:.86,emissive:0x0a4f5c,emissiveIntensity:0}),
    bulb:new T.MeshBasicMaterial({color:0xffd59a}),lamp:new T.MeshStandardMaterial({color:0x2a2826,emissive:0xffc27a,emissiveIntensity:0})};
  M.tile.map=speckle({base:240,spread:14,rep:6});
  M.stucco.map=speckle({base:238,spread:9,n:3600,dot:1.2,rep:3});
  M.lawn.map=grassTex(false,34);
  M.stone.map=speckle({base:220,spread:40,n:3200,dot:2.6,rep:2});

  /* sky dome */
  const skyU={top:{value:new T.Color()},mid:{value:new T.Color()},bot:{value:new T.Color()}};
  scene.add(new T.Mesh(new T.SphereGeometry(300,32,16),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top,mid,bot;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.?mix(mid,top,pow(smoothstep(0.,.6,h),.7)):mix(mid,bot,smoothstep(0.,-.15,h));gl_FragColor=vec4(c,1.);}'})));
  scene.fog=new T.Fog(0x5a3b33,55,170);

  /* lawn with pool hole */
  const PX0=2.8,PX1=10.4,PZ0=-.2,PZ1=3.8, C=.4;
  const ls=new T.Shape();ls.moveTo(-70,-70);ls.lineTo(70,-70);ls.lineTo(70,70);ls.lineTo(-70,70);ls.lineTo(-70,-70);
  const hole=new T.Path();hole.moveTo(PX0-C,-(PZ0-C));hole.lineTo(PX0-C,-(PZ1+C));hole.lineTo(PX1+C,-(PZ1+C));hole.lineTo(PX1+C,-(PZ0-C));hole.lineTo(PX0-C,-(PZ0-C));ls.holes.push(hole);
  const lawn=new T.Mesh(new T.ShapeGeometry(ls),M.lawn);lawn.rotation.x=-Math.PI/2;lawn.receiveShadow=true;scene.add(lawn);

  /* house */
  const H=new T.Group();scene.add(H);
  addBox(H,26,3.4,6,M.stucco,0,1.7,-12); addBox(H,10,2.8,4.5,M.stucco,-6.5,4.8,-12.75);
  addBox(H,27,.3,7.8,M.roof,0,3.55,-11.7); addBox(H,11,.26,5.4,M.roof,-6.5,6.33,-12.7);
  addBox(H,7,2.7,.08,M.glass,-3,1.37,-8.97,false);
  [-6.5,-4.75,-3,-1.25,.5].forEach(x=>addBox(H,.09,2.75,.14,M.trim,x,1.38,-8.94)); addBox(H,7.1,.1,.16,M.trim,-3,2.75,-8.94);
  addBox(H,6,1.7,.08,M.glass,5.5,1.85,-8.97,false); [2.5,5.5,8.5].forEach(x=>addBox(H,.09,1.75,.14,M.trim,x,1.85,-8.94));
  addBox(H,6.1,.09,.16,M.trim,5.5,2.72,-8.94); addBox(H,6.1,.09,.16,M.trim,5.5,.98,-8.94);
  addBox(H,6,1.4,.08,M.glass,-6.5,4.85,-10.47,false); [-9.5,-6.5,-3.5].forEach(x=>addBox(H,.09,1.45,.14,M.trim,x,4.85,-10.44));
  [-10,-6,-2,2,6,10].forEach(x=>{const d=new T.Mesh(new T.CircleGeometry(.12,12),M.bulb);d.rotation.x=Math.PI/2;d.position.set(x,3.39,-8.3);H.add(d);});

  /* base + pavers + border + coping */
  [[-10.6,13.6,-9.3,-.6],[-10.6,PX0-C,-.6,PZ1+C],[PX1+C,13.6,-.6,PZ1+C],[-10.6,13.6,PZ1+C,7.25]].forEach(([a,b,c,d])=>addBox(scene,b-a,.14,d-c,M.base,(a+b)/2,-.05,(c+d)/2,false));
  const ord=it=>(it.z+9)*.085+Math.abs(it.x-1)*.028;
  const fields=[[-10,13,-9,PZ0-C],[-10,PX0-C,PZ0-C,PZ1+C],[PX1+C,13,PZ0-C,PZ1+C],[-10,13,PZ1+C,6.6]].map(([a,b,c,d])=>PaverField(scene,{x0:a,x1:b,z0:c,z1:d,u:.3,h:.18,order:ord,y:.02}));
  /* the patio shows the paver picker's choice (collection colour, pattern, border) */
  let yardKind='h45';
  heroApi.pavers=(hex,borderHex,kind)=>{
    if(kind!==yardKind){yardKind=kind;fields.forEach(f=>{f.build(kind,hex,0,true);f.start=performance.now();});}
    else fields.forEach(f=>f.recolor(hex));
    M.border.color.set(borderHex).convertSRGBToLinear();st.kick();};
  const pp=heroApi.pending; if(pp){yardKind=pp[2];}
  fields.forEach(f=>f.build(yardKind,pp?pp[0]:'#cdbb9c',.25));
  if(pp)M.border.color.set(pp[1]);
  soldierRing(scene,[{axis:'x',x0:-10.6,x1:13.6,z:6.9},{axis:'z',z0:-9,z1:6.6,x:-10.3},{axis:'z',z0:-9,z1:6.6,x:13.3}],.3,.2,M.border,.02);
  (function(){const g=new T.BoxGeometry(.58,.24,.4),g2=new T.BoxGeometry(.4,.24,.58),list=[];
    for(let x=PX0-C+.3;x<PX1+C;x+=.6){list.push([g,x,PZ0-C/2]);list.push([g,x,PZ1+C/2]);}
    for(let z=PZ0+.3;z<PZ1;z+=.6){list.push([g2,PX0-C/2,z]);list.push([g2,PX1+C/2,z]);}
    list.forEach(([geo,x,z])=>{const m=new T.Mesh(geo,M.coping);m.position.set(x,.14,z);m.castShadow=m.receiveShadow=true;scene.add(m);});})();

  /* pool */
  const pcx=(PX0+PX1)/2,pcz=(PZ0+PZ1)/2,pw=PX1-PX0,pd=PZ1-PZ0;
  addBox(scene,pw,1.6,.1,M.tile,pcx,-.6,PZ0+.05,false);addBox(scene,pw,1.6,.1,M.tile,pcx,-.6,PZ1-.05,false);
  addBox(scene,.1,1.6,pd,M.tile,PX0+.05,-.6,pcz,false);addBox(scene,.1,1.6,pd,M.tile,PX1-.05,-.6,pcz,false);
  addBox(scene,pw,.1,pd,M.tile,pcx,-1.4,pcz,false);
  const wGeo=new T.PlaneGeometry(pw,pd,40,22);wGeo.rotateX(-Math.PI/2);
  const water=new T.Mesh(wGeo,M.water);water.position.set(pcx,.1,pcz);water.receiveShadow=true;scene.add(water);
  const wPos=wGeo.attributes.position, wBase=Float32Array.from(wPos.array);
  const poolL=new T.PointLight(0x55d8ff,0,9,1.6);poolL.position.set(pcx,-.4,pcz);scene.add(poolL);

  /* features that rise in during the intro */
  const rising=[];
  function feature(px,pz,delay){const g=new T.Group();g.position.set(px,0,pz);scene.add(g);rising.push({g,delay});g.scale.setScalar(reduce?1:1e-4);return g;}
  /* pergola + kitchen + dining */
  const PG=feature(-6.7,-6.2,1.5), bx=(w,h,d,m,x,y,z,c)=>addBox(PG,w,h,d,m,x+6.7,y,z+6.2,c);
  [[-9.6,-8.6],[-3.8,-8.6],[-9.6,-3.8],[-3.8,-3.8]].forEach(([x,z])=>bx(.22,2.9,.22,M.metal,x,1.65,z));
  bx(6.2,.26,.2,M.metal,-6.7,3.07,-8.6);bx(6.2,.26,.2,M.metal,-6.7,3.07,-3.8);bx(.2,.26,5.2,M.metal,-9.6,3.07,-6.2);bx(.2,.26,5.2,M.metal,-3.8,3.07,-6.2);
  for(let x=-9.4;x<=-3.9;x+=.36)bx(.07,.2,5.4,M.metal,x,3.29,-6.2);
  bx(4.2,.92,.75,M.stone,-7.3,.66,-8.15);bx(4.35,.07,.86,M.granite,-7.3,1.155,-8.15);
  bx(.75,.92,2.4,M.stone,-9.2,.66,-6.6);bx(.86,.07,2.5,M.granite,-9.2,1.155,-6.6);
  bx(1.1,.28,.62,M.steel,-6.8,1.33,-8.15);bx(1.1,.42,.08,M.steel,-6.8,1.55,-8.45);
  bx(2.2,.07,1.05,M.wood,-6.2,.95,-5.3);[[-7.2,-5.7],[-5.2,-5.7],[-7.2,-4.9],[-5.2,-4.9]].forEach(([x,z])=>bx(.07,.75,.07,M.metal,x,.57,z));
  [[-7,-6.15],[-6.2,-6.15],[-5.4,-6.15],[-7,-4.45],[-6.2,-4.45],[-5.4,-4.45]].forEach(([x,z],i)=>{bx(.46,.06,.46,M.trim,x,.66,z);bx(.46,.5,.05,M.trim,x,.92,z+(i<3?-.2:.2));});
  const bulbG=new T.SphereGeometry(.055,8,6);
  [-7.4,-5].forEach(z=>{for(let i=0;i<11;i++){const t=i/10,b=new T.Mesh(bulbG,M.bulb);b.position.set(-9.4+t*5.4+6.7,2.86-.22*Math.sin(Math.PI*t),z+6.2);PG.add(b);}});
  const pergL=new T.PointLight(0xffc27a,0,10,1.6);pergL.position.set(0,2.5,0);PG.add(pergL);
  /* fire pit + seat wall */
  const FX=-5.2,FZ=1.8, FG=feature(FX,FZ,1.9);
  const fp=firePit(FG,0,0,.9,M.block,M.cap);
  arcWall(FG,0,0,2.55,Math.PI*1.08,Math.PI*1.92,M.block,M.cap);
  const fireL=new T.PointLight(0xff7a1a,0,9,1.5);fireL.position.set(0,1.3,0);FG.add(fireL);
  /* loungers + umbrella */
  const LG=feature(6.4,5.5,2.2), lb=(w,h,d,m,x,y,z)=>addBox(LG,w,h,d,m,x-6.4,y,z-5.5);
  [5,7.8].forEach(x=>{lb(.7,.26,1.6,M.trim,x,.33,5.5);lb(.78,.1,1.9,M.white,x,.5,5.45);const b=lb(.78,.08,.85,M.white,x,.8,6.2);b.rotation.x=.75;});
  lb(.05,2.5,.05,M.metal,6.4,1.45,5.6);
  const can=new T.Mesh(new T.ConeGeometry(1.75,.28,4,1),M.canvas);can.rotation.y=Math.PI/4;can.position.set(0,2.74,.1);can.castShadow=true;LG.add(can);
  const hem=new T.Mesh(new T.BoxGeometry(2.42,.07,2.42),M.canvas);hem.position.set(0,2.58,.1);hem.castShadow=true;LG.add(hem);
  /* landscape */
  const fence=(x,z0,z1)=>{for(let z=z0;z<=z1+.01;z+=2.4)addBox(scene,.14,1.9,.14,M.fence,x,.95,z);for(let k=0;k<10;k++)addBox(scene,.05,.13,z1-z0,M.fence,x+.06,.16+k*.18,(z0+z1)/2);};
  fence(-11.9,-9.4,7.4);fence(16.6,-9.4,7.4);
  /* distant tree line: many small muted leaf clusters, soft graded base, far enough back for the haze to soften it */
  const treeTex=(seed)=>{const c=document.createElement('canvas');c.width=1024;c.height=320;const g=c.getContext('2d');let z=seed;const R=()=>((z=(z*16807)%2147483647)/2147483647);
    const top=x=>120+38*Math.sin(x*.011+seed)+22*Math.sin(x*.037+seed*2)+12*Math.sin(x*.09);
    for(let i=0;i<5200;i++){const x=R()*1024,t=top(x),y=t+Math.pow(R(),.7)*(320-t),rad=2.2+R()*5.5,l=24+R()*16-(y-t)*.03;
      g.fillStyle=`hsla(${96+R()*22},${16+R()*12}%,${l}%,${.55+R()*.4})`;g.beginPath();g.arc(x,y,rad,0,7);g.fill();}
    const gr=g.createLinearGradient(0,170,0,320);gr.addColorStop(0,'rgba(38,52,34,0)');gr.addColorStop(1,'rgba(38,52,34,.95)');g.fillStyle=gr;g.fillRect(0,170,1024,150);
    const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.wrapS=T.RepeatWrapping;t.repeat.set(2,1);t.anisotropy=4;return t;};
  const treeMats=[];
  [[0,-34,0,170,15,3],[-34,-8,Math.PI/2,170,14,7],[40,-10,-Math.PI/2,170,13,11]].forEach(([x,z,ry,w,h,sd])=>{
    const tm=new T.MeshStandardMaterial({map:treeTex(sd),transparent:true,alphaTest:.3,roughness:1,side:T.DoubleSide});treeMats.push(tm);
    const m=new T.Mesh(new T.PlaneGeometry(w,h),tm);
    m.position.set(x,h/2-.4,z);m.rotation.y=ry;scene.add(m);});
  palm(scene,14.6,-8.2,5.8,.16,.3,M.trunk,[M.leaf,M.leaf2]);palm(scene,15.4,2.8,4.9,-.18,2,M.trunk,[M.leaf,M.leaf2]);
  palm(scene,-12.6,-7.8,6.2,.14,1,M.trunk,[M.leaf,M.leaf2]);palm(scene,-13,4.6,5,.2,4,M.trunk,[M.leaf,M.leaf2]);
  [[14.3,-4,.6],[14.6,-1.5,.5],[14.2,6,.55],[-11,7.9,.6],[12,8.6,.45],[3,8.4,.4],[-4,8.6,.5],[-11,-3,.55],[-11,2.5,.5],[8,8.5,.45],[-8,8.5,.5]].forEach(([x,z,s])=>{for(let k=0;k<3;k++)grassClump(scene,x+(k-1)*.45,z+(k%2)*.3,s*2,30,M.hedge,.18,.32);});
  [-8,-4,0,4,8,12].forEach(x=>{addBox(scene,.09,.5,.09,M.trim,x,.25,7.6);const c=new T.Mesh(new T.CylinderGeometry(.09,.09,.08,10),M.lamp);c.position.set(x,.54,7.6);scene.add(c);});

  /* lights */
  const hemi=new T.HemisphereLight(0xffffff,0x222222,.5);scene.add(hemi);
  const sun=new T.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.set(innerWidth<760?1024:2048,innerWidth<760?1024:2048);
  Object.assign(sun.shadow.camera,{left:-24,right:24,top:22,bottom:-22,near:1,far:140});sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;
  scene.add(sun);scene.add(sun.target);sun.target.position.set(1,0,-1);
  const insideL=new T.PointLight(0xffb070,0,12,1.6);insideL.position.set(-3,1.7,-7.4);scene.add(insideL);

  linScene(scene);
  /* time of day */
  const col=h=>new T.Color(h).convertSRGBToLinear(), scol=h=>new T.Color(h);
  const TOD=[
    {skyTop:scol('#3f86e0'),skyMid:scol('#d9ecfb'),skyBot:scol('#9bb7c9'),fog:col('#dce6ec'),fN:42,fF:150,hS:col('#dcecff'),hG:col('#5a4a38'),hI:.68,sC:col('#fff1dc'),sI:1.9,sP:new T.Vector3(18,32,16),lawn:col('#c3cab1'),tree:col('#ffffff'),hedge:col('#8e9965'),glass:.04,bulb:col('#4a4540'),lamp:0,tile:.05,water:.12,fire:.5,pool:0,perg:0,inside:0},
    {skyTop:scol('#0e1c3c'),skyMid:scol('#c48460'),skyBot:scol('#1c2b4c'),fog:col('#2b3b5e'),fN:50,fF:150,hS:col('#a8bff0'),hG:col('#2a3a5c'),hI:.62,sC:col('#ff9d68'),sI:1.15,sP:new T.Vector3(38,8,12),lawn:col('#3e5146'),tree:col('#2c3546'),hedge:col('#46523e'),glass:1.6,bulb:col('#ffd59a'),lamp:2.4,tile:.75,water:.78,fire:3.8,pool:3.6,perg:2.6,inside:3}
  ];
  const tc=new T.Color(); let fogK=1;
  function applyTod(v){
    const a=TOD[0],b=TOD[1],m=(k)=>tc.copy(a[k]).lerp(b[k],v);
    skyU.top.value.copy(m('skyTop'));skyU.mid.value.copy(m('skyMid'));skyU.bot.value.copy(m('skyBot'));
    scene.fog.color.copy(m('fog'));scene.fog.near=lerp(a.fN,b.fN,v)*fogK;scene.fog.far=lerp(a.fF,b.fF,v)*fogK;
    hemi.color.copy(m('hS'));hemi.groundColor.copy(m('hG'));hemi.intensity=lerp(a.hI,b.hI,v);
    sun.color.copy(m('sC'));sun.intensity=lerp(a.sI,b.sI,v);sun.position.copy(a.sP).lerp(b.sP,v);
    /* lights switch on one after another as the sky darkens: house, fire, string lights, pool, path lamps */
    const on=th=>{const k=clamp((v-th)/.16,0,1);return k*k*(3-2*k);}, lw=on(.4), lf=on(.5), lp=on(.6), lq=on(.7), ll=on(.8);
    M.lawn.color.copy(m('lawn'));treeMats.forEach(t=>t.color.copy(m('tree')));M.hedge.color.copy(m('hedge'));M.bulb.color.copy(a.bulb).lerp(b.bulb,lp);
    M.glass.emissiveIntensity=lerp(a.glass,b.glass,lw);insideL.intensity=lerp(a.inside,b.inside,lw);
    fireBase=lerp(a.fire,b.fire,lf);pergL.intensity=lerp(a.perg,b.perg,lp);
    M.tile.emissiveIntensity=lerp(a.tile,b.tile,lq);M.water.emissiveIntensity=lerp(a.water,b.water,lq);poolL.intensity=lerp(a.pool,b.pool,lq);
    M.lamp.emissiveIntensity=lerp(a.lamp,b.lamp,ll);
  }
  /* intro: starts in late-afternoon light, the sun sets while the camera swoops in and the yard lights up */
  let fireBase=0, todV=0, todT=0, todRate=3.2; applyTod(todV);
  heroApi.tod=v=>{todT=v;todRate=3.2;if(reduce){todV=v;applyTod(v);}st.kick();};

  /* camera */
  let narrow=innerWidth<=980, tourOn=false, touring=false, sp=0, chap=0;
  const OV={t:[2.6,0,-2.4],r:47,az:.72,el:.33};
  const orbit=Orbit(canvas,{t:OV.t,r:OV.r,az:OV.az,el:OV.el,minEl:.08,maxEl:1.2});
  orbit.kick=()=>st.kick();
  const overview=()=>narrow&&tourOn?{t:new T.Vector3(1.6,0,-1.2),r:fitR(OV.r),az:OV.az,el:.5}:({t:new T.Vector3(...(narrow?[1.5,0,-1]:OV.t)),r:narrow?56:OV.r,az:OV.az,el:narrow?.5:OV.el});
  const fitR=r=>{if(!narrow||!tourOn)return r;const k=Math.tan(cam.fov*Math.PI/360)*cam.aspect;return r*clamp(.68/k,1,2.3);};
  st.onResize=(w,h)=>{
    const was=narrow; narrow=w<720||innerWidth<=980;
    cam.fov=narrow?(tourOn?44:36):29;
    if(!narrow){cam.aspect=w/h;cam.clearViewOffset();}
    else if(tourOn){const k=.36;cam.aspect=w/(h*(1+k));cam.setViewOffset(w,h*(1+k),0,h*k,w,h);}
    else{cam.aspect=w/h;cam.clearViewOffset();}
    cam.updateProjectionMatrix();
    if(was!==narrow&&!spot&&!tw){const o=overview();orbit.r=o.r;orbit.el=orbit.tEl=o.el;}
  };
  let tw=null, spot=null, introDone=reduce;
  const snap=()=>({t:orbit.t.clone(),r:orbit.r,az:orbit.az,el:orbit.el});
  function flyTo(to,dur,done){const a=snap();let az=to.az;while(az-a.az>Math.PI)az-=Math.PI*2;while(a.az-az>Math.PI)az+=Math.PI*2;
    tw={a,b:{t:to.t.clone?to.t.clone():new T.Vector3(...to.t),r:to.r,az,el:to.el},start:performance.now(),dur:reduce?1:dur,done};st.kick();}
  let introStarted=reduce;
  {const o=overview();orbit.t.copy(o.t);orbit.r=o.r;orbit.el=orbit.tEl=o.el;}
  function startIntro(){
    if(introStarted)return;introStarted=true;const o=overview();
    fields.forEach(f=>{f.start=performance.now()+200;});
    if(!touring){orbit.t.copy(o.t);orbit.r=o.r*1.4;orbit.az=orbit.tAz=o.az+.9;orbit.el=orbit.tEl=.95;
      setTimeout(()=>!touring&&flyTo(overview(),3200,()=>{introDone=true;pinsEl.classList.add('ready');}),150);}
    else{introDone=true;pinsEl.classList.add('ready');}
    st.kick();}
  if(!reduce&&'IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();startIntro();}},{threshold:.3});io.observe(canvas);}
  else{introStarted=true;introDone=true;}
  orbit.onUser=()=>{if(tw&&!spot&&introDone)tw=null;};
  heroApi.view=id=>{const v=id==='aerial'?null:SPOTS.find(x=>x.id===id);if(touring)return;heroApi.show(v?v.id:null);};
  heroApi.focus=s=>{
    s=s&&SPOTS.find(x=>x.id===s.id)||null; spot=s; pinEls.forEach(p=>p.classList.toggle("on",!!s&&p.dataset.spot===s.id));
    if(s)flyTo(s.view,1300);else flyTo(overview(),1300);
  };


  /* ---- scroll tour: the hero pins to the screen and scrolling flies the camera feature by feature ---- */
  const capEls=$$('#tourCaps .tcap');
  let tourAz=OV.az;
  function stops(){const o=overview(),L=[{t:o.t,r:o.r,az:tourAz,el:o.el}];
    SPOTS.forEach(s=>L.push({t:new T.Vector3(...s.view.t),r:fitR(s.view.r),az:s.view.az,el:s.view.el}));
    L.push({t:o.t,r:o.r*1.04,az:OV.az-1.3,el:.5});
    for(let i=1;i<L.length;i++){let a=L[i].az;while(a-L[i-1].az>Math.PI)a-=Math.PI*2;while(L[i-1].az-a>Math.PI)a+=Math.PI*2;L[i].az=a;}
    return L;}
  function tourCam(){const L=stops(),u=sp*(L.length-1),i=Math.min(Math.floor(u),L.length-2),g=ease(clamp((u-i-.2)/.6,0,1)),A=L[i],B=L[i+1];
    return {t:A.t.clone().lerp(B.t,g),r:lerp(A.r,B.r,g),az:lerp(A.az,B.az,g),el:lerp(A.el,B.el,g)};}
  function readTour(){
    const r=heroEl.getBoundingClientRect(),span=r.height-innerHeight;sp=span>10?clamp(-r.top/span,0,1):0;
    heroEl.style.setProperty('--sp',sp.toFixed(4));
    const u=sp*capEls.length,k=Math.round(u),c=Math.abs(u-k)<.3?k:-1;
    if(c!==chap){chap=c;capEls.forEach(el=>el.classList.toggle('on',+el.dataset.i===c));}
    const was=touring;touring=sp>.004;heroEl.classList.toggle('touring',touring);
    if(touring&&!was){tourAz=orbit.az;if(curSpot)heroApi.show(null);tw=null;introDone=true;pinsEl.classList.add('ready');}
    if(!touring&&was)flyTo(overview(),700);
    st.kick();}
  function enableTour(){
    if(reduce||tourOn||!capEls.length)return;
    tourOn=true;heroEl.classList.add('tour-on');st.resize();fogK=narrow?1.9:1;applyTod(todV);
    if(tw&&!introDone){const o=overview();tw.b.t=o.t;tw.b.r=o.r;tw.b.el=o.el;}
    addEventListener('scroll',readTour,{passive:true});addEventListener('resize',readTour);readTour();}
  /* pins */
  const pinEls=SPOTS.map((s,i)=>{const b=document.createElement('button');b.type='button';b.className='pin off';b.dataset.spot=s.id;b.innerHTML=`${i+1}<span class="pl">${esc(s.name)}</span>`;b.setAttribute('aria-label',`${s.name}: show in 3D (click again to return to the whole yard)`);b.addEventListener('click',()=>heroApi.show(curSpot&&curSpot.id===s.id?null:s.id));pinsEl.appendChild(b);return b;});
  const pv=new T.Vector3();
  function updatePins(){
    pinEls.forEach((el,i)=>{const s=SPOTS[i];pv.set(...s.pos).project(cam);const x=(pv.x+1)/2*st.w,y=(1-pv.y)/2*st.h;
      const cr=canvas.getBoundingClientRect(),er=explore.getBoundingClientRect(),under=!narrow&&x+cr.left>er.left-24&&y+cr.top>er.top-24;
      const onS=pv.z<1&&x>20&&x<st.w-20&&y>20&&y<st.h-20;
      const show=touring?chap===i+1&&onS:introDone&&!under&&onS&&true;
      el.classList.toggle('off',!show);if(show)el.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;});
  }

  /* frame */
  st.onFrame=(dt,now)=>{
    let more=!reduce;
    if(touring){const c=tourCam(),k=Math.min(1,dt*4.5);orbit.t.lerp(c.t,k);orbit.r+=(c.r-orbit.r)*k;orbit.az+=(c.az-orbit.az)*k;orbit.el+=(c.el-orbit.el)*k;orbit.tAz=orbit.az;orbit.tEl=orbit.el;orbit.idle=0;
      if(orbit.t.distanceTo(c.t)>.01||Math.abs(c.r-orbit.r)>.01||Math.abs(c.az-orbit.az)>5e-4||Math.abs(c.el-orbit.el)>5e-4)more=true;}
    else if(tw){const k=clamp((now-tw.start)/tw.dur,0,1),e=ease(k);orbit.t.lerpVectors(tw.a.t,tw.b.t,e);orbit.r=lerp(tw.a.r,tw.b.r,e);orbit.az=orbit.tAz=lerp(tw.a.az,tw.b.az,e);orbit.el=orbit.tEl=lerp(tw.a.el,tw.b.el,e);if(k>=1){const cb=tw.done;tw=null;cb&&cb();}more=true;}
    else if(!reduce&&!spot&&!orbit.drag&&introDone){orbit.idle+=dt;if(orbit.idle>2.5)orbit.tAz+=dt*.028;}
    if(orbit.apply(cam,dt))more=true;
    if(Math.abs(todV-todT)>.002){todV+=todRate<1?Math.sign(todT-todV)*Math.min(Math.abs(todT-todV),dt*todRate*(.35+Math.abs(todT-todV))):(todT-todV)*Math.min(1,dt*todRate);applyTod(todV);more=true;}
    if(introStarted)fields.forEach(f=>{if(f.tick(now))more=true;});
    if(introStarted)rising.forEach(r=>{const t=clamp(((now-fields[0].start)/1000-r.delay)/.7,0,1);if(t<1&&!reduce)more=true;const e=t<1?1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2):1;r.g.scale.setScalar(reduce?1:Math.max(1e-4,e));});
    if(!reduce){const tt=now/1000;
      for(let i=0;i<wPos.count;i++){const x=wBase[i*3],z=wBase[i*3+2];wPos.setY(i,.028*Math.sin(x*2.1+tt*1.3)+.02*Math.sin(z*3.3-tt*1.7)+.012*Math.sin((x+z)*4.2+tt*2.1));}
      wPos.needsUpdate=true;wGeo.computeVertexNormals();
      const fl=1+Math.sin(tt*11)*.12+Math.sin(tt*27)*.08+Math.sin(tt*5.3)*.06;
      fp.update(tt);fireL.intensity=fireBase*fl;
    }else fireL.intensity=fireBase;
    st.renderer.render(scene,cam);
    if(introStarted&&!heroEl.classList.contains('drawn')){heroEl.classList.add('drawn');enableTour();}
    updatePins();
    return more;
  };
})();


/* ============ PAVER STYLES: 3D sample block built from the real product photo ============ */
(function sxBlock(){
  const canvas=$('#sxCanvas'), stage=$('.sx-stage'); if(!canvas||!design)return;
  const st=new Stage(canvas,{lazy:true,shadows:true,exposure:.9});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.1,100);
  scene.add(new T.HemisphereLight(0xfff6ec,0x2a2219,.5));
  const key=new T.DirectionalLight(0xfff1e0,1.3);key.position.set(5,9,4);key.castShadow=true;
  key.shadow.mapSize.set(innerWidth<760?1024:2048,innerWidth<760?1024:2048);Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:30});key.shadow.bias=-.0004;key.shadow.radius=4;scene.add(key);
  const rim=new T.DirectionalLight(0xffd2a8,.45);rim.position.set(-6,3,-5);scene.add(rim);
  // dimensions (metres): paved field + soldier border + layers below
  const W=3.0,D=2.2,B=.2,PH=.08,SAND=.035,BASE=.16,SOIL=.26,TILE=.95;
  const loader=new T.TextureLoader(), cache={};
  const tex=(src,rx,ry,rot)=>{const k=src+rx+ry+(rot||0);if(cache[k])return cache[k];const t=loader.load(src,()=>st.kick());t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.repeat.set(rx,ry);if(rot){t.center.set(.5,.5);t.rotation=rot;}t.anisotropy=Math.min(8,st.renderer?st.renderer.capabilities.getMaxAnisotropy():4);return cache[k]=t;};
  const surf=new T.MeshStandardMaterial({roughness:.86,metalness:0,bumpScale:.018});
  const side=new T.MeshStandardMaterial({roughness:.9,color:0xb9b2a8});
  const bordX=new T.MeshStandardMaterial({roughness:.84,bumpScale:.014}), bordZ=bordX.clone();
  const field=new T.Mesh(new T.BoxGeometry(W,PH,D),[side,side,surf,side,side,side]);field.position.y=-PH/2;field.castShadow=field.receiveShadow=true;scene.add(field);
  const edges=[[W+2*B,B,0,(D+B)/2,bordX],[W+2*B,B,0,-(D+B)/2,bordX],[B,D,(W+B)/2,0,bordZ],[B,D,-(W+B)/2,0,bordZ]];
  edges.forEach(([w,d,x,z,m])=>{const e=new T.Mesh(new T.BoxGeometry(w,PH+.004,d),[side,side,m,side,side,side]);e.position.set(x,-PH/2+.002,z);e.castShadow=e.receiveShadow=true;scene.add(e);});
  const TW=W+2*B,TD=D+2*B;let y=-PH;
  [[SAND,speckle({base:222,spread:26,n:7000,dot:1,rep:3}),0xd6c08f],[BASE,speckle({base:185,spread:70,n:3000,dot:5,rep:2}),0x9a958e],[SOIL,speckle({base:190,spread:50,n:5000,dot:2.5,rep:2}),0x6f4f35]].forEach(([h,t,c])=>{
    const m=new T.Mesh(new T.BoxGeometry(TW,h,TD),new T.MeshStandardMaterial({color:c,map:t,roughness:.97}));m.position.y=y-h/2;m.castShadow=m.receiveShadow=true;scene.add(m);y-=h;});
  const ground=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.42}));ground.rotation.x=-Math.PI/2;ground.position.y=y-.001;ground.receiveShadow=true;scene.add(ground);
  linScene(scene);
  const orb=Orbit(canvas,{t:[0,-.25,.15],r:6.5,az:.62,el:.52,minEl:.22,maxEl:1.15});
  let auto=true; orb.onUser=()=>{auto=false;stage.classList.add('touched');}; orb.kick=()=>st.kick();
  sx3d.set=()=>{
    const c=design.coll,col=design.color,b=design.border;
    const s=texSrc(c.id,col[0]);
    const t=tex(s,W/TILE,D/TILE); surf.map=t; surf.bumpMap=t; surf.needsUpdate=true;
    const bs=b.tex?texSrc(b.tex[0],b.tex[1]):s;
    bordX.map=bordX.bumpMap=tex(bs,(W+2*B)/.9,B/.9*1.6); bordZ.map=bordZ.bumpMap=tex(bs,D/.9,B/.9*1.6,Math.PI/2);
    bordX.needsUpdate=bordZ.needsUpdate=true; st.kick();
  };
  st.onInit=()=>{sx3d.set();canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();sxPhoto();});};
  sx3d.kick=()=>st.kick();
  st.onResize=(w,h)=>{const a=w/h;cam.aspect=a;cam.fov=a<1.05?40:a<1.45?36:30;orb.r=a<1.05?8.4:a<1.45?7.9:6.5;cam.updateProjectionMatrix();};
  st.onFrame=(dt)=>{
    if(!stage.classList.contains('m3d'))return false;
    if(auto&&!reduce)orb.tAz+=dt*.12;
    const moving=orb.apply(cam,dt);
    st.renderer.render(scene,cam);
    if(!stage.classList.contains('drawn')&&surf.map&&surf.map.image)stage.classList.add('drawn');
    return moving||(auto&&!reduce);
  };
})();

/* ============ BUILD-UP: exploded cross-section ============ */
(function build(){
  if(!$('#buildCanvas'))return;
  const canvas=$('#buildCanvas'), track=$('#buildTrack'), tagsEl=$('#ltags'), lis=$$('#layers li');
  const st=new Stage(canvas,{lazy:true,exposure:1.05});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.1,100);
  scene.add(new T.HemisphereLight(0xfff3e6,0x1a1410,.7));
  const k1=new T.DirectionalLight(0xffffff,1.6);k1.position.set(6,9,7);scene.add(k1);
  const k2=new T.DirectionalLight(0xea680f,.7);k2.position.set(-8,3,-4);scene.add(k2);
  const S=4.4,hs=S/2,gap=.72;
  const orange=new T.Color(0xea680f);
  const mk=(c,tex,r=.95)=>{const m=new T.MeshStandardMaterial({color:c,roughness:r,emissive:orange,emissiveIntensity:0});if(tex)m.map=tex;return m;};
  const defs=[
    {h:1.0,mat:mk(0x7a5638,speckle({base:200,spread:50,n:5000,dot:2.5,rep:2}))},
    {h:.05,mat:mk(0xe9e4da,speckle({base:240,spread:10,rep:4}))},
    {h:.7,mat:mk(0x9a958e,speckle({base:190,spread:70,n:2600,dot:5,rep:1.5}))},
    {h:.16,mat:mk(0xd8c290,speckle({base:225,spread:25,n:6000,dot:1,rep:2}))},
    {h:.24,pavers:true},
    {h:.03,sheet:true}
  ];
  const groups=[];let base=0;
  defs.forEach((d,i)=>{
    const g=new T.Group();scene.add(g);d.base=base;base+=d.h;
    if(d.pavers){
      const f=PaverField(g,{x0:-hs,x1:hs,z0:-hs,z1:hs,u:.2,h:.24,order:()=>0,y:0});f.build('h45','#cdbb9c',0,false);
      f.mat.emissive.set(0xea680f);f.mat.emissiveIntensity=0;d.mat=f.mat;
      const er=mk(0x1d1d1d,null,.6);addBox(g,S+.16,.2,.08,er,0,.1,hs+.04,false);addBox(g,.08,.2,S,er,hs+.04,.1,0,false);d.extra=er;
    }else if(d.sheet){
      d.mat=new T.MeshStandardMaterial({color:0xfff0dc,roughness:.04,metalness:.2,transparent:true,opacity:.14,emissive:orange,emissiveIntensity:0});
      const bg=new T.BoxGeometry(S,d.h,S),m=new T.Mesh(bg,d.mat);m.position.y=d.h/2;g.add(m);
      const ed=new T.LineSegments(new T.EdgesGeometry(bg),new T.LineBasicMaterial({color:0xffd7b0,transparent:true,opacity:.8}));ed.position.y=d.h/2;g.add(ed);
    }else{const m=new T.Mesh(new T.BoxGeometry(S,d.h,S),d.mat);m.position.y=d.h/2;g.add(m);}
    groups.push(g);
  });
  linScene(scene);
  const tags=LAYERS.map((l,i)=>{const e=document.createElement('span');e.className='ltag';e.textContent=`0${i+1} ${l.short}`;tagsEl.appendChild(e);return e;});
  let tT=0,tS=0,narrow=false,active=-2;
  const measure=()=>{if(narrow){tT=1;return;}const r=track.getBoundingClientRect();tT=clamp(-r.top/Math.max(1,r.height-innerHeight),0,1);};
  scrollers.push(()=>{measure();st.kick();});
  st.onResize=(w,h)=>{narrow=innerWidth<=980;cam.aspect=w/h;cam.updateProjectionMatrix();measure();if(narrow){tS=1;lis.forEach(l=>l.classList.add('on'));}};
  const pv=new T.Vector3();
  st.onFrame=(dt)=>{
    tS+=(tT-tS)*Math.min(1,dt*7); const moving=Math.abs(tT-tS)>.0005;
    const e=smooth(0,.32,tS);
    const idx=narrow?-1:(tS<.32?-1:Math.min(5,Math.floor((tS-.32)/.68*6)));
    groups.forEach((g,i)=>{g.position.y=defs[i].base+i*gap*e;});
    if(idx!==active){active=idx;defs.forEach((d,i)=>{d.mat.emissiveIntensity=i===idx?.28:0;if(d.extra)d.extra.emissiveIntensity=i===idx?.28:0;});defs[5].mat.opacity=idx===5?.3:.14;
      if(!narrow)lis.forEach((l,i)=>l.classList.toggle('on',idx===-1?false:i<=idx));tags.forEach((t,i)=>t.classList.toggle('on',i===idx));}
    const cy=lerp(1.1,2.9,e), r=narrow?14.5:13, az=.62+tS*.9, el=.4+.08*(1-e);
    cam.position.set(Math.sin(az)*Math.cos(el)*r,cy+Math.sin(el)*r,Math.cos(az)*Math.cos(el)*r);cam.lookAt(0,cy,0);
    st.renderer.render(scene,cam);
    tags.forEach((t,i)=>{const sx=Math.sin(az)>0?hs:-hs;pv.set(sx,groups[i].position.y+defs[i].h/2,hs).project(cam);const x=(pv.x+1)/2*st.w,y=(1-pv.y)/2*st.h;t.style.opacity=e>.6?1:0;t.style.transform=`translate3d(${(x+14).toFixed(1)}px,${(y-11).toFixed(1)}px,0)`;});
    $('#bprog').style.setProperty('--bp',tS.toFixed(3));
    return moving;
  };
})();


}
})();

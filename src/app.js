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
const EMAIL=document.body.dataset.email||'';
let DATA={}; try{const n=$('#site-data');if(n)DATA=JSON.parse(n.textContent);}catch(_){}
const COLLS=DATA.colls||[], BORD=DATA.bord||[];
const texSrc=(cid,col,t)=>`/img/pavers/${cid}-${col}${t==='p'?'-p':t?'-t':''}.webp`;
const SPACES=DATA.spaces||[];
const design=COLLS.length?{coll:COLLS[0],color:COLLS[0].c[0],border:BORD[0],pat:(COLLS[0].pats||[])[0],space:SPACES[0]||{id:'patio',label:'Patio',type:'Patio'},used:false}:null;
const designText=()=>design?`${design.space.label}: ${design.coll.name} · ${design.color[1]}${design.pat&&DATA.patn?` · ${DATA.patn[design.pat]}`:''} · ${design.border.name} border`:'';
const labApi={pending:null};  /* paver picker -> 3D paver studio */
window.itopLab=labApi;
const roomsApi={pending:null};  /* rooms configurator -> 3D */
try{const s=sessionStorage.getItem('itop-design');if(s&&design){const d=JSON.parse(s);const c=COLLS.find(x=>x.id===d.c);if(c){design.coll=c;design.color=c.c.find(x=>x[0]===d.col)||c.c[0];design.border=BORD.find(b=>b.id===d.b)||BORD[0];design.pat=d.p||design.pat;design.used=!!d.u;design.space=SPACES.find(x=>x.id===d.sp)||design.space;}}}catch(_){}
const saveDesign=()=>{try{sessionStorage.setItem('itop-design',JSON.stringify({c:design.coll.id,col:design.color[0],b:design.border.id,p:design.pat,sp:design.space.id,u:design.used}));}catch(_){}};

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
function hdrTone(){const w=hdr.querySelector('.bar .wrap');if(!w)return;const r=w.getBoundingClientRect();let lit=0;
  for(const f of [.08,.3,.5,.7,.92]){const els=document.elementsFromPoint(r.left+r.width*f,r.top+r.height/2);
    let L=-1;for(const e of els){if(hdr.contains(e))continue;if(/^(IMG|VIDEO|CANVAS|PICTURE)$/.test(e.tagName)&&e.getBoundingClientRect().width>240){L=0;break;}
      L=lum(getComputedStyle(e).backgroundColor);if(L>=0)break;}
    if(L<0)L=lum(getComputedStyle(document.body).backgroundColor);if(L>.5)lit++;}
  hdr.classList.toggle('on-light',lit>=3);hdr.classList.toggle('at-top',scrollY<40&&!!document.querySelector('body.home'));}
/* ---------------- scroll-linked ---------------- */
const scrollers=[]; let ticking=false;
function onScroll(){ticking=false;const y=scrollY;if(hdr){hdr.classList.toggle('scrolled',y>40);const max=document.documentElement.scrollHeight-innerHeight;hdr.style.setProperty('--p',max>0?Math.min(1,y/max).toFixed(4):0);if(!hdr.classList.contains('mega-open'))hdrTone();}scrollers.forEach(f=>f());}
addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(onScroll);}},{passive:true});
addEventListener('resize',()=>requestAnimationFrame(onScroll));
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
/* ---------------- backyard photo upload: resized in the browser, kept for this visit, shown as a thumbnail ---------------- */
const UPL_MAX=8,upl={list:[]};
try{const j=JSON.parse(sessionStorage.getItem('itop-photos')||'null');if(Array.isArray(j))upl.list=j.slice(0,UPL_MAX);}catch(_){}
const uplSave=()=>{try{sessionStorage.setItem('itop-photos',JSON.stringify(upl.list));}catch(_){}};
const uplSync=()=>$$('[data-upl]').forEach(b=>{const n=upl.list.length,g=b.querySelector('[data-upl-grid]');b.classList.toggle('has',n>0);b.classList.toggle('full',n>=UPL_MAX);g.hidden=!n;
  g.innerHTML=upl.list.map((p,i)=>`<li><img src="${p.d}" alt="Your photo ${i+1}"><button type="button" class="upl-x" data-upl-x="${i}" aria-label="Remove photo ${i+1}">×</button></li>`).join('');
  b.querySelector('[data-upl-t]').textContent=n?'Add more photos':'Upload photos of your space';
  b.querySelector('[data-upl-s]').textContent=n?`${n} of ${UPL_MAX} added. Tap to add more.`:`Optional. Add up to ${UPL_MAX} photos so we can see the space before we visit.`;});
function uplAdd(files){[...(files||[])].filter(f=>/^image\//.test(f.type)).slice(0,UPL_MAX-upl.list.length).forEach(file=>{const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{
    if(upl.list.length>=UPL_MAX)return;const k=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);upl.list.push({d:c.toDataURL('image/jpeg',.8),n:file.name});uplSave();uplSync();};im.src=fr.result;};fr.readAsDataURL(file);});}
$$('[data-upl]').forEach(b=>{b.querySelector('[data-upl-in]').addEventListener('change',e=>{uplAdd(e.target.files);e.target.value='';});
  b.addEventListener('click',e=>{const x=e.target.closest('[data-upl-x]');if(!x)return;upl.list.splice(+x.dataset.uplX,1);uplSave();uplSync();});
  const d=b.querySelector('.upl-drop');d.addEventListener('dragover',e=>{e.preventDefault();d.style.borderColor='var(--orange)';});d.addEventListener('dragleave',()=>d.style.borderColor='');
  d.addEventListener('drop',e=>{e.preventDefault();d.style.borderColor='';uplAdd(e.dataTransfer.files);});});
uplSync();
const uplFiles=()=>upl.list.map((p,i)=>{const b=atob(p.d.split(',')[1]),a=new Uint8Array(b.length);for(let j=0;j<b.length;j++)a[j]=b.charCodeAt(j);
  return new File([a],(p.n||'photo-'+(i+1)).replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});});

const T=(n,p)=>{try{window.track&&window.track(n,p);}catch(_){}};
/* service area check (audit BUG-13): non-blocking note for ZIPs outside Duval, St. Johns, Clay and Nassau */
const inArea=z=>{z=String(z||'').trim().slice(0,5);if(!/^\d{5}$/.test(z))return null;const q=document.querySelector('[data-zips]'),L=((q&&q.dataset.zips)||'').split(' ');return z.startsWith('322')||L.includes(z);};

/* SMS / call consent: the same optional box in the form, simulator and chat; every lead carries the answer and the exact wording */
function consentOf(root){const c=root&&root.querySelector('[data-consent]'),t=root&&root.querySelector('[data-consent-text]');
  return {sms_consent:c&&c.checked?'yes':'no',consent_text:t?t.textContent.trim():'',consent_ts:new Date().toISOString(),consent_page:location.pathname};}

/* ---------------- quote form ---------------- */
function selectType(t){const r=$$('input[name="type"]').find(i=>i.value===t);if(r)r.checked=true;try{sessionStorage.setItem('itop-type',t);}catch(_){}}
document.addEventListener('click',e=>{const a=e.target.closest('[data-q]');if(a)selectType(a.dataset.q);});
function renderDesignBox(){
  const box=$('#designBox'); if(!box)return; let room='';try{room=sessionStorage.getItem('itop-room')||'';}catch(_){}
  const roomChip=room?`<div class="design-chip" style="margin-bottom:8px"><div><small>Your outdoor room</small><b>${esc(room)}</b><a href="/#rooms">Change</a></div></div>`:'';
  box.innerHTML=roomChip+(design&&design.used
    ?`<div class="design-chip"><img src="${texSrc(design.coll.id,design.color[0],1)}" alt=""><div><small>Paver selection</small><b>${esc(designText())}</b><a href="/styles/">Change</a></div></div>`
    :(room?'':`<div class="design-chip"><div><small>No paver style yet</small><b>Want to pick a style and color first?</b><a href="/styles/">Browse paver styles</a></div></div>`))
    +(upl.list.length?`<div class="design-ph"><small>Your photos from the 3D Studio (${upl.list.length}) will be sent with this request</small><ul>${upl.list.map((p,i)=>`<li><img src="${p.d}" alt="Your photo ${i+1}"><button type="button" class="upl-x" data-dph-x="${i}" aria-label="Remove photo ${i+1}">×</button></li>`).join('')}</ul></div>`:'');
}
document.addEventListener('click',e=>{const x=e.target.closest('[data-dph-x]');if(!x)return;upl.list.splice(+x.dataset.dphX,1);uplSave();uplSync();renderDesignBox();});
const qform=$('#qform');
if(qform){
  try{const t=sessionStorage.getItem('itop-type');if(t)selectType(t);}catch(_){}
  renderDesignBox();
  let qStep=1; const qBack=$('#qBack'), qNext=$('#qNext');
  const showStep=(n,focus)=>{qStep=n;$$('#qform fieldset').forEach(f=>f.hidden=+f.dataset.step!==n);$$('#qsteps li').forEach((li,i)=>{li.className=i+1<n?'past':i+1===n?'on':'';});
    qBack.hidden=n===1;qNext.innerHTML=n===4?'Submit <svg aria-hidden="true"><use href="#i-arrow"/></svg>':'Next <svg aria-hidden="true"><use href="#i-right"/></svg>';
    if(n===4)renderDesignBox();T('estimate_step',{step:n});if(focus){const c=$('#qcard').getBoundingClientRect();if(c.top<70)scrollTo({top:scrollY+c.top-90,behavior:reduce?'auto':'smooth'});const el=$(`#qform fieldset[data-step="${n}"]`).querySelector('input,textarea');el&&el.focus({preventScroll:true});}};
  const setErr=(id,msg)=>{const el=$('#e-'+id);if(el)el.textContent=msg;const f=$('#f-'+id);if(f){if(msg)f.setAttribute('aria-invalid','true');else f.removeAttribute('aria-invalid');}return !msg;};
  const validate=n=>{const v=id=>$('#'+id).value.trim();
    if(n===3)return setErr('type',$('input[name="type"]:checked')?'':'Choose a project type, or pick “Not sure yet”.');
    if(n===4)return setErr('time',$('input[name="time"]:checked')?'':'Pick a rough start time. “Just exploring” is fine.');
    let ok=true,first=null;const chk=(id,cond,msg)=>{if(!setErr(id,cond?'':msg)){ok=false;first=first||$('#f-'+id);}};
    if(n===1){chk('name',v('f-name'),'Enter your name so we know who to ask for.');
    const ph=v('f-phone'),d=ph.replace(/\D/g,'');
    chk('phone',/^\+?[\d\s().-]+$/.test(ph)&&d.length>=7&&d.length<=15,'Enter a phone number we can reach you on.');
    chk('email',/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('f-email')),'Enter an email like name@example.com.');}
    if(n===2){chk('addr',v('f-addr').length>=5,'Enter the street address where the work will be done.');
    chk('zip',/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(v('f-zip')),'Enter your ZIP or postal code.');zipNote();}
    if(first)first.focus();return ok;};
  const zn=$('#zipNote'),zipNote=()=>{if(!zn)return;const a=inArea($('#f-zip').value);zn.hidden=a!==false;};
  $('#f-zip').addEventListener('blur',zipNote);
  qform.addEventListener('focusin',()=>T('estimate_start'),{once:true});
  qform.addEventListener('submit',e=>{
    e.preventDefault(); if($('#qCo')&&$('#qCo').value)return; /* bot trap */ if(!validate(qStep))return; if(qStep<4){showStep(qStep+1,true);return;}
    T('estimate_submit',{project:$('input[name="type"]:checked').value});
    const full=$('#f-name').value.trim(),name=full.split(' ')[0],type=$('input[name="type"]:checked').value;
    const val=n=>{const r=$(`input[name="${n}"]:checked`);return r?r.value:'Not given';};
    const F={project:type,size:val('size'),start:val('time'),pavers:design&&design.used?designText():'',notes:$('#f-msg').value.trim(),name:full,phone:$('#f-phone').value.trim(),address:$('#f-addr').value.trim(),email:$('#f-email').value.trim(),zip:$('#f-zip').value.trim()};
    const body=[`Project: ${F.project}`,`Size: ${F.size}`,`Start: ${F.start}`,F.pavers?`Design: ${F.pavers}`:'',(()=>{try{const r=sessionStorage.getItem('itop-room');return r?`Outdoor room: ${r}`:'';}catch(_){return '';}})(),`Photos: ${upl.list.length?upl.list.length+' attached':'none'}`,`Notes: ${F.notes||'None'}`,'',`Name: ${F.name}`,`Phone: ${F.phone}`,`Project address: ${F.address}`,`Email: ${F.email}`,`ZIP code: ${F.zip}`].filter(Boolean).join('\n');
    const subject='Free estimate request: '+type, mail=`mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const card=$('#qcard'), files=uplFiles();let thumb=upl.list.map((p,i)=>`<img src="${p.d}" alt="Your photo ${i+1}">`).join('');
    if(thumb)thumb=`<span class="done-ph">${thumb}</span>`;
    const sum=`<div class="done-sum"><b>${esc(type)}</b>${F.pavers?`<span>${esc(F.pavers)}</span>`:''}${thumb}</div>`;
    const thanks=()=>{card.removeAttribute('aria-busy');card.innerHTML=`<div class="done done-ok" role="status" aria-live="polite"><span class="ok-tick" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7.5 7.5L38 19"/></svg></span><h3>Thank you, ${esc(name)}!</h3><p>Your request has been submitted. Our team will get in touch with you soon.</p></div>`;card.scrollIntoView({block:'center',behavior:reduce?'auto':'smooth'});};
    /* 1. CRM webhook set: post everything, photo included (webhook URL in site_data QUOTE) */
    const hook=$('#quote')&&$('#quote').dataset.hook;
    if(hook){/* GoHighLevel inbound webhook: a simple form-encoded POST (no CORS preflight); the opaque reply is fine, a network failure falls back */
      const parts=full.split(/\s+/),sp=new URLSearchParams({...F,...consentOf(qform),in_service_area:String(inArea(F.zip)!==false),photo_count:String(upl.list.length),full_name:full,first_name:parts[0],last_name:parts.slice(1).join(' '),address1:F.address,postal_code:F.zip,message:body,source:location.href});
      qNext.disabled=true;qNext.textContent='Sending…';card.setAttribute('aria-busy','true');
      fetch(hook,{method:'POST',mode:'no-cors',body:sp}).then(()=>{thanks();
        if(upl.list.length){const ph=new URLSearchParams({form:'Estimate photos',full_name:full,first_name:parts[0],last_name:parts.slice(1).join(' '),email:F.email,phone:F.phone,photo_count:String(upl.list.length),source:location.href});
          upl.list.forEach((x,i)=>ph.append('photo_'+(i+1),x.d));fetch(hook,{method:'POST',mode:'no-cors',body:ph}).catch(()=>{});}}).catch(()=>fallback());return;}
    fallback();
    function fallback(){
      /* 2. no webhook yet: the visitor sends it from their own phone (share sheet carries the photo) or email app, so no lead is lost */
      const canShare=files.length&&navigator.canShare&&navigator.canShare({files});
      card.innerHTML=`<div class="done" aria-live="polite"><p class="eyebrow">Almost done</p><h3>Thanks, ${esc(name)}. One last step.</h3><p>Send your request to our office and we’ll call you within one business day to book your free on-site visit.</p>${sum}
        <div class="ctas">${canShare?'<button type="button" class="btn btn-primary" id="qShare">Send with my photos <svg aria-hidden="true"><use href="#i-arrow"/></svg></button>':`<a class="btn btn-primary" href="${mail}">Send my request <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>`}<a class="btn btn-ghost" href="tel:+19045259191"><svg aria-hidden="true"><use href="#i-phone"/></svg>Call (904) 525-9191</a></div>
        ${files.length&&!canShare?'<p class="done-note">Your email app opens with the details filled in. Please attach your photos to the email before sending.</p>':''}</div>`;
      const sh=$('#qShare');if(sh)sh.addEventListener('click',()=>{navigator.share({title:subject,text:body+'\n\nSend to: '+EMAIL+' or text (904) 525-9191',files}).catch(()=>{location.href=mail;});});}
  });
  qBack.addEventListener('click',()=>showStep(qStep-1,true));
  qform.addEventListener('input',e=>{const t=e.target;if(t.getAttribute('aria-invalid')){t.removeAttribute('aria-invalid');const m=$('#e-'+t.id.slice(2));if(m)m.textContent='';}});
  qform.addEventListener('change',e=>{if(e.target.name==='type')setErr('type','');if(e.target.name==='time')setErr('time','');});
}

/* ---------------- estimate simulator: one question per screen in a <dialog>, posts to the CRM webhook ---------------- */
(function sim(){
  const dlg=$('#sim');if(!dlg)return;
  const form=$('#simForm'),steps=$$('.sim-step',dlg),prev=$('#simPrev'),next=$('#simNext'),nEl=$('#simN'),bar=$('.sim-bar i',dlg);let i=0,from=null;
  const NEXT='Next <svg aria-hidden="true"><use href="#i-right"/></svg>',SUB='Submit <svg aria-hidden="true"><use href="#i-arrow"/></svg>';
  const skip=s=>s.dataset.k==='city'&&/in Jacksonville/.test(val('distance'));
  const go=d=>{let j=i+d;while(steps[j]&&skip(steps[j]))j+=d;return j;};
  const show=k=>{i=Math.max(0,Math.min(steps.length-1,k));steps.forEach((s,j)=>s.hidden=j!==i);prev.hidden=i===0;
    const vis=steps.filter(s=>!skip(s)),n=vis.indexOf(steps[i])+1;
    const last=i===steps.length-1;next.innerHTML=last?SUB:NEXT;nEl.textContent=`${n} of ${vis.length}`;bar.style.width=(n/vis.length*100)+'%';if(dlg.open)T('sim_step',{step:n});
    const f=steps[i].querySelector('input:checked')||steps[i].querySelector('input');if(f&&dlg.open)f.focus({preventScroll:true});};
  const err=(m)=>{steps[i].querySelector('.sim-err').textContent=m||'';};
  const val=k=>{const s=steps.find(x=>x.dataset.k===k);if(!s)return '';const c=s.querySelector('input:checked');return c?c.value:(s.dataset.kind==='text'?s.querySelector('input').value.trim():'');};
  const v=id=>$('#'+id).value.trim();
  const ok=()=>{const s=steps[i],kind=s.dataset.kind;
    if(kind==='choice'&&!s.querySelector('input:checked'))return err('Choose one option to continue.'),false;
    if(kind==='text'&&s.querySelector('input').value.trim().length<2)return err('Enter the city so we know where the project is.'),false;
    if(kind==='contact'){const d=v('sim-phone').replace(/\D/g,'');
      if(!v('sim-name'))return err('Enter your name.'),$('#sim-name').focus(),false;
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('sim-email')))return err('Enter an email like name@example.com.'),$('#sim-email').focus(),false;
      if(d.length<7||d.length>15)return err('Enter a phone number we can reach you on.'),$('#sim-phone').focus(),false;}
    err('');return true;};
  const open=pre=>{from=document.activeElement;if(pre){const r=$$('input[name="sim-project"]',dlg).find(x=>x.value===pre);if(r){r.checked=true;}}
    if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');T('sim_start',{project:pre||''});document.documentElement.classList.add('lock-sim');show(pre&&i===0?1:i);};
  const close=()=>{if(dlg.close)dlg.close();else dlg.removeAttribute('open');};
  dlg.addEventListener('close',()=>{document.documentElement.classList.remove('lock-sim');from&&from.focus&&from.focus({preventScroll:true});});
  dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.closest('[data-sim-x]'))close();});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-sim]');if(!b)return;e.preventDefault();open(b.dataset.sim);});
  prev.addEventListener('click',()=>{err('');show(go(-1));});
  form.addEventListener('change',e=>{if(e.target.type==='radio'){err('');setTimeout(()=>{if(i<steps.length-1)show(go(1));},180);}});
  form.addEventListener('submit',e=>{e.preventDefault();if($('#simCo')&&$('#simCo').value)return;if(!ok())return;if(i<steps.length-1)return show(go(1));T('sim_submit',{project:val('project')});
    const full=v('sim-name'),parts=full.split(/\s+/),F={form:'Estimate simulator',project:val('project'),size:val('size'),distance:val('distance'),city:val('city')||(/in Jacksonville/.test(val('distance'))?'Jacksonville':''),start:val('start'),name:full,phone:v('sim-phone'),email:v('sim-email')};
    const msg=[`Estimate simulator`,`Project: ${F.project}`,`Size: ${F.size}`,`Distance from Jacksonville: ${F.distance}`,`City: ${F.city}`,`Start: ${F.start}`,'',`Name: ${F.name}`,`Phone: ${F.phone}`,`Email: ${F.email}`].join('\n');
    const body=$('.sim-body',dlg),nav=$('.sim-nav',dlg);
    const done=()=>{nav.hidden=true;bar.style.width='100%';body.innerHTML=`<div class="done done-ok" role="status" aria-live="polite"><span class="ok-tick" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7.5 7.5L38 19"/></svg></span><h3>Thank you, ${esc(parts[0])}!</h3><p>Your request has been submitted. Our team will get in touch with you soon.</p></div>`;};
    const fail=()=>{nav.hidden=true;const mail=`mailto:${EMAIL}?subject=${encodeURIComponent('Free estimate request: '+F.project)}&body=${encodeURIComponent(msg)}`;
      body.innerHTML=`<div class="done"><h3>We couldn’t send that just now.</h3><p>Please send it to our office instead and we’ll call you within one business day.</p><div class="ctas"><a class="btn btn-primary" href="${mail}">Email my request</a><a class="btn btn-ghost" href="tel:+19045259191">Call (904) 525-9191</a></div></div>`;};
    const hook=dlg.dataset.hook;if(!hook)return fail();
    next.disabled=true;next.textContent='Sending…';
    fetch(hook,{method:'POST',mode:'no-cors',body:new URLSearchParams({...F,...consentOf(form),full_name:full,first_name:parts[0],last_name:parts.slice(1).join(' '),message:msg,source:location.href})}).then(done).catch(fail);});
  show(0);
})();

/* ---------------- photo galleries: filters + one shared lightbox (projects, sliding rows, product photos, studio) ---------------- */
let lbOpen=()=>{};
(function(){
  const lb=$('#lightbox'), lbImg=document.createElement('img'), lbCap=$('#lbCap'); if(!lb)return; lbImg.id='lbImg';lbImg.alt=''; let cur=[], lbI=0, from=null;
  const srcOf=t=>t.dataset.src||`/img/${t.dataset.img}${t.dataset.full==='1'?'':'-sm'}.webp${DATA.imgv?'?v='+DATA.imgv:''}`;
  const show=i=>{lbI=(i+cur.length)%cur.length;const t=cur[lbI];lbImg.src=srcOf(t);if(!lbImg.isConnected)lb.querySelector('figure').appendChild(lbImg);
    lbImg.alt=t.dataset.title||'';
    lbCap.innerHTML=`<small>${esc(t.dataset.f||'')} · ${lbI+1} / ${cur.length}</small><b>${esc(t.dataset.title||'')}</b><span>${esc(t.dataset.sub||'')}</span>`;};
  const close=()=>{lb.hidden=true;document.documentElement.classList.remove('lock');from&&from.focus();};
  lbOpen=(list,i)=>{T('gallery_open');from=document.activeElement;cur=list;show(i);lb.hidden=false;document.documentElement.classList.add('lock');$('#lbClose').focus();};
  $$('[data-gallery]').forEach(g=>{
    const tiles=()=>[...g.querySelectorAll('.proj,.gt')].filter(x=>!x.hidden&&!x.dataset.dup), filters=g.querySelector('.filters');
    const all=[...g.querySelectorAll('.proj')];
    if(filters)filters.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;filters.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
      const f=b.dataset.f;all.forEach(t=>{t.hidden=!(f==='All'||t.dataset.f===f);t.classList.toggle('big',f==='All'&&t.dataset.i==='0'&&t.dataset.big!=='0');});});
    all.forEach(t=>{if(!t.classList.contains('big'))t.dataset.big='0';});
    g.addEventListener('click',e=>{let t=e.target.closest('.proj,.gt');if(!t)return;const list=tiles();
      if(t.dataset.dup){const dups=[...g.querySelectorAll('.gt[data-dup]')];t=list[dups.indexOf(t)%list.length];}
      lbOpen(list,Math.max(0,list.indexOf(t)));});
  });
  $('#lbClose').addEventListener('click',close);$('#lbPrev').addEventListener('click',()=>show(lbI-1));$('#lbNext').addEventListener('click',()=>show(lbI+1));
  lb.addEventListener('click',e=>{if(e.target===lb)close();});
  document.addEventListener('keydown',e=>{if(lb.hidden)return;if(e.key==='Escape')close();else if(e.key==='ArrowLeft')show(lbI-1);else if(e.key==='ArrowRight')show(lbI+1);});
})();
/* studio real photos open in the lightbox too */
document.addEventListener('click',e=>{const t=e.target.closest('#sxReal .gt');if(!t)return;const list=[...document.querySelectorAll('#sxReal .gt')];lbOpen(list,list.indexOf(t));});

/* ---------------- before / after slider ---------------- */
(function(){const ba=$('#ba');if(!ba)return;const r=ba.querySelector('.ba-r'),a=ba.querySelector('.ba-a'),b=ba.querySelector('.ba-b img');
  const set=v=>{const lo=+(ba.dataset.lo||0),hi=+(ba.dataset.hi||100);v=Math.min(hi,Math.max(lo,+v));r.value=v;ba.style.setProperty('--p',v+'%');};r.addEventListener('input',()=>set(r.value));
  $$('.ba-tabs button').forEach(t=>t.addEventListener('click',()=>{$$('.ba-tabs button').forEach(x=>x.setAttribute('aria-selected',x===t));const k=t.dataset.ba;
    ba.style.setProperty('--pos',t.dataset.ar);ba.classList.toggle('pair',t.dataset.mode==='pair');ba.dataset.lo=t.dataset.lo||0;ba.dataset.hi=t.dataset.hi||100;a.src=t.dataset.a;b.src=t.dataset.b;a.alt=t.dataset.altA;b.alt=t.dataset.altB;r.value=50;set(50);}));})();

/* product pages: "Design it in 3D" opens the studio with that collection */
document.addEventListener('click',e=>{const a=e.target.closest('[data-try-coll]');if(!a)return;try{const c=COLLS.find(x=>x.id===a.dataset.tryColl);
  sessionStorage.setItem('itop-design',JSON.stringify({c:a.dataset.tryColl,col:c?c.c[0][0]:'',b:'charcoal',p:c?c.pats[0]:'',sp:'patio',u:false}));}catch(_){}});
/* ---------------- iTOP Rooms configurator: presets + features + pavers; the 3D follows live ---------------- */
(function(){const cfg=$('#roomCfg');if(!cfg||!COLLS.length)return;
  const PRE={living:{center:'fire',add:['bench','seating','planting']},fireplace:{center:'fireplace',add:['seating','planting']},covered:{center:'none',add:['seating','pergola','planting']},
    kitchen:{center:'none',add:['kitchen','seating','planting']},dining:{center:'dining',add:['kitchen','pergola','planting']},pool:{center:'pool',add:['seating','planting']}};
  const PN=DATA.patn||{};
  /* what fits with each centerpiece (1 = yes, 'kitchen' = only over/with the kitchen, 0 = no) */
  const RULES={fire:{bench:1,kitchen:1,seating:1,pergola:'kitchen',planting:1},fireplace:{bench:0,kitchen:1,seating:1,pergola:1,planting:1},dining:{bench:0,kitchen:1,seating:1,pergola:1,planting:1},
    pool:{bench:0,kitchen:0,seating:1,pergola:0,planting:1},none:{bench:0,kitchen:1,seating:1,pergola:1,planting:1}};
  const WHY={bench:'The curved seat wall wraps a fire pit',kitchen:'A pool lounge keeps the deck clear for loungers',pergola:'The pergola shades a kitchen or a dining table'};
  const SEAT={fire:'Lounge chairs',fireplace:'Sofa & armchairs',none:'Sofa & armchairs',dining:'Lounge sofa',pool:'Sun loungers'};
  const ok=k=>{const r=(RULES[st.center]||RULES.none)[k];return r===1||(r==='kitchen'&&!!st.add.kitchen);};
  function fit(){Object.keys(st.add).forEach(k=>{if(st.add[k]&&!ok(k))st.add[k]=false;});}
  const ADD=['bench','kitchen','seating','pergola','planting'];
  const st={room:'living',center:'fire',add:{bench:true,seating:true,planting:true},coll:COLLS[0].id,col:COLLS[0].c[0][0],pat:COLLS[0].pats[0]};
  const sel=$('#roomColl'),sw=$('#roomSw'),pt=$('#roomPat');
  const coll=()=>COLLS.find(x=>x.id===st.coll)||COLLS[0];
  const push=nr=>{const s={coll:st.coll,col:st.col,pat:st.pat,center:st.center,add:Object.assign({},st.add)};if(roomsApi.set)roomsApi.set(s,nr);else roomsApi.pending=s;};
  const label=b=>b&&b.querySelector('span')?b.querySelector('span').textContent:'';
  function pav(){const c=coll();sel.value=c.id;if(!c.c.some(x=>x[0]===st.col))st.col=c.c[0][0];if(!c.pats.includes(st.pat))st.pat=c.pats[0];
    sw.innerHTML=c.c.map(x=>`<button type="button" role="radio" aria-checked="${x[0]===st.col}" data-col="${x[0]}" title="${esc(x[1])}"><img src="${texSrc(c.id,x[0],1)}" alt=""><i>${esc(x[1])}</i></button>`).join('');
    pt.innerHTML=c.pats.map(k=>`<button type="button" role="radio" aria-checked="${k===st.pat}" data-k="${k}">${esc(PN[k]||k)}</button>`).join('');
    const col=c.c.find(x=>x[0]===st.col);$('#roomPavName').textContent=`${c.name} · ${col?col[1]:''}`;}
  function chips(){fit();$$('#roomCenter button').forEach(b=>b.setAttribute('aria-checked',b.dataset.v===st.center));
    $$('#roomAdd button').forEach(b=>{const k=b.dataset.v,can=ok(k);b.setAttribute('aria-pressed',!!st.add[k]);b.disabled=!can;b.title=can?'':(WHY[k]||'');if(k==='seating')b.textContent=SEAT[st.center]||'Lounge seating';});
    const n=$('#roomNote');if(n){const off=ADD.filter(k=>!ok(k)&&WHY[k]).map(k=>WHY[k]);n.textContent=off.length?off.join('. ')+'.':'';}}
  function preset(b){st.room=b.dataset.room;const p=PRE[st.room]||PRE.living;st.center=p.center;st.add={};ADD.forEach(k=>st.add[k]=p.add.includes(k));
    st.coll=b.dataset.coll;st.col=b.dataset.col;st.pat=b.dataset.pat;$$('#roomOpts button').forEach(x=>x.setAttribute('aria-checked',x===b));chips();pav();push(true);}
  $('#roomOpts').addEventListener('click',e=>{const b=e.target.closest('button');if(b)preset(b);});
  $('#roomCenter').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.center=b.dataset.v;chips();push();});
  /* re-check after every toggle: turning the kitchen off also takes its pergola away */
  $('#roomAdd').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;st.add[b.dataset.v]=!st.add[b.dataset.v];chips();push();});
  sel.addEventListener('change',()=>{st.coll=sel.value;pav();push();});
  sw.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.col=b.dataset.col;pav();push();});
  pt.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.pat=b.dataset.k;pav();push();});
  /* summary for the estimate */
  window.itopRoom=()=>{const c=coll(),col=c.c.find(x=>x[0]===st.col)||c.c[0];const cen=label($(`#roomCenter button[data-v="${st.center}"]`))||$(`#roomCenter button[data-v="${st.center}"]`).textContent;
    const adds=ADD.filter(k=>st.add[k]).map(k=>$(`#roomAdd button[data-v="${k}"]`).textContent);return `${cen}${adds.length?', '+adds.join(', '):''} on Tremron ${c.name}, ${col[1]}, ${PN[st.pat]||''}`;};
  $('#roomGo').addEventListener('click',()=>{try{sessionStorage.setItem('itop-room',window.itopRoom());}catch(_){}selectType(st.center==='pool'?'Pool deck':st.add.kitchen?'Outdoor kitchen':st.center==='fire'?'Fire pit or retaining wall':'Patio');renderDesignBox();});
  const first=$('#roomOpts button');if(first)preset(first);})();

/* ---------------- service-area map highlight ---------------- */
if($('#towns')){
  const hl=(n,on)=>$$(`#map [data-town="${n}"], #towns [data-town="${n}"]`).forEach(x=>x.classList.toggle('hl',on));
  $$('#towns li, #map .town').forEach(el=>{const n=el.dataset.town;['mouseenter','focusin'].forEach(ev=>el.addEventListener(ev,()=>hl(n,true)));['mouseleave','focusout'].forEach(ev=>el.addEventListener(ev,()=>hl(n,false)));});
}

/* monthly offer line in the hero (MONTHLY_OFFER in site_data); closing it hides it for this offer text */
if($('#heroOffer')){const o=$('#heroOffer'),k='itop-offer-x:'+o.textContent.trim().slice(0,60);try{if(localStorage.getItem(k))o.hidden=true;}catch(_){}
  o.querySelector('button').addEventListener('click',()=>{o.hidden=true;try{localStorage.setItem(k,'1');}catch(_){}});}

/* Become a subcontractor (/subcontractors/): posts into the client's Google Form (same entry ids, so answers land in
   its responses) and, with data-hook (SUBS_WEBHOOK) set, to GoHighLevel as well. Local previews never send anything. */
if($('#subForm')){const f=$('#subForm'),card=$('#subCard'),E=JSON.parse(f.dataset.entries||'{}');
  const LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const v=n=>{const x=f.elements[n];return x?String(x.value||'').trim():'';};
  const pick=n=>{const x=f.querySelector(`[name="${n}"]:checked`);return x?x.value:'';};
  const err=(id,msg,el)=>{const o=$('#se-'+id);if(o)o.textContent=msg||'';if(el){if(msg)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');}return !msg;};
  const fileData=fl=>new Promise(r=>{if(!fl||fl.size>5e6)return r('');const rd=new FileReader();rd.onload=()=>r(rd.result);rd.onerror=()=>r('');rd.readAsDataURL(fl);});
  f.addEventListener('submit',async ev=>{ev.preventDefault();if(v('website'))return;
    const trades=[...f.querySelectorAll('[name="trades"]:checked')].map(x=>x.value);
    let ok=true,first=null;const chk=(id,cond,msg,el)=>{const good=err(id,cond?'':msg,el);if(!good&&!first)first=el||$('#se-'+id);ok=ok&&good;};
    chk('name',v('name').length>1,'Please enter your name.',f.elements.name);
    chk('company',v('company_name').length>1,'Please enter your company name.',f.elements.company_name);
    chk('phone',v('phone').replace(/\D/g,'').length>=10,'Please enter a 10 digit phone number.',f.elements.phone);
    chk('email',/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email')),'Please enter a valid email.',f.elements.email);
    chk('ien',v('ien').length>1,'Please enter your IEN number.',f.elements.ien);
    chk('years',!!v('years'),'Please choose your years of experience.',f.elements.years);
    chk('workers_comp',!!pick('workers_comp'),'Please choose Yes or No.');
    chk('liability',!!pick('liability'),'Please choose Yes or No.');
    chk('trades',trades.length>0,'Please choose at least one trade.');
    if(!ok){first&&first.focus&&first.focus();(first||f).scrollIntoView({block:'center',behavior:reduce?'auto':'smooth'});return;}
    const cs=consentOf(f),name=v('name'),parts=name.split(/\s+/);
    const notes=['Years of experience: '+v('years'),v('service_area')&&'Service area: '+v('service_area'),v('message')&&'Message: '+v('message'),'SMS consent: '+cs.sms_consent,'Sent from itoppavers.com'].filter(Boolean).join('\n');
    const g=new URLSearchParams();const ge=(k,val)=>g.append('entry.'+E[k],val);
    ge('name',name);ge('phone',v('phone'));ge('email',v('email'));ge('company',v('company_name'));ge('ien',v('ien'));
    ge('workers_comp',pick('workers_comp'));ge('liability',pick('liability'));trades.forEach(t=>ge('trades',t));ge('notes',notes);
    const fl=f.elements.resume&&f.elements.resume.files[0];
    const lead=Object.assign({form:'Subcontractor application',source:'itoppavers.com subcontractors page',first_name:parts[0],last_name:parts.slice(1).join(' '),full_name:name,
      phone:v('phone'),email:v('email'),company_name:v('company_name'),ien:v('ien'),workers_comp:pick('workers_comp'),liability_insurance:pick('liability'),
      trades:trades.join(', '),years_experience:v('years'),service_area:v('service_area'),message:v('message'),resume_name:fl?fl.name:''},cs);
    card.setAttribute('aria-busy','true');
    if(fl&&f.dataset.hook)lead.resume_file=await fileData(fl);
    const sends=[];
    if(LOCAL){console.info('[subcontractor form] local preview, not sent. Google Form fields:',Object.fromEntries(g),'Webhook payload:',f.dataset.hook?lead:'(no SUBS_WEBHOOK)');}
    else{sends.push(fetch(f.dataset.gform,{method:'POST',mode:'no-cors',body:g}).catch(()=>{}));
      if(f.dataset.hook)sends.push(fetch(f.dataset.hook,{method:'POST',mode:'no-cors',body:new URLSearchParams(lead)}).catch(()=>{}));}
    await Promise.all(sends);T('generate_lead',{form:'subcontractor'});
    card.removeAttribute('aria-busy');
    card.innerHTML=`<div class="done done-ok" role="status" aria-live="polite"><span class="ok-tick" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7.5 7.5L38 19"/></svg></span><h3>Thank you, ${esc(parts[0])}!</h3><p>We received your application. We will contact you when a project fits your trade.</p></div>`;
    card.scrollIntoView({block:'center',behavior:reduce?'auto':'smooth'});});}

/* home "Do we work in your area?" ZIP check (same list the estimate form uses) */
if($('#zipchk')){const f=$('#zipchk'),out=$('#zipOut'),inp=$('#zipIn'),tel=out.textContent.match(/\(\d{3}\) \d{3}-\d{4}/);
  f.addEventListener('submit',ev=>{ev.preventDefault();const r=inArea(inp.value);out.classList.toggle('ok',r===true);out.classList.toggle('no',r===false);
    out.textContent=r===null?'Please enter a 5-digit ZIP code.':r?'Yes, we work in your area. Get your free estimate below.':`That ZIP is outside our usual area. Call ${tel?tel[0]:'us'} and we will tell you whether we can take on your project.`;
    if(r)T('zip_check',{in_area:true});else if(r===false)T('zip_check',{in_area:false});});}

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
/* color palette sampled from the real Tremron product photo (skips the dark joint lines) */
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
  const w=o.w||cv.clientWidth,h=o.h||cv.clientHeight;if(!w||!h)return;const dpr=o.w?1:Math.min(devicePixelRatio||1,2);
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  const k=w/o.span,W=w/k,H=h/k,joint=Math.max(.9,k*.22),pillow=isPillow(o.surface),rad=pillow?Math.min(k*.7,5):Math.min(k*.18,1.6);
  g.fillStyle=o.hq?'#4d4740':'#6f675d';g.fillRect(0,0,w,h);
  const r=mkRnd(13),bd=o.border?o.border.depth:0;
  const paver=(x,y,pw,ph,pal,im,pin)=>{
    const X=x*k+joint/2,Y=y*k+joint/2,PW=pw*k-joint,PH=ph*k-joint;if(PW<=0||PH<=0)return;
    if(im){const q=1/Math.max(pin,pw,ph),cw=pw*q,ch=ph*q,P=im.height,n=Math.max(1,Math.round(im.width/P)),idx=Math.floor(r()*n),u=r()*(1-cw),v=r()*(1-ch),f=o.hq?.88+r()*.22:.95+r()*.1;
      if(pillow){g.save();g.beginPath();g.roundRect?g.roundRect(X,Y,PW,PH,rad):g.rect(X,Y,PW,PH);g.clip();}
      if(o.hq){const mx=r()<.5?-1:1,my=r()<.5?-1:1;g.save();g.translate(X+PW/2,Y+PH/2);g.scale(mx,my);g.drawImage(im,(idx+u)*P,v*P,cw*P,ch*P,-PW/2,-PH/2,PW,PH);g.restore();
        if(pal&&pal.length){const c=pal[Math.floor(r()*pal.length)];g.fillStyle=`rgba(${c[0]|0},${c[1]|0},${c[2]|0},.32)`;g.fillRect(X,Y,PW,PH);}}
      else g.drawImage(im,(idx+u)*P,v*P,cw*P,ch*P,X,Y,PW,PH);
      g.fillStyle=f<1?`rgba(0,0,0,${(1-f).toFixed(3)})`:`rgba(255,255,255,${((f-1)*.6).toFixed(3)})`;g.fillRect(X,Y,PW,PH);
      if(pillow)g.restore();}
    else{const c=pal[Math.floor(r()*pal.length)],f=.92+r()*.16;
      g.fillStyle=`rgb(${Math.min(255,c[0]*f)|0},${Math.min(255,c[1]*f)|0},${Math.min(255,c[2]*f)|0})`;
      g.beginPath();g.roundRect?g.roundRect(X,Y,PW,PH,rad):g.rect(X,Y,PW,PH);g.fill();}
    const lw=Math.max(1,k*(pillow?.32:.16)*(o.hq?1.5:1));g.fillStyle=o.hq?'rgba(255,255,255,.2)':'rgba(255,255,255,.16)';g.fillRect(X+rad*.5,Y,PW-rad,lw);g.fillRect(X,Y+rad*.5,lw,PH-rad);
    g.fillStyle=o.hq?'rgba(20,14,8,.34)':'rgba(0,0,0,.2)';g.fillRect(X+rad*.5,Y+PH-lw,PW-rad,lw);g.fillRect(X+PW-lw,Y+rad*.5,lw,PH-rad);};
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
  g.globalAlpha=o.hq?.13:o.patch?.05:pillow?.16:.11;g.globalCompositeOperation=o.hq?'overlay':'multiply';g.fillStyle=g.createPattern(noiseTile(),'repeat');g.fillRect(0,0,w,h);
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
  const sxSw=$('#sxSw'), sxTex=$('#sxTex'), sxBordEl=$('#sxBord'), sxPats=$('#sxPats'), sxPat=$('#sxPat'), stage=$('.sx-stage'), sxSpace=$('#sxSpace');
  if(!design.pat||!design.coll.pats.includes(design.pat))design.pat=design.coll.pats[0];
  let drawTok=0;
  const drawPatterns=()=>{const c=design.coll,tok=++drawTok,bt=design.border.tex;
    const bc=bt?COLLS.find(x=>x.id===bt[0]):null;
    const fP=texSrc(c.id,design.color[0],'p'),bP=bt?texSrc(bt[0],bt[1],'p'):fP,bTex=bt?texSrc(bt[0],bt[1]):texSrc(c.id,design.color[0]);
    Promise.all([paveePalette(texSrc(c.id,design.color[0])),paveePalette(bTex),pavePatch(fP),pavePatch(bP)]).then(([pal,bpal,patch,bpatch])=>{if(tok!==drawTok)return;
      const pin=patchIn(c),bpin=bc?patchIn(bc):pin;
      if(stage.classList.contains('mpat'))paveDraw(sxPat,{kind:design.pat,units:c.units,pal,patch,pin,surface:c.surface,span:paveSpan(c),border:{pal:bpal,patch:bpatch,pin:bpin,depth:8}});
      sxPats.querySelectorAll('.sx-p canvas').forEach(cv=>paveDraw(cv,{kind:cv.parentNode.dataset.k,units:c.units,pal,patch,pin,surface:c.surface,span:paveSpan(c,true),border:null}));
      const lo={coll:c,colName:design.color[1],pal,bpal,kind:design.pat,bMatch:!bt,bSurf:bc?bc.surface:c.surface,patch:patch?fP:null,bpatch:bpatch?bP:null,pin,bpin,space:design.space.id};
      try{if(labApi.set)labApi.set(lo);else labApi.pending=lo;}catch(err){labApi.pending=lo;console.warn('3D studio',err);}});};
  let patsFor=null,rendered=false;
  const moreColls=$('#sxMoreColls');
  function openColls(v){if(!moreColls)return;sxColls.classList.toggle('open',v);moreColls.setAttribute('aria-expanded',v);moreColls.textContent=v?'Show fewer collections':`Show all ${COLLS.length} collections`;}
  if(moreColls){moreColls.addEventListener('click',()=>openColls(!sxColls.classList.contains('open')));}
  const render=()=>{
    const c=design.coll,col=design.color;if(!c.pats.includes(design.pat))design.pat=c.pats[0];
    sxColls.querySelectorAll('.sx-coll').forEach(b=>{const on=COLLS[+b.dataset.i]===c;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1;if(on&&!b.offsetHeight)openColls(true);});
    sxSw.innerHTML=c.c.map(x=>`<button type="button" class="sx-c" role="radio" aria-checked="${x===col}" tabindex="${x===col?0:-1}" aria-label="${esc(x[1])}" title="${esc(x[1])}"><img src="${texSrc(c.id,x[0],1)}" alt=""><i>${esc(x[1])}</i></button>`).join('');
    if(patsFor!==c){patsFor=c;sxPats.innerHTML=c.pats.map(k=>`<button type="button" class="sx-p" role="radio" data-k="${k}"><canvas aria-hidden="true"></canvas><i>${esc(PATN[k]||k)}</i></button>`).join('');}
    sxPats.querySelectorAll('.sx-p').forEach(b=>{const on=b.dataset.k===design.pat;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1;});
    $('#sxPatName').textContent=PATN[design.pat]||'';$('#sxMore').textContent=c.more&&c.more.length?`Also from Tremron: ${c.more.join(', ')}`:'';
    const rl=$('#sxReal');if(rl){const ph=(c.ph||[]).slice().sort((a,b)=>(b.color===col[1])-(a.color===col[1]));
      rl.innerHTML=ph.length?`<p>Real ${esc(c.name)} installations <span>(Photo: Tremron)</span></p><div>${ph.map(x=>`<button type="button" class="gt" data-src="${x.src}" data-title="Tremron ${esc(c.name)}" data-sub="${esc(x.color)} · Photo: Tremron" data-f="${esc(c.name)}"><img src="${x.th}" alt="Tremron ${esc(c.name)} in ${esc(x.color)}" loading="lazy"></button>`).join('')}</div>`:'';}
    const tpEl=$('#sxTp');if(tpEl)tpEl.innerHTML=c.tp&&c.tp.length?`<p>Tremron layout guides <span>(PDF)</span></p><div>${c.tp.map(x=>`<a href="${x.pdf}" target="_blank" rel="noopener"><img src="${x.src}" alt="" loading="lazy"><span>${esc(x.name)}</span></a>`).join('')}</div>`:'';
    $('#spSizes').textContent=c.sizes;$('#spSurf').textContent=c.surface+(c.finish?` · ${c.finish}`:'');$('#spPats').textContent=c.pats.length+(c.more||[]).length;
    sxTex.classList.add('ld');const im=new Image();im.onload=()=>{sxTex.src=im.src;sxTex.alt=`${c.name} pavers in ${col[1]}, close-up`;sxTex.classList.remove('ld');};im.src=texSrc(c.id,col[0]);
    $('#sxColorName').textContent=col[1];const su=$('#sxUrl'),ss=$('#sxSheet');if(su)su.href=c.url||'#';if(ss){ss.hidden=!c.sheet;if(c.sheet)ss.href=c.sheet;}
    if(sxSpace)sxSpace.querySelectorAll('.sx-sp').forEach(b=>{const on=b.dataset.sp===design.space.id;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1;});
    const bt=b=>b.tex?texSrc(b.tex[0],b.tex[1],1):texSrc(c.id,col[0],1);
    sxBordEl.innerHTML=BORD.map(b=>`<button type="button" class="sx-c" role="radio" aria-checked="${b===design.border}" tabindex="${b===design.border?0:-1}" aria-label="${b.name} border" title="${b.name}"><img src="${bt(b)}" alt=""><i>${b.name}</i></button>`).join('');
    $('#sxBordName').textContent=design.border.name;$('#sumText').textContent=designText();
    drawPatterns();saveDesign();renderDesignBox();rendered=true;
  };
  const setColl=i=>{const c=COLLS[i];if(c===design.coll)return;design.coll=c;design.color=c.c.find(x=>x[1]===design.color[1])||c.c[0];if(!c.pats.includes(design.pat))design.pat=c.pats[0];render();};
  const setCol=i=>{design.color=design.coll.c[i];render();}, setBord=i=>{design.border=BORD[i];render();}, setPat=i=>{design.pat=design.coll.pats[i];render();};
  const setSpace=i=>{const sp=SPACES[i];if(!sp||sp===design.space)return;design.space=sp;if(sp.pat&&design.coll.pats.includes(sp.pat))design.pat=sp.pat;selectType(sp.type);render();};
  if(sxSpace){sxSpace.addEventListener('click',e=>{const b=e.target.closest('.sx-sp');if(b)setSpace(SPACES.findIndex(x=>x.id===b.dataset.sp));});radioKeys(sxSpace,'.sx-sp',i=>setSpace(i));}
  sxColls.addEventListener('click',e=>{const b=e.target.closest('.sx-coll');if(b)setColl(+b.dataset.i);});
  sxSw.addEventListener('click',e=>{const b=e.target.closest('.sx-c');if(b)setCol([...sxSw.children].indexOf(b));});
  sxPats.addEventListener('click',e=>{const b=e.target.closest('.sx-p');if(b)setPat([...sxPats.children].indexOf(b));});
  sxBordEl.addEventListener('click',e=>{const b=e.target.closest('.sx-c');if(b)setBord([...sxBordEl.children].indexOf(b));});
  radioKeys(sxColls,'.sx-coll',(i,b)=>setColl(+b.dataset.i));radioKeys(sxSw,'.sx-c',setCol);radioKeys(sxPats,'.sx-p',setPat);radioKeys(sxBordEl,'.sx-c',setBord);
  $$('[data-sxv]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.sxv;$$('[data-sxv]').forEach(x=>x.setAttribute('aria-pressed',x===b));
    stage.classList.toggle('m3d',v==='3d');stage.classList.toggle('mpat',v==='pat');
    if(v==='pat')drawPatterns();labApi.kick&&labApi.kick();}));
  $('#useDesign').addEventListener('click',e=>{design.used=true;selectType(design.space.type);saveDesign();renderDesignBox();if(qform){e.preventDefault();e.stopPropagation();goTo($('#qcard'),'input,textarea');}});
  window.itopSx={render:()=>{if(!rendered)render();}};
  /* draw when the section comes near, and again on resize */
  if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();render();}},{rootMargin:'500px 0px'});io.observe(stage);}else render();
  let sxT;addEventListener('resize',()=>{clearTimeout(sxT);sxT=setTimeout(drawPatterns,180);});
}


/* ---------------- hero film: plays muted on every device, never for reduced motion / data saver; pause button ---------------- */
const hv=$('#heroVideo'), hctl=$('#heroVctl');
if(hv){
  const ok=()=>!reduce&&!(navigator.connection&&navigator.connection.saveData);
  const start=()=>{if(!ok()||hv.src)return;hv.muted=true;hv.setAttribute('muted','');hv.src=innerWidth<900?hv.dataset.srcSm:hv.dataset.src;
    hv.addEventListener('playing',()=>{$('.hero').classList.add('vplay');hctl.hidden=false;},{once:true});hv.play().catch(()=>{});};
  if(document.readyState==='complete')setTimeout(start,150);else addEventListener('load',()=>setTimeout(start,150));
  hctl.addEventListener('click',()=>{if(hv.paused){hv.play();hctl.setAttribute('aria-label','Pause background video');hctl.classList.remove('paused');}else{hv.pause();hctl.setAttribute('aria-label','Play background video');hctl.classList.add('paused');}});
  document.addEventListener('visibilitychange',()=>{if(!hv.src)return;if(document.hidden)hv.pause();else if(!hctl.classList.contains('paused'))hv.play().catch(()=>{});});
}

/* pause / play for the moving photo and logo rows (WCAG 2.2.2) */
/* phone quick-action bar (Call / WhatsApp / Free estimate): on screen from the first view (audit UX-01); CSS hides it while the menu or a dialog is open */
if(document.querySelector('.mbar'))document.body.classList.add('mbar-on');
/* 3D safety net: if the 3D yard hasn't drawn a few seconds after it is on screen, show the pattern instead */
function sxPhoto(){const st=$('.sx-stage');if(!st||!st.classList.contains('m3d'))return;st.classList.remove('m3d');st.classList.add('mpat');$$('[data-sxv]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.sxv==='pat'));}
(function(){const st=$('.sx-stage');if(!st||!('IntersectionObserver' in window))return;let tm=0;
  new IntersectionObserver(es=>{const v=es[es.length-1].isIntersecting;clearTimeout(tm);if(v&&st.classList.contains('m3d')&&!st.classList.contains('drawn'))tm=setTimeout(()=>{if(!st.classList.contains('drawn'))sxPhoto();},9000);},{threshold:.3}).observe(st);})();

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

/* Google review cards: "Read more" only on clamped reviews, arrows scroll the row a card at a time */
if($('#grvRow')){const row=$('#grvRow'),pv=$('#grvPrev'),nx=$('#grvNext'),cards=[...row.querySelectorAll('.grv')];
  const clamp=()=>cards.forEach(c=>{if(c.classList.contains('open'))return;const p=c.querySelector('.grv-q p'),b=c.querySelector('.grv-more');b.hidden=p.scrollHeight<=p.clientHeight+2;});
  cards.forEach(c=>{const b=c.querySelector('.grv-more');b.addEventListener('click',()=>{const o=c.classList.toggle('open');b.textContent=o?'Show less':'Read more';b.setAttribute('aria-expanded',o);});});
  const step=()=>cards[0]?cards[0].getBoundingClientRect().width+20:row.clientWidth;
  const upd=()=>{const max=row.scrollWidth-row.clientWidth-4;if(pv)pv.disabled=row.scrollLeft<=4;if(nx)nx.disabled=row.scrollLeft>=max;};
  if(pv)pv.addEventListener('click',()=>row.scrollBy({left:-step(),behavior:reduce?'auto':'smooth'}));
  if(nx)nx.addEventListener('click',()=>row.scrollBy({left:step(),behavior:reduce?'auto':'smooth'}));
  row.addEventListener('scroll',()=>requestAnimationFrame(upd),{passive:true});
  addEventListener('resize',()=>{clamp();upd();});if(document.fonts)document.fonts.ready.then(clamp);clamp();upd();}

/* ---------------- Jessica: the GHL chat widget is the only assistant (CHAT crm_widget_id, user 2026-12-17) ----------------
   Our own panel (#chat) is not on the page then. [data-chat] buttons open the widget (or call if it is blocked); on phones
   and tablets its bubble sits above our quick bar, and it hides behind the open mobile menu / simulator (CSS). */
if(!$('#chat')&&document.querySelector('script[src*="leadconnectorhq.com/loader.js"]')){
  $$('[data-chat]').forEach(b=>b.addEventListener('click',()=>{const w=window.leadConnector&&window.leadConnector.chatWidget;
    if(w&&w.openWidget){w.openWidget();T('chat_open',{widget:'crm'});}else{const tel=$('a[href^="tel:"]');if(tel)location.href=tel.href;}}));
  let n=0;const t=setInterval(()=>{const el=document.querySelector('chat-widget'),sr=el&&el.shadowRoot;
    if(sr&&sr.querySelector('.lc_text-widget')){clearInterval(t);if(!sr.getElementById('itop-pos')){const st=document.createElement('style');st.id='itop-pos';
      st.textContent='@media (max-width:1100px){.lc_text-widget,.lc_text-widget--bubble{bottom:calc(84px + env(safe-area-inset-bottom,0px))!important}}@media (max-width:760px){.lc_text-widget,.lc_text-widget--bubble{bottom:calc(76px + env(safe-area-inset-bottom,0px))!important;right:10px!important}}';sr.appendChild(st);}}
    else if(++n>160)clearInterval(t);},250);
  /* Phones (homepage review 2026-12-20): Jessica's bubble and greeting stay out of the way while the estimate form,
     the 3D room options or the review links are on screen, so they never cover a button or the privacy text. */
  const zones=$$('#quote,#roomCfg,.grv-links'),mq=matchMedia('(max-width:760px)');
  if(zones.length&&'IntersectionObserver' in window){const vis=new Set(),sync=()=>document.documentElement.classList.toggle('nochat',mq.matches&&vis.size>0);
    const io=new IntersectionObserver(es=>{es.forEach(x=>x.isIntersecting?vis.add(x.target):vis.delete(x.target));sync();},{rootMargin:'0px 0px -8% 0px'});
    zones.forEach(z=>io.observe(z));mq.addEventListener&&mq.addEventListener('change',sync);}}

/* ---------------- chat & voice widget (like the iTop Pools site) ----------------
   With CHAT['crm_widget_id'] set, the orange button opens the CRM widget (AI chatbot + Voice AI call); its own bubble and
   automatic pop-up are hidden so there is one button. Until it loads (or if it is blocked), the button opens our panel:
   Chat sends a message, Voice offers tap-to-call, WhatsApp or a call-back request (request "callback"). No lead is lost:
   with no webhook the visitor sends it as a pre-filled text or email. */
(function(){const box=$('#chat');if(!box)return;
  const crm=box.dataset.crm,hook=box.dataset.hook;
  const btn=$('#chatBtn'),panel=$('#chatPanel'),form=$('#chatForm'),done=$('#chatDone'),err=$('#chatErr'),nm=$('#chatName'),ph=$('#chatPhone'),msg=$('#chatMsg');
  const touch=matchMedia('(hover:none)').matches;
  const tabs=[$('#chatTabC'),$('#chatTabV')],panes=[$('#chatPaneC'),$('#chatPaneV')];let cur=0;
  const tab=i=>{cur=i;tabs.forEach((t,k)=>{t.setAttribute('aria-selected',k===i);t.tabIndex=k===i?0:-1;panes[k].hidden=k!==i;});if(i===1)T('chat_tab_voice');};
  tabs.forEach((t,i)=>{t.addEventListener('click',()=>tab(i));t.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();tab(1-i);tabs[1-i].focus();}});});
  const first=()=>cur===1?$('#cbName'):(form.hidden?btn:nm);
  const open=on=>{panel.hidden=!on;box.classList.toggle('open',on);btn.setAttribute('aria-expanded',on);btn.setAttribute('aria-label',on?'Close chat':'Chat or talk with iTOP Pavers');
    if(on){T('chat_open');if(!touch)setTimeout(()=>first().focus(),60);}};
  /* CRM widget */
  /* One Jessica (user 2026-12-17): with the CRM widget set, the button only ever opens it. A click before it has loaded
     starts the load at once and opens it when ready (button shows a spinner); our panel appears only if the widget fails
     to load (blocked or offline) within ~8 s, and closes itself if the widget turns up later. */
  const G={ok:false,fail:false,want:false,started:false},api=()=>window.leadConnector&&window.leadConnector.chatWidget;
  const sync=()=>{const w=api(),on=!!(w&&w.isActive&&w.isActive());if(on&&!panel.hidden)open(false);box.classList.toggle('open',on);box.classList.toggle('crm-on',on);btn.setAttribute('aria-expanded',on);btn.setAttribute('aria-label',on?'Close chat':'Chat or talk with iTOP Pavers');return on;};
  const watch=()=>{clearInterval(G.t);G.t=setInterval(()=>{if(!sync())clearInterval(G.t);},400);};
  const crmOpen=()=>{const w=api();if(w.isActive()){w.closeWidget();sync();}else{if(!panel.hidden)open(false);w.openWidget();T('chat_open',{widget:'crm'});sync();watch();}};
  const wait=on=>{G.want=on;box.classList.toggle('chat-wait',on);btn.setAttribute('aria-busy',on);};
  let load=()=>{};
  const toggle=()=>{if(G.ok){crmOpen();return;}
    if(crm&&!G.fail){if(G.want){wait(false);return;}wait(true);load();clearTimeout(G.w);G.w=setTimeout(()=>{if(G.want&&!G.ok){wait(false);open(true);}},8000);return;}
    open(panel.hidden);};
  btn.addEventListener('click',toggle);
  $$('[data-chat]').forEach(b=>b.addEventListener('click',toggle));
  if(crm){load=()=>{if(G.started)return;G.started=true;const s=document.createElement('script');s.src='https://widgets.leadconnectorhq.com/loader.js';s.dataset.resourcesUrl='https://widgets.leadconnectorhq.com/chat-widget/loader.js';s.dataset.widgetId=crm;document.body.appendChild(s);
      let n=0;const t=setInterval(()=>{const el=document.querySelector('chat-widget'),sr=el&&el.shadowRoot,w=api();
        if(sr&&sr.querySelector('.lc_text-widget--bubble')&&w&&w.openWidget){clearInterval(t);
          if(!sr.getElementById('itop-hide')){const st=document.createElement('style');st.id='itop-hide';st.textContent='.lc_text-widget--bubble,.lc_text-widget--prompt{display:none!important}';sr.appendChild(st);}
          G.ok=true;if(!panel.hidden)open(false);if(G.want){wait(false);clearTimeout(G.w);crmOpen();}else sync();}
        else if(++n>80){clearInterval(t);G.fail=true;if(G.want){wait(false);open(true);}}},250);};
    setTimeout(()=>{try{'requestIdleCallback' in window?requestIdleCallback(load,{timeout:4000}):load();}catch(_){}},2500);}
  $('#chatClose').addEventListener('click',()=>{open(false);btn.focus();});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){open(false);btn.focus();}});
  $$('.chat-act[data-t]').forEach(a=>a.addEventListener('click',()=>T(a.dataset.t,{location:'chat'})));
  const fmt=el=>el.addEventListener('input',()=>{const d=el.value.replace(/\D/g,'').replace(/^1/,'').slice(0,10);el.value=d.length>6?`(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`:d.length>3?`(${d.slice(0,3)}) ${d.slice(3)}`:d;});
  fmt(ph);fmt($('#cbPhone'));
  try{const d=JSON.parse(sessionStorage.getItem('itop-chat')||'{}');nm.value=d.n||'';ph.value=d.p||'';msg.value=d.m||'';}catch(_){}
  form.addEventListener('input',()=>{err.textContent='';try{sessionStorage.setItem('itop-chat',JSON.stringify({n:nm.value,p:ph.value,m:msg.value}));}catch(_){}});
  const finish=(el,f,html)=>{f.hidden=true;el.hidden=false;el.innerHTML=html;};
  const manual=(name,phone,text)=>{const body=`Hi iTOP Pavers, this is ${name} (${phone}). ${text}`;
    return `<div class="chat-quick"><a href="sms:+19045259191?&body=${encodeURIComponent(body)}">Send as a text</a><a href="mailto:${EMAIL}?subject=${encodeURIComponent('Website message from '+name)}&body=${encodeURIComponent(body)}">Send by email</a></div>`;};
  const post=(data,f)=>fetch(hook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,first_name:data.name.split(' ')[0],last_name:data.name.split(' ').slice(1).join(' '),page:location.pathname,source:'website_chat',...consentOf(f)})}).then(r=>{if(!r.ok)throw 0;});
  form.addEventListener('submit',e=>{e.preventDefault();
    const name=nm.value.trim(),phone=ph.value,text=msg.value.trim(),bad=(el,m)=>{err.textContent=m;el.focus();return false;};
    if($('#chatCo').value)return;                       /* bot trap */
    if(!name)return bad(nm,'Please add your name.');
    if(phone.replace(/\D/g,'').length!==10)return bad(ph,'Enter a 10-digit mobile number so we can reply.');
    if(!text)return bad(msg,'Type a short message.');
    T('chat_send');const f1=esc(name.split(' ')[0]);
    const fallback=()=>finish(done,form,`<p class="chat-msg"><b>Almost there, ${f1}.</b> Tap below to send your message to our office by text or email.</p>`+manual(name,phone,text));
    if(!hook){fallback();return;}
    const send=$('#chatSend');send.disabled=true;
    post({name,phone,message:text},form).then(()=>{finish(done,form,`<p class="chat-msg"><b>Thanks, ${f1}.</b> Your message is with our crew. We’ll reply by text or call during business hours.</p>`);try{sessionStorage.setItem('itop-chat','{}');}catch(_){}})
      .catch(fallback).finally(()=>{send.disabled=false;});
  });
  const cb=$('#cbForm'),cbN=$('#cbName'),cbP=$('#cbPhone'),cbE=$('#cbErr');
  cb.addEventListener('input',()=>{cbE.textContent='';});
  cb.addEventListener('submit',e=>{e.preventDefault();
    const name=cbN.value.trim(),phone=cbP.value,bad=(el,m)=>{cbE.textContent=m;el.focus();return false;};
    if($('#cbCo').value)return;
    if(!name)return bad(cbN,'Please add your name.');
    if(phone.replace(/\D/g,'').length!==10)return bad(cbP,'Enter a 10-digit mobile number.');
    T('voice_callback');const f1=esc(name.split(' ')[0]);
    const fallback=()=>finish($('#cbDone'),cb,`<p class="chat-msg"><b>Almost there, ${f1}.</b> Tap below to send your call-back request, or call us at <a href="tel:+19045259191">(904) 525-9191</a>.</p>`+manual(name,phone,'Please call me back.'));
    if(!hook){fallback();return;}
    const send=$('#cbSend');send.disabled=true;
    post({name,phone,message:'Please call me back.',request:'callback'},cb).then(()=>finish($('#cbDone'),cb,`<p class="chat-msg"><b>Thanks, ${f1}.</b> We’ll call you at ${esc(phone)} soon. During office hours that’s usually quick.</p>`))
      .catch(fallback).finally(()=>{send.disabled=false;});
  });
})();

(function(){const c=$('#chat'),f=$$('#qcard,.sim-body');if(!c||!f.length||!('IntersectionObserver' in window))return;const on=new Set();
  new IntersectionObserver(es=>{es.forEach(x=>x.isIntersecting?on.add(x.target):on.delete(x.target));c.classList.toggle('chat-aside',on.size>0);},{rootMargin:'-10% 0px -10% 0px'}).observe(f[0]);})();

/* ---------------- 3D: Three.js is loaded only when a 3D canvas is near the viewport ---------------- */
function no3d(){document.documentElement.classList.add('no3d');$$('#buildCanvas,#labCanvas,#roomCanvas').forEach(c=>c.style.visibility='hidden');sxPhoto();}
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

/* ============ 3D STUDIO: "play with your project", the chosen pavers laid in a furnished space ============ */
(function lab(){
  const canvas=$('#labCanvas'), stageEl=$('#labStage'); if(!canvas)return;
  const st=new Stage(canvas,{shadows:true,exposure:1,lazy:true});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(32,1,.3,600);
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

  /* ---------- the scene around the paving: house, lawn, furniture (1 unit = 1 ft) ---------- */
  const M={stucco:std(0xede8df,.95),trim:std(0x39424e,.6),roof:std(0x6a707a,.85),glass:new T.MeshStandardMaterial({color:0x7d93a1,roughness:.06,metalness:.45}),
    white:std(0xf4f1eb,.7),teak:std(0x9a7452,.62),wicker:std(0x5b5249,.9),cushion:std(0xece6db,.95),cushion2:std(0xd3cabc,.95),pillow:std(0x51697a,.95),
    metal:std(0x2e2f31,.45,.4),steel:std(0xc8ccd0,.28,.8),stone:std(0xbcae9a,.95),granite:std(0x2b2b2d,.35),concrete:std(0xd2cdc4,.95),asphalt:std(0x55585d,.95),
    garage:std(0xf5f3ef,.55),coping:std(0xefe9df,.75),tile:std(0x86bcc4,.4),canvas:std(0xe9e2d4,.95),
    water:new T.MeshStandardMaterial({color:0x3f97a8,roughness:.04,metalness:.1}),
    lawn:new T.MeshStandardMaterial({color:0xaab098,roughness:1}),mulch:std(0x6e5240,1),hedge:std(0x5d6e45,.9),
    grass:new T.MeshStandardMaterial({color:0x8c905c,roughness:.9,side:T.DoubleSide}),grass2:new T.MeshStandardMaterial({color:0x6f7d4c,roughness:.9,side:T.DoubleSide}),
    leaf:new T.MeshStandardMaterial({color:0x5c6e42,roughness:.9,side:T.DoubleSide}),leaf2:new T.MeshStandardMaterial({color:0x4c5d36,roughness:.9,side:T.DoubleSide}),trunk:std(0x8d7c68,1),
    lamp:new T.MeshStandardMaterial({color:0x2e2f31,emissive:0xffd9a0,emissiveIntensity:.0})};
  M.lawn.map=grassTex(false,.22);
  M.stucco.map=speckle({base:240,spread:8,n:3000,dot:1.2,rep:3});
  M.concrete.map=speckle({base:230,spread:16,rep:6});M.asphalt.map=speckle({base:200,spread:40,n:5000,dot:1.4,rep:10});
  M.garage.map=canvasTex(256,(g,S)=>{g.fillStyle='#f4f2ee';g.fillRect(0,0,S,S);g.strokeStyle='rgba(60,60,60,.28)';g.lineWidth=3;
    for(let i=1;i<4;i++){g.beginPath();g.moveTo(0,i*S/4);g.lineTo(S,i*S/4);g.stroke();}g.strokeStyle='rgba(60,60,60,.12)';g.lineWidth=2;for(let i=1;i<6;i++){g.beginPath();g.moveTo(i*S/6,0);g.lineTo(i*S/6,S);g.stroke();}},{wrap:false});
  const GY=T_PAV-IN(.7);                 /* ground level: lawn sits just under the paver top */
  const G=new T.Group();scene.add(G);   /* rebuilt for each space */
  const bx=(w,h,d,m,x,y,z,p=G)=>addBox(p,w,h,d,m,x,y,z);
  function grp(x,z,rot=0,p=G){const g=new T.Group();g.position.set(x,GY,z);g.rotation.y=rot;p.add(g);return g;}
  function lawn(holes){const s=new T.Shape();s.moveTo(-160,-160);s.lineTo(160,-160);s.lineTo(160,160);s.lineTo(-160,160);s.lineTo(-160,-160);
    holes.forEach(([x0,z0,x1,z1])=>{const h=new T.Path();h.moveTo(x0,-z0);h.lineTo(x1,-z0);h.lineTo(x1,-z1);h.lineTo(x0,-z1);h.lineTo(x0,-z0);s.holes.push(h);});
    const m=new T.Mesh(new T.ShapeGeometry(s),M.lawn);m.rotation.x=-Math.PI/2;m.position.y=GY;m.receiveShadow=true;G.add(m);}
  function slab(x0,z0,x1,z1,mat,y=GY+.01){const m=new T.Mesh(new T.PlaneGeometry(x1-x0,z1-z0),mat);m.rotation.x=-Math.PI/2;m.position.set((x0+x1)/2,y,(z0+z1)/2);m.receiveShadow=true;G.add(m);
    if(mat.map){const g=m.geometry.attributes.uv;for(let i=0;i<g.count;i++)g.setXY(i,g.getX(i)*(x1-x0)/8,g.getY(i)*(z1-z0)/8);}return m;}
  /* house: wall face at z0 looking towards the camera */
  function house(z0,x0,x1,h){const cx=(x0+x1)/2,w=x1-x0;
    bx(w,h,14,M.stucco,cx,GY+h/2,z0-7);bx(w+.2,.55,.3,M.white,cx,GY+.27,z0+.05);
    bx(w+2.6,.65,3,M.white,cx,GY+h+.3,z0+.8);
    const r=bx(w+3,.4,17,M.roof,cx,GY+h+3.4,z0-5.6);r.rotation.x=.44;}
  function win(x,y0,w,h,z0){bx(w,h,.12,M.glass,x,GY+y0+h/2,z0+.05);[[w+.5,.3,0,h/2+.15],[w+.5,.3,0,-h/2-.15],[.3,h,-w/2-.1,0],[.3,h,w/2+.1,0]].forEach(([a,b,dx,dy])=>bx(a,b,.22,M.white,x+dx,GY+y0+h/2+dy,z0+.1));}
  function slider(x,w,z0){const h=8;bx(w,h,.12,M.glass,x,GY+h/2,z0+.05);for(let i=0;i<=3;i++)bx(.22,h,.2,M.trim,x-w/2+i*w/3,GY+h/2,z0+.1);bx(w+.3,.25,.2,M.trim,x,GY+h,z0+.1);}
  function garageDoor(x,w,z0){const h=7.5;bx(w,h,.2,M.garage,x,GY+h/2,z0+.06);bx(w+.8,.4,.3,M.white,x,GY+h+.2,z0+.1);bx(.4,h,.3,M.white,x-w/2-.2,GY+h/2,z0+.1);bx(.4,h,.3,M.white,x+w/2+.2,GY+h/2,z0+.1);}
  function frontDoor(x,z0){bx(3.4,7.6,.2,M.trim,x,GY+3.8,z0+.06);bx(1.2,7.6,.12,M.glass,x-2.5,GY+3.8,z0+.05);bx(1.2,7.6,.12,M.glass,x+2.5,GY+3.8,z0+.05);bx(6.6,.35,.3,M.white,x,GY+7.8,z0+.1);
    const l=bx(.35,.6,.35,M.lamp,x+3.6,GY+6.6,z0+.3);l.castShadow=false;}
  function sofa(g,x,z,w,rot){const s=grp(0,0,rot,g);s.position.set(x,0,z);
    bx(w,1.15,2.9,M.wicker,0,.75,0,s);bx(w-.7,.45,2.4,M.cushion,0,1.55,.15,s);bx(w-.7,1.35,.6,M.cushion2,0,2.15,-1.05,s);
    bx(.35,1.9,2.9,M.wicker,-w/2+.17,1.1,0,s);bx(.35,1.9,2.9,M.wicker,w/2-.17,1.1,0,s);
    for(let i=0;i<Math.max(1,Math.round(w/3.5));i++){const p=bx(1.1,.9,.3,M.pillow,-w/2+1.4+i*(w-2.8)/Math.max(1,Math.round(w/3.5)-1||1),2.05,-.6,s);p.rotation.x=-.2;}return s;}
  function table(g,x,z,w,d,h,rot=0){const t=grp(0,0,rot,g);t.position.set(x,0,z);bx(w,.16,d,M.teak,0,h,0,t);[[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>bx(.18,h,.18,M.metal,a*(w/2-.3),h/2,b*(d/2-.3),t));return t;}
  function chair(g,x,z,rot){const c=grp(0,0,rot,g);c.position.set(x,0,z);bx(1.5,.14,1.5,M.metal,0,1.5,0,c);bx(1.4,.22,1.4,M.cushion,0,1.66,0,c);bx(1.5,1.4,.12,M.metal,0,2.3,-.7,c);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>bx(.1,1.5,.1,M.metal,a*.65,.75,b*.65,c));return c;}
  function lounger(g,x,z,rot){const l=grp(0,0,rot,g);l.position.set(x,0,z);bx(2.3,.55,6.2,M.white,0,.5,0,l);bx(2.1,.3,4.2,M.cushion,0,.92,.9,l);const b=bx(2.1,.3,2.2,M.cushion,0,1.45,-2.1,l);b.rotation.x=.75;return l;}
  function umbrella(g,x,z){const u=grp(0,0,0,g);u.position.set(x,0,z);bx(.14,8.4,.14,M.metal,0,4.2,0,u);bx(1.6,.3,1.6,M.granite,0,.15,0,u);
    const c=new T.Mesh(new T.ConeGeometry(5.2,1.1,4,1),M.canvas);c.rotation.y=Math.PI/4;c.position.y=8.5;c.castShadow=true;u.add(c);return u;}
  function pergola(x0,x1,z0,z1,h=9){[[x0,z0],[x1,z0],[x0,z1],[x1,z1]].forEach(([x,z])=>bx(.55,h,.55,M.white,x,GY+h/2,z));
    bx(x1-x0+1.4,.8,.35,M.white,(x0+x1)/2,GY+h-.2,z0);bx(x1-x0+1.4,.8,.35,M.white,(x0+x1)/2,GY+h-.2,z1);
    for(let x=x0-.4;x<=x1+.41;x+=.9)bx(.22,.6,z1-z0+1.6,M.white,x,GY+h+.45,(z0+z1)/2);}
  function grill(x,z,w){bx(w,2.9,2.4,M.stone,x,GY+1.45,z);bx(w+.3,.16,2.7,M.granite,x,GY+2.98,z);bx(2.4,.6,1.6,M.steel,x+w/2-1.8,GY+3.35,z);const hd=bx(2.4,.5,.2,M.steel,x+w/2-1.8,GY+3.9,z-.75);hd.rotation.x=-.35;}
  function planter(x,z,s=2.2){bx(s,1.7,s,M.concrete,x,GY+.85,z);for(let i=0;i<3;i++)grassClump(G,x+(i-1)*.35,z+(i%2-.5)*.3,2.6,40,i%2?M.grass:M.grass2,.5,.3).position.y=GY+1.7;}
  function bed(x0,z0,x1,z1,n=6){slab(x0,z0,x1,z1,M.mulch,GY+.02);for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+(x1-x0)*(z1-z0>x1-x0?.5:t),z=z0+(z1-z0)*(z1-z0>x1-x0?t:.5);grassClump(G,x,z,2.4+Math.random(),36,i%2?M.grass:M.grass2,.55,.32).position.y=GY;}}
  function hedge(x0,x1,z,h=2.6,d=2.4){const m=bx(x1-x0,h,d,M.hedge,(x0+x1)/2,GY+h/2,z);m.geometry=new T.BoxGeometry(x1-x0,h,d,1,1,1);return m;}
  function bollard(x,z){bx(.42,2.4,.42,M.metal,x,GY+1.2,z);bx(.5,.18,.5,M.lamp,x,GY+2.3,z);}
  function palmAt(x,z,h,rot=0){const p=new T.Group();p.position.set(x,GY,z);p.scale.setScalar(3);G.add(p);palm(p,0,0,h/3,.08,rot,M.trunk,[M.leaf,M.leaf2]);}
  function fence(x,z0,z1){const f=std(0x5a4a3c,.85);for(let z=z0;z<=z1+.01;z+=8)bx(.4,6,.4,f,x,GY+3,z);for(let k=0;k<11;k++)bx(.12,.42,z1-z0,f,x,GY+.4+k*.52,(z0+z1)/2);}

  /* the four spaces (Belgard-style "play your project"): straight edges, furnished, sized from site_data SPACES */
  const SPC={};(DATA.spaces||[]).forEach(s=>SPC[s.id]=s);
  const VIEWS={
    patio:{angle:{t:[0,1,0],r:42,az:.5,el:.5},eye:{t:[0,4.5,0],r:23,az:.3,el:.07},close:{t:[2,0,2],r:10,az:.75,el:.5}},
    driveway:{angle:{t:[0,2,0],r:62,az:.5,el:.42},eye:{t:[0,5,6],r:33,az:.1,el:.07},close:{t:[2,0,8],r:11,az:.6,el:.5}},
    pool:{angle:{t:[0,1,0],r:52,az:.5,el:.55},eye:{t:[0,4.5,3],r:31,az:.25,el:.08},close:{t:[10,0,8],r:11,az:.7,el:.5}},
    walkway:{angle:{t:[0,2,-1],r:42,az:.62,el:.42},eye:{t:[0,5,9],r:24,az:.04,el:.08},close:{t:[0,0,4],r:9,az:.6,el:.5}}};
  function clearG(){G.traverse(o=>{if(o.geometry)o.geometry.dispose();});while(G.children.length)G.remove(G.children[0]);}
  function dress(id){clearG();const W=S.W,D=S.D,hw=W/2,hd=D/2;S.hole=null;
    if(id==='patio'){const zb=-hd-.25;house(zb,-34,34,10.5);slider(-3,13,zb);win(-16,3,6,5,zb);win(13.5,3,6,5,zb);win(24,3,5,5,zb);
      lawn([[-hw,-hd,hw,hd]]);
      sofa(G,-3.6,-3.3,7.2,0);table(G,-3.6,-.4,4,2.2,1.35);chair(G,-7.2,1.4,2.2);chair(G,-.2,1.6,-2.2);
      pergola(1.3,hw-.5,-hd+.6,hd-1.6);table(G,4.6,0,3.2,6,2.5);[-1.8,0,1.8].forEach(z=>{chair(G,3.2,z,Math.PI/2);chair(G,6,z,-Math.PI/2);});
      grill(4.6,-hd+1.9,6);planter(-hw-2.2,hd-1.4);planter(hw+2.2,hd-1.4);
      hedge(-34,-hw-1.5,zb+1.6);hedge(hw+1.5,34,zb+1.6);bed(-hw-4,-hd+3.5,-hw-1.2,hd-4,4);bed(hw+1.2,-hd+3.5,hw+4,hd-4,4);
      palmAt(-16,-5,18,.3);palmAt(17,-7,16,1.4);palmAt(-25,-14,26,2);palmAt(22,-16,24,.8);fence(-36,-6,30);fence(36,-6,30);}
    else if(id==='driveway'){const zb=-hd-.2;house(zb,-34,34,10.5);garageDoor(-4.5,8,zb);garageDoor(4.5,8,zb);frontDoor(-18,zb);win(-27,3,5,5,zb);win(15,3,6,5,zb);win(25,3,5,5,zb);
      lawn([[-hw,-hd,hw,hd],[-160,hd,160,160]]);slab(-160,hd,160,hd+4.5,M.concrete);bx(320,.5,.8,M.concrete,0,GY+.1,hd+4.9);slab(-160,hd+5.3,160,hd+60,M.asphalt,GY-.2);
      hedge(-34,-hw-1,zb+1.6);hedge(hw+1,34,zb+1.6);bed(-hw-3.6,-hd+4,-hw-1,hd-5,6);
      palmAt(-16,-6,20,.4);palmAt(15,-9,18,1.6);palmAt(-28,-15,26,2.2);palmAt(26,-14,24,.6);
      bx(.4,4,.4,M.metal,hw+2.5,GY+2,hd-1.5);bx(1,1,1.8,M.metal,hw+2.5,GY+4.3,hd-1.5);}
    else if(id==='pool'){const zb=-hd-.25;house(zb,-36,36,10.5);slider(-6,14,zb);slider(9,10,zb);win(-22,3,6,5,zb);win(23,3,6,5,zb);
      const P=[-8,-1.2,8,6.6];S.hole=P;lawn([[-hw,-hd,hw,hd]]);
      const [x0,z0,x1,z1]=P,cw=1.25,ct=IN(2.6),cy=T_PAV+IN(.4)-ct/2;
      for(let x=x0-cw;x<x1+cw-.01;x+=2){const L=Math.min(2,x1+cw-x)-.03;bx(L,ct,cw,M.coping,x+L/2,cy,z0-cw/2);bx(L,ct,cw,M.coping,x+L/2,cy,z1+cw/2);}
      for(let z=z0;z<z1-.01;z+=2){const L=Math.min(2,z1-z)-.03;bx(cw,ct,L,M.coping,x0-cw/2,cy,z+L/2);bx(cw,ct,L,M.coping,x1+cw/2,cy,z+L/2);}
      const dp=4.5;bx(x1-x0,dp,.2,M.tile,(x0+x1)/2,T_PAV-dp/2,z0);bx(x1-x0,dp,.2,M.tile,(x0+x1)/2,T_PAV-dp/2,z1);bx(.2,dp,z1-z0,M.tile,x0,T_PAV-dp/2,(z0+z1)/2);bx(.2,dp,z1-z0,M.tile,x1,T_PAV-dp/2,(z0+z1)/2);
      bx(x1-x0,.2,z1-z0,M.tile,(x0+x1)/2,T_PAV-dp,(z0+z1)/2);
      const w=new T.Mesh(new T.PlaneGeometry(x1-x0,z1-z0),M.water);w.rotation.x=-Math.PI/2;w.position.set((x0+x1)/2,T_PAV-IN(4),(z0+z1)/2);w.receiveShadow=true;G.add(w);
      [-6,-2.6,.8].forEach(x=>lounger(G,x,-hd+4.4,0));umbrella(G,4.8,-hd+4.6);table(G,10.6,2.6,2.2,2.2,1.4);chair(G,10.6,.6,0);chair(G,10.6,4.8,Math.PI);
      planter(-hw+1.6,hd-1.6,2);planter(hw-1.6,-hd+2,2);hedge(-36,-hw-1.5,zb+1.6);hedge(hw+1.5,36,zb+1.6);
      palmAt(-hw-6,-5,20,.2);palmAt(hw+6,-6,17,1.2);palmAt(-26,-15,26,2);palmAt(25,-15,24,.7);fence(-38,-6,32);fence(38,-6,32);}
    else{const zs=-hd,zb=zs-4.4;house(zb,-34,34,10.5);frontDoor(0,zb);win(-11,3,6,5,zb);win(11,3,6,5,zb);win(-23,3,5,5,zb);win(23,3,5,5,zb);
      bx(W+2,.55,2.2,M.concrete,0,GY+.27,zs-1.1);bx(W+4,1.05,2.2,M.concrete,0,GY+.52,zs-3.3);
      lawn([[-hw,-hd,hw,hd],[-160,hd,160,160],[-hw-1,zs-4.4,hw+1,zs]]);slab(-160,hd,160,hd+4.5,M.concrete);bx(320,.5,.8,M.concrete,0,GY+.1,hd+4.9);slab(-160,hd+5.3,160,hd+60,M.asphalt,GY-.2);
      hedge(-34,-hw-4,zb+1.6);hedge(hw+4,34,zb+1.6);bed(-hw-3.4,-hd+.5,-hw-.6,hd-2,7);bed(hw+.6,-hd+.5,hw+3.4,hd-2,7);
      [-6,1,8].forEach(z=>{bollard(-hw-.9,z);bollard(hw+.9,z);});
      palmAt(-14,-8,20,.4);palmAt(14,-6,18,1.5);palmAt(-27,-17,26,2.2);palmAt(27,-16,24,.7);}
    linScene(G);
    const R=Math.max(W,D)/2+16;Object.assign(sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:1,far:220});sun.shadow.camera.updateProjectionMatrix();}
  /* joint sand between the pavers (with the pool cut out) */
  let sandFill=null;
  function sandBed(){if(sandFill){scene.remove(sandFill);sandFill.geometry.dispose();}const W=S.W,D=S.D,s=new T.Shape();s.moveTo(-W/2,-D/2);s.lineTo(W/2,-D/2);s.lineTo(W/2,D/2);s.lineTo(-W/2,D/2);s.lineTo(-W/2,-D/2);
    if(S.hole){const [x0,z0,x1,z1]=S.hole,h=new T.Path();h.moveTo(x0,-z0);h.lineTo(x0,-z1);h.lineTo(x1,-z1);h.lineTo(x1,-z0);h.lineTo(x0,-z0);s.holes.push(h);}
    sandFill=new T.Mesh(new T.ShapeGeometry(s),sandMat);sandFill.rotation.x=-Math.PI/2;sandFill.position.y=T_PAV-bevel(S.coll?S.coll.surface:'')*.7-.002;sandFill.receiveShadow=true;scene.add(sandFill);linScene(sandFill);}

  /* dimension lines along the front and right edges */
  const dimMat=new T.LineBasicMaterial({color:0x3c4656,transparent:true,opacity:.7});
  let dimLines=null;
  function dims(W,D){if(dimLines)scene.remove(dimLines);dimLines=new T.Group();const y=GY+.04,o=1.1,tk=.35,pts=[];
    const L=(a,b)=>pts.push(new T.Vector3(...a),new T.Vector3(...b));
    L([-W/2,y,D/2+o],[W/2,y,D/2+o]);L([-W/2,y,D/2+o-tk],[-W/2,y,D/2+o+tk]);L([W/2,y,D/2+o-tk],[W/2,y,D/2+o+tk]);
    L([W/2+o,y,-D/2],[W/2+o,y,D/2]);L([W/2+o-tk,y,-D/2],[W/2+o+tk,y,-D/2]);L([W/2+o-tk,y,D/2],[W/2+o+tk,y,D/2]);
    dimLines.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),dimMat));scene.add(dimLines);}

  /* light: sky + sun with soft shadows; fog melts the lawn into the backdrop */
  const hemi=new T.HemisphereLight(0xe3ecff,0x7a6c55,.6);scene.add(hemi);
  const sun=new T.DirectionalLight(0xffffff,2);sun.castShadow=true;const sm=small?1536:2048;sun.shadow.mapSize.set(sm,sm);
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.02;scene.add(sun);scene.add(sun.target);
  scene.fog=new T.Fog(0xeef1f3,90,230);
  linScene(scene);

  /* state shared with the picker */
  const S={coll:null,colName:'',pal:[[205,190,165]],bpal:null,bMatch:false,bSurf:'Flat top',kind:'rr',patch:null,bpatch:null,pin:8,bpin:7.2,W:16,D:12,space:null,hole:null,sun:10,wet:0,wetT:0};
  const SAND={tan:'#cdb183',grey:'#a9a9a4',charcoal:'#3e3d3b'};
  let meshes=[],items=[],layStart=0,laying=false,paverCount=0;
  const dummy=new T.Object3D(),col=new T.Color();
  const rnd=mkRnd(29);
  const pick=(pal,m)=>{if(m&&photo(m))return col.setScalar(PHOTO_K*(.94+rnd()*.12));const c=pal[Math.floor(rnd()*pal.length)],f=.9+rnd()*.18;return col.setRGB(c[0]/255,c[1]/255,c[2]/255).convertSRGBToLinear().multiplyScalar(f);};
  const inHole=(x,z,r)=>{if(!S.hole)return false;const [x0,z0,x1,z1]=S.hole,dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1);return Math.hypot(dx,dz)<r;};

  function lay(animate){
    meshes.forEach(m=>{scene.remove(m);m.geometry.dispose();});meshes=[];items=[];if(!S.coll)return;
    const c=S.coll,bd=IN(8),W=S.W,D=S.D,iw=W-2*bd,idp=D-2*bd;
    clip.length=0;clip.push(new T.Plane(new T.Vector3(1,0,0),iw/2),new T.Plane(new T.Vector3(-1,0,0),iw/2),new T.Plane(new T.Vector3(0,0,1),idp/2),new T.Plane(new T.Vector3(0,0,-1),idp/2));
    sandBed();dims(W,D);
    const rot=S.kind==='h45'||S.kind==='diag',base=S.kind==='h45'?'h90':S.kind==='diag'?'stack':S.kind,Wi=iw*12,Di=idp*12;
    let rects;
    if(rot){const R=Math.hypot(Wi,Di)/2+24,cs=Math.SQRT1_2;rects=paveRects(base,c.units,-R,-R,R,R,11).map(q=>{const cx=q[0]+q[2]/2,cy=q[1]+q[3]/2;return [cx*cs-cy*cs,cx*cs+cy*cs,q[2],q[3],Math.PI/4];});}
    else rects=paveRects(base,c.units,0,0,Wi,Di,11).map(q=>[q[0]+q[2]/2-Wi/2,q[1]+q[3]/2-Di/2,q[2],q[3],0]);
    const groups={};let inside=0;
    rects.forEach(([cx,cy,w,h,r])=>{const x=IN(cx),z=IN(cy),ext=IN(Math.max(w,h))*.75;
      if(Math.abs(x)>iw/2+ext||Math.abs(z)>idp/2+ext)return;
      if(inHole(x,z,IN(Math.hypot(w,h))/2))return;
      if(Math.abs(x)<iw/2&&Math.abs(z)<idp/2)inside++;
      let gw=IN(w),gh=IN(h),rr=r;if(gw<gh){[gw,gh]=[gh,gw];rr+=Math.PI/2;}
      const key=`${gw.toFixed(3)}x${gh.toFixed(3)}`;(groups[key]=groups[key]||{gw,gh,list:[]}).list.push([x,z,rr]);});
    const order=(x,z)=>((x+W/2)/W*.5+(z+D/2)/D*.5);
    Object.values(groups).forEach(g=>{const m=new T.InstancedMesh(instGeo(pGeo(g.gw-JOINT,g.gh-JOINT,c.surface),g.list.length,g.gw,g.gh,S.pin),fieldMat,g.list.length);
      m.castShadow=m.receiveShadow=true;g.list.forEach(([x,z,r],i)=>{m.setColorAt(i,pick(S.pal,fieldMat));items.push({m,i,x,z,r,d:order(x,z)*1.8+rnd()*.25});});
      m.instanceColor.needsUpdate=true;scene.add(m);meshes.push(m);});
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
    const area=Math.round(S.W*S.D-(S.hole?(S.hole[2]-S.hole[0]+2.5)*(S.hole[3]-S.hole[1]+2.5):0));
    $('#labSpec').textContent=`${(SPC[S.space]||{}).label||''} · ${PATN[S.kind]||''} · ${S.W} × ${S.D} ft · about ${area} sq ft`;
    const d=$$('#labDims span');d[0].textContent=`${S.W} ft`;d[1].textContent=`${S.D} ft`;}

  /* sun: time of day sets angle, warmth and the backdrop */
  const sCol=new T.Color(),warm=new T.Color('#ffb06a'),noon=new T.Color('#fff3e2');
  function setSun(){const k=(S.sun-6.5)/(19.75-6.5),el=Math.max(.08,Math.sin(Math.PI*k)*1.1),az=-1.7+k*3.4,R=90;
    sun.position.set(Math.cos(el)*Math.sin(az)*R,Math.sin(el)*R,Math.cos(el)*Math.cos(az)*R*.5+30);
    const hi=clamp((el-.08)/.9,0,1);sCol.copy(warm).lerp(noon,Math.pow(hi,.6));sun.color.copy(sCol).convertSRGBToLinear();
    sun.intensity=1+1.3*Math.pow(hi,.5);hemi.intensity=.35+.25*hi;
    const top=hi>.55?'#cfe0ee':hi>.25?'#e4dccf':'#f0c9a4',bot=hi>.55?'#eef1f3':hi>.25?'#f3ece3':'#f6e2cc';
    stageEl.style.setProperty('--lab-top',top);stageEl.style.setProperty('--lab-bot',bot);scene.fog.color.set(bot).convertSRGBToLinear();
    const h=Math.floor(S.sun),m=Math.round((S.sun-h)*60);$('#labSunOut').textContent=`${((h+11)%12)+1}:${String(m).padStart(2,'0')} ${h<12?'am':'pm'}`;st.kick();}
  function setWet(w){[fieldMat,borderMat].forEach(m=>{m.roughness=.86-.58*w;m.color.setScalar(1-.22*w);});}

  /* camera: orbit + views for each space */
  const orbit=Orbit(canvas,{t:[0,2,-1],r:40,az:.55,el:.42,minEl:.04,maxEl:1.45});orbit.kick=()=>st.kick();
  let tw=null;
  const narrowFit=()=>st.w/st.h<.9?1.5:st.w/st.h<1.1?1.3:st.w/st.h<1.5?1.08:1;
  function flyTo(v,now){const a={t:orbit.t.clone(),r:orbit.r,az:orbit.az,el:orbit.el};let az=v.az;while(az-a.az>Math.PI)az-=Math.PI*2;while(a.az-az>Math.PI)az+=Math.PI*2;
    tw={a,b:{t:new T.Vector3(...v.t),r:v.r*narrowFit(),az,el:v.el},s:performance.now(),d:reduce||now?1:1200};st.kick();}
  const view=k=>(VIEWS[S.space]||VIEWS.patio)[k];
  let touched=false;
  orbit.onUser=()=>{touched=true;tw=null;stageEl.classList.add('touched');$$('.lab-cams button').forEach(b=>b.setAttribute('aria-pressed','false'));};
  st.onResize=(w,h)=>{cam.aspect=w/h;cam.updateProjectionMatrix();if(!touched&&!tw){const v=view('angle');orbit.r=v.r*narrowFit();}};

  const pv=new T.Vector3();
  function labels(){const d=$$('#labDims span'),y=GY;[[0,y,S.D/2+1.9],[S.W/2+1.9,y,0]].forEach((p,i)=>{pv.set(...p).project(cam);
    const x=(pv.x+1)/2*st.w,yy=(1-pv.y)/2*st.h,ok=pv.z<1&&x>10&&x<st.w-10&&yy>60&&yy<st.h-60;d[i].style.opacity=ok?1:0;d[i].style.transform=`translate(${x.toFixed(1)}px,${yy.toFixed(1)}px)`;});}

  function setSpace(id,instant){const sp=SPC[id]||SPC.patio;if(!sp)return;S.space=sp.id;S.W=sp.w;S.D=sp.d;dress(sp.id);
    $$('.lab-cams button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==='angle'));touched=false;flyTo(view('angle'),instant);}
  st.onInit=()=>{setSun();if(S.coll){setSpace(S.space||'patio',true);lay(true);applyMaps();}};
  labApi.set=o=>{const sp=o.space&&o.space!==S.space;const relay=sp||!S.coll||o.coll!==S.coll||o.kind!==S.kind||o.bSurf!==S.bSurf||o.bMatch!==S.bMatch;Object.assign(S,o,{space:S.space});
    if(!st.ready){if(o.space)S.space=o.space;return;}
    if(sp)setSpace(o.space);relay?lay(true):recolor();applyMaps();};
  labApi.kick=()=>st.kick();
  /* "before": the same space as tired plain concrete (stains, cracks, control joints), for the before/after slider */
  let slabB=null;
  const concTex=canvasTex(1024,(g,S)=>{g.fillStyle='#a19d93';g.fillRect(0,0,S,S);
    for(let i=0;i<26000;i++){const v=150+Math.random()*70|0;g.fillStyle=`rgba(${v},${v-2},${v-6},${.15+Math.random()*.3})`;g.fillRect(Math.random()*S,Math.random()*S,1.5,1.5);}
    for(let i=0;i<28;i++){const x=Math.random()*S,y=Math.random()*S,r=20+Math.random()*110,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(60,56,48,${.2+Math.random()*.22})`);gr.addColorStop(1,'rgba(70,66,58,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}
    g.strokeStyle='rgba(60,58,54,.75)';g.lineWidth=3;[[S/2,0,S/2,S],[0,S/2,S,S/2]].forEach(([a,b,c,d])=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();});
    g.lineWidth=1.6;for(let k=0;k<9;k++){let x=Math.random()*S,y=Math.random()*S;g.strokeStyle=`rgba(45,43,40,${.5+Math.random()*.4})`;g.beginPath();g.moveTo(x,y);for(let i=0;i<14;i++){x+=(Math.random()-.5)*60;y+=(Math.random()-.3)*48;g.lineTo(x,y);}g.stroke();}
    for(let i=0;i<60;i++){const x=Math.random()*S,y=Math.random()*S;g.strokeStyle='rgba(98,112,62,.7)';g.lineWidth=1.2;for(let j=0;j<6;j++){g.beginPath();g.moveTo(x,y);g.lineTo(x+(Math.random()-.5)*14,y-6-Math.random()*12);g.stroke();}}},{rep:1});
  labApi.before=on=>{if(slabB){scene.remove(slabB);slabB.geometry.dispose();slabB=null;}
    meshes.forEach(m=>m.visible=!on);if(sandFill)sandFill.visible=!on;if(dimLines)dimLines.visible=!on;
    if(on){const W=S.W,D=S.D,sh=new T.Shape();sh.moveTo(-W/2,-D/2);sh.lineTo(W/2,-D/2);sh.lineTo(W/2,D/2);sh.lineTo(-W/2,D/2);sh.lineTo(-W/2,-D/2);
      if(S.hole){const [x0,z0,x1,z1]=S.hole,h=new T.Path();h.moveTo(x0,-z0);h.lineTo(x0,-z1);h.lineTo(x1,-z1);h.lineTo(x1,-z0);h.lineTo(x0,-z0);sh.holes.push(h);}
      const g=new T.ShapeGeometry(sh),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/10,uv.getY(i)/10);
      slabB=new T.Mesh(g,new T.MeshStandardMaterial({map:concTex,roughness:.95}));slabB.rotation.x=-Math.PI/2;slabB.position.y=T_PAV-.01;slabB.receiveShadow=true;scene.add(slabB);}
    st.kick();};
  if(labApi.pending)labApi.set(labApi.pending);

  /* controls */
  $('#labSun').addEventListener('input',e=>{S.sun=+e.target.value;setSun();});
  $$('.lab-ctrl .seg2').forEach(g=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
    const k=g.dataset.k,v=b.dataset.v;
    if(k==='finish'){S.wetT=v==='sealed'?1:0;}
    else if(k==='sand'){sandMat.color.set(SAND[v]).convertSRGBToLinear();}
    st.kick();}));
  $$('.lab-cams button').forEach(b=>b.addEventListener('click',()=>{$$('.lab-cams button').forEach(x=>x.setAttribute('aria-pressed',x===b));flyTo(view(b.dataset.v));}));
  $$('.lab-zoom button').forEach(b=>b.addEventListener('click',()=>{tw=null;orbit.r=clamp(orbit.r*(b.dataset.z==='in'?.8:1.25),5,110);st.kick();}));
  $('#labRelay').addEventListener('click',()=>lay(true));

  st.onFrame=(dt,now)=>{let more=false;
    if(tw){const k=clamp((now-tw.s)/tw.d,0,1),e=ease(k);orbit.t.lerpVectors(tw.a.t,tw.b.t,e);orbit.r=lerp(tw.a.r,tw.b.r,e);orbit.az=orbit.tAz=lerp(tw.a.az,tw.b.az,e);orbit.el=orbit.tEl=lerp(tw.a.el,tw.b.el,e);if(k>=1)tw=null;more=true;}
    else if(!reduce&&!orbit.drag&&!laying){orbit.idle+=dt;if(orbit.idle>5){orbit.tAz+=dt*.03;more=true;}}
    if(orbit.apply(cam,dt))more=true;
    if(laying){laying=place((now-layStart)/1000);more=true;}
    if(Math.abs(S.wet-S.wetT)>.004){S.wet+=(S.wetT-S.wet)*Math.min(1,dt*5);setWet(S.wet);more=true;}
    st.renderer.render(scene,cam);labels();
    if(!stageEl.classList.contains('drawn'))stageEl.classList.add('drawn');
    return more;};
})();

/* ============ ROOMS: live outdoor-room configurator on a paver island (pavers drawn from the real Tremron photo) ============ */
(function rooms(){
  const canvas=$('#roomCanvas'), stageEl=$('#roomStage'); if(!canvas)return;
  const st=new Stage(canvas,{shadows:true,exposure:.9,lazy:true});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(26,1,.3,300);
  const M={wicker:std(0xffffff,.9),cushion:std(0xefe9de,.95),cushion2:std(0xd9cfbf,.95),pillow:std(0x6d8796,.95),
    block:std(0xcbb79a,.92),cap:std(0xb59f80,.85),stone:std(0xbdae99,.95),steel:std(0xc9cdd1,.28,.8),teak:std(0x9a7452,.62),quartz:std(0xe9e3d9,.35),
    metal:std(0x34353a,.45,.4),white:std(0xf2efe9,.7),water:new T.MeshStandardMaterial({color:0x48a7b8,roughness:.05,metalness:.1}),coping:std(0xefe8dc,.75),
    side:std(0xb8a68c,1),leaf:new T.MeshStandardMaterial({color:0x6f8350,roughness:.9,side:T.DoubleSide}),lav:new T.MeshStandardMaterial({color:0x8a74b8,roughness:.9,side:T.DoubleSide}),
    grass:new T.MeshStandardMaterial({color:0x8c905c,roughness:.9,side:T.DoubleSide})};
  M.block.map=speckle({base:225,spread:30,n:2600,dot:1.6,rep:2});M.stone.map=speckle({base:220,spread:36,n:3000,dot:2,rep:2});M.side.map=speckle({base:205,spread:40,n:3000,dot:2,rep:3});
  M.wicker.map=canvasTex(256,(g,S)=>{g.fillStyle='#8f7558';g.fillRect(0,0,S,S);for(let y=0;y<S;y+=8)for(let x=0;x<S;x+=16){const o=(y/8+x/16)%2;g.fillStyle=`rgba(${o?60:150},${o?45:120},${o?30:90},.35)`;g.fillRect(x+((y/8)%2?8:0),y,14,6);}},{rep:2});
  const R=12, C=[1,1.5], G=new T.Group(); scene.add(G);
  const box=(p,w,h,d,m,x,y,z)=>addBox(p,w,h,d,m,x,y,z);
  function rgeo(w,h,d,r){r=Math.min(r,w/2-.01,d/2-.01);const s=new T.Shape(),x=w/2-r,z=d/2-r;s.absarc(x,z,r,0,Math.PI/2);s.absarc(-x,z,r,Math.PI/2,Math.PI);s.absarc(-x,-z,r,Math.PI,1.5*Math.PI);s.absarc(x,-z,r,1.5*Math.PI,2*Math.PI);
    const b=Math.min(r*.85,h*.32);const g=new T.ExtrudeGeometry(s,{depth:Math.max(.01,h-2*b),bevelEnabled:true,bevelThickness:b,bevelSize:b*.85,bevelSegments:4,curveSegments:6});g.rotateX(-Math.PI/2);g.translate(0,b,0);return g;}
  function rb(p,w,h,d,r,m,x,y,z){const mesh=new T.Mesh(rgeo(w,h,d,r),m);mesh.position.set(x,y-h/2,z);mesh.castShadow=mesh.receiveShadow=true;p.add(mesh);return mesh;}
  const grp=(x,z,rot)=>{const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rot||0;G.add(g);return g;};
  function club(x,z,rot){const g=grp(x,z,rot);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>rb(g,.22,.4,.22,.06,M.metal,a*1.15,.2,b*1.1));
    rb(g,2.75,.9,2.65,.22,M.wicker,0,.85,0);rb(g,.42,1.25,2.65,.18,M.wicker,-1.17,1.6,0);rb(g,.42,1.25,2.65,.18,M.wicker,1.17,1.6,0);rb(g,2.75,1.55,.42,.18,M.wicker,0,1.95,-1.12);
    rb(g,1.95,.5,2.05,.28,M.cushion,0,1.55,.12);const bk=rb(g,1.95,1.25,.48,.24,M.cushion2,0,2.3,-.78);bk.rotation.x=-.12;
    const pl=rb(g,.95,.85,.32,.16,M.pillow,-.42,2.2,-.42);pl.rotation.set(-.2,.18,0);}
  function sofa(x,z,rot){const g=grp(x,z,rot);rb(g,6.6,.9,2.75,.22,M.wicker,0,.85,0);rb(g,.42,1.25,2.75,.18,M.wicker,-3.1,1.6,0);rb(g,.42,1.25,2.75,.18,M.wicker,3.1,1.6,0);rb(g,6.6,1.55,.42,.18,M.wicker,0,1.95,-1.17);
    [-1.45,1.45].forEach(x=>{rb(g,2.8,.5,2.1,.28,M.cushion,x,1.55,.12);const b=rb(g,2.8,1.25,.48,.24,M.cushion2,x,2.3,-.8);b.rotation.x=-.12;});const p=rb(g,.95,.85,.32,.16,M.pillow,-2.3,2.2,-.45);p.rotation.x=-.2;}
  function ctable(x,z){rb(G,3.6,.25,2.2,.12,M.teak,x,1.4,z);rb(G,3.2,1.2,1.8,.1,M.wicker,x,.6,z);}
  function chair(x,z,rot){const g=grp(x,z,rot);rb(g,1.6,.12,1.6,.14,M.metal,0,1.45,0);rb(g,1.48,.3,1.48,.3,M.cushion,0,1.65,.02);rb(g,1.6,1.45,.12,.06,M.metal,0,2.3,-.74);rb(g,1.4,1.05,.26,.12,M.cushion2,0,2.3,-.6);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>box(g,.09,1.45,.09,M.metal,a*.7,.72,b*.7));}
  function lounger(x,z,rot){const g=grp(x,z,rot);rb(g,2.4,.5,6.3,.18,M.white,0,.5,0);rb(g,2.15,.34,4.3,.3,M.cushion,0,.92,.9);const b=rb(g,2.15,.34,2.3,.3,M.cushion,0,1.45,-2.05);b.rotation.x=.72;rb(g,1.7,.22,.9,.2,M.pillow,0,1.25,2.4);}
  function stool(x,z){rb(G,1.25,.32,1.25,.3,M.cushion,x,2.85,z);rb(G,1.15,.1,1.15,.2,M.metal,x,2.66,z);[[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>box(G,.08,2.6,.08,M.metal,x+a*.42,1.3,z+b*.42));}
  function plants(x,z,n,lav){for(let i=0;i<n+3;i++){const a=Math.random()*6.28,r=Math.random()*1.25;grassClump(G,x+Math.cos(a)*r,z+Math.sin(a)*r,1.5+Math.random()*1.3,58,i%3===0&&lav?M.lav:(i%2?M.leaf:M.grass),.55,.24);}}
  let fire=null;const fires=[];
  M.rug=std(0xd8cdbb,1);M.rug.map=canvasTex(256,(g,S)=>{g.fillStyle='#dcd2c1';g.fillRect(0,0,S,S);g.strokeStyle='rgba(120,100,80,.35)';g.lineWidth=5;g.strokeRect(14,14,S-28,S-28);g.lineWidth=2;g.strokeRect(30,30,S-60,S-60);for(let i=0;i<3000;i++){g.fillStyle=`rgba(90,80,60,${Math.random()*.08})`;g.fillRect(Math.random()*S,Math.random()*S,2,2);}},{wrap:false});
  M.bulb=new T.MeshBasicMaterial({color:0xffe2a8});M.dark=std(0x1d1814,1);
  function rug(x,z,w,d,rot){const m=new T.Mesh(new T.PlaneGeometry(w,d),M.rug);m.rotation.set(-Math.PI/2,0,rot||0);m.position.set(x,.03,z);m.receiveShadow=true;G.add(m);}
  function sideTable(x,z){rb(G,1.4,.12,1.4,.6,M.teak,x,1.7,z);box(G,.14,1.6,.14,M.metal,x,.8,z);const l=new T.Group();l.position.set(x,1.76,z);G.add(l);box(l,.5,.8,.5,M.metal,0,.4,0);const gl=new T.Mesh(new T.BoxGeometry(.38,.6,.38),new T.MeshStandardMaterial({color:0xfff1d6,emissive:0xffc77a,emissiveIntensity:.5,transparent:true,opacity:.85}));gl.position.y=.42;l.add(gl);}
  /* a sofa facing the focal point, two armchairs, a coffee table and a rug: how people actually furnish a lounge */
  function lounge(cx,cz,face){const r=face||0,c=Math.cos(r),s=Math.sin(r),P=(x,z)=>[cx+x*c+z*s,cz-x*s+z*c];
    const [rx,rz]=P(0,0);rug(rx,rz,10,8.4,r);const [sx,sz]=P(0,2.9);sofa(sx,sz,r+Math.PI);const [tx,tz]=P(0,-.2);ctableR(tx,tz,r);
    [[-4.3,-1.4],[4.3,-1.4]].forEach(([x,z])=>{const [ax,az]=P(x,z);club(ax,az,Math.atan2(tx-ax,tz-az));});const [stx,stz]=P(4.6,2.9);sideTable(stx,stz);}
  function ctableR(x,z,r){const g=grp(x,z,r);rb(g,3.6,.25,2.2,.12,M.teak,0,1.4,0);rb(g,3.2,1.2,1.8,.1,M.wicker,0,.6,0);rb(g,.9,.3,.9,.12,M.stone,.8,1.68,0);}
  function stringLights(x0,x1,z0,z1,y){const bg=new T.SphereGeometry(.09,8,6);[z0,z1].forEach(z=>{for(let i=0;i<=14;i++){const t=i/14,b=new T.Mesh(bg,M.bulb);b.position.set(x0+(x1-x0)*t,y-.5*Math.sin(Math.PI*t),z);G.add(b);}});
    for(let i=0;i<=8;i++){const t=i/8,b=new T.Mesh(bg,M.bulb);b.position.set((x0+x1)/2,y-.45*Math.sin(Math.PI*t),z0+(z1-z0)*t);G.add(b);}}
  function pergolaAt(cx,cz,w,d){const hw=w/2,hd=d/2;[[-hw,-hd],[hw,-hd],[-hw,hd],[hw,hd]].forEach(([x,z])=>box(G,.45,7.8,.45,M.white,cx+x,3.9,cz+z));
    box(G,w+.8,.55,.38,M.white,cx,7.6,cz-hd);box(G,w+.8,.55,.38,M.white,cx,7.6,cz+hd);for(let x=-hw+.2;x<=hw-.15;x+=.85)box(G,.18,.4,d+.8,M.white,cx+x,8,cz);stringLights(cx-hw,cx+hw,cz-hd,cz+hd,7.2);}
  function fireplace(cx,cz){const g=new T.Group();g.position.set(cx,0,cz);G.add(g);
    rb(g,7.6,.5,3.4,.08,M.cap,0,.25,0);rb(g,6.6,5.4,2.6,.06,M.block,0,3.2,-.2);rb(g,3.2,2.6,1.7,.06,M.block,0,7.2,-.5);rb(g,4,.35,2.2,.06,M.cap,0,6.05,-.3);rb(g,3.6,.3,1.9,.06,M.cap,0,8.6,-.5);
    box(g,3.4,2.6,.6,M.dark,0,2.2,1);const em=new T.Mesh(new T.PlaneGeometry(2.8,.5),new T.MeshStandardMaterial({color:0x140a05,emissive:0xff5a10,emissiveIntensity:.9}));em.position.set(0,1.05,1.32);g.add(em);
    const sp=[];for(let i=0;i<5;i++){const s=new T.Sprite(new T.SpriteMaterial({map:flameTex(),blending:T.AdditiveBlending,depthWrite:false,transparent:true}));s.position.set(-1+i*.5,1.3,1.35);s.userData={p:Math.random()*6};g.add(s);sp.push(s);}
    fires.push({update:t=>sp.forEach((s,i)=>{const f=1+Math.sin(t*(9+i)+s.userData.p)*.2;s.scale.set(.7*(1.1-.1*f),1.3*f,1);s.position.y=1.15+.65*f*.5;s.material.opacity=.75+.25*Math.sin(t*(12+i)+s.userData.p);})});}
  /* features, each in its own zone so any combination fits on the island */
  const F={
    fire(){const w=new T.Group();w.scale.setScalar(2.4);w.position.set(C[0],0,C[1]);G.add(w);fire=firePit(w,0,0,.85,M.block,M.cap);},
    fireplace(){fireplace(C[0],C[1]-6.2);},
    dining(){const [cx,cz]=C;rb(G,7.5,.18,3.6,.08,M.teak,cx,2.5,cz);[[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>box(G,.2,2.5,.2,M.metal,cx+a*3.3,1.25,cz+b*1.45));
      [-2.4,0,2.4].forEach(x=>{chair(cx+x,cz-2.5,0);chair(cx+x,cz+2.5,Math.PI);});chair(cx-4.8,cz,Math.PI/2);chair(cx+4.8,cz,-Math.PI/2);},
    pool(){const x0=C[0]-4.5,x1=C[0]+4.5,z0=C[1]-2.6,z1=C[1]+2.6,cw=1.1;box(G,x1-x0+2*cw,.3,cw,M.coping,(x0+x1)/2,.05,z0-cw/2);box(G,x1-x0+2*cw,.3,cw,M.coping,(x0+x1)/2,.05,z1+cw/2);box(G,cw,.3,z1-z0,M.coping,x0-cw/2,.05,(z0+z1)/2);box(G,cw,.3,z1-z0,M.coping,x1+cw/2,.05,(z0+z1)/2);
      const w=new T.Mesh(new T.PlaneGeometry(x1-x0,z1-z0),M.water);w.rotation.x=-Math.PI/2;w.position.set((x0+x1)/2,.02,(z0+z1)/2);G.add(w);},
    bench(){const w=new T.Group();w.scale.setScalar(2.4);w.position.set(C[0],0,C[1]);G.add(w);arcWall(w,0,0,2.55,Math.PI*1.04,Math.PI*1.96,M.block,M.cap);},
    kitchen(){rb(G,8.4,2.9,2.6,.08,M.stone,-4,1.45,-8.1);rb(G,8.8,.2,3,.08,M.quartz,-4,3,-8.1);rb(G,2.6,2.9,5.2,.08,M.stone,-9.1,1.45,-5.6);rb(G,3,.2,5.6,.08,M.quartz,-9.1,3,-5.6);
      rb(G,2.8,.55,1.8,.12,M.steel,-2,3.35,-8.15);const hd=rb(G,2.8,.5,.22,.1,M.steel,-2,3.95,-8.95);hd.rotation.x=-.35;rb(G,1.6,.06,1.1,.1,M.steel,-5.6,3.12,-8);rb(G,2.1,2.2,.12,.04,M.steel,-2,1.35,-6.78);
      [-6,-4,-2.2].forEach(x=>stool(x,-5.9));},
    seating(c){const [cx,cz]=C;
      if(c==='fire'){[[-3.6,-1.4],[3.6,-1.4],[-3.7,2.6],[3.7,2.6]].forEach(([x,z])=>club(cx+x,cz+z,Math.atan2(-x,-z)));}
      else if(c==='fireplace'){lounge(cx,cz-.4,0);}
      else if(c==='none'){lounge(cx,cz+.6,0);}
      else if(c==='dining'){sofa(cx+7.6,cz+4.6,-Math.PI/2);ctable(cx+4.8,cz+4.6);}
      else{lounger(cx+7.2,cz-1.6,-.2);lounger(cx+6.6,cz+3.6,-.35);}},
    pergola(s){const [cx,cz]=C;
      if(s&&s.center==='fire'){[[-10.6,-10],[0,-10],[-10.6,-4.4],[0,-4.4]].forEach(([x,z])=>box(G,.45,7.4,.45,M.white,x,3.7,z));box(G,11.4,.55,.38,M.white,-5.3,7.2,-10);box(G,11.4,.55,.38,M.white,-5.3,7.2,-4.4);for(let x=-10.4;x<=-.1;x+=.85)box(G,.18,.4,6.4,M.white,x,7.6,-7.2);stringLights(-10.6,0,-10,-4.4,6.9);return;}
      if(s&&s.center==='dining'){pergolaAt(cx,cz,11.2,7.2);return;}
      pergolaAt(cx,cz+.4,11.6,9.4);},
    planting(){plants(-9.6,5.8,7,true);plants(9.8,-4.2,7,true);plants(10,5.6,5,false);rb(G,1.7,1.8,1.7,.3,M.block,7.6,.9,-8.2);plants(7.6,-8.2,3,false);}};
  /* island: soft organic outline; the top is the chosen Tremron paver */
  const outline=seed=>{const pts=[];for(let i=0;i<80;i++){const a=i/80*Math.PI*2,r=R*(1+.06*Math.sin(3*a+seed)+.045*Math.sin(5*a+seed*2)+.02*Math.sin(11*a+seed*3));pts.push([Math.cos(a)*r,Math.sin(a)*r]);}return pts;};
  const cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');cv.style.cssText='position:fixed;left:-99999px;top:0;width:1024px;height:1024px;pointer-events:none';document.body.appendChild(cv);
  const tex=new T.CanvasTexture(cv);tex.encoding=T.sRGBEncoding;tex.anisotropy=8;
  const top=new T.MeshStandardMaterial({color:0xf2f2f2,map:tex,bumpMap:tex,bumpScale:.03,roughness:.9});
  let island=null;
  function makeIsland(seed){if(island){scene.remove(island);island.geometry.dispose();}const s=new T.Shape();outline(seed).forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));
    const g=new T.ExtrudeGeometry(s,{depth:.5,bevelEnabled:false,curveSegments:2});g.rotateX(-Math.PI/2);
    const uv=g.attributes.uv,pos=g.attributes.position,S=R*2.3;for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)+S/2)/S,1-(pos.getZ(i)+S/2)/S);
    island=new T.Mesh(g,[top,M.side]);island.position.y=-.5;island.receiveShadow=true;island.castShadow=true;scene.add(island);linScene(island);}
  let paintTok=0;
  function paint(s){const c=COLLS.find(x=>x.id===s.coll)||COLLS[0],col=c.c.find(x=>x[0]===s.col)||c.c[0],tok=++paintTok;
    Promise.all([paveePalette(texSrc(c.id,col[0])),pavePatch(texSrc(c.id,col[0],'p'))]).then(([pal,patch])=>{if(tok!==paintTok)return;
      paveDraw(cv,{kind:c.pats.includes(s.pat)?s.pat:c.pats[0],units:c.units,pal,patch,pin:patchIn(c),surface:c.surface,span:R*2.3*12,border:null});
      tex.needsUpdate=true;$('#roomCap').textContent=`Tremron ${c.name} · ${col[1]}`;st.kick();});}
  function clear(){G.traverse(o=>{if(o.geometry)o.geometry.dispose();});while(G.children.length)G.remove(G.children[0]);fire=null;fires.length=0;}
  let last=null;
  function build(s){const key=JSON.stringify([s.center,s.add]);if(key===last)return;last=key;clear();
    if(F[s.center])F[s.center]();Object.keys(F).forEach(k=>{if(s.add[k]&&k!=='seating')F[k](s);});if(s.add.seating)F.seating(s.center);linScene(G);st.kick();}
  const floor=new T.Mesh(new T.PlaneGeometry(90,90),new T.ShadowMaterial({opacity:.24}));floor.rotation.x=-Math.PI/2;floor.position.y=-.5;floor.receiveShadow=true;scene.add(floor);
  const hemi=new T.HemisphereLight(0xf4f1ea,0x7d6c58,.62);scene.add(hemi);
  const sun=new T.DirectionalLight(0xffe9cf,2.35);sun.position.set(-16,24,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:90});sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;scene.add(sun);
  linScene(scene);
  const orbit=Orbit(canvas,{t:[0,1,0],r:46,az:.5,el:.55,minEl:.25,maxEl:1.25});orbit.kick=()=>st.kick();
  orbit.onUser=()=>stageEl.classList.add('touched');
  const fitR=()=>46*(st.w/st.h<1.05?1.22:1);
  st.onResize=(w,h)=>{cam.aspect=w/h;cam.updateProjectionMatrix();orbit.r=fitR();};
  let S0=null,seed=1;
  roomsApi.set=(s,newRoom)=>{if(newRoom){seed++;if(st.ready)makeIsland(seed);}S0=s;if(!st.ready)return;build(s);paint(s);};
  st.onInit=()=>{makeIsland(seed);if(roomsApi.pending)S0=roomsApi.pending;if(S0){build(S0);paint(S0);}};
  st.onFrame=(dt,now)=>{let more=false;if(!reduce&&!orbit.drag){orbit.idle+=dt;if(orbit.idle>2.5){orbit.tAz+=dt*.05;more=true;}}
    if(orbit.apply(cam,dt))more=true;if(fire){fire.update(now/1000);more=true;}if(fires.length){fires.forEach(f=>f.update(now/1000));more=true;}
    st.renderer.render(scene,cam);if(!stageEl.classList.contains('drawn'))stageEl.classList.add('drawn');return more;};
})();

/* ============ BUILD-UP: exploded cross-section ============ */
(function build(){
  if(!$('#buildCanvas'))return;
  const canvas=$('#buildCanvas'), track=$('#buildTrack'), tagsEl=$('#ltags'), lis=$$('#layers li');
  const st=new Stage(canvas,{lazy:true,exposure:1.05});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.1,100);
  scene.add(new T.HemisphereLight(0xfff6ec,0x8a7a66,.9));
  const k1=new T.DirectionalLight(0xffffff,1.6);k1.position.set(6,9,7);scene.add(k1);
  const k2=new T.DirectionalLight(0xea680f,.7);k2.position.set(-8,3,-4);scene.add(k2);
  const S=4.4,hs=S/2,gap=.72;
  const orange=new T.Color(0xea680f);
  const mk=(c,tex,r=.95)=>{const m=new T.MeshStandardMaterial({color:c,roughness:r,emissive:orange,emissiveIntensity:0});if(tex)m.map=tex;return m;};
  const defs=[
    {h:1.0,mat:mk(0x7a5638,speckle({base:200,spread:50,n:5000,dot:2.5,rep:2}))},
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
      const ed=new T.LineSegments(new T.EdgesGeometry(bg),new T.LineBasicMaterial({color:0xd27a3c,transparent:true,opacity:.7}));ed.position.y=d.h/2;g.add(ed);
    }else{const m=new T.Mesh(new T.BoxGeometry(S,d.h,S),d.mat);m.position.y=d.h/2;g.add(m);}
    groups.push(g);
  });
  linScene(scene);
  const tags=LAYERS.map((l,i)=>{const e=document.createElement('span');e.className='ltag';e.textContent=l.short;tagsEl.appendChild(e);return e;});
  let tT=0,tS=0,narrow=false,active=-2;
  const measure=()=>{if(narrow){tT=1;return;}const r=track.getBoundingClientRect();tT=clamp(-r.top/Math.max(1,r.height-innerHeight),0,1);};
  scrollers.push(()=>{measure();st.kick();});
  st.onResize=(w,h)=>{narrow=innerWidth<=980;cam.aspect=w/h;cam.updateProjectionMatrix();measure();if(narrow){tS=1;lis.forEach(l=>l.classList.add('on'));}};
  const pv=new T.Vector3();
  st.onFrame=(dt)=>{
    tS+=(tT-tS)*Math.min(1,dt*7); const moving=Math.abs(tT-tS)>.0005;
    const e=smooth(0,.32,tS);
    const NL=defs.length,idx=narrow?-1:(tS<.32?-1:Math.min(NL-1,Math.floor((tS-.32)/.68*NL)));
    groups.forEach((g,i)=>{g.position.y=defs[i].base+i*gap*e;});
    if(idx!==active){active=idx;defs.forEach((d,i)=>{d.mat.emissiveIntensity=i===idx?.28:0;if(d.extra)d.extra.emissiveIntensity=i===idx?.28:0;});defs[NL-1].mat.opacity=idx===NL-1?.3:.14;
      if(!narrow)lis.forEach((l,i)=>l.classList.toggle('on',idx===-1?false:i<=idx));tags.forEach((t,i)=>t.classList.toggle('on',i===idx));}
    /* keep the whole stack in frame: aim at its middle and pull back as the layers separate */
    const H0=defs.reduce((t,d)=>t+d.h,0),Hs=H0+(NL-1)*gap*e,fit=st.w/st.h<1.05?1.18:1;
    const cy=Hs/2+.25, r=(narrow?(10.2+e*2.4)*(st.w/st.h<1.2?1.25:1):(13.5+e*3.3)*fit), az=.62+tS*.9, el=.4+.08*(1-e);
    cam.position.set(Math.sin(az)*Math.cos(el)*r,cy+Math.sin(el)*r,Math.cos(az)*Math.cos(el)*r);cam.lookAt(0,cy,0);
    st.renderer.render(scene,cam);
    tags.forEach((t,i)=>{const sx=Math.sin(az)>0?hs:-hs;pv.set(sx,groups[i].position.y+defs[i].h/2,hs).project(cam);const x=(pv.x+1)/2*st.w,y=(1-pv.y)/2*st.h;t.style.opacity=e>.6?1:0;t.style.transform=`translate3d(${(x+14).toFixed(1)}px,${(y-11).toFixed(1)}px,0)`;});
    $('#bprog').style.setProperty('--bp',tS.toFixed(3));
    return moving;
  };
})();


}
})();

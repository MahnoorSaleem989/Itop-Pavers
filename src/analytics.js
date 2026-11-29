/* iTOP Pavers analytics (audit SEO-01). GA4 loads only when ANALYTICS['ga4'] in site_data.py is set (rendered as
   <html data-ga="G-...">). window.track(name, params) is always defined and does nothing without GA, so app.js can
   call it freely. Click events that need no page logic are handled here by delegation. */
(function(){
  var id=document.documentElement.getAttribute('data-ga')||'';
  window.track=function(){};
  if(!/^G-[A-Z0-9]+$/.test(id))return;
  window.dataLayer=window.dataLayer||[];
  window.gtag=function(){dataLayer.push(arguments);};
  gtag('js',new Date());gtag('config',id);
  var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);document.head.appendChild(s);
  window.track=function(name,params){try{gtag('event',name,params||{});}catch(_){}};
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a,button');if(!a)return;
    var h=a.getAttribute('href')||'',where=a.closest('header,footer,.mbar,.mnav,.chat,dialog,main section');var at=where?(where.id||where.className.split(' ')[0]||where.tagName.toLowerCase()):'';
    if(h.indexOf('tel:')===0)track('call_click',{location:at});
    else if(h.indexOf('https://wa.me/')===0)track('whatsapp_click',{location:at});
    else if(a.id==='useDesign')track('design_to_estimate',{tool:'studio'});
    else if(a.id==='roomGo')track('design_to_estimate',{tool:'rooms'});
  },true);
})();

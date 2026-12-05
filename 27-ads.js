/* Mo Khalefa Ai: ad pacing. One Monetag In-Page Push zone, at most one impression per 4 minutes,
   shared across the game page and the download page (same origin, same localStorage key).
   Only fires when the device is online: offline it makes no request and shows nothing. */
(function(){
  var ZONE='12392063', SRC='https://nap5k.com/tag.min.js', GAP=4*60*1000, KEY='mk_ad_last';
  var cs=document.currentScript, page=(cs&&cs.getAttribute('data-page'))||'game';
  var game=page!=='download', lastInput=Date.now();
  var added=[];
  function now(){ return Date.now(); }
  function online(){ return typeof navigator==='undefined' || navigator.onLine!==false; }
  function last(){ try{ return +localStorage.getItem(KEY)||0; }catch(e){ return window.__mkLast||0; } }
  function mark(){ try{ localStorage.setItem(KEY,String(now())); }catch(e){ window.__mkLast=now(); } }
  function due(){ return now()-last()>=GAP; }
  function cleanup(){
    try{ var s=document.getElementById('mk-ad'); if(s&&s.parentNode) s.parentNode.removeChild(s); }catch(e){}
    for(var i=0;i<added.length;i++){ try{ if(added[i]&&added[i].parentNode) added[i].parentNode.removeChild(added[i]); }catch(e){} }
    added=[];
  }
  function load(){
    if(!online()) return;               /* never touch the network offline */
    mark();
    var body=document.body||document.documentElement;
    var before=[]; for(var i=0;i<body.children.length;i++) before.push(body.children[i]);
    var old=document.getElementById('mk-ad'); if(old&&old.parentNode) old.parentNode.removeChild(old);
    var s=document.createElement('script'); s.id='mk-ad'; s.dataset.zone=ZONE; s.src=SRC;
    body.appendChild(s);
    setTimeout(function(){
      if(!online()){ cleanup(); return; }
      for(var i=0;i<body.children.length;i++){ var n=body.children[i]; if(before.indexOf(n)<0 && n.id!=='mk-ad') added.push(n); }
    },1500);
  }
  if(game){
    ['pointerdown','touchstart','keydown','input'].forEach(function(ev){ window.addEventListener(ev,function(){ lastInput=now(); },true); });
    /* opening the game starts the 4 minute clock, so the first ad never shows right as people start playing */
    if(due()) mark();
  }
  function tick(){
    if(!online()) return;               /* offline: stop trying entirely */
    if(document.visibilityState!=='visible') return;
    if(!due()) return;
    if(game && now()-lastInput<8000) return; /* never while someone is tapping */
    load();
  }
  window.addEventListener('online',function(){ setTimeout(tick,1200); });   /* connection back: resume */
  window.addEventListener('offline',function(){ cleanup(); });              /* connection gone: drop what is showing */
  setTimeout(function(){ tick(); setInterval(tick,5000); }, game?5000:3000);
})();

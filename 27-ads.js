/* Mo Khalefa Ai: ad pacing. One Monetag Vignette zone, at most one impression per 4 minutes,
   shared across the game page and the download page (same origin, same localStorage key). */
(function(){
  var ZONE='12395095', SRC='https://n6wxm.com/vignette.min.js', GAP=4*60*1000, KEY='mk_ad_last';
  var cs=document.currentScript, page=(cs&&cs.getAttribute('data-page'))||'game';
  var game=page!=='download', lastInput=Date.now();
  function now(){ return Date.now(); }
  function last(){ try{ return +localStorage.getItem(KEY)||0; }catch(e){ return window.__mkLast||0; } }
  function mark(){ try{ localStorage.setItem(KEY,String(now())); }catch(e){ window.__mkLast=now(); } }
  function due(){ return now()-last()>=GAP; }
  function load(){
    mark();
    var old=document.getElementById('mk-ad'); if(old&&old.parentNode) old.parentNode.removeChild(old);
    var s=document.createElement('script'); s.id='mk-ad'; s.dataset.zone=ZONE; s.src=SRC;
    (document.body||document.documentElement).appendChild(s);
  }
  if(game){
    ['pointerdown','touchstart','keydown','input'].forEach(function(ev){ window.addEventListener(ev,function(){ lastInput=now(); },true); });
    /* opening the game starts the 4 minute clock, so the first ad never shows right as people start playing */
    if(due()) mark();
  }
  function tick(){
    if(document.visibilityState!=='visible') return;
    if(!due()) return;
    if(game && now()-lastInput<8000) return; /* never while someone is tapping */
    load();
  }
  setTimeout(function(){ tick(); setInterval(tick,5000); }, game?5000:3000);
})();

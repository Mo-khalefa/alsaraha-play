/* Mo Khalefa Ai ads.
   1) Bottom banner strip: Adsterra 320x50 (unit 32685941). Written into the page while it is
      still parsing, so the network's own snippet runs exactly as issued and lands in the slot.
      The strip is 56px tall plus the phone's safe area, and the page is shortened/padded by the
      same amount so nothing sits underneath it.
   2) Interstitial pacing for the game page, kept from the approved behaviour: one impression at
      most every 4 minutes, never while the player is tapping, nothing at all offline.
      window.MKInterstitial() is the hook. Nothing fires until the Adsterra interstitial code
      is dropped into fire() below. */
(function(){
  var KEY='1695800e2059951788aa0cf7976fa284';
  var cs=document.currentScript, page=(cs&&cs.getAttribute('data-page'))||'game', game=page==='game';
  var GAP=4*60*1000, LAST='mk_ad_last', lastInput=Date.now();

  function online(){ return typeof navigator==='undefined'||navigator.onLine!==false; }
  function last(){ try{ return +localStorage.getItem(LAST)||0; }catch(e){ return window.__mkLast||0; } }
  function mark(){ try{ localStorage.setItem(LAST,String(Date.now())); }catch(e){ window.__mkLast=Date.now(); } }
  function due(){ return Date.now()-last()>=GAP; }

  /* ---------- 1) the strip ---------- */
  var css='#mk-adstrip{position:fixed;left:0;right:0;bottom:0;z-index:9997;height:calc(56px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);box-sizing:border-box;background:rgba(11,18,32,.96);border-top:1px solid rgba(148,163,184,.22);display:flex;align-items:center;justify-content:center}'
    +'#mk-adslot{width:320px;height:50px;overflow:hidden;display:flex;align-items:center;justify-content:center}'
    +'#mk-adslot iframe{border:0;max-width:100%}'
    +(game
      ? '#root{height:calc(100dvh - 56px - env(safe-area-inset-bottom))!important}'
       +'#cfr-panel{bottom:calc(68px + env(safe-area-inset-bottom))!important}'
      : 'body{padding-bottom:calc(66px + env(safe-area-inset-bottom))!important}');
  if(document.readyState==='loading'){
    document.write('<style id="mk-strip-css">'+css+'</style>'
      +'<div id="mk-adstrip" role="complementary" aria-label="إعلان"><div id="mk-adslot">'
      +'<script>atOptions={"key":"'+KEY+'","format":"iframe","height":50,"width":320,"params":{}};<\/script>'
      +'<script data-cfasync="false" src="https://bauval.org/22/'+KEY+'"><\/script>'
      +'</div></div>');
   1) Bottom banner strip: Adsterra 320x50 (unit 32685941). Written into the page while it is
      still parsing, so the network's own snippet runs exactly as issued and lands in the slot.
      The strip is 56px tall plus the phone's safe area, and the page is shortened/padded by the
      same amount so nothing sits underneath it.
   2) Interstitial pacing for the game page, kept from the approved behaviour: one impression at
      most every 4 minutes, never while the player is tapping, nothing at all offline.
      window.MKInterstitial() is the hook. Nothing fires until the Adsterra interstitial code
      is dropped into fire() below. */
(function(){
  var KEY='1695800e2059951788aa0cf7976fa284';
  var cs=document.currentScript, page=(cs&&cs.getAttribute('data-page'))||'game', game=page==='game';
  var GAP=4*60*1000, LAST='mk_ad_last', lastInput=Date.now();

  function online(){ return typeof navigator==='undefined'||navigator.onLine!==false; }
  function last(){ try{ return +localStorage.getItem(LAST)||0; }catch(e){ return window.__mkLast||0; } }
  function mark(){ try{ localStorage.setItem(LAST,String(Date.now())); }catch(e){ window.__mkLast=Date.now(); } }
  function due(){ return Date.now()-last()>=GAP; }

  /* ---------- 1) the strip ---------- */
  var css='#mk-adstrip{position:fixed;left:0;right:0;bottom:0;z-index:9997;height:calc(56px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);box-sizing:border-box;background:rgba(11,18,32,.96);border-top:1px solid rgba(148,163,184,.22);display:flex;align-items:center;justify-content:center}'
    +'#mk-adslot{width:320px;height:50px;overflow:hidden;display:flex;align-items:center;justify-content:center}'
    +'#mk-adslot iframe{border:0;max-width:100%}'
    +(game
      ? '#root{height:calc(100dvh - 56px - env(safe-area-inset-bottom))!important}'
       +'#cfr-panel{bottom:calc(68px + env(safe-area-inset-bottom))!important}'
      : 'body{padding-bottom:calc(66px + env(safe-area-inset-bottom))!important}');
  if(document.readyState==='loading'){
    document.write('<style id="mk-strip-css">'+css+'</style>'
      +'<div id="mk-adstrip" role="complementary" aria-label="إعلان"><div id="mk-adslot">'
      +'<script>atOptions={"key":"'+KEY+'","format":"iframe","height":50,"width":320,"params":{}};<\/script>'
      +'<script data-cfasync="false" src="https://bauval.org/22/'+KEY+'"><\/script>'
      +'</div></div>');
  }else{
    /* script was deferred or loaded late: build the strip without document.write */
    var st=document.createElement('style'); st.id='mk-strip-css'; st.textContent=css; document.head.appendChild(st);
    var strip=document.createElement('div'); strip.id='mk-adstrip'; strip.setAttribute('aria-label','إعلان');
    strip.innerHTML='<div id="mk-adslot"></div>'; document.body.appendChild(strip);
    var f=document.createElement('iframe'); f.width=320; f.height=50; f.scrolling='no'; f.frameBorder='0';
    f.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    document.getElementById('mk-adslot').appendChild(f);
    var d=f.contentDocument; d.open();
    d.write('<!doctype html><html><body style="margin:0"><script>atOptions={"key":"'+KEY+'","format":"iframe","height":50,"width":320,"params":{}};<\/script>'
      +'<script data-cfasync="false" src="https://bauval.org/22/'+KEY+'"><\/script></body></html>');
    d.close();
  }

  /* ---------- 2) Social Bar, game page only ----------
     Loaded once, and only after 5 minutes of actual play (a round running, not the setup
     screen), and only while the tab is visible and the device is online. After that the
     network decides what it draws and when; we never re-inject it on a timer. */
  var SBURL='https://bauval.org/14/71261f2b9a3f5cbc40294bc2f27a6c46';
  if(game||page==='download'){
    var NEED=game?5*60*1000:20*1000;
    var played=0, tickAt=Date.now(), sbLoaded=false, lastTouch=0;
    ['pointerdown','touchstart','click','keydown'].forEach(function(ev){
      window.addEventListener(ev,function(){ lastTouch=Date.now(); },true);
    });
    var inRound=function(){
      var bs=document.querySelectorAll('button');
      for(var i=0;i<bs.length;i++){ if((bs[i].textContent||'').indexOf('ابدأ اللعب')>=0) return false; }
      return true;
    };
    var loadSB=function(){
      if(sbLoaded) return; sbLoaded=true;
      var s=document.createElement('script'); s.setAttribute('data-cfasync','false'); s.src=SBURL;
      (document.body||document.documentElement).appendChild(s);
    };
    setInterval(function(){
      var now=Date.now(), dt=now-tickAt; tickAt=now;
      if(document.visibilityState!=='visible'||!online()) return;
      if(game&&!inRound()) return;                       /* only counts real play, not the setup screen */
      if(!game&&now-lastTouch<8000) return;              /* never on top of a tap, so never over a download press */
      played+=dt;
      if(!sbLoaded&&played>=NEED) loadSB();
    },2000);
  }

  /* ---------- 3) interstitial pacing + hook ---------- */
  function fire(){
    /* TODO(interstitial): paste the Adsterra interstitial code here. It inherits the pacing. */
  }
  if(game){
    ['pointerdown','touchstart','keydown','input'].forEach(function(ev){
      window.addEventListener(ev,function(){ lastInput=Date.now(); },true);
    });
    if(due()) mark(); /* the clock starts when the game opens, so nothing pops as play begins */
  }
  function tick(){
    if(!online()) return;
    if(document.visibilityState!=='visible') return;
    if(!due()) return;
    if(game && Date.now()-lastInput<8000) return;
    mark(); fire();
  }
  window.MKInterstitial=function(){ if(online()&&due()){ mark(); fire(); } };
  window.addEventListener('online',function(){ setTimeout(tick,1200); });
  if(game) setTimeout(function(){ tick(); setInterval(tick,5000); },5000);
})();

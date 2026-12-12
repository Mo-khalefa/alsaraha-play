/* Mo Khalefa Ai ads.
   1) Bottom banner strip: Adsterra 320x50 (unit 32685941). Written into the page while it is
      still parsing, so the network's own snippet runs exactly as issued and lands in the slot.
      The strip is 56px tall plus the phone's safe area, and the page is shortened/padded by the
      same amount so nothing sits underneath it.
   2) The online chip (#olb) shows on the setup and end screens only; it is hidden while a
      round is running and on the room screen, so it never sits on the game's top bar.
   3) Between-rounds ad screen: the same ad-screen.html the app loads, shown here in a
      full-screen overlay, and only between rounds (setup screen, end/winner screen). Never
      while a question is on screen, at most once per round, skipped when offline, and it
      never blocks the game.
   5) Interstitial pacing for the game page, kept from the approved behaviour: one impression at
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

  /* ---------- 1) the strip ----------
     Built with the DOM and the network snippet runs inside a same-origin iframe, so Chrome's
     document.write intervention (blocked on slow connections) can never stop it. The strip
     reserves its space only while an ad is actually showing: if the slot is still blank after
     about 8 seconds it is hidden and the page gets its full height back, and it comes back by
     itself if an ad fills later. */
  var ON='mk-ad-on';
  var css='#mk-adstrip{position:fixed;left:0;right:0;bottom:0;z-index:9997;height:calc(56px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);box-sizing:border-box;background:rgba(11,18,32,.96);border-top:1px solid rgba(148,163,184,.22);display:flex;align-items:center;justify-content:center}'
    +'html:not(.'+ON+') #mk-adstrip{display:none!important}'
    +'#mk-adslot{width:320px;height:50px;overflow:hidden;display:flex;align-items:center;justify-content:center}'
    +'#mk-adslot iframe{border:0;max-width:100%}'
    +(game
      ? 'html.'+ON+' #root,html.'+ON+' .app-root{height:calc(100dvh - 56px - env(safe-area-inset-bottom))!important}'
       +'html.'+ON+' #cfr-panel{bottom:calc(68px + env(safe-area-inset-bottom))!important}'
      : 'html.'+ON+' body{padding-bottom:calc(66px + env(safe-area-inset-bottom))!important}');
  var de=document.documentElement;
  de.classList.add(ON);
  var st=document.createElement('style'); st.id='mk-strip-css'; st.textContent=css; (document.head||de).appendChild(st);
  var strip=document.createElement('div'); strip.id='mk-adstrip'; strip.setAttribute('role','complementary'); strip.setAttribute('aria-label','إعلان');
  strip.innerHTML='<div id="mk-adslot"></div>';
  (document.body||de).appendChild(strip);
  var adFrame=document.createElement('iframe'); adFrame.width=320; adFrame.height=50; adFrame.scrolling='no'; adFrame.frameBorder='0';
  adFrame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
  document.getElementById('mk-adslot').appendChild(adFrame);
  (function(){
    var d=adFrame.contentDocument; d.open();
    d.write('<!doctype html><html><body style="margin:0"><script>atOptions={"key":"'+KEY+'","format":"iframe","height":50,"width":320,"params":{}};<\/script>'
      +'<script data-cfasync="false" src="https://bauval.org/22/'+KEY+'"><\/script></body></html>');
    d.close();
  })();
  /* filled = the network put something visible in the slot (an inner iframe that is loaded or
     cross-origin, an image, or a link). A blank about:blank iframe or only script tags is empty. */
  function filled(){
    try{
      var d=adFrame.contentDocument; if(!d||!d.body) return false;
      var els=d.body.querySelectorAll('iframe,img,a,ins,div');
      for(var i=0;i<els.length;i++){
        var e=els[i];
        if(e.tagName==='IFRAME'){
          var s=e.getAttribute('src')||'';
          if(s&&s!=='about:blank') return true;
          try{ var id=e.contentDocument; if(id&&id.body&&(id.body.children.length>0||(id.body.innerText||'').trim())) return true; }
          catch(x){ return true; }
        }else if(e.offsetWidth>1&&e.offsetHeight>1) return true;
      }
    }catch(err){ return true; }
    return false;
  }
  (function(){
    var t0=Date.now(), shown=true;
    function set(on){ if(on===shown) return; shown=on; de.classList.toggle(ON,on); }
    setInterval(function(){
      var f=filled();
      if(f) set(true);
      else if(Date.now()-t0>8000) set(false);
    },1000);
  })();

  /* ---------- 3) the online chip: start screen only ----------
     The chip is a start-screen call to action. It is hidden while a round is running and on
     the room screen, and it comes back on the setup screen or on the end screen. */
  (function(){
    var chip=document.getElementById('olb'); if(!chip) return;
    function has(txt){ var bs=document.querySelectorAll('button');
      for(var i=0;i<bs.length;i++){ if((bs[i].textContent||'').indexOf(txt)>=0) return true; } return false; }
    function setup(){ return has('ابدأ اللعب'); }
    function ended(){ return has('جولة جديدة'); }
    function room(){ return !!(document.getElementById('cfr-panel')||document.getElementById('cfr-mirror')||document.querySelector('.cfr-code')||document.querySelector('#cfr-pill')); }
    function sync(){
      var show=!room()&&(setup()||ended());
      var want=show?'flex':'none';
      if(chip.style.display!==want) chip.style.display=want;
    }
    sync(); setInterval(sync,700);
  })();

  /* ---------- 4) between-rounds ad screen ----------
     One ad page for everything: ad-screen.html, the same file the app loads. Here it goes into
     a full-screen overlay iframe, and it is opened only when no round is running: the setup
     screen or the end/winner screen, once per round. It closes on its own X, its «تم», a tap
     on its dark background, its own 8 s no-fill timeout (it posts 'mk-ad-close' for all of
     them), or here if it never loads. Offline, nothing opens and the game never waits. */
  if(game){
    var ADSCREEN='ad-screen.html';
    var overlay=null, trap=null, fillGuard=null, armed=true, lastShown=0, openedAt=0, played=false;

    function seen(){
      var bs=document.querySelectorAll('button'), out=[];
      for(var i=0;i<bs.length;i++){
        var b=bs[i];
        if(!b.offsetWidth||!b.offsetHeight) continue;      /* hidden buttons never count */
        out.push(b.textContent||'');
      }
      return out;
    }
    function has(txt){ var t=seen(); for(var i=0;i<t.length;i++){ if(t[i].indexOf(txt)>=0) return true; } return false; }
    function roomState(){
      try{ return (window.__gs&&typeof window.__gs.state==='function')?window.__gs.state():null; }catch(e){ return null; }
    }
    function roundRunning(){
      var st=roomState();
      return !!(st&&/^(q|punish|turn|loading|spin)$/.test(st.s||''));
    }
    /* a round is under way: the room's own phases, or the single-phone round chrome
       («لعبة جديدة» / the wheel). Note «لعبة جديدة» is a different string from «جولة جديدة». */
    function inRound(){
      if(roundRunning()) return true;
      return has('لعبة جديدة')||has('انقر للاختيار');
    }
    /* the round has ended: the end/winner screen, never the setup screen */
    function endScreen(){
      var st=roomState();
      if(st&&st.s==='win') return true;                      /* room: winner screen */
      return has('جولة جديدة');
    }
    function safeNow(){
      if(!online()) return false;
      if(document.visibilityState!=='visible') return false;
      if(roundRunning()||inRound()) return false;            /* hard block: a question is up */
      return endScreen();
    }
    function closeScreen(){
      if(!overlay) return;
      clearTimeout(trap); trap=null; clearTimeout(fillGuard); fillGuard=null;
      try{ overlay.parentNode.removeChild(overlay); }catch(e){}
      overlay=null;
    }
    function openScreen(){
      if(overlay||!online()) return false;
      var box=document.createElement('div');
      box.id='mk-adscreen';
      box.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#0f172a';
      var f=document.createElement('iframe');
      f.setAttribute('title','إعلان');
      f.style.cssText='display:block;border:0;width:100%;height:100%;background:#0f172a';
      var loaded=false;
      f.onload=function(){ loaded=true; };
      f.src=ADSCREEN;
      box.appendChild(f);
      (document.body||document.documentElement).appendChild(box);
      overlay=box; openedAt=Date.now();
      /* if the ad page itself never arrives, get out of the way */
      setTimeout(function(){ if(!loaded&&overlay===box) closeScreen(); },4000);
      /* and if it is up but the network has filled nothing, the page says so at 3 s and we
         take it down here as well. A fill message cancels this guard, so a real ad stays. */
      fillGuard=setTimeout(function(){ if(overlay===box) closeScreen(); },6000);
      /* and never trap the player behind it */
      trap=setTimeout(closeScreen,25000);
      return true;
    }
    window.addEventListener('message',function(e){
      if(!e) return;
      if(e.data==='mk-ad-close') closeScreen();
      if(e.data==='mk-ad-fill'){ clearTimeout(fillGuard); fillGuard=null; }   /* a real ad is up: let it stay */
    });
    window.MKAdScreen={open:openScreen,close:closeScreen};

    setTimeout(function(){
      setInterval(function(){
        /* a round started under an open overlay: drop it at once */
        if(overlay){ if(roundRunning()||inRound()) closeScreen(); return; }
        if(inRound()){ played=true; armed=true; return; }     /* a round is running: arm for its end */
        if(!played) return;                                  /* nothing played yet: first load and the
                                                                setup screen stay completely ad-free */
        if(!safeNow()) return;
        if(!armed) return;                                   /* already had its one showing */
        if(Date.now()-lastShown<10*1000) return;             /* never back-to-back */
        armed=false; lastShown=Date.now();
        openScreen();
      },1500);
    },4000);
  }

  /* ---------- 5) interstitial pacing + hook ---------- */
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

/* ---------- 6) interstitial, unit 32796679: at the end of a round only ----------
   Nothing loads when the page opens. The tag is dropped in the first time the end-of-round
   screen appears (the winner screen, or the «جولة جديدة» button), which means the player has
   actually finished a round before any interstitial exists. Once per page load, then the
   network decides when it shows. The paced hook at 5) above is left unused. */
(function () {
  try {
    if (window.__mkEndAd) return;
    window.__mkEndAd = 1;
    var fired = false;
    function ended() {
      try {
        var g = window.__gs;
        if (g && typeof g.state === 'function') { var st = g.state(); if (st && st.s === 'win') return true; }
      } catch (e) {}
      var bs = document.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) {
        var b = bs[i];
        if (b.offsetWidth && b.offsetHeight && (b.textContent || '').indexOf('جولة جديدة') >= 0) return true;
      }
      return false;
    }
    function load() {
      if (fired) return;
      fired = true;
      try {
        var s = document.createElement('script');
        s.type = 'text/javascript';
        s.setAttribute('data-cfasync', 'false');
        s.src = 'https://bauval.org/14/7d1d61d6d2337f230e1db3e6ff1e2b06';
        (document.body || document.documentElement).appendChild(s);
      } catch (e) {}
    }
    setInterval(function () {
      if (!ended()) return;
      window.__mkRoundDone = 1;
      load();
    }, 1200);
  } catch (e) {}
})();

/* ---------- 7) social bar, unit 32685961 ----------
   The same trigger block the app runs, on the game page itself: the 3rd answered question, every
   3 after it, and once at the start of each new round. A key fires once per session; two keys
   that land close together are pushed at least ten seconds apart, so a burst cannot happen. */
/* Social Bar unit 32685961, fix49 triggers: the 3rd answered question, then every 3 after it,
   and once at the start of each new round. A trigger key fires once per session; two keys that
   land close together are pushed apart to ten seconds, so a burst cannot happen. */
(function () {
  try {
    if (window.__mkSB2) return;
    window.__mkSB2 = 1;
    var SRC = 'https://bauval.org/14/71261f2b9a3f5cbc40294bc2f27a6c46';
    var fired = {}, lastAt = 0;
    function runBar() {
      try {
        var old = document.querySelectorAll('[data-mksb="1"]');
        for (var i = 0; i < old.length; i++) { try { old[i].parentNode.removeChild(old[i]); } catch (e) {} }
        var host = document.body || document.documentElement, had = [];
        for (var i = 0; i < host.children.length; i++) had.push(host.children[i]);
        var s = document.createElement('script');
        s.type = 'text/javascript';
        s.setAttribute('data-cfasync', 'false');
        s.src = SRC;
        host.appendChild(s);
        var tag = function () {
          try {
            var k = host.children;
            for (var j = 0; j < k.length; j++) { if (had.indexOf(k[j]) < 0) k[j].setAttribute('data-mksb', '1'); }
          } catch (e) {}
        };
        setTimeout(tag, 2500); setTimeout(tag, 6000);
      } catch (e) {}
    }
    function fire(key) {
      if (!key || fired[key]) return;
      fired[key] = 1;
      var wait = 10000 - (Date.now() - lastAt);
      if (wait < 0) wait = 0;
      setTimeout(function () { lastAt = Date.now(); runBar(); }, wait);
    }
    function norm(t) { return (t || '').replace(/\s+/g, ' ').trim(); }
    function vis(e) { return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }
    var qn = 0, qsig = '';
    function checkQ() {
      var c = document.querySelector('.q-card');
      if (!c || !vis(c)) { qsig = ''; return; }
      var sig = norm(c.textContent);
      if (!sig || sig === qsig) return;
      qsig = sig;
      qn++;
      if (qn >= 3 && qn % 3 === 0) fire('q' + qn);
    }
    setInterval(checkQ, 250);
    var roundSeen = 0;
    document.addEventListener('click', function (e) {
      try {
        var n = e.target;
        while (n && n !== document.body && n.tagName !== 'BUTTON') n = n.parentElement;
        if (!n || n.tagName !== 'BUTTON') return;
        var t = norm(n.textContent);
        if (t.indexOf('جولة جديدة') > -1) { roundSeen++; fire('round' + roundSeen); }
      } catch (x) {}
    }, true);
  } catch (e) {}
})();

/* ---------- 8) popunder, unit 32780261 ----------
   Only after a round has been finished (window.__mkRoundDone, set by the block above), never
   from a tap on the ad strip, the ad screen or the online chip, and at most once per session:
   the network tag is loaded on the first qualifying tap after that round. */
(function () {
  try {
    if (window.__mkPop) return;
    window.__mkPop = 1;
    var KEY = 'mk_pop_once';
    try { if (sessionStorage.getItem(KEY)) return; } catch (e) {}
    function load(ev) {
      if (!window.__mkRoundDone) return;
      try {
        var t = ev && ev.target;
        if (t && t.closest && t.closest('#mk-adstrip,#mk-adscreen,#olb')) return;
      } catch (e) {}
      try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
      document.removeEventListener('pointerdown', load, true);
      try {
        var s = document.createElement('script');
        s.type = 'text/javascript';
        s.src = 'https://abscloud.org/1/8bb664dcbf05758d418312d1f823c0b5';
        (document.body || document.documentElement).appendChild(s);
      } catch (e) {}
    }
    document.addEventListener('pointerdown', load, true);
  } catch (e) {}
})();

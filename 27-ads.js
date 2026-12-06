/* Mo Khalefa Ai ads.
   1) Bottom banner strip: Adsterra 320x50 (unit 32685941). Written into the page while it is
      still parsing, so the network's own snippet runs exactly as issued and lands in the slot.
      The strip is 56px tall plus the phone's safe area, and the page is shortened/padded by the
      same amount so nothing sits underneath it.
   2) The online chip (#olb) shows on the setup and end screens only; it is hidden while a
      round is running and on the room screen, so it never sits on the game's top bar.
   3) Interstitial pacing for the game page, kept from the approved behaviour: one impression at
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
      ? 'html.'+ON+' #root{height:calc(100dvh - 56px - env(safe-area-inset-bottom))!important}'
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

  /* ---------- 2) Social Bar, game page only ----------
     Loaded once, and only after 5 minutes of actual play (a round running, not the setup
     screen), and only while the tab is visible and the device is online. After that the
     network decides what it draws and when; we never re-inject it on a timer. */
  /* ---------- 2) Social Bar: inside a room, once per tab session ----------
     It loads only when the player is actually in a room AND a round is running, after 30s of
     that, and only once per tab session (sessionStorage), so moving between pages or coming
     back to the site in the same tab never loads it again. Nothing on arrival, nothing on the
     setup screen, nothing while joining, nothing on the landing or download pages (there is no
     room there). After the one load the network decides what it draws; we never re-inject it. */
  var SBURL='https://bauval.org/14/71261f2b9a3f5cbc40294bc2f27a6c46';
  (function(){
    var NEED=30*1000, played=0, tickAt=Date.now(), done=false, lastTouch=0;
    try{ if(sessionStorage.getItem('mk_sb_done')==='1') done=true; }catch(e){}
    ['pointerdown','touchstart','click','keydown'].forEach(function(ev){
      window.addEventListener(ev,function(){ lastTouch=Date.now(); },true);
    });
    var inRoom=function(){
      return !!(document.querySelector('#cfr-mirror')||document.querySelector('.cfr-code')||document.querySelector('#cfr-pill'));
    };
    var inRound=function(){
      var bs=document.querySelectorAll('button');
      for(var i=0;i<bs.length;i++){ if((bs[i].textContent||'').indexOf('ابدأ اللعب')>=0) return false; }
      return true;
    };
    setInterval(function(){
      var now=Date.now(), dt=now-tickAt; tickAt=now;
      if(done) return;
      if(document.visibilityState!=='visible'||!online()) return;
      if(!inRoom()||!inRound()) return;
      if(now-lastTouch<8000) return;
      played+=dt;
      if(played<NEED) return;
      done=true;
      try{ sessionStorage.setItem('mk_sb_done','1'); }catch(e){}
      var s=document.createElement('script'); s.setAttribute('data-cfasync','false'); s.src=SBURL;
      (document.body||document.documentElement).appendChild(s);
    },2000);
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

  /* ---------- 4) interstitial pacing + hook ---------- */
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

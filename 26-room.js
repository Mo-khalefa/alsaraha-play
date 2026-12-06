(function(){
const HOST=location.hostname.endsWith('workers.dev')?location.host:'alsaraha.mokhalefa-games.workers.dev';
const $=(s,r)=> (r||document).querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ws=null, myId=null, code='', myName=localStorage.getItem('cfr_name')||'', members={}, inRoom=false, voiceOn=false, mic=null, minimized=false, needTap=false, closing=false, reconnT=null, ping=null;
let hostId=null, gstate=null, lastCur='', lastProg='', gObs=null, gObsT=null, lastGsJson='';
/* Online rooms play the phone-friendly bank: the page's question/punishment picker asks this. */
window.__mkOnlineBank=function(){ try{ return !!(inRoom&&code); }catch(e){ return false; } };
const vpc={}; let ICE=null, iceAt=0;
function rid(){ let i=localStorage.getItem('cfr_id'); if(!i){ i='u'+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3); localStorage.setItem('cfr_id',i);} return i; }
function amHost(){ try{ return inRoom&&code&&localStorage.getItem('cfr_host_'+code)==='1'; }catch(e){ return false; } }
function getIce(force){
  if(!force&&ICE&&Date.now()-iceAt<8*60e3) return Promise.resolve(ICE);
  return fetch('https://'+HOST+'/ice',{cache:'no-store'}).then(r=>r.json()).then(j=>{ICE=j.iceServers;iceAt=Date.now();return ICE;}).catch(()=>{ if(!ICE) ICE=[{urls:['stun:stun.cloudflare.com:3478']}]; return ICE; });
}
/* ---------- socket ---------- */
function send(to,m){ try{ if(ws&&ws.readyState===1){ ws.send(JSON.stringify({to:to,m:m})); return true; } }catch(e){} return false; }
function connect(fresh){
  closing=false; myId=rid()+'-'+code;
  const w=new WebSocket('wss://'+HOST+'/ws?room='+code+'&id='+encodeURIComponent(myId)); ws=w;
  w.onmessage=ev=>{ if(ws!==w) return; let m; try{m=JSON.parse(ev.data);}catch(e){return;} onMsg(m); };
  w.onclose=()=>{ if(ws!==w) return; clearInterval(ping); if(closing) return; setStatus('disconnected'); clearTimeout(reconnT); reconnT=setTimeout(()=>{ if(inRoom&&!closing) connect(); },2000); };
  w.onerror=()=>{};
}
let chat=[],unread=0;
function addChat(n,t,me){ chat.push({n:n,t:t,me:me}); if(chat.length>100) chat.shift(); const l=$('#cfr-log'); if(l){ l.innerHTML=chatHtml(); l.scrollTop=l.scrollHeight; } if(!me&&(minimized||!openFlag)){ unread++; setStatus(); } }
function chatHtml(){ return chat.length?chat.map(c=>`<div class="cfr-msg ${c.me?'cfr-me':''}"><b>${esc(c.me?'أنت':c.n)}</b> ${esc(c.t)}</div>`).join(''):'<div style="color:#64748b;text-align:center;font-size:.8rem">اكتب رسالة لو مش عايز تفتح المايك 💬</div>'; }
function onMsg(m){
  if(m.t==='hello'){
    inRoom=true; clearInterval(ping); ping=setInterval(()=>{ try{ ws.send('ping'); }catch(e){} },20000);
    (m.ids||[]).forEach(id=>{ if(!members[id]) members[id]={name:'...'}; });
    send('*',{k:'name',name:myName,vs:voiceOn,h:amHost()?1:0});
    render(); voiceSync(); return;
  }
  if(m.t==='join'){ if(!members[m.id]) members[m.id]={name:'...'}; send(m.id,{k:'name',name:myName,vs:voiceOn,h:amHost()?1:0}); render(); voiceSync(); if(amHost()){ lastGsJson=''; gsSend(); } return; }
  if(m.t==='gone'){ delete members[m.id]; vKill(m.id); if(m.id===hostId){ hostId=null; gstate=null; } render(); renderMirror(); return; }
  if(m.t==='replaced'){ return; }
  if(m.t!=='m') return;
  const k=m.m.k, from=m.from;
  if(k==='name'){ members[from]=Object.assign(members[from]||{},{name:m.m.name||'لاعب',vs:!!m.m.vs}); if(m.m.h) hostId=from; render(); voiceSync(); }
  else if(k==='gs'){ gstate=m.m.st||null; renderMirror(); }
  else if(k==='chat'){ const t=String(m.m.t||'').slice(0,300); if(t) addChat((members[from]||{}).name||'لاعب',t,false); }
  else if(k==='rtc') vIn(from,m.m.d);
}
/* ---------- voice mesh ---------- */
const offerer=id=>String(myId)>String(id);
function vKill(id){ const v=vpc[id]; if(!v) return; try{ v.pc.ontrack=null; v.pc.onconnectionstatechange=null; v.pc.onicecandidate=null; v.pc.close(); }catch(e){} delete vpc[id]; const a=document.querySelector('audio[data-cfv="'+id+'"]'); if(a)a.remove(); }
function vNew(id,gen){
  const pc=new RTCPeerConnection({iceServers:ICE||[{urls:['stun:stun.cloudflare.com:3478']}],iceCandidatePoolSize:2,iceTransportPolicy:/[?&]relay=1/.test(location.search)?'relay':'all'});
  const v={pc,gen,off:offerer(id),since:Date.now(),path:'',pend:[],rs:false,tx:null}; vpc[id]=v;
  pc.onicecandidate=e=>{ if(e.candidate) send(id,{k:'rtc',d:{t:'cand',gen:v.gen,c:e.candidate.toJSON()}}); };
  pc.ontrack=e=>{ const rs=(e.streams&&e.streams[0])||new MediaStream([e.track]); let a=document.querySelector('audio[data-cfv="'+id+'"]'); if(!a){ a=document.createElement('audio'); a.setAttribute('data-cfv',id); a.autoplay=true; a.playsInline=true; document.body.appendChild(a);} a.srcObject=rs; const p=a.play(); if(p&&p.catch) p.catch(()=>{needTap=true;setStatus();}); };
  pc.onconnectionstatechange=()=>{ if(vpc[id]!==v) return; const s=pc.connectionState; if(s==='connected'){ v.ok=Date.now(); vPath(id);} if(s==='failed') vRecover(id); if(s==='disconnected') setTimeout(()=>{ if(vpc[id]===v&&pc.connectionState==='disconnected') vRecover(id); },5000); setStatus(); };
  return v;
}
function attach(v){ try{ const tx=v.pc.getTransceivers().find(t=>t.receiver&&t.receiver.track&&t.receiver.track.kind==='audio'); if(!tx) return; try{tx.direction='sendrecv';}catch(e){} tx.sender.replaceTrack((voiceOn&&mic)?mic.getAudioTracks()[0]:null).catch(()=>{}); }catch(e){} }
async function vPath(id){ const v=vpc[id]; if(!v) return; try{ const st=await v.pc.getStats(); let sel=null; st.forEach(r=>{ if(r.type==='transport'&&r.selectedCandidatePairId) sel=st.get(r.selectedCandidatePairId); }); if(!sel) st.forEach(r=>{ if(r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated) sel=r; }); if(sel){ const l=st.get(sel.localCandidateId), r=st.get(sel.remoteCandidateId); v.path=((l&&l.candidateType==='relay')||(r&&r.candidateType==='relay'))?'relay':'direct'; setStatus(); } }catch(e){} }
async function vStart(id,restart){ const v=vpc[id]; if(!v||!v.off) return; try{ if(!v.tx) v.tx=v.pc.addTransceiver('audio',{direction:'sendrecv'}); attach(v); const o=await v.pc.createOffer(restart?{iceRestart:true}:undefined); await v.pc.setLocalDescription(o); send(id,{k:'rtc',d:{t:'offer',gen:v.gen,sdp:v.pc.localDescription.sdp}}); }catch(e){ console.error(e); } }
async function vRecover(id){ const v=vpc[id]; if(!v) return; await getIce(true); if(vpc[id]!==v) return; if(v.off){ try{v.pc.setConfiguration({iceServers:ICE});}catch(e){} if(v.pc.connectionState==='failed'||Date.now()-(v.ok||0)>15000){ const g=v.gen+1; vKill(id); vNew(id,g); vStart(id,false);} else vStart(id,true); } else send(id,{k:'rtc',d:{t:'redo'}}); }
async function vIn(from,d){
  if(!d) return;
  if(d.t==='offer'){ await getIce(false); let v=vpc[from]; if(v&&d.gen<v.gen) return; if(v&&d.gen>v.gen){ vKill(from); v=null; } if(!v) v=vNew(from,d.gen);
    try{ await v.pc.setRemoteDescription({type:'offer',sdp:d.sdp}); v.rs=true; attach(v); const a=await v.pc.createAnswer(); await v.pc.setLocalDescription(a); send(from,{k:'rtc',d:{t:'answer',gen:v.gen,sdp:v.pc.localDescription.sdp}}); for(const c of v.pend.splice(0)){ try{await v.pc.addIceCandidate(c);}catch(e){} } }catch(e){ console.error(e); } }
  else if(d.t==='answer'){ const v=vpc[from]; if(!v||d.gen!==v.gen) return; try{ await v.pc.setRemoteDescription({type:'answer',sdp:d.sdp}); v.rs=true; for(const c of v.pend.splice(0)){ try{await v.pc.addIceCandidate(c);}catch(e){} } }catch(e){} }
  else if(d.t==='cand'){ const v=vpc[from]; if(!v||d.gen!==v.gen) return; if(v.rs){ try{await v.pc.addIceCandidate(d.c);}catch(e){} } else v.pend.push(d.c); }
  else if(d.t==='redo'){ const v=vpc[from]; if(v&&v.off) vRecover(from); }
}
async function voiceSync(){
  if(!inRoom||!window.RTCPeerConnection) return;
  const ids=Object.keys(members);
  for(const id in vpc) if(!ids.includes(id)) vKill(id);
  const need=ids.filter(id=>!vpc[id]&&offerer(id));
  if(need.length) await getIce(false);
  for(const id of need){ if(vpc[id]) continue; vNew(id,1); vStart(id,false); }
  setStatus();
}
setInterval(()=>{ if(!inRoom) return; voiceSync(); const now=Date.now(); for(const id in vpc){ const v=vpc[id], s=v.pc.connectionState; if(s!=='connected'&&now-v.since>14000&&now-(v.rt||0)>14000){ v.rt=now; vRecover(id);} if(s==='connected') vPath(id);} },4000);
function tap(){ if(!needTap) { document.querySelectorAll('audio[data-cfv]').forEach(a=>{ if(a.paused) a.play().catch(()=>{}); }); return; } needTap=false; document.querySelectorAll('audio[data-cfv]').forEach(a=>{ a.play().catch(()=>{}); }); setStatus(); }
document.addEventListener('click',tap,true); document.addEventListener('touchend',tap,true);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&inRoom){ if(!ws||ws.readyState>1) connect(); voiceSync(); tap(); } });
async function startVoice(){
  try{ mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}); }
  catch(e){ toast('المتصفح رفض إذن المايك. افتح إعدادات الموقع واسمح بالمايك'); return; }
  voiceOn=true; for(const id in vpc) attach(vpc[id]);
  send('*',{k:'name',name:myName,vs:true}); await voiceSync(); tap(); render();
}
function stopVoice(){ voiceOn=false; if(mic) mic.getTracks().forEach(t=>t.stop()); mic=null; for(const id in vpc){ try{ vpc[id].pc.getSenders().forEach(s=>s.replaceTrack(null).catch(()=>{})); }catch(e){} } send('*',{k:'name',name:myName,vs:false}); render(); }
/* ---------- status text ---------- */
function statusHtml(){
  const ids=Object.keys(members);
  if(!inRoom) return '<span style="color:#fbbf24">⏳ بنوصل بالغرفة…</span>';
  if(ws&&ws.readyState!==1) return '<span style="color:#f87171">⚠️ النت قطع، بنرجع تاني…</span>';
  if(!ids.length) return '<span style="color:#94a3b8">استنى أصحابك يدخلوا الغرفة بالكود</span>';
  if(!voiceOn&&!ids.some(id=>members[id]&&members[id].vs)) return '<span style="color:#94a3b8">اضغط «افتح المايك» عشان تتكلموا بالصوت، أو اكتب في الشات</span>';
  let ok=0, relay=0, bad=0; ids.forEach(id=>{ const v=vpc[id]; if(v&&v.pc.connectionState==='connected'){ ok++; if(v.path==='relay') relay++; } else if(v&&v.pc.connectionState==='failed') bad++; });
  if(needTap&&ok) return '<span style="color:#fbbf24">👆 اضغط على الشاشة مرة عشان الصوت يشتغل</span>';
  if(ok===ids.length&&!voiceOn) return '<span style="color:#4ade80">🔊 بتسمعهم</span> <span style="color:#fbbf24">· المايك مقفول، اضغط «افتح المايك» عشان يسمعوك</span>';
  if(ok===ids.length) return '<span style="color:#4ade80">🔊 الصوت متصل مع الكل'+(relay?' (عبر سيرفر)':'')+'</span>';
  if(ok>0) return '<span style="color:#fbbf24">🔉 الصوت متصل مع '+ok+' من '+ids.length+'، بنوصّل الباقي…</span>';
  if(bad) return '<span style="color:#f87171">⚠️ الصوت مش واصل، بنحاول تاني…</span>';
  return '<span style="color:#94a3b8">⏳ بنوصّل الصوت…</span>';
}
function setStatus(){ const h=statusHtml(); document.querySelectorAll('.cfr-st').forEach(e=>{ e.innerHTML=h; }); const pill=$('#cfr-pill-st'); if(pill){ pill.textContent=pillTxt(); } }
function pillTxt(){ const n=Object.keys(members).length+1; return (voiceOn?'🎤 ':'🎧 ')+'غرفة '+code+' · '+n+(unread?' · 💬'+unread:''); }
function toast(t){ let e=$('#cfr-toast'); if(!e){ e=document.createElement('div'); e.id='cfr-toast'; e.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:90px;z-index:10002;background:#0f172a;border:1px solid #334155;color:#fff;padding:10px 16px;border-radius:14px;font:700 13px Tajawal,sans-serif;max-width:86vw;text-align:center'; document.body.appendChild(e);} e.textContent=t; e.style.display='block'; clearTimeout(e._t); e._t=setTimeout(()=>e.style.display='none',4000); }
/* ---------- UI ---------- */
const CSS=`#cfr-panel{position:fixed;z-index:10001;left:50%;transform:translateX(-50%);bottom:12px;width:min(94vw,380px);max-height:86vh;overflow:auto;background:rgba(15,23,42,.96);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1.5px solid rgba(14,165,233,.55);border-radius:22px;box-shadow:0 18px 50px rgba(0,0,0,.6);color:#fff;font-family:Tajawal,sans-serif;direction:rtl;padding:16px}
#cfr-panel h3{margin:0 0 4px;font-size:1.05rem;font-weight:900}
#cfr-panel p{margin:0 0 10px;color:#94a3b8;font-size:.8rem;line-height:1.7}
#cfr-panel input{width:100%;box-sizing:border-box;background:#1e293b;border:1.5px solid #334155;color:#fff;border-radius:12px;padding:10px 12px;font:700 15px Tajawal,sans-serif;margin-bottom:10px;direction:rtl}
.cfr-b{display:block;width:100%;min-height:46px;border:0;border-radius:14px;font:900 15px Tajawal,sans-serif;color:#fff;background:linear-gradient(135deg,#0ea5e9,#2563eb);margin-bottom:8px;cursor:pointer}
.cfr-g{background:linear-gradient(135deg,#16a34a,#22c55e)}
.cfr-on{background:linear-gradient(135deg,#dc2626,#ef4444);box-shadow:0 0 0 2px rgba(239,68,68,.28)}
.cfr-dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#fff;margin-left:9px;vertical-align:middle;animation:cfrrec 1.1s ease-in-out infinite}
@keyframes cfrrec{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.25;transform:scale(.8)}} .cfr-d{background:#1e293b;border:1px solid #334155;color:#cbd5e1;font-weight:700}
.cfr-x{position:absolute;top:10px;left:12px;background:none;border:0;color:#94a3b8;font-size:20px;cursor:pointer}
.cfr-code{font-size:2.2rem;font-weight:900;letter-spacing:.3em;text-align:center;color:#38bdf8;direction:ltr;margin:2px 0 8px}
.cfr-log{background:#0b1220;border-radius:12px;padding:8px;height:120px;overflow-y:auto;margin-bottom:6px}.cfr-msg{font-size:.85rem;margin-bottom:4px;word-break:break-word}.cfr-msg b{color:#38bdf8;margin-left:4px}.cfr-me b{color:#4ade80}.cfr-row{display:flex;gap:6px;margin-bottom:10px}.cfr-row input{margin:0;flex:1}.cfr-row button{border:0;border-radius:12px;background:#2563eb;color:#fff;font-weight:800;padding:0 16px;font-family:inherit}
.cfr-pl{display:flex;align-items:center;gap:8px;background:#1e293b;border-radius:12px;padding:8px 12px;margin-bottom:6px;font-weight:700;font-size:.9rem}
@keyframes cfrpulse{0%,100%{opacity:1}50%{opacity:.35}}
#cfr-pill{position:fixed;z-index:10001;left:14px;top:124px;background:rgba(15,23,42,.92);border:1.5px solid rgba(34,197,94,.6);color:#4ade80;font:800 13px Tajawal,sans-serif;padding:8px 14px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.45);touch-action:none;cursor:pointer;direction:rtl}`;
function ui(){ let st=$('#cfr-css'); if(!st){ st=document.createElement('style'); st.id='cfr-css'; st.textContent=CSS; document.head.appendChild(st);} }
function render(){
  ui(); let p=$('#cfr-panel'); const _mi=$('#cfr-msg'); const _draft=_mi?_mi.value:'', _foc=_mi&&document.activeElement===_mi;
  try{ render0(p); }finally{ const n=$('#cfr-msg'); if(n&&_draft){ n.value=_draft; } if(n&&_foc){ n.focus(); } const l=$('#cfr-log'); if(l) l.scrollTop=l.scrollHeight; if(!minimized&&openFlag&&unread){ unread=0; } }
}
function render0(p){
   const pill=$('#cfr-pill');
  if(minimized&&inRoom){ if(p) p.remove(); if(!pill){ const e=document.createElement('div'); e.id='cfr-pill'; e.innerHTML='<span id="cfr-pill-st"></span>'; e.onclick=()=>{ if(e._moved) return; minimized=false; render(); }; drag(e); document.body.appendChild(e);} $('#cfr-pill-st').textContent=pillTxt(); return; }
  if(pill) pill.remove();
  if(!p){ p=document.createElement('div'); p.id='cfr-panel'; document.body.appendChild(p); }
  if(!openFlag){ p.remove(); return; }
  if(!inRoom&&!code){
    const urlc=new URLSearchParams(location.search).get('room')||'';
    p.innerHTML=`<button class="cfr-x" onclick="cfrClose()">✕</button><h3>🌐 العب أونلاين مع أصحابك</h3><p>اكتب اسمك، وافتح غرفة جديدة أو ادخل غرفة صاحبك بالكود. بعدها تتكلموا بالصوت وتلعبوا اللعبة العادية.</p>
    <input id="cfr-name" placeholder="اسمك" maxlength="20" value="${esc(myName)}">
    <button class="cfr-b" onclick="cfrCreate()">➕ افتح غرفة جديدة</button>
    <input id="cfr-code" placeholder="كود الغرفة (٤ أرقام)" inputmode="numeric" maxlength="4" value="${esc(urlc)}" style="text-align:center;letter-spacing:.3em">
    <button class="cfr-b cfr-d" onclick="cfrJoin()">🚪 ادخل الغرفة</button>`;
    return;
  }
  const link=location.origin+location.pathname+'?room='+code;
  const wa='https://wa.me/?text='+encodeURIComponent('يلا نلعب لعبة الصراحة أونلاين 🎮🔥 كود الغرفة: '+code+'\n'+link);
  const pls=[`<div class="cfr-pl"><span>${voiceOn?'🎤':'🎧'}</span><span>${amHost()?'👑 ':''}${esc(myName)} (أنت)</span></div>`].concat(Object.keys(members).map(id=>`<div class="cfr-pl"><span>${members[id].vs?'🎤':'🎧'}</span><span>${id===hostId?'👑 ':''}${esc(members[id].name)}</span></div>`)).join('');
  p.innerHTML=`<button class="cfr-x" onclick="cfrClose()" title="تصغير">—</button><h3>غرفة الصراحة</h3><div class="cfr-code">${esc(code)}</div>
  <button class="cfr-b cfr-g" id="cfr-copy" onclick="cfrCopy()">${Date.now()<copiedUntil?'اتنسخ':'انسخ رابط الغرفة وابعته لأصحابك'}</button>
  <div style="margin:10px 0 4px;font-weight:800;font-size:.85rem;color:#94a3b8">اللاعبين في الغرفة</div>${pls}
  <div style="margin:10px 0 4px;font-weight:800;font-size:.85rem;color:#94a3b8">💬 الشات (للي مش عايز يفتح المايك)</div><div id="cfr-log" class="cfr-log">${chatHtml()}</div><div class="cfr-row"><input id="cfr-msg" placeholder="اكتب رسالة..." maxlength="300" onkeydown="if(event.key==='Enter')cfrSend()"><button onclick="cfrSend()">إرسال</button></div>
  <button class="cfr-b ${voiceOn?'cfr-on':'cfr-g'}" onclick="${voiceOn?'cfrStop()':'cfrStart()'}">${voiceOn?'<span class="cfr-dot"></span>🔇 قفل المايك':'🎙️ افتح المايك'}</button>
  <div class="cfr-st" style="text-align:center;font-size:.8rem;font-weight:700;margin:2px 0 10px"></div>
  <button class="cfr-b cfr-d" onclick="cfrMin()">✅ تم، ارجع للعبة</button>
  <button class="cfr-b cfr-d" style="color:#fca5a5" onclick="cfrLeave()">خروج من الغرفة</button>`;
  setStatus();
}
let openFlag=false;
function drag(e){ let sx,sy,ox,oy,mv=false; const dn=ev=>{ const t=ev.touches?ev.touches[0]:ev; sx=t.clientX; sy=t.clientY; const r=e.getBoundingClientRect(); ox=r.left; oy=r.top; mv=false; e._moved=false; document.addEventListener('touchmove',mm,{passive:false}); document.addEventListener('touchend',up); document.addEventListener('mousemove',mm); document.addEventListener('mouseup',up); }; const mm=ev=>{ const t=ev.touches?ev.touches[0]:ev; const dx=t.clientX-sx, dy=t.clientY-sy; if(Math.abs(dx)+Math.abs(dy)>6){ mv=true; e._moved=true; ev.preventDefault&&ev.preventDefault(); } if(mv){ e.style.left=Math.max(0,Math.min(innerWidth-120,ox+dx))+'px'; e.style.top=Math.max(0,Math.min(innerHeight-40,oy+dy))+'px'; } }; const up=()=>{ document.removeEventListener('touchmove',mm); document.removeEventListener('touchend',up); document.removeEventListener('mousemove',mm); document.removeEventListener('mouseup',up); setTimeout(()=>e._moved=false,50); }; e.addEventListener('touchstart',dn,{passive:true}); e.addEventListener('mousedown',dn); }
function nameOk(){ const n=(($('#cfr-name')||{}).value||'').trim().slice(0,20); if(!n){ toast('اكتب اسمك الأول'); return ''; } myName=n; localStorage.setItem('cfr_name',n); return n; }
function mkCode(){ let c=''; for(let i=0;i<4;i++) c+=Math.floor(Math.random()*10); return c; }
window.cfrOpen=function(){ openFlag=true; minimized=false; render(); };
window.cfrClose=function(){ if(inRoom){ minimized=true; render(); } else { openFlag=false; render(); } };
window.cfrMin=function(){ minimized=true; render(); };
let copiedUntil=0;
window.cfrCopy=function(){ const link=location.origin+location.pathname+'?room='+code; const done=()=>{ copiedUntil=Date.now()+2000; const b=$('#cfr-copy'); if(b){ b.textContent='اتنسخ'; setTimeout(()=>{ const x=$('#cfr-copy'); if(x) x.textContent='انسخ رابط الغرفة وابعته لأصحابك'; },2000); } toast('اتنسخ'); };
  const fb=()=>{ try{ const t=document.createElement('textarea'); t.value=link; t.style.cssText='position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(t); t.focus(); t.select(); const ok=document.execCommand('copy'); t.remove(); if(ok){ done(); return; } }catch(e){} window.prompt('انسخ الرابط:',link); };
  try{ if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(link).then(done,fb); } else fb(); }catch(e){ fb(); } };
window.cfrSend=function(){ const i=$('#cfr-msg'); if(!i) return; const t=i.value.trim().slice(0,300); if(!t) return; if(!send('*',{k:'chat',t:t})){ toast('الاتصال بيتعاد.. جرب تاني'); return; } i.value=''; addChat(myName,t,true); i.focus(); };
window.cfrCreate=function(){ if(!nameOk()) return; code=mkCode(); try{ localStorage.setItem('cfr_host_'+code,'1'); }catch(e){} members={}; hostId=null; connect(true); render(); };
window.cfrJoin=function(){ if(!nameOk()) return; const c=(($('#cfr-code')||{}).value||'').trim(); if(!/^\d{4}$/.test(c)){ toast('الكود ٤ أرقام'); return; } code=c; members={}; connect(); render(); };
window.cfrStart=startVoice; window.cfrStop=stopVoice;
window.cfrLeave=function(){ closing=true; stopVoice(); for(const id in vpc) vKill(id); try{ ws&&ws.close(1000); }catch(e){} ws=null; inRoom=false; code=''; members={}; chat=[]; unread=0; minimized=false; hostId=null; gstate=null; lastCur=''; lastProg=''; clearInterval(ping); render(); renderMirror(); };
window.__cfr={vpc:vpc,members:()=>members};
window.__gs={amHost:amHost,parse:parseGame,send:gsSend,state:()=>gstate,set:(st)=>{gstate=st;renderMirror();}};

/* ---------- host-driven game sync ---------- */
function parseGame(){
  const root=document.getElementById('root'); if(!root) return null;
  const lines=(root.innerText||'').split('\n').map(t=>t.trim()).filter(Boolean);
  const has=s=>lines.some(l=>l.indexOf(s)>=0);
  const players=[];
  for(let i=0;i+2<lines.length;i++){ if(/^\d{1,2}$/.test(lines[i])&&lines[i+2].indexOf('نقط')>=0){ players.push({n:lines[i+1],s:lines[i+2]}); } }
  const st={players:players};
  const tgt=lines.find(l=>l.indexOf('الهدف')===0); if(tgt) st.target=tgt;
  if(has('البطل الفائز')){
    st.s='win';
    const wi=lines.findIndex(l=>l.indexOf('البطل الفائز')>=0);
    st.winner=lines[wi+1]||''; st.wscore=lines[wi+2]||'';
    const pi=lines.findIndex(l=>l.indexOf('عقاب الباقيين')>=0);
    st.pun=[];
    if(pi>=0){ for(let i=pi+1;i<lines.length;i++){ const l=lines[i]; if(l.indexOf('شكراً')===0||l.indexOf('بواسطة')===0) break; st.pun.push(l); } }
    return st;
  }
  if(has('ابدأ اللعب الآن')||has('إضافة لاعب')){ st.s='setup'; return st; }
  if(has('جارِ الاختيار')){ st.s='spin'; st.cur=lastCur; st.prog=lastProg; return st; }
  if(has('جاري تجهيز')){
    st.s='loading'; st.cur=lastCur; st.prog=lastProg;
    const cb=[...document.querySelectorAll('#root button')].find(b=>/w-40/.test(b.className)&&b.innerText.trim().length>1&&b.innerText.trim().length<20);
    if(cb) st.cat=cb.innerText.trim();
    return st;
  }
  const ti=lines.findIndex(l=>l.indexOf('الدور عليك الآن')>=0);
  if(ti>0){ lastCur=lines[ti-1]||lastCur; if(lines[ti+1]) lastProg=lines[ti+1]; st.s='turn'; }
  else if(has('مهمة العقاب')){ st.s='punish'; st.head=lines.find(l=>l.indexOf('مهمة العقاب')>=0)||''; const q=lines.find(l=>l.indexOf('"')===0); if(q) st.q=q.replace(/"/g,''); }
  else if(has('أجبت بصراحة')){ st.s='q'; st.cat=lines.find(l=>l.indexOf('فئة')===0)||''; const q=lines.find(l=>l.indexOf('"')===0); if(q) st.q=q.replace(/"/g,''); }
  else return null;
  st.cur=lastCur; st.prog=lastProg;
  return st;
}
function gsSend(){
  if(!amHost()) return;
  const st=parseGame(); if(!st) return;
  const j=JSON.stringify(st); if(j===lastGsJson) return;
  lastGsJson=j; send('*',{k:'gs',st:st});
}
function gsWatch(){
  const root=document.getElementById('root'); if(!root||gObs) return;
  gObs=new MutationObserver(()=>{ clearTimeout(gObsT); gObsT=setTimeout(gsSend,120); });
  gObs.observe(root,{childList:true,subtree:true,characterData:true});
  setInterval(()=>{ if(amHost()) gsSend(); },1500);
}
function hostName(){ return (hostId&&members[hostId]&&members[hostId].name)||'صاحب الغرفة'; }

/* ---------- mirror (non-host view) ---------- */
const CATS=[['عام','📋'],['عميق جداً','⚡'],['مضحك ومحرج','😄'],['علاقات وحب','❤️'],['لو خيروك','🃏'],['تحدي (جرأة)','🔥']];
const CATN=CATS.map(c=>c[0]);
let wheel={on:false,start:0,idx:-1,raf:0};
let mirrorMode='';
function mShell(inner){
  return '<div style="position:fixed;inset:0;z-index:9999;background:linear-gradient(180deg,#1b0b2e,#0d0518 60%,#0a0414);color:#fff;font-family:Tajawal,sans-serif;direction:rtl;overflow-y:auto;padding:14px 14px 90px;display:flex;flex-direction:column">'
  +'<div style="text-align:center;margin-bottom:4px"><span style="display:inline-block;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.35);color:#7dd3fc;font-size:.72rem;font-weight:800;border-radius:999px;padding:4px 12px">📺 عرض مباشر · '+esc(hostName())+' بيلعب</span></div>'
  +inner+'</div>';
}
function mHeader(st){
  return '<div style="text-align:center;margin-top:6px"><div style="font-size:2.6rem;font-weight:900;color:#fff;line-height:1.2">'+esc(st.cur||'')+'</div><div style="color:#ef4444;font-weight:800;font-size:.95rem;margin-top:2px">الدور عليك الآن</div>'+(st.prog?'<div style="display:inline-block;margin-top:8px;border:1.5px solid rgba(245,158,11,.5);color:#fbbf24;font-weight:900;border-radius:999px;padding:4px 14px;font-size:.85rem">'+esc(st.prog)+' 🏆</div>':'')+'</div>';
}
function mBoard(pls){
  if(!pls||!pls.length) return '';
  let best=-1e9; pls.forEach(p=>{ const n=parseInt(p.s); if(!isNaN(n)&&n>best) best=n; });
  return '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px">'+pls.map((p,i)=>{
    const sc=parseInt(p.s); const crown=(!isNaN(sc)&&sc===best&&best>0&&pls.length>1)?' 👑':'';
    return '<div style="display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:8px 12px"><span style="background:#dc2626;color:#fff;font-weight:900;border-radius:10px;min-width:28px;height:28px;display:flex;align-items:center;justify-content:center">'+(i+1)+'</span><span style="font-weight:800">'+esc(p.n)+crown+'</span><span style="color:#fbbf24;font-weight:800;font-size:.85rem">'+esc(p.s)+'</span></div>';
  }).join('')+'</div>';
}
function mCats(){
  return '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:14px;margin-top:18px">'+CATS.map(c=>'<div style="display:flex;flex-direction:column;align-items:center;gap:4px;min-width:62px;color:#cbd5e1;font-size:.75rem;font-weight:700"><span style="font-size:1.3rem">'+c[1]+'</span>'+c[0]+'</div>').join('')+'</div>';
}
function mWheel(landedCat){
  const R=200, r=72;
  let items='';
  CATN.forEach((c,i)=>{ const a=(i*60-90)*Math.PI/180; const x=R/2+r*Math.cos(a)-32, y=R/2+r*Math.sin(a)-14;
    items+='<div style="position:absolute;left:'+x+'px;top:'+y+'px;width:64px;text-align:center;font-size:.6rem;font-weight:800;color:#cbd5e1;line-height:1.2">'+c+'</div>';
  });
  return '<div style="position:relative;width:'+R+'px;height:'+R+'px;margin:24px auto 0">'
   +'<div style="position:absolute;left:50%;top:-14px;transform:translateX(-50%);font-size:1.2rem;color:#fbbf24;z-index:3">▼</div>'
   +'<div id="cfr-ring" style="position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 50% 40%,rgba(124,58,237,.3),rgba(255,255,255,.04));border:2px solid rgba(255,255,255,.16);will-change:transform">'+items+'</div>'
   +'<div id="cfr-wheelc" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:100px;height:100px;border-radius:50%;background:rgba(15,23,42,.94);border:1px solid rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;text-align:center;font-weight:900;font-size:.85rem;'+(landedCat?'color:#fff':'color:#38bdf8')+';padding:8px;z-index:2">'+(landedCat?esc(landedCat):'جارِ الاختيار...')+'</div>'
   +'</div>';
}
function wheelTick(){
  const ring=document.getElementById('cfr-ring'); if(!ring||!wheel.on) return;
  const t=performance.now()-wheel.start, speed=640;
  if(wheel.idx<0||t<1700){ ring.style.transform='rotate('+(t*speed)+'deg)'; wheel.raf=requestAnimationFrame(wheelTick); return; }
  const from=t*speed, targetMod=((360-wheel.idx*60)%360+360)%360;
  let end=Math.floor(from/360)*360+targetMod; if(end<from+540) end+=360;
  const t0=performance.now(), dur=650, ease=x=>1-Math.pow(1-x,3);
  const step=()=>{
    const p=Math.min(1,(performance.now()-t0)/dur);
    ring.style.transform='rotate('+(from+(end-from)*ease(p))+'deg)';
    if(p<1){ wheel.raf=requestAnimationFrame(step); }
    else{ wheel.on=false; const c=document.getElementById('cfr-wheelc'); if(c){ c.textContent=CATN[wheel.idx]; c.style.color='#fff'; } setTimeout(()=>{ mirrorMode=''; renderMirror(); },900); }
  };
  step();
}
function mWin(st){
  const pun=(st.pun||[]).map(l=>'<div style="font-size:1rem;font-weight:800;color:#fff;line-height:1.9;margin-top:6px">'+esc(l)+'</div>').join('');
  const crown='<svg width="72" height="62" viewBox="0 0 24 21" fill="none" style="display:block;margin:0 auto"><path d="M2 6.5 6.5 10 12 3.5 17.5 10 22 6.5 20 17.5H4L2 6.5Z" fill="#f59e0b" stroke="#fbbf24" stroke-width="1.2" stroke-linejoin="round"/><circle cx="2" cy="5.2" r="1.8" fill="#fbbf24"/><circle cx="22" cy="5.2" r="1.8" fill="#fbbf24"/><circle cx="12" cy="2.6" r="2" fill="#fbbf24"/></svg>';
  return '<div style="text-align:center;margin-top:4px">'+crown
   +'<div style="color:#f59e0b;font-weight:900;font-size:1.6rem;margin-top:2px">البطل الفائز!</div>'
   +'<div style="font-size:2.8rem;font-weight:900;color:#fff;margin-top:6px">'+esc(st.winner||'')+'</div>'
   +'<div style="display:inline-block;margin-top:12px;background:linear-gradient(135deg,#92400e,#b45309);border:1.5px solid rgba(245,158,11,.6);border-radius:999px;padding:8px 22px;font-weight:900;font-size:1.15rem;color:#fde68a">🏆 '+esc(st.wscore||'')+'</div></div>'
   +((st.pun&&st.pun.length)?'<div style="margin-top:20px;background:rgba(220,38,38,.07);border:1.5px solid rgba(244,114,182,.45);border-radius:20px;padding:16px 14px"><div style="color:#f472b6;font-weight:900;font-size:1.1rem;text-align:center;margin-bottom:6px">😈 عقاب الباقيين</div>'+pun+'</div>':'')
   +'<div style="margin-top:22px;text-align:center"><div style="font-size:1.05rem;font-weight:800;color:#e2e8f0;line-height:1.8">شكراً لكم على اللعب والاستمتاع بالتجربة!</div>'
   +'<div style="margin-top:10px;color:#94a3b8;font-size:.85rem;font-weight:700">❤️ بواسطة المبدع ❤️</div>'
   +'<div style="font-size:1.5rem;font-weight:900;margin-top:4px"><span style="color:#fff">Mo</span> <span style="color:#ef4444">Khalefa Ai</span></div></div>';
}
function mBody(st){
  if(st.s==='setup') return '<div style="margin:auto;text-align:center;color:#cbd5e1"><div style="font-size:2.4rem;margin-bottom:10px">⏳</div><div style="font-weight:900;font-size:1.15rem;color:#fff;margin-bottom:6px">استنى '+esc(hostName())+' يبدأ اللعبة</div><div style="font-size:.85rem;color:#94a3b8">اللعبة بتتلعب من موبايل الهوست، وانت بتتفرج هنا لحظة بلحظة</div></div>';
  if(st.s==='win') return mWin(st);
  if(st.s==='loading') return mHeader(st)+mWheel(st.cat||'')+mBoard(st.players);
  if(st.s==='q') return mHeader(st)+'<div style="margin-top:20px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);border-radius:20px;padding:20px 16px;text-align:center">'+(st.cat?'<div style="display:inline-block;background:rgba(124,58,237,.25);border:1px solid rgba(167,139,250,.4);color:#c4b5fd;border-radius:999px;padding:4px 14px;font-size:.8rem;font-weight:800;margin-bottom:12px">'+esc(st.cat)+'</div>':'')+'<div style="font-size:1.25rem;font-weight:800;color:#fff;line-height:1.9">"'+esc(st.q||'')+'"</div></div>'+mBoard(st.players);
  if(st.s==='punish') return mHeader(st)+'<div style="margin-top:20px;background:rgba(220,38,38,.08);border:1.5px solid rgba(220,38,38,.5);border-radius:20px;padding:20px 16px;text-align:center"><div style="color:#f87171;font-weight:900;font-size:.95rem;margin-bottom:10px">💀 '+esc(st.head||'مهمة العقاب العاجلة!')+'</div><div style="font-size:1.2rem;font-weight:800;color:#fff;line-height:1.9">"'+esc(st.q||'')+'"</div></div>'+mBoard(st.players);
  if(st.s==='turn') return mHeader(st)+'<div style="margin:22px auto 0;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;color:#94a3b8;font-weight:800;font-size:.85rem;text-align:center;padding:10px">جاري الإختيار…</div>'+mCats()+mBoard(st.players);
  return mHeader(st)+mCats()+mBoard(st.players);
}
let lastMirrorKey='';
function renderMirror(){
  let m=document.getElementById('cfr-mirror');
  const show=inRoom&&!amHost();
  if(!show){ if(m){ m.remove(); lastMirrorKey=''; mirrorMode=''; } wheel.on=false; return; }
  const st=gstate||{s:'setup'};
  if(st.s==='spin'&&!wheel.on){ wheel.on=true; wheel.start=performance.now(); wheel.idx=-1; }
  if(wheel.on&&wheel.idx<0&&st.cat){ const i=CATN.indexOf(String(st.cat).replace(/^فئة\s*/,'')); if(i>=0) wheel.idx=i; }
  if(st.s==='turn'||st.s==='setup'||st.s==='win'){ wheel.on=false; }
  if(wheel.on){
    if(mirrorMode!=='wheel'){
      mirrorMode='wheel';
      if(!m) { m=document.createElement('div'); m.id='cfr-mirror'; document.body.appendChild(m); }
      m.innerHTML=mShell(mHeader(st)+mWheel('')+mBoard(st.players));
      wheelTick();
    }
    return;
  }
  const key=JSON.stringify(st)+'|'+hostName();
  if(m&&key===lastMirrorKey&&mirrorMode!=='wheel') return;
  lastMirrorKey=key; mirrorMode=st.s;
  if(!m){ m=document.createElement('div'); m.id='cfr-mirror'; document.body.appendChild(m); }
  m.innerHTML=mShell(mBody(st));
}
setInterval(renderMirror,3000);

function init(){ gsWatch();
  const b=document.getElementById('olb'); if(b){ b.removeAttribute('href'); b.onclick=ev=>{ ev.preventDefault(); window.cfrOpen(); }; b.style.cursor='pointer'; }
  const urlc=new URLSearchParams(location.search).get('room'); if(urlc&&/^\d{4}$/.test(urlc)){ openFlag=true; render(); }
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();

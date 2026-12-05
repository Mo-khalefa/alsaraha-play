const C='alsaraha-v4';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./1-index.html','./21-manifest.webmanifest','./23-icon-180.png','./24-icon-512.png'])))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 if(r.headers.has('range')){e.respondWith((async()=>{let m=await caches.match(r.url);if(!m){const f=await fetch(r.url);if(f.ok){(await caches.open(C)).put(r.url,f.clone());m=f}else return fetch(r)}
  const b=await m.arrayBuffer();const mm=/bytes=(\d+)-(\d*)/.exec(r.headers.get('range'));const s=+mm[1],en=mm[2]?+mm[2]:b.byteLength-1;
  return new Response(b.slice(s,en+1),{status:206,headers:{'Content-Type':m.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${s}-${en}/${b.byteLength}`,'Content-Length':en-s+1}})})());return}
 const pth=new URL(r.url).pathname;
 if(/\.js$/.test(pth)){e.respondWith(fetch(r).then(f=>{if(f.ok){const c=f.clone();caches.open(C).then(x=>x.put(r,c))}return f}).catch(()=>caches.match(r)));return}
 if(r.mode==='navigate'||/\.html$/.test(new URL(r.url).pathname)||new URL(r.url).pathname.endsWith('/')){e.respondWith(fetch(r).then(f=>{if(f.ok){const c=f.clone();caches.open(C).then(x=>x.put(r,c))}return f}).catch(()=>caches.match(r).then(m=>m||caches.match('./1-index.html'))));return}
 e.respondWith(caches.match(r).then(m=>m||fetch(r).then(f=>{if(f.ok){const c=f.clone();caches.open(C).then(x=>x.put(r,c))}return f})));
});

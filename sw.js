claude/project-thread-qw31i6
const V='ruota-v36';
main
const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./piano/A1.mp3','./piano/A2.mp3','./piano/A3.mp3','./piano/A4.mp3','./piano/A5.mp3','./piano/C2.mp3','./piano/C3.mp3','./piano/C4.mp3','./piano/C5.mp3','./piano/C6.mp3','./piano/Ds2.mp3','./piano/Ds3.mp3','./piano/Ds4.mp3','./piano/Ds5.mp3','./piano/Fs2.mp3','./piano/Fs3.mp3','./piano/Fs4.mp3','./piano/Fs5.mp3','https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{mode:u.startsWith('http')?'no-cors':'same-origin'})).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put('./index.html',cp));return res}).catch(()=>caches.match('./index.html')));return}
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>{const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque')&&(u.origin===location.origin||/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/.test(u.host))){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>hit);return hit||net}))});

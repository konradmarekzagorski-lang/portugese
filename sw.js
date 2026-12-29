// Wersja i lista plików wstawiane przez build.sh
const V='kurs-48fcb9b261',FILES=["./app.css", "./app.js", "./audio.js", "./data.js", "./figtree-latin-ext-wght-normal.woff2", "./figtree-latin-wght-normal.woff2", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./index.html", "./k-1.mp3", "./k-2.mp3", "./k-3.mp3", "./k-4.mp3", "./k-5.mp3", "./m-1.mp3", "./m-2.mp3", "./m-3.mp3", "./m-4.mp3", "./m-5.mp3", "./manifest.webmanifest"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kurs-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  const r=e.request.mode==='navigate'?'./index.html':e.request;
  e.respondWith(caches.open(V).then(c=>c.match(r,{ignoreSearch:true})).then(m=>m||fetch(e.request)));
});

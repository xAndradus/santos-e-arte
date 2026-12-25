// Casca da página: rede primeiro, cópia guardada sem internet. Cards e imagens ficam no banco (guarda.js).
var NOME='santos-bf4f4483b2',CASCA=["./", "index.html", "agenda.js", "cofre.js", "guarda.js", "indice.bin", "manifest.json", "icone-180.png", "icone-192.png", "fontes/Regular.ttf", "fontes/Italic.ttf"];
self.addEventListener('install',function(e){e.waitUntil(caches.open(NOME).then(function(c){return c.addAll(CASCA.map(function(u){return new Request(u,{cache:'reload'})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(n){return Promise.all(n.filter(function(x){return x.indexOf('santos-')===0&&x!==NOME}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){var u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||/\/[dm]\//.test(u.pathname))return;
  e.respondWith(fetch(e.request).then(function(r){if(!r.ok)throw r;return r}).catch(function(){return caches.match(e.request,{cacheName:NOME,ignoreSearch:true}).then(function(r){return r||Response.error()})}))});

/* Mapa sebe — service worker */
var CACHE = "zjh-pwa-v68";
var SHELL = ["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png","./quests.json","./postava.js","./postava.webp","./telo.js","./finance.js","./finance.css","./faktury.js","./firmy.js","./elixiry.js","./elixiry.css","./nauka.js","./ukazani.js","./zisk.js","./cas.js","./oblasti.js","./oblasti.css","./mesic.js","./mesic.css","./veda.js","./faktura-pdf.js","./ucetnictvi.js","./zamestnani.js",
  "./vzhled.css","./vzhled.js","./prehled.css","./prehled.js","./ukoly.js","./nastaveni.js","./google.js","./cloud.js","./sdileni.js","./navod.html",
  "./pisma/figtree.woff2","./pisma/figtree-ext.woff2","./pisma/syne.woff2","./pisma/syne-ext.woff2"];

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }));
  self.skipWaiting();
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));
  }));
  self.clients.claim();
});

/* HTML, skripty appky a quests.json = NETWORK-FIRST (vždy zkus čerstvé → appka se sama aktualizuje).
   Statické (ikony, mapy) = CACHE-FIRST (rychlé, offline). */
self.addEventListener("fetch", function(e){
  if(e.request.method!=="GET") return;
  var url = new URL(e.request.url);
  if(/(^|\.)googleapis\.com$|^(accounts|apis)\.google\.com$|\.firebaseapp\.com$/.test(url.hostname) && url.hostname!=="fonts.googleapis.com") return;   /* osobní data a přihlášení jdou vždy přímo, do mezipaměti nesmí */
  var isNav = e.request.mode==="navigate";
  var isHTML = isNav || (url.origin===self.location.origin && /\.(js|css|webmanifest)$/.test(url.pathname)) || url.pathname.endsWith(".html") || url.pathname.endsWith("/");
  var isData = url.pathname.indexOf("quests.json")>=0;

  if(isHTML || isData){
    e.respondWith(
      fetch(e.request).then(function(res){
        if(res && res.ok){ var clone=res.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, clone); }); }
        return res;
      }).catch(function(){
        return caches.match(e.request).then(function(hit){ return hit || (isNav ? caches.match("./index.html") : Response.error()); });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(function(hit){
      if(hit) return hit;
      return fetch(e.request).then(function(res){
        if(res && res.ok){ var clone=res.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, clone); }); }
        return res;
      }).catch(function(){ return caches.match("./index.html"); });
    })
  );
});

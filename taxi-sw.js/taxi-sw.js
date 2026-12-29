/* عامل الخدمة للتطبيق — بيشتغل من جذر المجلد عشان يخدم أي نسخة تحت /taxi-trial/
   سياسة: الشبكة الأول، ولو مفيش شبكة يفتح آخر نسخة محفوظة. */
var CACHE='taxi-offline-1';
var KEEP=40;

self.addEventListener('install',function(e){ self.skipWaiting(); });
self.addEventListener('activate',function(e){ e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch',function(e){
  var req=e.request;
  if(req.method!=='GET') return;
  var url;
  try{ url=new URL(req.url); }catch(err){ return; }
  if(url.origin!==self.location.origin) return;

  e.respondWith(
    fetch(req).then(function(res){
      if(res && res.status===200 && res.type!=='opaque'){
        var copy=res.clone();
        caches.open(CACHE).then(function(c){
          c.put(req,copy).then(function(){ trim(c); });
        });
      }
      return res;
    }).catch(function(){
      return caches.match(req,{ignoreSearch:true}).then(function(hit){
        if(hit) return hit;
        var fallback=self.registration.scope+'index.html';
        return caches.match(fallback,{ignoreSearch:true}).then(function(f){ return f||Response.error(); });
      });
    })
  );
});

function trim(c){
  c.keys().then(function(keys){
    if(keys.length<=KEEP) return;
    return Promise.all(keys.slice(0,keys.length-KEEP).map(function(k){ return c.delete(k); }));
  });
}

/* GOOGLE – každý má svoje data na svém Disku Google, appka nemá vlastní server.
   Disk: jeden soubor ve skryté složce appky (rozsah drive.appdata, k ostatním souborům appka přístup nemá).
   Zdraví: čtení váhy, tuku, tepu, spánku a kroků z Google Health API.
   GOOGLE_ID je veřejné ID klienta OAuth, není to heslo. Dokud je prázdné, karta Google se neukazuje. */
var GOOGLE_ID = (typeof window!=="undefined" && window.GOOGLE_ID) || "";
var GO_DISK = "https://www.googleapis.com/auth/drive.appdata",
    GO_ZDRAVI = ["health_metrics_and_measurements","activity_and_fitness","sleep"].map(function(x){ return "https://www.googleapis.com/auth/googlehealth."+x+".readonly"; }).join(" "),
    GO_SOUBOR = "mapa-sebe.json", GO_KLIC = "zjh-google", GO_PRED = "zjh-pred-google";
var goTok = {}, goStav = "", goBezi = false, goCasovac = null, goKnihovna = null;

/* ---------- spojení dvou zařízení ---------- */
function goKanon(x){
  if(Array.isArray(x)) return "["+x.map(goKanon).join(",")+"]";
  if(x && typeof x==="object") return "{"+Object.keys(x).filter(function(k){ return x[k]!==undefined; }).sort().map(function(k){ return JSON.stringify(k)+":"+goKanon(x[k]); }).join(",")+"}";
  return x===undefined ? "" : JSON.stringify(x);
}
function goObj(x){ return !!x && typeof x==="object" && !Array.isArray(x); }
/* pole položek s jednoznačným id nebo názvem se spojuje po položkách, jiné jako celek */
function goKlicPole(pole){
  return ["id","nazev"].filter(function(k){ return pole.every(function(p){ var v = {}; return p.every(function(x){ return goObj(x) && x[k] && !v["_"+x[k]] && (v["_"+x[k]]=1); }); }); })[0]||"";
}
/* zaklad = stav při poslední synchronizaci. Změna jen na jedné straně platí; změní-li totéž obě, platí tahle (a). Smazání se přenese také. */
function goSpoj(zaklad, a, b){
  var ka = goKanon(a), kb = goKanon(b), kz = goKanon(zaklad);
  if(ka===kb || kb===kz) return a;
  if(ka===kz) return b;
  if(a===undefined) return b;                                 /* tady smazané, jinde upravené: úprava se neztratí */
  if(goObj(a) && goObj(b)){
    var z = goObj(zaklad)?zaklad:{}, v = {};
    Object.keys(a).concat(Object.keys(b)).forEach(function(k){ if(k in v) return; var x = goSpoj(z[k],a[k],b[k]); if(x!==undefined) v[k] = x; });
    return v;
  }
  if(Array.isArray(a) && Array.isArray(b)){
    var zp = Array.isArray(zaklad)?zaklad:[], id = goKlicPole([a,b,zp]); if(!id) return a;
    var mapa = function(p){ var o = {}; p.forEach(function(x){ o["_"+x[id]] = x; }); return o; }, A = mapa(a), B = mapa(b), Z = mapa(zp), hot = {}, out = [];
    a.concat(b).forEach(function(x){ var k = "_"+x[id]; if(hot[k]) return; hot[k] = 1; var y = goSpoj(Z[k],A[k],B[k]); if(y!==undefined) out.push(y); });
    return out;
  }
  return a;
}

/* ---------- přihlášení a volání ---------- */
function goPamet(){ try{ return JSON.parse(localStorage.getItem(GO_KLIC))||{}; }catch(e){ return {}; } }
function goZapamatuj(o){ localStorage.setItem(GO_KLIC,JSON.stringify(o)); }
function goPlati(r){ return !!goTok[r] && goTok[r].do>Date.now(); }
function goNacti(){
  return goKnihovna = goKnihovna || new Promise(function(ok,zle){
    var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = ok;
    s.onerror = function(){ goKnihovna = null; s.remove(); zle(new Error("Google není dostupný. Zkontroluj připojení k internetu.")); }; document.head.appendChild(s);
  });
}
/* klíč platí asi hodinu a zůstává jen v paměti stránky; nový jde získat jen klepnutím uživatele */
function goPrihlas(rozsah, poprve){
  if(goPlati(rozsah)) return Promise.resolve();
  return goNacti().then(function(){ return new Promise(function(ok,zle){
    google.accounts.oauth2.initTokenClient({client_id:GOOGLE_ID, scope:rozsah, prompt:poprve?"select_account":"",
      callback:function(r){
        if(r.error) return zle(new Error("Přihlášení se nepovedlo ("+r.error+")."));
        if(!rozsah.split(" ").every(function(x){ return (r.scope||"").split(" ").indexOf(x)>=0; })) return zle(new Error("V okně Googlu je potřeba zaškrtnout všechna oprávnění."));
        goTok[rozsah] = {t:r.access_token, do:Date.now()+(+r.expires_in-60)*1000}; ok();
      },
      error_callback:function(e){ zle(new Error(e.type==="popup_failed_to_open"?"Prohlížeč zablokoval okno Googlu. Povol vyskakovací okna.":"Přihlášení bylo zavřené.")); }
    }).requestAccessToken();
  }); });
}
function goVolej(rozsah, url, o){
  o = o||{}; o.headers = Object.assign({Authorization:"Bearer "+goTok[rozsah].t},o.headers); o.cache = "no-store";
  return fetch(url,o).then(function(r){
    if(r.ok) return r.json();
    if(r.status===401) delete goTok[rozsah];
    var e = new Error(r.status===401?"Přihlášení vypršelo, klepni znovu.":r.status===403?"Google přístup odmítl. Zkontroluj oprávnění appky.":"Google odpověděl chybou "+r.status+"."); e.kod = r.status; throw e;
  },function(){ throw new Error("Bez připojení. Data zůstala v zařízení."); });
}

/* ---------- Disk ---------- */
var GO_API = "https://www.googleapis.com/drive/v3/", GO_NAHRAJ = "https://www.googleapis.com/upload/drive/v3/files";
function goPrazdne(s){ return !Object.keys(s.records||{}).length && !Object.keys(s.telo||{}).length && !["finance","faktury","ukoly","projects"].some(function(k){ return (s[k]||[]).length; }); }
function goSync(){
  if(goBezi || !goPlati(GO_DISK)) return Promise.resolve(false);
  goBezi = true; goHlas("Synchronizuji…");
  var pam, id, spojeny;
  return goVolej(GO_DISK,GO_API+"about?fields=user(permissionId)").then(function(u){
    pam = goPamet(); u = u.user.permissionId;
    if(pam.ucet && pam.ucet!==u){
      if(!confirm("Přihlásil ses jiným účtem Google než minule. Data v tomto zařízení se spojí s daty toho účtu. Pokračovat?")){ goTok = {}; throw new Error("Synchronizace zrušená."); }
      pam = {};
    }
    pam.ucet = u;
    return goVolej(GO_DISK,GO_API+"files?spaces=appDataFolder&orderBy=createdTime&fields=files(id)&q="+encodeURIComponent("name='"+GO_SOUBOR+"' and trashed=false"));
  }).then(function(l){ id = l.files[0] && l.files[0].id; return id ? goVolej(GO_DISK,GO_API+"files/"+id+"?alt=media") : null; })
  .then(function(jine){
    ulozHned();
    if(jine){
      if(!Array.isArray(jine.habits)) throw new Error("Soubor na Googlu není čitelný. Nic se nezměnilo.");
      var moje = JSON.parse(JSON.stringify(state)), pred = goKanon(moje);
      spojeny = pam.zaklad ? goSpoj(pam.zaklad,moje,jine) : goPrazdne(moje) ? jine : goSpoj({},jine,moje);   /* první spojení: při rozporu platí Google */
      if(goKanon(spojeny)!==pred){
        if(!pam.zaklad) try{ localStorage.setItem(GO_PRED,JSON.stringify(state)); }catch(e){}
        state = JSON.parse(JSON.stringify(spojeny)); srovnejStav(); ulozHned(); _elxClearCache(); Vzhled.pouzij(state.vzhled.rezim); vykresli();
      }
    }
    spojeny = JSON.parse(JSON.stringify(state));
    if(jine && goKanon(jine)===goKanon(spojeny)) return;
    var telo = JSON.stringify(spojeny);
    if(id) return goVolej(GO_DISK,GO_NAHRAJ+"/"+id+"?uploadType=media&fields=id",{method:"PATCH",headers:{"Content-Type":"application/json"},body:telo});
    var h = "mapa-sebe-"+Math.random().toString(36).slice(2);
    return goVolej(GO_DISK,GO_NAHRAJ+"?uploadType=multipart&fields=id",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+h},
      body:"--"+h+"\r\nContent-Type: application/json\r\n\r\n"+JSON.stringify({name:GO_SOUBOR,parents:["appDataFolder"]})+"\r\n--"+h+"\r\nContent-Type: application/json\r\n\r\n"+telo+"\r\n--"+h+"--"});
  }).then(function(){
    pam.zaklad = spojeny; pam.kdy = Date.now();
    try{ goZapamatuj(pam); }catch(e){ delete pam.zaklad; try{ goZapamatuj(pam); }catch(f){} throw new Error("Na Googlu uloženo, ale v zařízení dochází místo."); }
    goBezi = false; goHlas(""); if(goKanon(state)!==goKanon(spojeny)) goZmena(); return true;
  }).catch(function(e){ goBezi = false; goHlas(e.message); return false; });
}
/* po každém uložení v appce; čeká, až uživatel dopíše */
function goZmena(){
  if(!goPlati(GO_DISK)){ goKresli(); return; }
  clearTimeout(goCasovac); goCasovac = setTimeout(function(){
    if(goBezi || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName) && document.activeElement.type!=="checkbox") return goZmena();
    goSync();
  },4000);
}

/* ---------- Zdraví ---------- */
function goDatum(d){ return d.year+"-"+("0"+d.month).slice(-2)+"-"+("0"+d.day).slice(-2); }
function goDny(typ, body, dny){                                /* odpovědi Google Health API → {datum:{pole:číslo}} */
  function dej(d,id,x){ var p = TELO_POLE.filter(function(q){ return q.id===id; })[0]; x = Math.round(+x*100)/100; if(x>=p.min && x<=p.max) (dny[d] = dny[d]||{})[id] = x; }
  function posledni(klic,id,cti){ var kdy = {}; body.forEach(function(b){ var m = b[klic]; if(!m) return; var d = goDatum(m.sampleTime.civilTime.date), t = Date.parse(m.sampleTime.physicalTime); if(!(kdy[d]>t)){ kdy[d] = t; dej(d,id,cti(m)); } }); }
  if(typ==="weight") posledni("weight","vaha",function(m){ return m.weightGrams/1000; });
  if(typ==="body-fat") posledni("bodyFat","tuk",function(m){ return m.percentage; });
  if(typ==="daily-resting-heart-rate") body.forEach(function(b){ var m = b.dailyRestingHeartRate; if(m) dej(goDatum(m.date),"tepklid",m.beatsPerMinute); });
  if(typ==="steps") body.forEach(function(b){ if(b.steps && +b.steps.countSum) dej(goDatum(b.civilStartTime.date),"kroky",b.steps.countSum); });
  if(typ==="heart-rate") body.forEach(function(b){ if(b.heartRate && b.heartRate.beatsPerMinuteAvg) dej(goDatum(b.civilStartTime.date),"tep",Math.round(b.heartRate.beatsPerMinuteAvg)); });
  if(typ==="sleep"){ var s = {}; body.forEach(function(b){ var m = b.sleep; if(!m || !m.summary) return; var d = goDatum(m.interval.civilEndTime.date); s[d] = (s[d]||0)+(+m.summary.minutesAsleep||0); }); for(var d in s) dej(d,"spanek",s[d]/60); }
  return dny;
}
function goZdravi(){
  var DEN = 864e5, ted = new Date(), cast = function(n){ var d = new Date(ted.getFullYear(),ted.getMonth(),ted.getDate()+n); return {year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()}; };
  var API = "https://health.googleapis.com/v4/users/me/dataTypes/", od = goDatum(cast(-29)), dny = {}, chyby = [];
  function strany(url, o, str, sber, n){
    var u = url, telo = o; if(str){ if(o) telo = Object.assign({},o,{pageToken:str}); else u += "&pageToken="+encodeURIComponent(str); }
    return goVolej(GO_ZDRAVI,u,telo?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(telo)}:{}).then(function(r){
      sber = sber.concat(r.dataPoints||r.rollupDataPoints||[]); return r.nextPageToken && n<20 ? strany(url,o,r.nextPageToken,sber,n+1) : sber; });
  }
  function seznam(typ,pole,spoj){ return [typ,API+typ+"/dataPoints"+(spoj||"")+"?filter="+encodeURIComponent(pole+' >= "'+od+'"')]; }
  function soucet(typ,n){ return [typ,API+typ+"/dataPoints:dailyRollUp",{range:{start:{date:cast(1-n)},end:{date:cast(1)}}}]; }
  return Promise.all([seznam("weight","weight.sample_time.civil_time"), seznam("body-fat","body_fat.sample_time.civil_time"), seznam("daily-resting-heart-rate","daily_resting_heart_rate.date"),
    seznam("sleep","sleep.interval.civil_end_time",":reconcile"), soucet("steps",30), soucet("heart-rate",14)].map(function(q){
      return strany(q[1],q[2],"",[],0).then(function(b){ goDny(q[0],b,dny); },function(e){ chyby.push(e.message); }); })).then(function(){
    if(chyby.length===6) throw new Error(chyby[0]);
    var n = teloUloz(state.telo,dny,"google"); save(); if(stranka==="telo") renderTelo();
    var pam = goPamet(); pam.zdravi = Date.now(); goZapamatuj(pam);
    return Object.keys(dny).length ? "Nových hodnot: "+n.nove+", změněných: "+n.zmenene+(n.rucni?", ponechaných ručních: "+n.rucni:"")+"."+(chyby.length?" Část údajů se nenačetla ("+chyby.length+" ze 6).":"")
      : "Google za posledních 30 dní nemá žádné hodnoty. Zkontroluj propojení podle návodu.";
  });
}

/* ---------- karty ---------- */
function goHlas(t){ goStav = t; goKresli(); }
function goKresli(){
  var p = goPamet(), k = document.getElementById("goKarta"), z = document.getElementById("goZdravi"), l = document.getElementById("goLista"); if(!k) return;
  k.hidden = z.hidden = !GOOGLE_ID; l.hidden = !GOOGLE_ID || !p.ucet || goPlati(GO_DISK); if(!GOOGLE_ID) return;
  var kdy = p.kdy ? new Date(p.kdy) : null, cas = kdy ? kdy.getDate()+". "+(kdy.getMonth()+1)+". v "+kdy.getHours()+":"+("0"+kdy.getMinutes()).slice(-2) : "";
  document.getElementById("goText").textContent = goStav || (p.ucet ? "Naposledy uloženo na tvůj Google "+cas+"."+(goPlati(GO_DISK)?" Změny se teď ukládají samy.":"") : "Zatím nepřipojeno. Data jsou jen v tomto zařízení.");
  document.getElementById("goPripoj").textContent = p.ucet ? "Synchronizovat" : "Připojit můj Google"; document.getElementById("goPripoj").disabled = goBezi;
  document.getElementById("goOdpoj").hidden = !p.ucet;
}
function goKlep(){ var p = goPamet(); return goPrihlas(GO_DISK,!p.ucet).then(goSync).catch(function(e){ goHlas(e.message); toast(e.message); }); }
function initGoogle(){
  goKresli(); if(!GOOGLE_ID) return;
  if(goPamet().ucet) goNacti().catch(function(){});
  document.getElementById("goPripoj").addEventListener("click",goKlep); document.getElementById("goLista").addEventListener("click",goKlep);
  document.getElementById("goOdpoj").addEventListener("click",function(){
    if(!confirm("Odpojit Google v tomto zařízení? Záznamy zůstanou tady i na tvém Googlu.")) return;
    clearTimeout(goCasovac); goTok = {}; localStorage.removeItem(GO_KLIC); goHlas("");
  });
  document.getElementById("goNacti").addEventListener("click",function(){
    var v = document.getElementById("goZdraviV"); v.textContent = "Načítám…";
    goPrihlas(GO_ZDRAVI,!goPamet().ucet).then(goZdravi).then(function(t){ v.textContent = t; },function(e){ v.textContent = e.message; });
  });
  window.addEventListener("online",function(){ goSync(); }); document.addEventListener("visibilitychange",function(){ if(!document.hidden){ goSync(); goKresli(); } });
}
if(typeof module!=="undefined") module.exports = {goSpoj:goSpoj, goKanon:goKanon, goDny:goDny};

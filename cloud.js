/* CLOUD – jedna společná pravda pro všechna zařízení majitele (Firebase). Změny se samy posílají i přijímají, přihlášení zůstává.
   CLOUD je veřejné nastavení projektu (firebaseConfig), není to heslo. Kdo smí číst a psát, rozhodují pravidla databáze (firebase/pravidla.txt).
   Dokud je prázdné, karta Cloud se neukazuje a appka nic neodesílá.
   Stav je v databázi po částech: mapa/<část> = {json, v, kdy, kdo}. v roste při každém zápisu o 1, starší znění nikdy nepřepíše novější. */
var CLOUD = (typeof window!=="undefined" && window.CLOUD) || null;
var CL_KLIC = "zjh-cloud", CL_PRED = "zjh-pred-cloudem";
var cl = {auth:null, db:null, kdo:undefined, casti:null, bezi:false, znovu:false, sam:false, stav:"", casovac:null, zapisy:[], konec:null, knihovna:null};

/* ---------- stav appky <-> části v databázi (bere i nastroje/mapa.js) ---------- */
function clRozloz(s, kanon){
  var c = {}, roky = {};
  Object.keys(s).forEach(function(k){
    if(k==="records") Object.keys(s.records).forEach(function(d){ var r = "records-"+d.slice(0,4); (roky[r] = roky[r]||{})[d] = s.records[d]; });
    else if(s[k]!==undefined) c[k] = kanon(s[k]);
  });
  Object.keys(roky).forEach(function(r){ c[r] = kanon(roky[r]); });
  return c;
}
function clSloz(c){                                            /* {část: json}; prázdný text = smazaná část */
  var s = {records:{}};
  Object.keys(c).forEach(function(k){ if(!c[k]) return; var x = JSON.parse(c[k]); if(k.indexOf("records-")===0) Object.assign(s.records,x); else s[k] = x; });
  return s;
}
function clRozdil(nove, stare){                                /* co je potřeba zapsat, aby ze starých částí byly nové */
  var r = {}; Object.keys(nove).concat(Object.keys(stare)).forEach(function(k){ if((nove[k]||"")!==(stare[k]||"")) r[k] = nove[k]||""; }); return r;
}

/* ---------- paměť zařízení ---------- */
function clPamet(){ try{ return JSON.parse(localStorage.getItem(CL_KLIC))||{}; }catch(e){ return {}; } }
function clZapamatuj(o){ try{ localStorage.setItem(CL_KLIC,JSON.stringify(o)); return true; }catch(e){ return false; } }
function clJson(){ var o = {}; Object.keys(cl.casti||{}).forEach(function(k){ o[k] = cl.casti[k].json; }); return o; }
function clPise(){ var a = document.activeElement||{}; return /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type!=="checkbox" && !document.hidden; }

/* ---------- srovnání zařízení s cloudem ---------- */
function clZa(ms){ clearTimeout(cl.casovac); cl.casovac = setTimeout(clSrovnej,ms); }
/* volá se po každém uložení v appce; čeká, až člověk dopíše */
function clZmena(){ if(cl.sam) return; if(cl.bezi){ cl.znovu = true; return; } if(cl.kdo && cl.casti){ clHlas("Ukládám…"); clZa(1500); } else clKresli(); }
function clSrovnej(){
  clearTimeout(cl.casovac); if(!cl.kdo || !cl.casti) return Promise.resolve();
  if(cl.bezi){ cl.znovu = true; return Promise.resolve(); }
  if(clPise()){ clZa(3000); return Promise.resolve(); }
  cl.bezi = cl.sam = true;
  var pam = clPamet(), jine = clJson(), verze = {}, zmeny, moje, spojeny;
  Object.keys(cl.casti).forEach(function(k){ verze[k] = cl.casti[k].v; });   /* zápis platí jen nad zněním, ze kterého vznikl; během čekání může přijít novější */
  try{
    ulozHned(); moje = JSON.parse(JSON.stringify(state));
    var plny = Object.keys(jine).some(function(k){ return jine[k]; }), J = clSloz(jine);
    if(plny && !Array.isArray(J.habits)) throw new Error("Data v cloudu nejsou čitelná. V zařízení se nic nezměnilo.");
    spojeny = !plny ? moje : pam.zaklad ? goSpoj(clSloz(pam.zaklad),moje,J) : goPrazdne(moje) ? J : goSpoj({},J,moje);   /* první spojení: při rozporu platí cloud */
    if(goKanon(spojeny)!==goKanon(moje)){
      if(!pam.zaklad) try{ localStorage.setItem(CL_PRED,JSON.stringify(state)); }catch(e){}
      var y = window.scrollY; state = JSON.parse(JSON.stringify(spojeny)); srovnejStav(); ulozHned(); _elxClearCache(); Vzhled.pouzij(state.vzhled.rezim); vykresli(); window.scrollTo(0,y);
      clOdClaude(pam.zaklad);
    }
    pam.zaklad = jine; pam.ucet = cl.kdo;
    var misto = clZapamatuj(pam);
    zmeny = clRozdil(clRozloz(state,goKanon),jine);
  }catch(e){ cl.bezi = cl.sam = false; clHlas(e.message); return Promise.resolve(); }
  cl.sam = false;
  var K = Object.keys(zmeny), ted = Date.now();
  cl.zapisy = cl.zapisy.filter(function(t){ return ted-t<60000; });
  if(K.length && cl.zapisy.length>=30){ cl.bezi = false; clZa(60000); return Promise.resolve(); }   /* pojistka proti nekonečnému přepisování */
  return (K.length ? clZapis(zmeny,verze) : Promise.resolve()).then(function(){
    if(K.length){ cl.zapisy.push(ted); pam.zaklad = Object.assign({},jine,zmeny); misto = clZapamatuj(pam); }
    cl.bezi = false; clHlas(misto ? "" : "V cloudu uloženo, ale v zařízení dochází místo."); if(cl.znovu){ cl.znovu = false; clZa(50); }
  },function(e){
    cl.bezi = false; cl.znovu = false;
    if(e.kolize){ clZa(1000); return; }                        /* jiné zařízení bylo rychlejší: počká se na jeho změnu a spojí se znovu */
    clHlas(clChyba(e)); clZa(e.code==="resource-exhausted" ? 600000 : 30000);
  });
}
function clZapis(zmeny, verze){
  var K = Object.keys(zmeny), R = K.map(function(k){ return cl.db.collection("mapa").doc(k); }), cekam = {};
  return cl.db.runTransaction(function(t){
    return Promise.all(R.map(function(r){ return t.get(r); })).then(function(D){
      D.forEach(function(d,i){
        var v = d.exists ? d.data().v : 0, znam = verze[K[i]]||0;
        if(v!==znam){ var e = new Error("kolize"); e.kolize = true; if(d.exists) clPrijmi(K[i],d.data()); throw e; }
        cekam[K[i]] = {json:zmeny[K[i]], v:v+1, kdo:"appka"};
      });
      R.forEach(function(r,i){ t.set(r,Object.assign({kdy:firebase.firestore.FieldValue.serverTimestamp()},cekam[K[i]])); });
    });
  }).then(function(){ K.forEach(function(k){ clPrijmi(k,cekam[k]); }); });
}
function clPrijmi(k, d){ var z = cl.casti[k]; if(!z || d.v>z.v) cl.casti[k] = {json:String(d.json||""), v:d.v, kdo:d.kdo, popis:d.popis}; }
function clOdClaude(zaklad){
  if(!zaklad) return; var p = "";
  Object.keys(cl.casti).forEach(function(k){ var c = cl.casti[k]; if(c.kdo==="claude" && c.json!==(zaklad[k]||"")) p = c.popis||"změna"; });
  if(p) toast("Claude zapsal: "+String(p).slice(0,90));
}
function clChyba(e){
  return e.code==="permission-denied" ? "Cloud zápis odmítl. Data zůstala v zařízení." : e.code==="resource-exhausted" ? "Denní limit cloudu je vyčerpaný. Data jsou v zařízení a uloží se později."
    : "Bez připojení. Data jsou v zařízení a uloží se sama.";
}

/* ---------- přihlášení ---------- */
function clNacti(){
  if(!CLOUD) return Promise.resolve();
  return cl.knihovna = cl.knihovna || ["app","auth","firestore"].reduce(function(p,x){ return p.then(function(){ return new Promise(function(ok,zle){
    var s = document.createElement("script"); s.src = "./firebase/firebase-"+x+"-compat.js"; s.onload = ok; s.onerror = function(){ s.remove(); zle(new Error("Cloud se nepodařilo načíst. Zkontroluj připojení.")); }; document.head.appendChild(s);
  }); }); },Promise.resolve()).then(function(){
    firebase.initializeApp(CLOUD); cl.auth = firebase.auth(); cl.db = firebase.firestore();
    if(CLOUD.emulator && location.hostname==="127.0.0.1"){ cl.auth.useEmulator(CLOUD.emulator.auth,{disableWarnings:true}); cl.db.useEmulator("127.0.0.1",CLOUD.emulator.db); }
    cl.auth.languageCode = "cs";
    cl.auth.onAuthStateChanged(function(u){ cl.kdo = u ? u.uid : null; if(u) clPoslouchej(); else clOdpoj(); clKresli(); });
  }).catch(function(e){ cl.knihovna = null; clHlas(e.message); });
}
function clOdpoj(){ if(cl.konec) cl.konec(); cl.konec = null; cl.casti = null; clearTimeout(cl.casovac); }
function clPoslouchej(){
  var pam = clPamet(); clOdpoj();
  if(pam.ucet && pam.ucet!==cl.kdo) clZapamatuj(pam = {});
  clHlas("Připojuji…");
  cl.konec = cl.db.collection("mapa").onSnapshot({includeMetadataChanges:true},function(s){
    if(s.metadata.fromCache){ clHlas("Bez připojení. Data jsou v zařízení a uloží se sama."); return; }   /* prázdná mezipaměť nesmí vypadat jako prázdný cloud */
    if(s.metadata.hasPendingWrites) return;
    cl.casti = cl.casti||{}; s.forEach(function(d){ clPrijmi(d.id,d.data()); }); clSrovnej();
  },function(e){
    clOdpoj();
    if(e.code==="permission-denied" && !clPamet().ucet){ cl.stav = "Tenhle cloud je soukromý a patří majiteli appky. Nic se neodeslalo."; cl.auth.signOut(); return; }
    clHlas(clChyba(e));
  });
}
function clPrihlas(){
  if(!cl.auth) return; clHlas("Přihlašuji…");
  cl.auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).then(null,function(e){
    clHlas(e.code==="auth/popup-blocked" ? "Prohlížeč zablokoval okno Googlu. Povol vyskakovací okna a zkus to znovu." : /popup-closed|cancelled/.test(e.code) ? "Přihlášení bylo zavřené."
      : e.code==="auth/unauthorized-domain" ? "Adresa appky není ve Firebase povolená (Authentication › Settings › Authorized domains)." : "Přihlášení se nepovedlo ("+e.code+").");
  });
}

/* ---------- karta ---------- */
function clHlas(t){ cl.stav = t; clKresli(); }
function clKresli(){
  var k = document.getElementById("clKarta"); if(!k) return; var pam = clPamet(), b = document.getElementById("clPrihlas");
  k.hidden = !CLOUD; document.getElementById("clLista").hidden = !CLOUD || !pam.ucet || cl.kdo!==null; if(!CLOUD) return;
  document.getElementById("clText").textContent = cl.stav || (cl.kdo ? "Vše je uložené. Změny se posílají i přijímají samy." : cl.auth ? "Nepřihlášeno. Data jsou jen v tomto zařízení." : "Načítám…");
  b.hidden = !!cl.kdo; b.disabled = !cl.auth; document.getElementById("clOdhlas").hidden = !cl.kdo;
}
function initCloud(){
  clKresli(); if(!CLOUD) return;
  if(clPamet().ucet) clNacti();
  document.getElementById("clPrihlas").addEventListener("click",clPrihlas); document.getElementById("clLista").addEventListener("click",clPrihlas);
  document.getElementById("clOdhlas").addEventListener("click",function(){
    if(!confirm("Odhlásit toto zařízení? Záznamy zůstanou tady i v cloudu, jen se přestanou samy srovnávat.")) return;
    localStorage.removeItem(CL_KLIC); cl.stav = ""; cl.auth.signOut();
  });
  function probud(){ if(!clPamet().ucet) return; if(!cl.auth) clNacti(); else if(cl.kdo && !cl.konec) clPoslouchej(); else clSrovnej(); }
  window.addEventListener("online",probud); document.addEventListener("visibilitychange",probud);
}
if(typeof module!=="undefined") module.exports = {clRozloz:clRozloz, clSloz:clSloz, clRozdil:clRozdil};

/* UKÁZÁNÍ ELIXÍRU – jedna klidná karta na Přehledu. Žádná náhoda, žádné upozornění do telefonu, jde zavřít i vypnout.
   1. uvítání po pauze 14 a víc dní, 2. dozrálý stupeň nebo zastávka (3 dny), 3. kolem novu a úplňku (den fáze a 3 dny po ní).
   Den novu a úplňku je čas převzatý z buddhistické uposathy, výběr elixíru je pravidlo appky. Měsíc na návyk nepůsobí.
   state.elixKarta = {vyp:1, zav:[zavřené karty], den, id, druh (karta této fáze), posl (druh předchozí), vid:{návyk:den}, prah:{"návyk|dny":1}} */
var UK_NOV = Date.UTC(2000,0,6,18,14), UK_PUL = 29.530588853*864e5/2, UK_DRUH = {blizko:1, rezerva:1, spi:1, aktivni:1, zraje:1};
/* průměrná fáze, od kalendáře se může lišit o den; k sudé = nov, liché = úplněk */
function ukFaze(k){ var d = new Date(UK_NOV+k*UK_PUL), p = function(n){ return (n<10?"0":"")+n; }; return {k:k, den:d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()), n:k%2?"úplněk":"nov", g:k%2?"úplňku":"novu"}; }
function ukPosledni(dnes){ var k = Math.floor((fromISO(dnes).getTime()+864e5-UK_NOV)/UK_PUL)+1, f; do f = ukFaze(k--); while(f.den>dnes); return f; }
function ukOver(x){
  var o = x&&typeof x==="object"&&!Array.isArray(x) ? x : {}, DEN = /^\d{4}-\d\d-\d\d$/, v = {vid:{}, prah:{}}, ids = {}, ma = function(p, k){ return Object.prototype.hasOwnProperty.call(p,k); }; state.habits.forEach(function(h){ ids[h.id] = 1; });
  if(o.vyp) v.vyp = 1; if(Array.isArray(o.zav)) v.zav = o.zav.slice(-40).map(String);
  if(DEN.test(o.den) && ma(ids,o.id) && ma(UK_DRUH,o.druh)){ v.den = o.den; v.id = String(o.id); v.druh = o.druh; } if(ma(UK_DRUH,o.posl)) v.posl = o.posl;
  Object.keys(o.vid||{}).forEach(function(k){ if(ma(ids,k) && DEN.test(o.vid[k])) v.vid[k] = o.vid[k]; });
  Object.keys(o.prah||{}).forEach(function(k){ if(ma(ids,k.slice(0,k.lastIndexOf("|")))) v.prah[k] = 1; });
  return v;
}
/* pevné pořadí výběru; citlivé návyky se neukazují nikdy, u některých ani když spí */
function ukVyber(K, dnes, posl){
  var E = state.habits.filter(function(h){ return !ELX_TICHE[h.id]; }).map(elixir).filter(function(e){ return e.zapsano; }), pred = shiftDate(dnes,-14), dlouho = shiftDate(dnes,-56);
  var zbyva = function(e){ return e.prah.dni-e.zralost; }, prvni = function(p, druh){ return p[0] && {id:p[0].h.id, druh:druh, prah:p[0].prah.dni}; };
  var B = posl==="blizko" ? [] : E.filter(function(e){ return (e.rytmus||e.aktivni) && e.zralost && zbyva(e)<=14 && !K.prah[e.h.id+"|"+e.prah.dni]; }).sort(function(a,b){ return zbyva(a)-zbyva(b); });
  var S = E.filter(function(e){ return e.stupen>1 && !e.aktivni && e.spiOd<=pred && !ELX_SPICI_NE[e.h.id] && !(K.vid[e.h.id]>dlouho); }).sort(function(a,b){ return b.zralost-a.zralost; });
  var A = E.filter(function(e){ return e.aktivni; }).sort(function(a,b){ var x = K.vid[a.h.id]||"", y = K.vid[b.h.id]||""; return x<y?-1:x>y?1:b.zralost-a.zralost; });
  var Z = E.filter(function(e){ return !e.stupen && e.zralost; }).sort(function(a,b){ return b.zralost-a.zralost; });
  return prvni(B,"blizko") || prvni(E.filter(function(e){ return e.stav==="rezerva"; }).sort(function(a,b){ return a.zbyva-b.zbyva; }),"rezerva") || prvni(S,"spi") || prvni(A,"aktivni") || prvni(Z,"zraje") || null;
}
/* která karta dnes platí; výběr k fázi se uloží, aby se během dnů neměnil */
function ukKarta(){
  var K = state.elixKarta = state.elixKarta||{vid:{}, prah:{}}, dnes = todayISO(), zav = function(k){ return (K.zav||[]).indexOf(k)>=0; }; if(K.vyp) return null;
  var dny = Object.keys(state.records).filter(function(d){ return d<dnes && state.habits.some(function(h){ return isDone(d,h.id); }); }).sort(), posl = dny[dny.length-1];
  var E = state.habits.filter(function(h){ return !ELX_TICHE[h.id]; }).map(elixir);
  if(posl && posl<=shiftDate(dnes,-14)){
    var v = E.filter(function(e){ return e.stupen && !ELX_SPICI_NE[e.h.id]; }).sort(function(a,b){ return b.zralost-a.zralost; })[0];
    if(!zav("u"+posl)) return v ? {klic:"u"+posl, druh:"vitej", e:v} : null;
    return null;
  }
  var N = null, od = shiftDate(dnes,-2);
  E.forEach(function(e){ Object.keys(e.kdy).forEach(function(p){ if(e.aktivni && e.kdy[p]>=od && e.kdy[p]<=dnes && !zav("p"+e.kdy[p]) && (!N || +p>N.prah)) N = {klic:"p"+e.kdy[p], druh:"dozralo", e:e, prah:+p}; }); });
  if(N) return N;
  /* první týden a první měsíc v rytmu: co už návyk přináší */
  E.forEach(function(e){ [7,30].forEach(function(p){ var d = e.zac[p]; if(e.rytmus && !ELX_MIRNE[e.h.id] && d>=od && d<=dnes && !zav("z"+d+"|"+p) && casVeta(e,p) ){ var k = "z"+d+"|"+p; if(N && N.klic===k) N.dalsi.push(e.h.name); else if(!N || p>N.prah) N = {klic:k, druh:"zacatek", e:e, prah:p, dalsi:[]}; } }); });
  if(N) return N;
  var f = ukPosledni(dnes); if(f.den<shiftDate(dnes,-3) || zav("f"+f.den)) return null;
  if(K.den!==f.den || !E.some(function(e){ return e.h.id===K.id; })){
    var pred = K.den!==f.den && K.druh ? K.druh : K.posl, c = ukVyber(K,dnes,pred); if(!c) return null;
    K.posl = pred;
    K.den = f.den; K.id = c.id; K.druh = c.druh; K.vid[c.id] = dnes; if(c.druh==="blizko") K.prah[c.id+"|"+c.prah] = 1; save();
  }
  return {klic:"f"+f.den, druh:K.druh, e:E.filter(function(e){ return e.h.id===K.id; })[0], faze:f};
}
/* co už máš · jedna věta nauky · jeden malý krok; text vychází z dnešního stavu, ne z toho při výběru */
function ukText(c){
  var e = c.e, n = elxNauka(e.h.id), st = e.stupen?ELX_STUPNE[e.stupen-1].n:"", zb = e.prah.dni-e.zralost, T = {};
  var drzis = nVdny(e.zralost)+" v rytmu";
  if(c.druh==="vitej"){ T.n = "Vítej zpět"; T.t = elxJmeno(e.h)+" "+st+" na tebe čeká a nic neztratil. "+(e.aktivni?"Zatím ho drží výdrž.":e.probudi===1?"Probudí ho jeden splněný den.":"Vyber si pro začátek jeden návyk."); }
  else if(c.druh==="dozralo"){ var s = ELX_STUPNE.filter(function(x){ return x.dni===c.prah; })[0], r = c.prah>1000;
    T.n = elxJmeno(e.h)+(s?" "+s.n+(s.j?", "+s.j:""):""); T.t = s ? "Nový stupeň za "+c.prah+" dní v rytmu."+(e.h.id==="noalkohol"?"":" Výdrž teď může dorůst až na "+nVdny(s.vydrz)+".") : r ? "Další letokruh. "+c.prah+" dní v rytmu, dobré i líné. Všechny se počítaly." : "Zastávka "+c.prah+" dní v rytmu. Rytmus nech a změň jednu maličkost."; if(n && n.kap[c.prah]) T.k = n.kap[c.prah]; }
  else if(c.druh==="zacatek"){ T.n = c.prah===7?"První týden v rytmu":"První měsíc v rytmu"; T.t = (CAS_VZTAH[e.h.id]?"Pravidelná péče je znát. Drž stejný rytmus.":"Rytmus drží. Pokračuj stejně.")+(c.dalsi.length?" Stejně daleko: "+(c.dalsi.length>3?c.dalsi.slice(0,2).join(", ")+" a další "+(c.dalsi.length-2):c.dalsi.join(", "))+".":""); }
  else { T.n = elxJmeno(e.h)+(st?" "+st:"");
    T.t = e.stav==="rezerva" ? (e.h.id==="noalkohol"?"Jeden den nic nemaže. Vrať se dnes.":"Rytmus chybí, elixír čerpá výdrž. Dnes stačí nejmenší kousek.") : e.stupen&&!e.aktivni ? "Spí a nic neztratil. "+(e.probudi===1?"Probudí ho jeden splněný den.":"Probudí ho rytmus.") :
      "Máš "+drzis+(c.druh==="blizko"&&zb<=14?". "+(e.prah.stupen?"Do stupně "+e.prah.t:e.prah.dni>1000?"Do dalšího letokruhu":"Do zastávky "+e.prah.dni+" dní")+" "+elxZbyva(zb)+".":". "+(e.aktivni?"Rytmus drží, stačí pokračovat.":"Zraje dál."));
  }
  T.z = c.druh==="vitej"||ELX_MIRNE[e.h.id] ? null : casVeta(e,c.druh==="zacatek"||CAS_DOBY.some(function(x){ return x.dni===c.prah; })?c.prah:0);
  T.v = n ? n.veta : ""; T.m = T.k ? "" : elxMaly(e.h); T.p = e.h.proc||""; return T;
}
function renderUkazani(){
  var box = document.getElementById("elxUkaz"), c = ukKarta(); box.hidden = !c; if(!c){ box.innerHTML = ""; return; }
  var T = ukText(c), h = c.e.h, hot = isDone(todayISO(),h.id), pr = c.faze && ukFaze(c.faze.k+1);
  box.innerHTML = elxLahev(c.e)+'<div><h3>'+esc(T.n)+'</h3><p class="dr">'+esc(h.name)+'</p><p>'+esc(T.t)+'</p>'+(T.z?'<p><b>'+esc(T.z.n)+':</b> '+esc(T.z.t)+'</p>':"")+(T.v?'<p class="cit">'+esc(T.v)+'</p>':"")+(T.k?'<p><b>Nová kapitola:</b> '+esc(T.k)+'</p>':T.m&&!hot?'<p><b>Malý krok:</b> '+esc(T.m)+'</p>':"")+(T.p?'<p class="dr">Tvůj důvod: '+esc(T.p)+'</p>':"")+
    '<div class="ukB">'+(hot?"":'<button class="spl" data-davka="'+esc(h.id)+'">Dnes splněno</button>')+'<button class="odk" data-ukdet="'+esc(h.id)+'" aria-label="Otevřít elixír">Otevřít</button><button class="odk" data-ukzav="'+esc(c.klic)+'">Zavřít</button></div>'+(pr?'<p class="dr">Další se ukáže kolem '+pr.g+" "+elxDatum(pr.den)+'.</p>':"")+'</div>';
}
function initUkazani(){
  document.getElementById("elxUkaz").addEventListener("click",function(e){
    var z = e.target.closest("[data-ukzav]"), d = e.target.closest("[data-ukdet]"), K = state.elixKarta;
    if(z){ K.zav = (K.zav||[]).concat(z.dataset.ukzav).slice(-40); save(); renderUkazani(); document.getElementById("den").focus({preventScroll:true}); }
    if(d){ elxOtevreny = d.dataset.ukdet; elxVse = true; renderElixiry(); document.getElementById("elxR").scrollIntoView({block:"start"}); }
  });
  var a = document.getElementById("ukAno"); a.addEventListener("change",function(){ if(a.checked) delete state.elixKarta.vyp; else state.elixKarta.vyp = 1; save(); renderUkazani(); toast(a.checked?"Karta se bude ukazovat":"Karta je vypnutá"); });
}

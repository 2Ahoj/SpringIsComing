/* TĚLO – data z náramku, váhy a ručního zápisu.
   Zdroj: state.telo = { "RRRR-MM-DD": { pole: {v:číslo, z:zdroj} } }. Zapisuje JEN teloUloz().
   Každý zdroj (soubor, vložený text, později automatická synchronizace) projde stejnou cestou: teloCti() → teloUloz(). */
var TELO_POLE = [
  {id:"vaha",   n:"Váha",          j:"kg",  des:1, min:25, max:300,   zdroj:"eta",    jm:["vaha","hmotnost","weight","bodyweight","bodymass"]},
  {id:"tuk",    n:"Tuk",           j:"%",   des:1, min:2,  max:75,    zdroj:"eta",    jm:["tuk","telesnytuk","bodyfat","bodyfatpercentage","fat"]},
  {id:"svaly",  n:"Svaly",         j:"kg",  des:1, min:10, max:150,   zdroj:"eta",    jm:["svaly","svalovahmota","musclemass","skeletalmusclemass"]},
  {id:"voda",   n:"Voda",          j:"%",   des:1, min:20, max:85,    zdroj:"eta",    jm:["voda","bodywater","bodywaterpercentage"]},
  {id:"tepklid",n:"Klidový tep",   j:"/min",des:0, min:25, max:150,   zdroj:"garmin", jm:["tepklid","klidovytep","restingheartrate","restinghr"]},
  {id:"tep",    n:"Průměrný tep",  j:"/min",des:0, min:30, max:220,   zdroj:"garmin", jm:["tep","prumernytep","averageheartrate","avgheartrate","heartrate"]},
  {id:"hrv",    n:"HRV",           j:"ms",  des:0, min:5,  max:300,   zdroj:"garmin", jm:["hrv","heartratevariability"]},
  {id:"spanek", n:"Spánek",        j:"h",   des:1, min:0.5,max:24,    zdroj:"garmin", jm:["spanek","sleep","sleephours","sleepingseconds"]},
  {id:"kroky",  n:"Kroky",         j:"",    des:0, min:0,  max:150000,zdroj:"garmin", jm:["kroky","steps","totalsteps","stepcount"]},
  {id:"stres",  n:"Stres",         j:"",    des:0, min:0,  max:100,   zdroj:"garmin", jm:["stres","stress","averagestresslevel"]}
];
var TELO_ZDROJE = {garmin:"Garmin Cirqa", eta:"Váha ETA", google:"Google Zdraví", rucne:"ručně", soubor:"soubor"};

function teloKlic(s){ return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[([].*$/,"").replace(/[^a-z]/g,""); }
function teloPole(nazev){ var k = teloKlic(nazev); return TELO_POLE.filter(function(p){ return p.jm.indexOf(k)>=0; })[0]||null; }
function teloCislo(x){
  if(typeof x==="number") return isFinite(x)?x:null;
  var s = String(x===null||x===undefined?"":x).replace(/[\s\u00a0]/g,"").replace(/(kg|%|bpm|ms|lbs?|h)$/i,"").replace(",",".");
  return /^-?\d+(\.\d+)?$/.test(s) ? +s : null;
}
/* jen jednoznačné zápisy data; 03/04/2026 se nehádá */
function teloDatum(x){
  var s = String(x||"").trim(), m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/), r;
  if(m) r = [+m[1],+m[2],+m[3]];
  else if((m = s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})(?!\d)/))) r = [+m[3],+m[2],+m[1]];
  else return null;
  var d = new Date(r[0],r[1]-1,r[2]);
  if(d.getMonth()!==r[1]-1 || d.getDate()!==r[2]) return null;
  return r[0]+"-"+(r[1]<10?"0":"")+r[1]+"-"+(r[2]<10?"0":"")+r[2];
}
function teloRadky(text){
  var t = text.replace(/^\ufeff/,"").trim(), odd = [";","\t",","].filter(function(o){ return t.split(/\r?\n/)[0].indexOf(o)>=0; })[0];
  if(!odd) return [];
  var out = [], r = [""], uv = false;
  for(var i=0;i<t.length;i++){
    var c = t[i];
    if(c==='"'){ if(uv && t[i+1]==='"'){ r[r.length-1]+='"'; i++; } else uv = !uv; }
    else if(c===odd && !uv) r.push("");
    else if((c==="\n"||c==="\r") && !uv){ if(c==="\r"&&t[i+1]==="\n") i++; out.push(r); r = [""]; }
    else r[r.length-1]+=c;
  }
  out.push(r); return out;
}
/* text (CSV nebo JSON) → {dny:{datum:{pole:číslo}}, nezname:[], chyby:[]}; nic se nezahazuje potichu */
function teloCti(text){
  var v = {dny:{}, nezname:[], chyby:[]}, zaznamy = [];
  var t = String(text||"").trim();
  if(/^[\[{]/.test(t)){
    var j; try{ j = JSON.parse(t); }catch(e){ v.chyby.push("Neplatný JSON"); return v; }
    if(j && !Array.isArray(j) && j.dny) zaznamy = Object.keys(j.dny).map(function(d){ return Object.assign({datum:d},j.dny[d]); });
    else zaznamy = Array.isArray(j)?j:[j];
  }else{
    var r = teloRadky(t), hl = r.shift()||[];
    zaznamy = r.filter(function(x){ return x.join("").trim(); }).map(function(x){ var o = {}; hl.forEach(function(h,i){ o[h] = x[i]; }); return o; });
  }
  zaznamy.forEach(function(o,i){
    if(!o || typeof o!=="object") return;
    var kd = Object.keys(o).filter(function(k){ return ["datum","date","calendardate","den","day","time","cas","measuretime","timestamp"].indexOf(teloKlic(k))>=0 && teloDatum(o[k]); })[0];
    if(!kd){ v.chyby.push("Záznam "+(i+1)+": chybí čitelné datum"); return; }
    var d = teloDatum(o[kd]);
    Object.keys(o).forEach(function(k){
      if(k===kd || o[k]===null || o[k]==="" || o[k]===undefined) return;
      var p = teloPole(k);
      if(!p){ if(v.nezname.indexOf(k)<0) v.nezname.push(k); return; }
      var x = teloCislo(o[k]);
      if(x===null){ if(!/^-+$/.test(String(o[k]).trim())) v.chyby.push(d+": "+p.n+" „"+o[k]+"“ není číslo"); return; }
      if(/lbs?\b/i.test(k+" "+o[k]) && p.j==="kg") x *= 0.45359237;
      if(teloKlic(k)==="sleepingseconds") x /= 3600;
      if(p.id==="stres" && x<0) return;                         /* Garmin: záporné = neměřeno */
      if(x<p.min || x>p.max){ v.chyby.push(d+": "+p.n+" "+x+" je mimo rozsah "+p.min+"–"+p.max); return; }
      (v.dny[d] = v.dny[d]||{})[p.id] = Math.round(x*100)/100;
    });
  });
  return v;
}
/* zápis do stavu; ruční hodnota má přednost před staženou. zdroj "" = podle pole */
function teloUloz(telo, dny, zdroj){
  var n = {nove:0, zmenene:0, rucni:0};
  Object.keys(dny).forEach(function(d){
    Object.keys(dny[d]).forEach(function(id){
      var p = TELO_POLE.filter(function(q){ return q.id===id; })[0]; if(!p) return;
      var den = telo[d] = telo[d]||{}, byl = den[id], z = zdroj||p.zdroj;
      if(byl && byl.z==="rucne" && z!=="rucne"){ n.rucni++; return; }
      if(!byl) n.nove++; else if(byl.v!==dny[d][id]) n.zmenene++;
      den[id] = {v:dny[d][id], z:z};
    });
  });
  return n;
}
/* uložený nebo importovaný stav: jen platná data a čísla v rozsahu */
function teloOver(t){
  var out = {};
  if(t && typeof t==="object") Object.keys(t).forEach(function(d){
    if(teloDatum(d)!==d) return;
    TELO_POLE.forEach(function(p){
      var x = t[d] && t[d][p.id];
      if(x && typeof x.v==="number" && x.v>=p.min && x.v<=p.max) (out[d] = out[d]||{})[p.id] = {v:x.v, z:TELO_ZDROJE[x.z]?x.z:"soubor"};
    });
  });
  return out;
}
function teloRada(telo, id){
  return Object.keys(telo).filter(function(d){ return telo[d][id]; }).sort().map(function(d){ return {d:d, v:telo[d][id].v, z:telo[d][id].z}; });
}
/* tělesný tuk pro postavu: medián měření za 7 dní končících posledním měřením – jedno výkyvové vážení postavu nepřepne.
   Bez měření null (nic se neodhaduje). */
function teloTuk(telo){
  var r = teloRada(telo,"tuk"); if(!r.length) return null;
  var d = r[r.length-1].d, den = function(x){ return Date.UTC(+x.slice(0,4),+x.slice(5,7)-1,+x.slice(8))/864e5; };
  var v = r.filter(function(x){ return den(d)-den(x.d)<7; }).map(function(x){ return x.v; }).sort(function(a,b){ return a-b; }), n = v.length;
  return {v:n%2 ? v[(n-1)/2] : (v[n/2-1]+v[n/2])/2, d:d, n:n};
}
/* věta pod postavou */
function teloPostavaPopis(tuk, uroven){
  if(!tuk) return "Neurony i tělo: level "+uroven+" · tělo se přepne na skutečnost po prvním měření tuku";
  var f = Postava.figuraTuk(tuk.v), c = function(x){ return x.toFixed(1).replace(".",","); }, h = Postava.TUK_HRANICE;
  return "Neurony: level "+uroven+" · Tělo: tuk "+c(tuk.v)+" % (měřeno "+teloDatumCz(tuk.d)+"), postava "+(f+1)+" z 5"+
    (f<4 ? ", další pod "+h[f]+" %" : "");
}

/* ===== stránka ===== */
var teloVyber = "vaha", teloDen = null;
function teloFmt(p,v){ return v.toFixed(p.des).replace(".",",").replace(/\B(?=(\d{3})+(?!\d))/g," ")+(p.j?" "+p.j:""); }
function teloDatumCz(d){ return +d.slice(8)+". "+(+d.slice(5,7))+". "+d.slice(0,4); }
function renderTelo(){
  var T = state.telo;
  document.getElementById("teloKarty").innerHTML = TELO_POLE.map(function(p){
    var r = teloRada(T,p.id), a = r[r.length-1], b = r[r.length-2], z = a&&b ? a.v-b.v : 0;
    return '<button class="tk'+(p.id===teloVyber?" on":"")+'" data-id="'+p.id+'" aria-pressed="'+(p.id===teloVyber)+'"><span>'+p.n+'</span><b>'+(a?teloFmt(p,a.v):"–")+'</b>'+
      '<small>'+(a?(b?(z>0?"+":z<0?"−":"±")+teloFmt({des:p.des,j:""},Math.abs(z))+" · ":"")+(+a.d.slice(8))+". "+(+a.d.slice(5,7))+".":"zatím nic")+'</small></button>';
  }).join("");
  var p = TELO_POLE.filter(function(q){ return q.id===teloVyber; })[0], od = shiftDate(todayISO(),-89);
  var r = teloRada(T,p.id).filter(function(x){ return x.d>=od; }), g = document.getElementById("teloGraf");
  document.getElementById("teloGrafN").textContent = p.n+" · posledních 90 dní";
  if(!r.length) g.innerHTML = '<div class="note">Zatím bez měření. Zapiš první hodnotu, nebo nahraj soubor.</div>';
  else{
    var W = 320, H = 120, vs = r.map(function(x){ return x.v; }), lo = Math.min.apply(null,vs), hi = Math.max.apply(null,vs);
    if(lo===hi){ lo -= 1; hi += 1; }
    var X = function(d){ return 6+(W-12)*Math.round((fromISO(d)-fromISO(od))/864e5)/89; }, Y = function(v){ return 8+(H-16)*(hi-v)/(hi-lo); };
    g.innerHTML = '<div class="tg-m"><span>nejvíc '+teloFmt(p,Math.max.apply(null,vs))+'</span><span>nejméně '+teloFmt(p,Math.min.apply(null,vs))+'</span></div>'+
      '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+p.n+', '+r.length+' měření">'+
      '<polyline points="'+r.map(function(x){ return X(x.d).toFixed(1)+","+Y(x.v).toFixed(1); }).join(" ")+'" fill="none" stroke="var(--edge)" stroke-width="2" stroke-linejoin="round"/>'+
      r.map(function(x){ return '<circle cx="'+X(x.d).toFixed(1)+'" cy="'+Y(x.v).toFixed(1)+'" r="3" fill="var(--gold)"><title>'+teloDatumCz(x.d)+": "+teloFmt(p,x.v)+" ("+(TELO_ZDROJE[x.z]||"")+')</title></circle>'; }).join("")+
      '</svg><div class="tg-d"><span>'+teloDatumCz(od)+'</span><span>dnes</span></div>';
  }
  document.getElementById("teloDatum").value = teloDen||todayISO();
  teloFormular();
  document.getElementById("teloZdroje").innerHTML = ["garmin","eta"].map(function(z){
    var dny = Object.keys(T).filter(function(d){ return Object.keys(T[d]).some(function(k){ return T[d][k].z===z; }); }).sort();
    return '<div class="streakRow"><span>'+TELO_ZDROJE[z]+'</span><b>'+(dny.length?"poslední data "+teloDatumCz(dny[dny.length-1]):"zatím nepropojeno")+'</b></div>';
  }).join("");
}
function teloFormular(){
  var den = state.telo[document.getElementById("teloDatum").value]||{};
  document.getElementById("teloPole").innerHTML = TELO_POLE.map(function(p){
    return '<label>'+p.n+(p.j?" ("+p.j+")":"")+'<input type="text" inputmode="decimal" data-id="'+p.id+'" value="'+(den[p.id]?String(den[p.id].v).replace(".",","):"")+'"></label>';
  }).join("");
}
function teloZapisRucne(){
  var d = document.getElementById("teloDatum").value, chyba = "", dny = {}, smaz = [], den = state.telo[d]||{};
  if(!d){ toast("Vyber datum"); return; }
  dny[d] = {};
  document.querySelectorAll("#teloPole input").forEach(function(i){
    var p = TELO_POLE.filter(function(q){ return q.id===i.dataset.id; })[0], t = i.value.trim(), x = teloCislo(t);
    if(!t){ if(den[p.id]) smaz.push(p.id); return; }
    if(x===null || x<p.min || x>p.max){ chyba = chyba||p.n+": zadej "+p.min+" až "+p.max; return; }
    if(!den[p.id] || den[p.id].v!==x) dny[d][p.id] = x;       /* nezměněná stažená hodnota zůstává stažená */
  });
  if(chyba){ toast(chyba); return; }
  smaz.forEach(function(id){ delete den[id]; });
  teloUloz(state.telo,dny,"rucne");
  if(state.telo[d] && !Object.keys(state.telo[d]).length) delete state.telo[d];
  save(); renderTelo(); toast("Zapsáno");
}
function teloNacti(text){
  var v = teloCti(text), n = teloUloz(state.telo,v.dny,document.getElementById("teloZdroj").value), c = document.getElementById("teloVysl");
  save(); renderTelo();
  c.textContent = "Nových hodnot: "+n.nove+", změněných: "+n.zmenene+(n.rucni?", ponechaných ručních: "+n.rucni:"")+"."+
    (v.nezname.length?" Nerozpoznané sloupce: "+v.nezname.join(", ")+".":"")+
    (v.chyby.length?" Přeskočeno "+v.chyby.length+": "+v.chyby.slice(0,4).join("; ")+(v.chyby.length>4?" …":"")+".":"");
  return n;
}
function initTelo(){
  document.getElementById("teloKarty").addEventListener("click",function(e){ var b = e.target.closest("[data-id]"); if(b){ teloVyber = b.dataset.id; renderTelo(); } });
  document.getElementById("teloDatum").addEventListener("change",function(){ teloDen = this.value; teloFormular(); });
  document.getElementById("teloZapis").addEventListener("click",teloZapisRucne);
  document.getElementById("teloSoubor").addEventListener("change",function(){
    var i = this, f = i.files[0]; if(!f) return;
    f.text().then(teloNacti).then(function(){ i.value = ""; });
  });
  document.getElementById("teloVlozit").addEventListener("click",function(){ var a = document.getElementById("teloText"); if(!a.value.trim()){ toast("Nejdřív vlož data"); return; } teloNacti(a.value); a.value = ""; });
}
if(typeof module!=="undefined") module.exports = {teloCti:teloCti, teloUloz:teloUloz, teloDatum:teloDatum, teloRada:teloRada, teloTuk:teloTuk};

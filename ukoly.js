/* ÚKOLY. Zdroj: state.ukoly = [{id, t:text, d:"RRRR-MM-DD"|null termín, h:"RRRR-MM-DD"|null den splnění}]. */
/* uložený nebo importovaný stav: jen úplné úkoly */
function ukolyOver(u){
  var den = function(x){ return /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null; };
  return (Array.isArray(u)?u:[]).filter(function(x){ return x && typeof x.t==="string" && x.t.trim(); })
    .map(function(x){ return {id:String(x.id), t:x.t.trim().slice(0,300), d:den(x.d), h:den(x.h)}; });
}
/* pořadí: nesplněné podle termínu (bez termínu nakonec), pak splněné dnes; starší splněné zvlášť */
function ukolyPoradi(u, dnes){
  var ne = u.filter(function(x){ return !x.h; }), po = ne.map(function(x,i){ return [x,i]; });
  po.sort(function(a,b){ return (a[0].d||"9")<(b[0].d||"9")?-1:(a[0].d||"9")>(b[0].d||"9")?1:a[1]-b[1]; });
  return {ceka:po.map(function(p){ return p[0]; }), dnes:u.filter(function(x){ return x.h===dnes; }), starsi:u.filter(function(x){ return x.h && x.h!==dnes; })
    .sort(function(a,b){ return a.h<b.h?1:-1; })};
}
var ukolUprava = null, ukolyStarsi = false;
function ukolTermin(d){
  var dnes = todayISO(), x = fromISO(d), dat = x.getDate()+". "+(x.getMonth()+1)+"."+(d.slice(0,4)===dnes.slice(0,4)?"":" "+d.slice(0,4));
  return d<dnes ? '<small class="po">po termínu '+dat+'</small>' : '<small>'+(d===dnes?"dnes":d===shiftDate(dnes,1)?"zítra":"do "+dat)+'</small>';
}
function renderUkoly(){
  var p = ukolyPoradi(state.ukoly,todayISO()), radek = function(u){
    return '<div class="r uk'+(u.h?" hot":"")+'"><input type="checkbox" id="u'+esc(u.id)+'" data-id="'+esc(u.id)+'"'+(u.h?" checked":"")+' aria-label="'+esc(u.t)+'">'+
      '<button class="ut" data-uprav="'+esc(u.id)+'">'+esc(u.t)+(u.d&&!u.h?ukolTermin(u.d):"")+'</button><button class="x" data-smaz="'+esc(u.id)+'" aria-label="Smazat úkol '+esc(u.t)+'">×</button></div>'; };
  document.getElementById("ukPocet").textContent = p.ceka.length ? "čeká "+p.ceka.length : state.ukoly.length ? "vše hotovo" : "";
  document.getElementById("ukSeznam").innerHTML = p.ceka.concat(p.dnes).map(radek).join("")+
    (p.starsi.length?'<button class="odk" id="ukStarsi">'+(ukolyStarsi?"Skrýt starší hotové":"Starší hotové ("+p.starsi.length+")")+'</button>':"")+
    (ukolyStarsi?p.starsi.slice(0,50).map(radek).join(""):"");
  document.getElementById("ukPridat").textContent = ukolUprava?"Uložit":"Přidat";
}
function initUkoly(){
  var t = document.getElementById("ukText"), d = document.getElementById("ukDatum");
  document.getElementById("ukForm").addEventListener("submit",function(e){
    e.preventDefault(); if(!t.value.trim()){ toast("Napiš, co chceš udělat"); return; }
    var u = state.ukoly.filter(function(x){ return x.id===ukolUprava; })[0];
    if(!u){ u = {id:noveId("u"), h:null}; state.ukoly.push(u); }
    u.t = t.value.trim().slice(0,300); u.d = d.value||null; ukolUprava = null; t.value = d.value = ""; save(); renderUkoly();
  });
  document.getElementById("ukSeznam").addEventListener("click",function(e){
    var b = e.target.closest("[data-uprav]"), s = e.target.closest("[data-smaz]"), u;
    if(e.target.id==="ukStarsi"){ ukolyStarsi = !ukolyStarsi; renderUkoly(); return; }
    if(b && (u = state.ukoly.filter(function(x){ return x.id===b.dataset.uprav; })[0])){ ukolUprava = u.id; t.value = u.t; d.value = u.d||""; renderUkoly(); t.focus(); }
    if(s && confirm("Smazat tento úkol?")){ state.ukoly = state.ukoly.filter(function(x){ return x.id!==s.dataset.smaz; });
      if(ukolUprava===s.dataset.smaz){ ukolUprava = null; t.value = d.value = ""; } save(); renderUkoly(); }
  });
  document.getElementById("ukSeznam").addEventListener("change",function(e){
    var id = e.target.dataset.id; state.ukoly.forEach(function(x){ if(x.id===id) x.h = e.target.checked?todayISO():null; });
    save(); renderUkoly(); var n = document.getElementById("u"+id); if(n) n.focus();
  });
}
if(typeof module!=="undefined") module.exports = {ukolyOver:ukolyOver, ukolyPoradi:ukolyPoradi};

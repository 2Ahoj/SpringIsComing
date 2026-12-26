/* FINANCE – hodiny, výdaje po měsících a ostatní položky. Zdroj: state.finance = [{id, d:"RRRR-MM-DD", kc:kladné číslo, typ:"vydaj"|"prijem", kat, pozn}].
   Měsíční souhrn výdaje = jedna položka s id "m-RRRR-MM-kategorie". Platby faktur se přičítají jako příjem v den, kdy přišly (finVse), do state.finance se neopisují. */
var FIN_KAT = {
  vydaj:["Bydlení","Jídlo","Doprava","Děti a rodina","Zdraví","Zábava","Oblečení","Úspory a investice","Podnikání","Odvody a daň z podnikání","Ostatní"],
  prijem:["Mzda","Bonus","Příjem z podnikání","Ostatní příjem"]
};
var finMesic = null, finTyp = "prijem";
/* uložený nebo importovaný stav: jen úplné položky */
function finOver(f){
  return (Array.isArray(f)?f:[]).filter(function(p){
    return p && /^\d{4}-\d{2}-\d{2}$/.test(p.d) && typeof p.kc==="number" && p.kc>0 && isFinite(p.kc) && (p.typ==="vydaj"||p.typ==="prijem");
  }).map(function(p){ return {id:String(p.id), d:p.d, kc:p.kc, typ:p.typ, kat:String(p.kat||"Ostatní"), pozn:String(p.pozn||"")}; });
}
function finVse(){
  var v = state.finance.slice();
  fakPlati().forEach(function(f){ f.platby.forEach(function(p){ v.push({id:"", d:p.d, kc:p.kc, typ:"prijem", kat:"Faktura "+f.c, pozn:f.od.nazev}); }); });
  return v;
}
function finSouhrn(polozky, ym){
  var s = {prijem:0, vydaj:0, kat:{}, seznam:[]};
  polozky.forEach(function(p){
    if(p.d.slice(0,7)!==ym) return;
    s[p.typ] += p.kc; s.seznam.push(p);
    if(p.typ==="vydaj") s.kat[p.kat] = (s.kat[p.kat]||0)+p.kc;
  });
  s.seznam.sort(function(a,b){ return a.d<b.d?1:a.d>b.d?-1:0; });
  return s;
}
function finMesId(ym, kat){ return "m-"+ym+"-"+kat; }
function finMesKc(ym, kat){ var id = finMesId(ym,kat), p = state.finance.filter(function(x){ return x.id===id; })[0]; return p?p.kc:0; }
function finMesZapis(ym, kat, kc){
  var id = finMesId(ym,kat); state.finance = state.finance.filter(function(x){ return x.id!==id; });
  if(kc>0) state.finance.push({id:id, d:ym+"-01", kc:Math.round(kc*100)/100, typ:"vydaj", kat:kat, pozn:""});
}
function finPosun(ym, k){ var d = new Date(+ym.slice(0,4), +ym.slice(5,7)-1+k, 1); return d.getFullYear()+"-"+p2(d.getMonth()+1); }
function finKc(n){ return (n<0?"−":"")+fmtKc(Math.abs(n)); }
function finSouhrnUkaz(){
  var s = finSouhrn(finVse(),finMesic), w = monthWork(finMesic), B = function(n,v,c){ return '<div'+(c?' class="'+c+'"':"")+'><span>'+n+'</span><b>'+v+'</b></div>'; };
  document.getElementById("finSouhrn").innerHTML = B("Odpracováno",String(Math.round(w.hours*100)/100).replace(".",",")+" h")+B("Vyděláno prací",fmtKc(w.money))+B("Přijaté peníze",fmtKc(s.prijem))+B("Výdaje",fmtKc(s.vydaj))+B("Zbývá z přijatých peněz",finKc(s.prijem-s.vydaj),"bil");
  FIN_KAT.vydaj.forEach(function(k,i){ var j = (s.kat[k]||0)-finMesKc(finMesic,k); document.querySelector('#finMes [data-j="'+i+'"]').textContent = j>.004?"a jednotlivě "+fmtKc(j):""; });
  document.getElementById("finSeznam").innerHTML = s.seznam.map(function(p){
    var m = p.id.indexOf("m-")===0;
    return '<div class="fr"><span>'+(m?"měsíc":(+p.d.slice(8))+'. '+(+p.d.slice(5,7))+'.')+'</span><span>'+esc(p.kat)+(p.pozn?'<small>'+esc(p.pozn)+'</small>':"")+'</span>'+
      '<b class="'+p.typ+'">'+(p.typ==="prijem"?"+":"−")+fmtKc(p.kc)+'</b>'+(p.id?'<button data-id="'+esc(p.id)+'" aria-label="Smazat položku">×</button>':"<i></i>")+'</div>';
  }).join("")||'<div class="note">Zatím žádné položky.</div>';
}
function renderFinance(){
  finMesic = finMesic||todayISO().slice(0,7);
  document.getElementById("finLbl").textContent = MONTHS_NOM[+finMesic.slice(5,7)-1]+" "+finMesic.slice(0,4);
  document.getElementById("finMes").innerHTML = FIN_KAT.vydaj.map(function(k,i){ var v = finMesKc(finMesic,k); return '<label>'+k+'<input type="text" inputmode="decimal" data-k="'+i+'" value="'+(v?String(v).replace(".",","):"")+'" placeholder="0"><small data-j="'+i+'"></small></label>'; }).join("");
  finSouhrnUkaz(); finHodiny(); renderVyplata(finMesic); renderFaktury(finMesic); renderFirmy(finMesic.slice(0,4)); renderUcto(finMesic.slice(0,4)); renderWorkChart(); renderWorkMonthDetail();
}
/* rychlý zápis hodin: tentýž záznam jako na stránce Návyky (records[den]._work) */
function finHodiny(){
  var s = document.getElementById("hodProj"), v = s.value||(state.projects.length&&finPosledni()), A = activeProjects(), D = document.getElementById("hodDen");
  s.innerHTML = A.map(function(p){ return '<option value="'+esc(p.id)+'">'+esc(p.name+(p.firma?" · "+p.firma:""))+'</option>'; }).join("")||'<option value="">Nejdřív přidej zakázku</option>';
  if(A.some(function(p){ return p.id===v; })) s.value = v;
  if(!D.value || D.value.slice(0,7)!==finMesic) D.value = finMesic===todayISO().slice(0,7)?todayISO():finMesic+"-01";
}
function finPosledni(){ var d = Object.keys(state.records).filter(function(x){ return state.records[x]._work; }).sort().pop(), w = d&&state.records[d]._work; return w?w[w.length-1].pid:""; }
function finTypNastav(t){
  finTyp = t;
  document.querySelectorAll("#finTyp button").forEach(function(b){ b.classList.toggle("on",b.dataset.t===t); b.setAttribute("aria-pressed",b.dataset.t===t); });
  document.getElementById("finKategorie").innerHTML = FIN_KAT[t].map(function(k){ return "<option>"+k+"</option>"; }).join("");
}
function initFinance(){
  finTypNastav("prijem"); document.getElementById("finDatum").value = todayISO();
  document.getElementById("finTyp").addEventListener("click",function(e){ if(e.target.dataset.t) finTypNastav(e.target.dataset.t); });
  document.getElementById("finPred").addEventListener("click",function(){ finMesic = finPosun(finMesic,-1); renderFinance(); });
  document.getElementById("finDalsi").addEventListener("click",function(){ finMesic = finPosun(finMesic,1); renderFinance(); });
  document.getElementById("hodZapis").addEventListener("click",function(){
    var h = cisloZ(document.getElementById("hodKolik").value), d = document.getElementById("hodDen").value, p = projById(document.getElementById("hodProj").value);
    if(!p){ toast("Nejdřív přidej zakázku"); return; }
    if(!(h>0) || !isFinite(h)){ toast("Zadej počet hodin"); return; }
    if(!d){ toast("Vyber den"); return; }
    var r = state.records[d] = state.records[d]||{}; (r._work = r._work||[]).push({pid:p.id, h:h}); save();
    document.getElementById("hodKolik").value = ""; finMesic = d.slice(0,7); renderFinance(); toast(p.name+": zapsáno "+String(h).replace(".",",")+" h");
  });
  document.getElementById("finNast").addEventListener("click",function(){ otevri("nastaveni"); var z = document.getElementById("zamKarta"); z.open = true; document.getElementById("dodKarta").open = true; z.scrollIntoView(); });
  document.getElementById("hodZakazky").addEventListener("click",function(){ document.getElementById("openProj").click(); });
  document.getElementById("finMes").addEventListener("change",function(e){
    var k = FIN_KAT.vydaj[+e.target.dataset.k], t = e.target.value.trim(), kc = t?cisloZ(t):0;
    if(!(kc>=0) || !isFinite(kc)){ toast("Zadej částku číslem"); e.target.value = finMesKc(finMesic,k)||""; return; }
    finMesZapis(finMesic,k,kc); save(); finSouhrnUkaz(); renderUcto(finMesic.slice(0,4));
  });
  document.getElementById("finMinule").addEventListener("click",function(){
    var m = finPosun(finMesic,-1), n = 0;
    FIN_KAT.vydaj.forEach(function(k){ var v = finMesKc(m,k); if(v && !finMesKc(finMesic,k)){ finMesZapis(finMesic,k,v); n++; } });
    if(n){ save(); renderFinance(); } toast(n?"Převzaté částky: "+n:"V minulém měsíci není co převzít");
  });
  document.getElementById("finPridat").addEventListener("click",function(){
    var c = document.getElementById("finCastka"), pz = document.getElementById("finPozn"), d = document.getElementById("finDatum").value, kc = cisloZ(c.value);
    if(!(kc>0) || !isFinite(kc)){ toast("Zadej částku větší než 0"); return; }
    if(!d){ toast("Vyber datum"); return; }
    state.finance.push({id:noveId("f"), d:d, kc:Math.round(kc*100)/100, typ:finTyp, kat:document.getElementById("finKategorie").value, pozn:pz.value.trim()});
    save(); c.value = ""; pz.value = ""; finMesic = d.slice(0,7); renderFinance(); toast("Zapsáno");
  });
  document.getElementById("finSeznam").addEventListener("click",function(e){
    var id = e.target.dataset.id; if(!id || !confirm("Smazat tuto položku?")) return;
    state.finance = state.finance.filter(function(p){ return p.id!==id; }); save(); renderFinance();
  });
}
if(typeof module!=="undefined") module.exports = {finSouhrn:finSouhrn};

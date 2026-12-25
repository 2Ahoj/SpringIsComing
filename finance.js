/* FINANCE – příjmy a výdaje. Zdroj: state.finance = [{id, d:"RRRR-MM-DD", kc:kladné číslo, typ:"vydaj"|"prijem", kat, pozn}].
   Peníze z odpracovaných hodin (monthWork) se ukazují zvlášť a do bilance se NEpočítají – výplata se zapisuje jako příjem. */
var FIN_KAT = {
  vydaj:["Bydlení","Jídlo","Doprava","Zdraví","Děti a rodina","Zábava","Oblečení","Úspory a investice","Ostatní"],
  prijem:["Výplata a fakturace","Ostatní příjem"]
};
var finMesic = null, finTyp = "vydaj";
/* uložený nebo importovaný stav: jen úplné položky */
function finOver(f){
  return (Array.isArray(f)?f:[]).filter(function(p){
    return p && /^\d{4}-\d{2}-\d{2}$/.test(p.d) && typeof p.kc==="number" && p.kc>0 && isFinite(p.kc) && (p.typ==="vydaj"||p.typ==="prijem");
  }).map(function(p){ return {id:String(p.id), d:p.d, kc:p.kc, typ:p.typ, kat:String(p.kat||"Ostatní"), pozn:String(p.pozn||"")}; });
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
function finPosun(ym, k){ var d = new Date(+ym.slice(0,4), +ym.slice(5,7)-1+k, 1); return d.getFullYear()+"-"+p2(d.getMonth()+1); }
function finKc(n){ return (n<0?"−":"")+fmtKc(Math.abs(n)); }
function renderFinance(){
  finMesic = finMesic||todayISO().slice(0,7);
  var s = finSouhrn(state.finance,finMesic), w = monthWork(finMesic);
  document.getElementById("finLbl").textContent = MONTHS_NOM[+finMesic.slice(5,7)-1]+" "+finMesic.slice(0,4);
  document.getElementById("finSouhrn").innerHTML =
    '<div><span>Příjmy</span><b>'+fmtKc(s.prijem)+'</b></div><div><span>Výdaje</span><b>'+fmtKc(s.vydaj)+'</b></div>'+
    '<div class="bil"><span>Zbývá</span><b>'+finKc(s.prijem-s.vydaj)+'</b></div>';
  document.getElementById("finPrace").textContent = "Z práce podle zapsaných hodin a dokončených zakázek: "+fmtKc(w.money)+". Do bilance se nepočítá, výplatu zapiš jako příjem.";
  var k = Object.keys(s.kat).sort(function(a,b){ return s.kat[b]-s.kat[a]; });
  document.getElementById("finKat").innerHTML = k.map(function(x){
    return '<div class="fk"><span>'+esc(x)+'</span><b>'+fmtKc(s.kat[x])+' · '+Math.round(s.kat[x]/s.vydaj*100)+' %</b><i><i style="width:'+(s.kat[x]/s.vydaj*100)+'%"></i></i></div>';
  }).join("")||'<div class="note">V tomto měsíci zatím žádné výdaje.</div>';
  document.getElementById("finSeznam").innerHTML = s.seznam.map(function(p){
    return '<div class="fr"><span>'+(+p.d.slice(8))+'. '+(+p.d.slice(5,7))+'.</span><span>'+esc(p.kat)+(p.pozn?'<small>'+esc(p.pozn)+'</small>':"")+'</span>'+
      '<b class="'+p.typ+'">'+(p.typ==="prijem"?"+":"−")+fmtKc(p.kc)+'</b><button data-id="'+esc(p.id)+'" aria-label="Smazat položku">×</button></div>';
  }).join("")||'<div class="note">Zatím žádné položky.</div>';
  renderWorkChart(); renderWorkMonthDetail();
}
function finTypNastav(t){
  finTyp = t;
  document.querySelectorAll("#finTyp button").forEach(function(b){ b.classList.toggle("on",b.dataset.t===t); b.setAttribute("aria-pressed",b.dataset.t===t); });
  document.getElementById("finKategorie").innerHTML = FIN_KAT[t].map(function(k){ return "<option>"+k+"</option>"; }).join("");
}
function initFinance(){
  finTypNastav("vydaj"); document.getElementById("finDatum").value = todayISO();
  document.getElementById("finTyp").addEventListener("click",function(e){ if(e.target.dataset.t) finTypNastav(e.target.dataset.t); });
  document.getElementById("finPred").addEventListener("click",function(){ finMesic = finPosun(finMesic,-1); renderFinance(); });
  document.getElementById("finDalsi").addEventListener("click",function(){ finMesic = finPosun(finMesic,1); renderFinance(); });
  document.getElementById("finPridat").addEventListener("click",function(){
    var c = document.getElementById("finCastka"), pz = document.getElementById("finPozn"), d = document.getElementById("finDatum").value;
    var kc = +c.value.replace(/[\s\u00a0]/g,"").replace(",",".");
    if(!(kc>0) || !isFinite(kc)){ toast("Zadej částku větší než 0"); return; }
    if(!d){ toast("Vyber datum"); return; }
    state.finance.push({id:"f"+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36), d:d, kc:Math.round(kc*100)/100, typ:finTyp,
      kat:document.getElementById("finKategorie").value, pozn:pz.value.trim()});
    save(); c.value = ""; pz.value = ""; finMesic = d.slice(0,7); renderFinance(); toast("Zapsáno");
  });
  document.getElementById("finSeznam").addEventListener("click",function(e){
    var id = e.target.dataset.id; if(!id || !confirm("Smazat tuto položku?")) return;
    state.finance = state.finance.filter(function(p){ return p.id!==id; }); save(); renderFinance();
  });
}
if(typeof module!=="undefined") module.exports = {finSouhrn:finSouhrn};

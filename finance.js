/* FINANCE – graf roku, souhrn měsíce a výdaje jednou částkou za měsíc. Zdroj: state.finance = [{id, d:"RRRR-MM-DD", kc:kladné číslo, typ:"vydaj"|"prijem", kat, pozn}].
   Výdaje měsíce = položka "m-RRRR-MM-Celkem" + starší položky, které v zařízení jsou. Platby faktur a výplata podle Nastavení se jen přičítají (finVse), do state.finance se neopisují.
   Hodiny a výdaje se zapisují na stránce Zápis. */
var finMesic = null;
/* uložený nebo importovaný stav: jen úplné položky */
function finOver(f){
  return (Array.isArray(f)?f:[]).filter(function(p){
    return p && /^\d{4}-\d{2}-\d{2}$/.test(p.d) && typeof p.kc==="number" && p.kc>0 && isFinite(p.kc) && (p.typ==="vydaj"||p.typ==="prijem");
  }).map(function(p){ return {id:String(p.id), d:p.d, kc:p.kc, typ:p.typ, kat:String(p.kat||"Ostatní"), pozn:String(p.pozn||"")}; });
}
function finVse(){
  var v = state.finance.concat(vyplataSama());
  fakPlati().forEach(function(f){ f.platby.forEach(function(p){ v.push({id:"", d:p.d, kc:p.kc, typ:"prijem", kat:"Faktura "+f.c, pozn:f.od.nazev}); }); });
  return v;
}
function finSouhrn(polozky, ym){
  var s = {prijem:0, vydaj:0, vyplata:0};
  polozky.forEach(function(p){ if(p.d.slice(0,7)!==ym) return; s[p.typ] += p.kc; if(p.typ==="prijem" && (p.kat==="Mzda"||p.kat==="Bonus")) s.vyplata += p.kc; });
  return s;
}
function finPosun(ym, k){ var d = new Date(+ym.slice(0,4), +ym.slice(5,7)-1+k, 1); return d.getFullYear()+"-"+p2(d.getMonth()+1); }
function finKc(n){ return (n<0?"−":"")+fmtKc(Math.abs(n)); }
function finJm(ym){ return MONTHS_NOM[+ym.slice(5,7)-1]+" "+ym.slice(0,4); }

/* ---- výdaje měsíce jednou částkou ---- */
function finVydaj(ym){ return fHal(finSouhrn(state.finance,ym).vydaj); }
/* starší souhrn kategorie nahradí nová částka; jednotlivé doklady a podnikání zůstávají, protože z nich počítá účetnictví */
function finDrzi(p, ym){ return p.typ==="vydaj" && p.d.slice(0,7)===ym && (p.id.indexOf("m-"+ym+"-")!==0 || p.kat===UC_VYDAJ || p.kat===UC_ODVODY); }
function finVydajZapis(ym, celkem){
  var drzi = fHal(state.finance.filter(function(p){ return finDrzi(p,ym); }).reduce(function(s,p){ return s+p.kc; },0)), kc = fHal(celkem-drzi); if(kc<0) return drzi;
  state.finance = state.finance.filter(function(p){ return p.id.indexOf("m-"+ym+"-")!==0 || finDrzi(p,ym); });
  if(kc) state.finance.push({id:"m-"+ym+"-Celkem", d:ym+"-01", kc:kc, typ:"vydaj", kat:"Celkem", pozn:""});
  save(); return 0;
}
function zapisMesic(){ return zapisMode==="mesic" ? gridY+"-"+p2(gridM) : selDate.slice(0,7); }
function renderVydaje(){
  var ym = zapisMesic(), v = finVydaj(ym), m = finVydaj(finPosun(ym,-1)), i = document.getElementById("vydKc"), b = document.getElementById("vydMinule");
  document.getElementById("vydNadpis").textContent = "Výdaje za "+finJm(ym).toLowerCase();
  if(document.activeElement!==i) i.value = v?String(v).replace(".",","):"";
  b.hidden = !!v || !m; b.textContent = "Stejně jako minule: "+fmtKc(m);
}
function finVydajUloz(ym, kc){
  var d = finVydajZapis(ym,kc); if(d) toast("Za tento měsíc už jsou doklady za "+fmtKc(d)); else toast("Výdaje uložené");
  document.getElementById("vydKc").blur(); renderVydaje();
}

/* ---- stránka ---- */
function finRoky(){
  var r = {}, n = +todayISO().slice(0,4), q = function(d){ r[+d.slice(0,4)] = 1; }; r[n] = 1; q(finMesic);
  Object.keys(state.workHistory).forEach(function(y){ var v = state.workHistory[y]; if(v && (+v.kc>0 || +v.h>0)) q(y); });
  Object.keys(state.records).forEach(function(d){ if((state.records[d]._work||[]).length) q(d); });
  state.finance.forEach(function(p){ q(p.d); }); state.faktury.forEach(function(f){ q(f.vyst); }); if(state.zamestnani.ano && state.zamestnani.od) q(state.zamestnani.od);
  var k = Object.keys(r).map(Number).filter(function(x){ return x>1990 && x<=n+1; }); return {min:Math.min.apply(null,k), max:Math.max.apply(null,k)};
}
function finTis(n){ return n>=1e6 ? String(Math.round(n/1e5)/10).replace(".",",")+"M" : n>=1000 ? Math.round(n/1000)+"k" : n ? String(Math.round(n)) : ""; }
function renderFinGraf(){
  var rok = finMesic.slice(0,4), b = finRoky(), V = finVse(), M = [], s = {h:0, p:0, v:0, y:0}, max = 1;
  for(var i=1;i<=12;i++){ var ym = rok+"-"+p2(i), w = monthWork(ym), f = finSouhrn(V,ym), x = {ym:ym, h:Math.round(w.hours*10)/10, p:w.money, y:f.vyplata, v:f.vydaj}; M.push(x); s.h += w.hours; s.p += x.p; s.y += x.y; s.v += x.v; max = Math.max(max,x.p+x.y); }
  document.getElementById("wyLbl").textContent = rok; document.getElementById("wyPrev").disabled = +rok<=b.min; document.getElementById("wyNext").disabled = +rok>=b.max;
  document.getElementById("finGraf").innerHTML = M.map(function(x,i){ var t = x.p+x.y, je = x.ym===finMesic;
    return '<button data-ym="'+x.ym+'" class="'+(je?"on":"")+'" aria-pressed="'+je+'" aria-label="'+MONTHS_NOM[i]+": vyděláno "+fmtKc(t)+", "+String(x.h).replace(".",",")+' hodin"><b>'+finTis(t)+'</b><span class="sl">'+(x.y?'<i class="vy" style="height:'+(x.y/max*100).toFixed(1)+'%"></i>':"")+(x.p?'<i style="height:'+(x.p/max*100).toFixed(1)+'%"></i>':"")+'</span><small>'+(x.h?Math.round(x.h):"")+'</small><span>'+MN_SHORT[i]+'</span></button>'; }).join("");
  document.getElementById("finLeg").innerHTML = '<span><i></i>hodiny a zakázky</span>'+(s.y?'<span><i class="vy"></i>výplata</span>':"")+(s.h?'<span>číslo pod sloupcem: hodiny</span>':"");
  document.getElementById("finRok").innerHTML = '<div><span>Vyděláno '+rok+'</span><b>'+fmtKc(s.p+s.y)+'</b></div><div><span>Výdaje</span><b>'+fmtKc(s.v)+'</b></div><div><span>Hodiny</span><b>'+fmtH(s.h)+' h</b></div>';
}
function finSouhrnUkaz(){
  var s = finSouhrn(finVse(),finMesic), w = monthWork(finMesic), B = function(n,v,c){ return '<div'+(c?' class="'+c+'"':"")+'><span>'+n+'</span><b>'+v+'</b></div>'; };
  document.getElementById("finSouhrn").innerHTML = B("Odpracováno",fmtH(w.hours)+" h")+B("Vyděláno prací",fmtKc(w.money))+(s.vyplata?B("Výplata",fmtKc(s.vyplata)):"")+B("Přijaté peníze",fmtKc(s.prijem))+B("Výdaje",fmtKc(s.vydaj))+B("Zbývá z přijatých peněz",finKc(s.prijem-s.vydaj),"bil");
  var st = state.finance.filter(function(p){ return p.d.slice(0,7)===finMesic && !/^[mvb]-\d{4}-\d{2}/.test(p.id); }).sort(function(a,b){ return a.d<b.d?1:-1; }), k = document.getElementById("finStare"); k.hidden = !st.length;
  document.getElementById("finSeznam").innerHTML = st.map(function(p){ return '<div class="fr"><span>'+(+p.d.slice(8))+". "+(+p.d.slice(5,7))+'.</span><span>'+esc(p.kat)+(p.pozn?'<small>'+esc(p.pozn)+'</small>':"")+'</span><b class="'+p.typ+'">'+(p.typ==="prijem"?"+":"−")+fmtKc(p.kc)+'</b><button data-id="'+esc(p.id)+'" aria-label="Smazat položku">×</button></div>'; }).join("");
}
function renderFinance(){
  finMesic = finMesic||todayISO().slice(0,7);
  document.getElementById("finLbl").textContent = finJm(finMesic);
  renderFinGraf(); finSouhrnUkaz(); renderFaktury(finMesic); renderFirmy(finMesic.slice(0,4)); renderUcto(finMesic.slice(0,4)); renderWorkMonthDetail();
}
function initFinance(){
  var $ = function(i){ return document.getElementById(i); }, jdi = function(k){ finMesic = finPosun(finMesic,k); renderFinance(); };
  $("finPred").addEventListener("click",function(){ jdi(-1); }); $("finDalsi").addEventListener("click",function(){ jdi(1); });
  $("wyPrev").addEventListener("click",function(){ jdi(-12); }); $("wyNext").addEventListener("click",function(){ jdi(12); });
  $("finGraf").addEventListener("click",function(e){ var b = e.target.closest("[data-ym]"); if(!b) return; finMesic = b.dataset.ym; renderFinance(); document.querySelector('#finGraf [data-ym="'+finMesic+'"]').focus({preventScroll:true}); });
  $("finZapis").addEventListener("click",function(){ selDate = finMesic===todayISO().slice(0,7)?todayISO():finMesic+"-01"; otevri("zapis"); setZapisMode("mesic"); $("vydKarta").scrollIntoView({block:"end"}); });
  $("finNast").addEventListener("click",function(){ otevri("nastaveni"); var z = $("zamKarta"); z.open = true; $("dodKarta").open = true; z.scrollIntoView(); });
  $("vydKc").addEventListener("change",function(){ var t = this.value.trim(), kc = t?cisloZ(t):0; if(!(kc>=0) || !isFinite(kc)){ toast("Zadej částku číslem"); this.blur(); renderVydaje(); return; } finVydajUloz(zapisMesic(),kc); });
  $("vydMinule").addEventListener("click",function(){ var ym = zapisMesic(); finVydajUloz(ym,finVydaj(finPosun(ym,-1))); });
  $("finSeznam").addEventListener("click",function(e){ var id = e.target.dataset.id; if(!id || !confirm("Smazat tuto položku?")) return; state.finance = state.finance.filter(function(p){ return p.id!==id; }); save(); renderFinance(); });
}
if(typeof module!=="undefined") module.exports = {finSouhrn:finSouhrn};

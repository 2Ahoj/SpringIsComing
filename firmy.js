/* FIRMY – seznam odběratelů. Zdroj údajů je state.odberatele; firma zapsaná jen u zakázky se v seznamu ukáže taky, dokud se údaje nedoplní.
   Součty se počítají z faktur a hodin, nikam se neukládají. */
var firmaRozb = null;
function jeFirma(o, nazev, klic){ return nazev===o.nazev || (!!o.firma && nazev===o.firma) || (!!klic && (klic===o.firma || klic===o.nazev)); }
function firmaNajdi(jmeno){ return jmeno ? state.odberatele.filter(function(o){ return jeFirma(o,jmeno); })[0]||null : null; }
function firmyVse(){
  var v = state.odberatele.slice();
  state.projects.map(function(p){ return {nazev:p.firma.trim()}; }).concat(state.faktury.map(function(f){ return f.od; })).forEach(function(x){ if(x.nazev && !v.some(function(o){ return jeFirma(o,x.nazev,x.firma); })) v.push(odbOver({nazev:x.nazev, firma:x.firma||x.nazev, ico:x.ico, dic:x.dic, adresa:x.adresa})); });
  return v.sort(function(a,b){ return a.nazev.localeCompare(b.nazev,"cs"); });
}
function firmaSoucet(o, rok){
  var s = {h:0, f:0, z:0, zb:0, n:0}, P = {};
  state.projects.forEach(function(p){ if(jeFirma(o,p.firma.trim())) P[p.id] = 1; });
  Object.keys(state.records).forEach(function(d){ if(d.slice(0,4)===rok) (state.records[d]._work||[]).forEach(function(e){ if(P[e.pid]) s.h = fHal(s.h+e.h); }); });
  fakPlati().forEach(function(f){
    if(!jeFirma(o,f.od.nazev,f.od.firma)) return; s.zb = fHal(s.zb+fakZbyva(f));
    if(f.vyst.slice(0,4)===rok){ s.n++; s.f = fHal(s.f+fakSuma(f)); s.z = fHal(s.z+fakZaplaceno(f)); }
  });
  return s;
}
function firmyNabidka(){ document.getElementById("fakFirmy").innerHTML = firmyVse().map(function(x){ return '<option value="'+esc(x.nazev)+'">'; }).join(""); }
function firmaForm(o){
  var pole = function(k,n,c,t){ return '<label'+(c?' class="cela"':"")+'>'+n+(k==="adresa"?'<textarea data-o="adresa">'+esc(o.adresa)+'</textarea>':'<input type="text" data-o="'+k+'" value="'+esc(o[k])+'"'+(t||"")+'>')+'</label>'; };
  return '<div class="fad"><div class="pole">'+pole("nazev","Název",1)+pole("adresa","Adresa",1)+pole("ico","IČO",0,' inputmode="numeric"')+pole("dic","DIČ")+pole("kontakt","E-mail nebo telefon",1)+'</div><p class="fch" id="firmaChyba" role="alert"></p><div class="fab"><button class="btn gold" data-of="uloz">Uložit firmu</button>'+
    (firmaRozb?'<button class="btn" data-of="faktura">Nová faktura</button>'+(state.odberatele.indexOf(o)>=0?'<button class="btn" data-of="smaz">Smazat ze seznamu</button>':""):'<button class="btn" data-of="zavri">Zavřít</button>')+'</div></div>';
}
function renderFirmy(rok){
  var F = firmyVse(); firmyNabidka();
  document.getElementById("firSeznam").innerHTML = (firmaRozb===""?firmaForm(odbOver({})):"")+F.map(function(o){
    var s = firmaSoucet(o,rok), r = firmaRozb===o.nazev, c = [o.ico?"IČO "+o.ico:"chybí IČO"]; if(!o.adresa) c.push("chybí adresa"); if(s.h) c.push(String(s.h).replace(".",",")+" h");
    return '<div class="fa'+(s.zb?"":" klid")+'"><button class="fah" data-fi="'+esc(o.nazev)+'" aria-expanded="'+r+'"><span><b>'+esc(o.nazev)+'</b><small>'+esc(c.join(", "))+'</small>'+(s.f?'<small>zaplaceno '+kcPresne(s.z)+'</small>':"")+(s.zb?'<small class="zb">zbývá zaplatit '+kcPresne(s.zb)+'</small>':"")+'</span><b>'+(s.f?kcPresne(s.f):"–")+'</b></button>'+(r?firmaForm(o):"")+'</div>';
  }).join("")||(firmaRozb===""?"":'<div class="note">Zatím žádná firma. Přidej ji tady, nebo u zakázky.</div>');
}
function firmaUloz(){
  var stara = firmaNajdi(firmaRozb), n = {}; document.querySelectorAll("#firSeznam [data-o]").forEach(function(i){ n[i.dataset.o] = i.value.trim(); }); n.ico = n.ico.replace(/\s/g,"");
  var kolize = firmaNajdi(n.nazev), ch = !n.nazev?"Vyplň název firmy.":n.ico&&!icoPlati(n.ico)?"IČO není platné, zkontroluj číslice.":kolize&&kolize!==stara?"Firma "+n.nazev+" už v seznamu je.":"";
  document.getElementById("firmaChyba").textContent = ch; if(ch) return;
  n.firma = stara ? stara.firma||stara.nazev : firmaRozb||n.nazev;   /* jméno, pod kterým firmu znají zakázky a starší faktury */
  state.odberatele = state.odberatele.filter(function(o){ return o!==stara; }).concat(odbOver(n)); firmaRozb = null; save(); renderFinance(); toast("Firma uložena");
}
function initFirmy(){
  document.getElementById("firNova").addEventListener("click",function(){ firmaRozb = ""; renderFirmy(finMesic.slice(0,4)); document.querySelector("#firSeznam [data-o]").focus(); });
  document.getElementById("firSeznam").addEventListener("click",function(e){
    var h = e.target.closest("[data-fi]"), a = e.target.dataset.of;
    if(h) firmaRozb = firmaRozb===h.dataset.fi?null:h.dataset.fi; else if(a==="zavri") firmaRozb = null; else if(a==="uloz"){ firmaUloz(); return; }
    else if(a==="faktura"){ fakNova(firmaRozb,[{t:"", mn:1, j:"ks", kc:0}]); return; }
    else if(a==="smaz"){ if(!confirm("Smazat firmu "+firmaRozb+" ze seznamu? Vystavené faktury zůstanou.")) return; var o = firmaNajdi(firmaRozb); state.odberatele = state.odberatele.filter(function(x){ return x!==o; }); firmaRozb = null; save(); }
    else return;
    renderFirmy(finMesic.slice(0,4));
  });
}

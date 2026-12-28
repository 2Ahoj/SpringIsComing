/* FIRMY – seznam odběratelů. Zdroj údajů je state.odberatele; firma zapsaná jen u zakázky se v seznamu ukáže taky, dokud se údaje nedoplní.
   Součty se počítají z faktur a hodin, nikam se neukládají. */
var firmaRozb = null, firmaVyb = null;   /* firmaVyb = názvy označené ke sloučení, null = nesloučuje se */
/* firma v seznamu smí nést sloučené firmy (slouceno); jejich jména u zakázek a faktur zůstávají, jen se počítají k ní */
function firOver(o){ var z = odbOver(o), s = (o&&Array.isArray(o.slouceno)?o.slouceno:[]).map(odbOver).filter(function(x){ return x.nazev; }); if(s.length) z.slouceno = s; return z; }
function jeFirma(o, nazev, klic){ var j = function(x){ return nazev===x.nazev || (!!x.firma && nazev===x.firma) || (!!klic && (klic===x.firma || klic===x.nazev)); }; return j(o) || (o.slouceno||[]).some(j); }
function firmaJmeno(j){ j = String(j||"").trim(); var o = firmaNajdi(j); return o?o.nazev:j; }
/* stejná firma napsaná jinak: velikost písmen, háčky, tečky a právní forma nerozhodují; shodné IČO spojuje vždy */
function firmaKlic(n){ return n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").replace(/( spol)? s r o ?$| a s ?$| sro ?$| as ?$/,"").replace(/ /g,""); }
function firmyStejne(F){
  for(var i=0;i<F.length;i++){ var a = F[i], s = F.filter(function(b){ return b===a || (a.ico && a.ico===b.ico) || (firmaKlic(a.nazev) && firmaKlic(a.nazev)===firmaKlic(b.nazev) && !(a.ico && b.ico)); }); if(s.length>1) return s; }
  return [];
}
function firmySluc(hlavni, ostatni){
  var c = firOver(hlavni), s = c.slouceno||[];
  ostatni.forEach(function(o){ s.push(odbOver(o)); s = s.concat(o.slouceno||[]); ["ico","dic","adresa","kontakt"].forEach(function(k){ if(!c[k]) c[k] = o[k]; }); });
  c.slouceno = s; state.odberatele = state.odberatele.filter(function(o){ return o!==hlavni && ostatni.indexOf(o)<0; }).concat(c);
}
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
  return '<div class="fad">'+(o.slouceno?'<p class="note" style="margin:0 0 10px">Sloučené firmy: '+esc(o.slouceno.map(function(x){ return x.nazev; }).join(", "))+'</p>':"")+'<div class="pole">'+pole("nazev","Název",1)+pole("adresa","Adresa",1)+pole("ico","IČO",0,' inputmode="numeric"')+pole("dic","DIČ")+pole("kontakt","E-mail nebo telefon",1)+'</div><p class="fch" id="firmaChyba" role="alert"></p><div class="fab"><button class="btn gold" data-of="uloz">Uložit firmu</button>'+
    (firmaRozb?'<button class="btn" data-of="faktura">Nová faktura</button>'+(o.slouceno?'<button class="btn" data-of="rozdel">Zrušit sloučení</button>':"")+(state.odberatele.indexOf(o)>=0?'<button class="btn" data-of="smaz">Smazat ze seznamu</button>':""):'<button class="btn" data-of="zavri">Zavřít</button>')+'</div></div>';
}
function renderFirmy(rok){
  var F = firmyVse(), S = document.getElementById("firSluc"), st; firmyNabidka(); S.hidden = F.length<2 || !!firmaVyb; document.getElementById("firNova").hidden = !!firmaVyb;
  if(firmaVyb){ firmySlucForm(F); return; }
  st = firmyStejne(F); S.textContent = st.length ? "Sloučit stejné firmy ("+st.length+")" : "Sloučit firmy";
  document.getElementById("firSeznam").innerHTML = (firmaRozb===""?firmaForm(odbOver({})):"")+F.map(function(o){
    var s = firmaSoucet(o,rok), r = firmaRozb===o.nazev, c = [o.ico?"IČO "+o.ico:"chybí IČO"]; if(!o.adresa) c.push("chybí adresa"); if(s.h) c.push(String(s.h).replace(".",",")+" h");
    return '<div class="fa'+(s.zb?"":" klid")+'"><button class="fah" data-fi="'+esc(o.nazev)+'" aria-expanded="'+r+'"><span><b>'+esc(o.nazev)+'</b><small>'+esc(c.join(", "))+'</small>'+(s.f?'<small>zaplaceno '+kcPresne(s.z)+'</small>':"")+(s.zb?'<small class="zb">zbývá zaplatit '+kcPresne(s.zb)+'</small>':"")+'</span><b>'+(s.f?kcPresne(s.f):"–")+'</b></button>'+(r?firmaForm(o):"")+'</div>';
  }).join("")||(firmaRozb===""?"":'<div class="note">Zatím žádná firma. Přidej ji tady, nebo u zakázky.</div>');
}
function firmySlucForm(F){
  var V = F.filter(function(o){ return firmaVyb.indexOf(o.nazev)>=0; }), h = document.getElementById("firHlavni"), hl = h&&V.some(function(o){ return o.nazev===h.value; })?h.value:(V.filter(function(o){ return o.ico; })[0]||V[0]||{}).nazev;
  document.getElementById("firSeznam").innerHTML = '<p class="note" style="margin:10px 0">Označ firmy, které jsou jedna a ta samá.</p>'+F.map(function(o){ return '<label class="prep"><input type="checkbox" data-sl="'+esc(o.nazev)+'"'+(V.indexOf(o)>=0?" checked":"")+'><span>'+esc(o.nazev)+(o.ico?"<small>IČO "+esc(o.ico)+"</small>":"")+'</span></label>'; }).join("")+
    (V.length>1?'<div class="pole" style="margin-top:12px"><label class="cela">Hlavní název<select id="firHlavni">'+V.map(function(o){ return '<option'+(o.nazev===hl?" selected":"")+' value="'+esc(o.nazev)+'">'+esc(o.nazev)+'</option>'; }).join("")+'</select></label></div>':"")+
    '<div class="fab"><button class="btn gold" data-of="sluc"'+(V.length>1?"":" disabled")+'>Sloučit'+(V.length>1?" "+V.length+(V.length<5?" firmy":" firem"):"")+'</button><button class="btn" data-of="nesluc">Zrušit</button></div>';
}
function firmaUloz(){
  var stara = firmaNajdi(firmaRozb), n = {}; document.querySelectorAll("#firSeznam [data-o]").forEach(function(i){ n[i.dataset.o] = i.value.trim(); }); n.ico = n.ico.replace(/\s/g,"");
  var kolize = firmaNajdi(n.nazev), ch = !n.nazev?"Vyplň název firmy.":n.ico&&!icoPlati(n.ico)?"IČO není platné, zkontroluj číslice.":kolize&&kolize!==stara?"Firma "+n.nazev+" už v seznamu je.":"";
  document.getElementById("firmaChyba").textContent = ch; if(ch) return;
  if(stara && stara.slouceno) n.slouceno = stara.slouceno;
  n.firma = stara ? stara.firma||stara.nazev : firmaRozb||n.nazev;   /* jméno, pod kterým firmu znají zakázky a starší faktury */
  state.odberatele = state.odberatele.filter(function(o){ return o!==stara; }).concat(firOver(n)); firmaRozb = null; save(); renderFinance(); toast("Firma uložena");
}
function initFirmy(){
  document.getElementById("firSluc").addEventListener("click",function(){ firmaRozb = null; firmaVyb = firmyStejne(firmyVse()).map(function(o){ return o.nazev; }); renderFirmy(finMesic.slice(0,4)); });
  document.getElementById("firSeznam").addEventListener("change",function(e){ var n = e.target.dataset.sl; if(n===undefined) return; firmaVyb = firmaVyb.filter(function(x){ return x!==n; }).concat(e.target.checked?n:[]); renderFirmy(finMesic.slice(0,4)); [].filter.call(this.querySelectorAll("[data-sl]"),function(x){ return x.dataset.sl===n; })[0].focus({preventScroll:true}); });
  document.getElementById("firNova").addEventListener("click",function(){ firmaRozb = ""; renderFirmy(finMesic.slice(0,4)); document.querySelector("#firSeznam [data-o]").focus(); });
  document.getElementById("firSeznam").addEventListener("click",function(e){
    var h = e.target.closest("[data-fi]"), a = e.target.dataset.of;
    if(h) firmaRozb = firmaRozb===h.dataset.fi?null:h.dataset.fi; else if(a==="zavri") firmaRozb = null; else if(a==="nesluc") firmaVyb = null;
    else if(a==="sluc"){
      var V = firmyVse().filter(function(x){ return firmaVyb.indexOf(x.nazev)>=0; }), hl = document.getElementById("firHlavni").value, H = V.filter(function(x){ return x.nazev===hl; })[0], I = {}; V.forEach(function(x){ if(x.ico) I[x.ico] = 1; });
      if(Object.keys(I).length>1 && !confirm("Vybrané firmy mají různá IČO. Opravdu je sloučit?")) return;
      firmySluc(H,V.filter(function(x){ return x!==H; })); firmaVyb = null; save(); renderFinance(); toast("Sloučeno do "+hl); return;
    }
    else if(a==="rozdel"){ var r = firmaNajdi(firmaRozb), z = r.slouceno; delete r.slouceno; state.odberatele = state.odberatele.concat(z.map(odbOver)); firmaRozb = null; save(); renderFinance(); toast("Firmy jsou zase zvlášť"); return; } else if(a==="uloz"){ firmaUloz(); return; }
    else if(a==="faktura"){ fakNova(firmaRozb,[{t:"", mn:1, j:"ks", kc:0}]); return; }
    else if(a==="smaz"){ if(!confirm("Smazat firmu "+firmaRozb+" ze seznamu? Vystavené faktury zůstanou.")) return; var o = firmaNajdi(firmaRozb); state.odberatele = state.odberatele.filter(function(x){ return x!==o; }); firmaRozb = null; save(); }
    else return;
    renderFirmy(finMesic.slice(0,4));
  });
}

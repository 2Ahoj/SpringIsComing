/* FAKTURY – pro neplátce DPH. Zdroj: state.faktury = [{id, c:číslo, vyst, splat, od:odběratel, dod:dodavatel v den vystavení,
   radky:[{t, mn, j, kc, pid?, ym?}], pozn, platby:[{d, kc}], storno}], state.odberatele = [{nazev, ico, dic, adresa, firma: jméno firmy u zakázky}], state.dodavatel.
   Řádek s pid a ym je z hodin nebo zakázky: co je na platné faktuře, se podruhé nenabídne. Příjem = platba faktury (i částečná) v den, kdy přišla; nikam se neopisuje. */
var FAK_ZAPIS = "Fyzická osoba zapsaná v živnostenském rejstříku";
var fakForma = null, fakRozbalena = null;
function fText(x,n){ return String(x==null?"":x).slice(0,n||200); }
function fCislo(x){ x = +x; return isFinite(x)&&x>0?x:0; }
function fHal(n){ return Math.round((n+1e-9)*100)/100; }
function cisloZ(t){ return +String(t).replace(/[\s\u00a0]/g,"").replace(",","."); }
function odbOver(o){ o = o&&typeof o==="object"?o:{}; return {nazev:fText(o.nazev), ico:fText(o.ico,20), dic:fText(o.dic,20), adresa:fText(o.adresa,400), firma:fText(o.firma)}; }
function dodOver(o){
  var z = odbOver(o); o = o&&typeof o==="object"?o:{};
  z.ucet = fText(o.ucet,40); z.kontakt = fText(o.kontakt); z.zapis = o.zapis===undefined?FAK_ZAPIS:fText(o.zapis);
  z.dni = Math.min(365,Math.floor(fCislo(o.dni)))||14; z.vydaje = [80,60,40,30].indexOf(+o.vydaje)>=0?+o.vydaje:0; return z;
}
function fakOver(f){
  var D = /^\d{4}-\d{2}-\d{2}$/;
  return (Array.isArray(f)?f:[]).filter(function(x){ return x && x.id && x.c && D.test(x.vyst) && Array.isArray(x.radky); }).map(function(x){
    return {id:String(x.id), c:fText(x.c,30), vyst:x.vyst, splat:D.test(x.splat)?x.splat:x.vyst, od:odbOver(x.od), dod:dodOver(x.dod), pozn:fText(x.pozn,500), platby:(Array.isArray(x.platby)?x.platby:[]).filter(function(p){ return p && D.test(p.d) && fCislo(p.kc); }).map(function(p){ return {d:p.d, kc:fHal(fCislo(p.kc))}; }), storno:!!x.storno,
      radky:x.radky.filter(Boolean).map(function(r){ var z = {t:fText(r.t), mn:fCislo(r.mn), j:fText(r.j,10), kc:fCislo(r.kc)}; if(r.pid && /^\d{4}-\d{2}$/.test(r.ym)){ z.pid = String(r.pid); z.ym = r.ym; } return z; })};
  });
}
function radekKc(r){ return fHal(r.mn*r.kc); }
function fakSuma(f){ return fHal(f.radky.reduce(function(s,r){ return s+radekKc(r); },0)); }
function fakZaplaceno(f){ return fHal(f.platby.reduce(function(s,p){ return s+p.kc; },0)); }
function fakZbyva(f){ return f.storno?0:Math.max(0,fHal(fakSuma(f)-fakZaplaceno(f))); }
function fakPlati(){ return state.faktury.filter(function(f){ return !f.storno; }); }
function fakDalsi(faktury, rok){
  var m = 0; faktury.forEach(function(f){ var x = /^(\d{4})(\d{3,})$/.exec(f.c); if(x && x[1]===rok) m = Math.max(m,+x[2]); });
  return rok+("00"+(m+1)).slice(-Math.max(3,String(m+1).length));
}
function icoPlati(i){ if(!/^\d{8}$/.test(i)) return false; for(var s=0,k=0;k<7;k++) s += +i[k]*(8-k); return (11-s%11)%10===+i[7]; }
function kcPresne(n){ var c = fHal(Math.abs(n)), h = Math.round((c-Math.floor(c))*100); return (n<0?"−":"")+String(Math.floor(c)).replace(/\B(?=(\d{3})+(?!\d))/g,"\u00a0")+(h?","+("0"+h).slice(-2):"")+"\u00a0Kč"; }
function denCz(d){ return (+d.slice(8))+". "+(+d.slice(5,7))+". "+d.slice(0,4); }
function fakVS(f){ return f.c.replace(/\D/g,"").slice(-10); }

/* co je v měsíci odpracované a ještě není na platné faktuře, po firmách */
function kVyfakturovani(ym){
  var na = {}, zak = {}, out = {};
  fakPlati().forEach(function(f){ f.radky.forEach(function(r){ if(!r.pid) return; na[r.pid+r.ym] = (na[r.pid+r.ym]||0)+r.mn; zak[r.pid] = 1; }); });
  state.projects.forEach(function(p){
    var r = null;
    if(p.typ==="hodinova"){ var h = fHal(projMonthHours(p.id,ym)-(na[p.id+ym]||0)); if(h>0) r = {t:p.name+", "+MONTHS_NOM[+ym.slice(5,7)-1].toLowerCase()+" "+ym.slice(0,4), mn:h, j:"h", kc:p.sazba, pid:p.id, ym:ym}; }
    else if(p.done && p.doneDate && p.doneDate.slice(0,7)===ym && !zak[p.id]) r = {t:p.name, mn:1, j:"ks", kc:p.sazba, pid:p.id, ym:ym};
    if(r) (out[p.firma.trim()] = out[p.firma.trim()]||[]).push(r);
  });
  return Object.keys(out).sort().map(function(f){ return {firma:f, radky:out[f], kc:fakSuma({radky:out[f]})}; });
}
function fakStav(f){
  if(f.storno) return {k:"storno", t:"storno"};
  var z = fakZaplaceno(f), s = fakSuma(f), P = f.platby.map(function(p){ return p.d; }).sort();
  if(P.length && z>=s) return {k:"uhr", t:"zaplaceno "+denCz(P[P.length-1])+(z>s?", přeplatek "+kcPresne(z-s):"")};
  var po = Math.round((fromISO(todayISO())-fromISO(f.splat))/864e5);
  var c = z?", přišlo "+kcPresne(z)+", zbývá "+kcPresne(s-z):"";
  return po>0 ? {k:"po", t:nVdny(po)+" po splatnosti"+c} : {k:"ceka", t:"čeká, splatnost "+denCz(f.splat)+c};
}
function fakNezaplaceno(){ var s = {kc:0, po:0, n:0}; fakPlati().forEach(function(f){ var k = fakZbyva(f); if(!k) return; s.kc += k; s.n++; if(f.splat<todayISO()) s.po += k; }); return s; }

/* fakturace proti přijatým penězům: každá platba se počítá k měsíci, kdy byla faktura vystavená */
function fakPorovnani(faktury, rok){
  var o = {f:0, z:0, zb:0, mes:[]}; for(var i=0;i<12;i++) o.mes.push({f:0, z:0, zb:0});
  faktury.forEach(function(x){ if(x.storno || x.vyst.slice(0,4)!==rok) return; var m = o.mes[+x.vyst.slice(5,7)-1], v = {f:fakSuma(x), z:fakZaplaceno(x), zb:fakZbyva(x)}; ["f","z","zb"].forEach(function(k){ m[k] = fHal(m[k]+v[k]); o[k] = fHal(o[k]+v[k]); }); });
  return o;
}
function renderPorovnani(rok){
  var o = fakPorovnani(state.faktury,rok), k = document.getElementById("fakPor"); if(!o.f){ k.innerHTML = ""; return; }
  k.innerHTML = '<h3>Fakturováno a zaplaceno '+rok+'</h3><div class="far"><span>Fakturováno</span><b>'+kcPresne(o.f)+'</b></div><div class="far"><span>Zaplaceno</span><b>'+kcPresne(o.z)+'</b></div><div class="far"><span>Zbývá zaplatit</span><b>'+kcPresne(o.zb)+'</b></div>'+
    '<div class="pruh"><i style="width:'+Math.min(100,o.z/o.f*100).toFixed(1)+'%"></i></div><table><tr><th>Vystaveno</th><th>Fakturováno</th><th>Zaplaceno</th><th>Zbývá</th></tr>'+
    o.mes.map(function(m,i){ var t = function(n){ return kcPresne(n).replace("\u00a0Kč",""); }; return m.f?'<tr><td>'+MONTHS_NOM[i]+'</td><td>'+t(m.f)+'</td><td>'+t(m.z)+'</td><td'+(m.zb?' class="zb"':"")+'>'+t(m.zb)+'</td></tr>':""; }).join("")+'</table>';
}
function renderFaktury(ym){
  var K = kVyfakturovani(ym), rok = ym.slice(0,4);
  document.getElementById("fakK").innerHTML = K.map(function(x,i){
    return '<div class="kf"><div><b>'+esc(x.firma||"Bez firmy")+'</b><small>'+x.radky.map(function(r){ return esc(r.t.split(", ")[0])+" "+(r.j==="h"?String(r.mn).replace(".",",")+" h":"zakázka"); }).join(", ")+'</small></div><b>'+kcPresne(x.kc)+'</b><button class="btn gold" data-kf="'+i+'">Vystavit fakturu</button></div>';
  }).join("")||'<div class="note">Za tento měsíc není co fakturovat.</div>';
  var F = state.faktury.filter(function(f){ return f.vyst.slice(0,4)===rok || fakZbyva(f)>0; }).sort(function(a,b){ return a.vyst===b.vyst?(a.c<b.c?1:-1):a.vyst<b.vyst?1:-1; }), n = fakNezaplaceno();
  document.getElementById("fakSum").textContent = n.n ? "Čeká na zaplacení "+kcPresne(n.kc)+(n.po?", z toho po splatnosti "+kcPresne(n.po):"")+"." : F.length ? "Všechno je zaplacené." : "";
  document.getElementById("fakSeznam").innerHTML = F.map(function(f){
    var s = fakStav(f), o = fakRozbalena===f.id;
    return '<div class="fa '+s.k+'"><button class="fah" data-fa="'+esc(f.id)+'" aria-expanded="'+o+'"><span><b>'+esc(f.c)+'</b> '+esc(f.od.nazev)+'<small>'+s.t+'</small></span><b>'+kcPresne(fakSuma(f))+'</b></button>'+(o?fakDetail(f):"")+'</div>';
  }).join("")||'<div class="note">V roce '+rok+' zatím žádná faktura.</div>';
  renderPorovnani(rok);
}
function fakDetail(f){
  var b = function(a,t,c){ return '<button class="btn'+(c||"")+'" data-ak="'+a+'" data-id="'+esc(f.id)+'">'+t+'</button>'; }, posl = fakDalsi(state.faktury.filter(function(x){ return x!==f; }),f.vyst.slice(0,4))===f.c;
  return '<div class="fad">'+f.radky.map(function(r){ return '<div class="far"><span>'+esc(r.t)+'<small>'+String(r.mn).replace(".",",")+" "+esc(r.j)+" × "+kcPresne(r.kc)+'</small></span><b>'+kcPresne(radekKc(r))+'</b></div>'; }).join("")+
    '<div class="note">Vystaveno '+denCz(f.vyst)+', splatnost '+denCz(f.splat)+', variabilní symbol '+fakVS(f)+'.</div>'+
    f.platby.map(function(p,i){ return '<div class="plt"><span>Platba '+denCz(p.d)+'</span><b>'+kcPresne(p.kc)+'</b><button data-ak="neplatba" data-id="'+esc(f.id)+'" data-i="'+i+'" aria-label="Smazat platbu">×</button></div>'; }).join("")+
    (fakZbyva(f)?'<div class="pole"><label>Den platby<input type="date" id="fakDen" value="'+todayISO()+'" max="'+todayISO()+'"></label><label>Přišlo (Kč)<input type="text" inputmode="decimal" id="fakPrislo" value="'+String(fakZbyva(f)).replace(".",",")+'"></label></div>'+b("platba","Zapsat platbu"," gold"):"")+
    '<div class="fab">'+b("pdf","Stáhnout PDF")+(navigator.canShare?b("poslat","Poslat PDF"):"")+(f.platby.length||f.storno?"":b("upravit","Upravit")+(posl?b("smazat","Smazat"):b("storno","Stornovat")))+'</div></div>';
}

/* ---- formulář faktury ---- */
function fakOtevri(f){
  fakForma = f; var o = f.od;
  document.getElementById("fakTit").textContent = f.id?"Faktura "+f.c:"Nová faktura";
  [["fakC",f.c],["fakVyst",f.vyst],["fakSplat",f.splat],["fakPozn",f.pozn]].forEach(function(x){ document.getElementById(x[0]).value = x[1]; });
  fakOdb(o); document.getElementById("fakFirmy").innerHTML = state.odberatele.map(function(x){ return '<option value="'+esc(x.nazev)+'">'; }).join("");
  document.getElementById("fakChyba").textContent = ""; fakRadky(); document.getElementById("fakModal").classList.add("open"); document.getElementById("fakModal").scrollTop = 0;
}
function fakOdb(o){ document.getElementById("fakOd").value = o.nazev; document.getElementById("fakIco").value = o.ico; document.getElementById("fakDic").value = o.dic; document.getElementById("fakAdr").value = o.adresa; }
function fakRadky(){
  document.getElementById("fakRadky").innerHTML = fakForma.radky.map(function(r,i){
    return '<div class="frk" data-i="'+i+'"><input type="text" data-r="t" value="'+esc(r.t)+'" placeholder="Co fakturuješ" aria-label="Popis"><button data-pryc aria-label="Smazat řádek">×</button>'+
      '<input type="text" inputmode="decimal" data-r="mn" value="'+String(r.mn).replace(".",",")+'" aria-label="Množství"><input type="text" data-r="j" value="'+esc(r.j)+'" aria-label="Jednotka"><input type="text" inputmode="decimal" data-r="kc" value="'+String(r.kc).replace(".",",")+'" aria-label="Cena za jednotku v Kč"></div>';
  }).join(""); fakSoucet();
}
function fakSoucet(){ document.getElementById("fakSoucet").textContent = "Celkem "+kcPresne(fakSuma(fakForma)||0); }
function fakNova(firma, radky){
  var d = todayISO(), od = (firma && state.odberatele.filter(function(x){ return x.firma===firma || x.nazev===firma; })[0])||odbOver({nazev:firma, firma:firma});
  if(!dodHotovo()){ toast("Nejdřív vyplň svoje údaje na faktuře"); otevri("nastaveni"); var k = document.getElementById("dodKarta"); k.open = true; k.scrollIntoView(); return; }
  fakOtevri({id:null, c:fakDalsi(state.faktury,d.slice(0,4)), vyst:d, splat:shiftDate(d,state.dodavatel.dni), od:Object.assign({},od), radky:radky.map(function(r){ return Object.assign({},r); }), pozn:"", platby:[], storno:false});
}
function fakUloz(){
  var g = function(i){ return document.getElementById(i).value.trim(); }, f = fakForma, c = g("fakC"), ch = "";
  var od = {nazev:g("fakOd"), ico:g("fakIco").replace(/\s/g,""), dic:g("fakDic"), adresa:g("fakAdr"), firma:f.od.firma||""}, r = f.radky.filter(function(x){ return x.t.trim() || x.mn*x.kc>0; });
  if(!c || !/\d/.test(c)) ch = "Vyplň číslo faktury.";
  else if(state.faktury.some(function(x){ return x.c===c && x.id!==f.id; })) ch = "Číslo "+c+" už má jiná faktura.";
  else if(!od.nazev || !od.adresa) ch = "Vyplň název a adresu odběratele.";
  else if(od.ico && !icoPlati(od.ico)) ch = "IČO odběratele není platné, zkontroluj číslice.";
  else if(!g("fakVyst") || !g("fakSplat") || g("fakSplat")<g("fakVyst")) ch = "Splatnost nesmí být dřív než vystavení.";
  else if(!r.length || r.some(function(x){ return !x.t.trim() || !(x.mn>0) || !(x.kc>0); })) ch = "Každý řádek potřebuje popis, množství a cenu.";
  document.getElementById("fakChyba").textContent = ch; if(ch) return;
  Object.assign(f,{id:f.id||noveId("fa"), c:c, vyst:g("fakVyst"), splat:g("fakSplat"), od:od, pozn:g("fakPozn"), radky:r, dod:Object.assign({},state.dodavatel)});
  state.faktury = state.faktury.filter(function(x){ return x.id!==f.id; }).concat(fakOver([f]));
  state.odberatele = state.odberatele.filter(function(x){ return x.nazev!==od.nazev && (!od.firma || x.firma!==od.firma); }).concat(od);
  fakRozbalena = f.id; fakZavri(); save(); renderFinance(); toast("Faktura "+c+" uložena");
}
function fakZavri(){ document.getElementById("fakModal").classList.remove("open"); fakForma = null; }

/* ---- moje údaje na faktuře ---- */
function dodHotovo(){ var d = state.dodavatel; return !!(d.nazev && d.adresa && icoPlati(d.ico)); }
function renderDod(){
  var d = state.dodavatel; document.querySelectorAll("#dodKarta [data-d]").forEach(function(i){ i.value = d[i.dataset.d]; });
  dodKontrola();
}
function dodKontrola(){
  var d = state.dodavatel, ch = [];
  if(d.ico && !icoPlati(d.ico)) ch.push("IČO není platné, zkontroluj číslice.");
  if(d.ucet && !ibanZ(d.ucet)) ch.push("Číslo účtu není platné. Zapiš ho jako 123456789/0800, případně s předčíslím.");
  document.getElementById("dodChyba").textContent = ch.join(" ");
}
function initFaktury(){
  document.getElementById("fakNova").addEventListener("click",function(){ fakNova("",[{t:"", mn:1, j:"ks", kc:0}]); });
  document.getElementById("fakK").addEventListener("click",function(e){ var i = e.target.dataset.kf; if(i===undefined) return; var x = kVyfakturovani(finMesic)[+i]; fakNova(x.firma,x.radky); });
  document.getElementById("fakSeznam").addEventListener("click",function(e){
    var h = e.target.closest("[data-fa]"), a = e.target.dataset.ak;
    if(h){ fakRozbalena = fakRozbalena===h.dataset.fa?null:h.dataset.fa; renderFaktury(finMesic); return; }
    var f = a && state.faktury.filter(function(x){ return x.id===e.target.dataset.id; })[0]; if(!f) return;
    if(a==="pdf"||a==="poslat"){ fakturaVen(f,a==="poslat"); return; }
    if(a==="upravit"){ fakOtevri(JSON.parse(JSON.stringify(f))); return; }
    if(a==="platba"){
      var d = document.getElementById("fakDen").value, kc = cisloZ(document.getElementById("fakPrislo").value);
      if(!d || d>todayISO()){ toast("Vyber den platby, nejpozději dnešek"); return; } if(!(kc>0) || !isFinite(kc)){ toast("Zadej, kolik přišlo"); return; }
      f.platby.push({d:d, kc:fHal(kc)});
    }
    if(a==="neplatba"){ if(!confirm("Smazat tuto platbu faktury "+f.c+"?")) return; f.platby.splice(+e.target.dataset.i,1); }
    if(a==="storno"){ if(!confirm("Stornovat fakturu "+f.c+"? Číslo zůstane v řadě a hodiny půjdou vyfakturovat znovu.")) return; f.storno = true; }
    if(a==="smazat"){ if(!confirm("Smazat fakturu "+f.c+"? Pokud ji odběratel už dostal, nemaž ji.")) return; state.faktury = state.faktury.filter(function(x){ return x!==f; }); }
    save(); renderFinance();
  });
  var R = document.getElementById("fakRadky");
  R.addEventListener("input",function(e){ var k = e.target.dataset.r, r = fakForma.radky[+e.target.closest(".frk").dataset.i]; r[k] = k==="mn"||k==="kc"?cisloZ(e.target.value)||0:e.target.value; fakSoucet(); });
  R.addEventListener("click",function(e){ if(e.target.dataset.pryc===undefined) return; fakForma.radky.splice(+e.target.closest(".frk").dataset.i,1); fakRadky(); });
  document.getElementById("fakRadek").addEventListener("click",function(){ fakForma.radky.push({t:"", mn:1, j:"ks", kc:0}); fakRadky(); });
  document.getElementById("fakOd").addEventListener("change",function(){ var v = this.value, o = state.odberatele.filter(function(x){ return x.nazev===v; })[0]; if(o) fakOdb(o); });
  document.getElementById("fakVyst").addEventListener("change",function(){ if(this.value) document.getElementById("fakSplat").value = shiftDate(this.value,state.dodavatel.dni); });
  document.getElementById("fakUloz").addEventListener("click",fakUloz); document.getElementById("fakZavri").addEventListener("click",fakZavri);
  document.addEventListener("keydown",function(e){ if(e.key==="Escape" && fakForma) fakZavri(); });
  document.getElementById("dodKarta").addEventListener("change",function(e){ var k = e.target.dataset.d; if(!k) return; state.dodavatel[k] = k==="ico"?e.target.value.replace(/\s/g,""):e.target.value.trim(); state.dodavatel = dodOver(state.dodavatel); save(); dodKontrola(); });
}
if(typeof module!=="undefined") module.exports = {fakOver:fakOver, fakSuma:fakSuma, fakDalsi:fakDalsi, icoPlati:icoPlati, kcPresne:kcPresne, fakPorovnani:fakPorovnani, fakZaplaceno:fakZaplaceno, fakZbyva:fakZbyva, fText:fText, fCislo:fCislo, fHal:fHal};

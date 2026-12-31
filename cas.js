/* PŘÍNOSY V ČASE – co návyk skutečně přináší od prvního týdne po 5 let (texty a zdroje zisk.js) a cesta všech návyků k 5 letům.
   Počítají se dny v rytmu (elixiry.js). Po delší pauze jsou přínosy cíl, ne jistota – appka je nikdy netvrdí jako výsledek člověka. */
var CAS_DOBY = [{dni:7,n:"Týden",g:"týdne"},{dni:30,n:"Měsíc",g:"měsíce"},{dni:90,n:"Čtvrt roku",g:"čtvrt roku"},{dni:180,n:"Půl roku",g:"půl roku"},{dni:365,n:"Rok",g:"roku"},{dni:1825,n:"5 let",g:"5 let"}];
var CAS_OPORA = {"studie":"pokus se srovnáním", "souvislost":"sledování lidí, ne důkaz příčiny", "tradice":"učí tradice", "neví se":"pro tuto dobu doklad není"};
function casZisk(h){ return (typeof ZISK!=="undefined" && ZISK.navyky[elxKlic(h.id)]) || null; }
function casMa(e){ return CAS_DOBY.filter(function(c){ return e.zralost>=c.dni; }).pop() || null; }
function casDalsi(e){ return CAS_DOBY.filter(function(c){ return e.zralost<c.dni; })[0] || null; }
/* nejbližší doložený přínos: nejdřív ten před tebou, jinak poslední dosažený */
function casVeta(e, dni){
  var z = casZisk(e.h); if(!z) return null;
  if(dni){ var d = CAS_DOBY.filter(function(c){ return c.dni===dni; })[0]; if(d && z[dni].d!=="neví se") return {n:d.n+" v rytmu", t:z[dni].t}; }   /* bez dokladu pro tuto dobu mluví nejbližší další */
  var p = CAS_DOBY.filter(function(c){ return c.dni>e.zralost && z[c.dni].d!=="neví se"; })[0]; return p ? {n:"Co přináší "+p.n.toLowerCase()+" v rytmu", t:z[p.dni].t} : {n:"Proč držet dál", t:z.dlouho};
}
function casHtml(e){
  var z = casZisk(e.h); if(!z) return ""; var dal = casDalsi(e);
  return '<section class="cas"><h4>Co ti to dává v čase</h4><ol>'+CAS_DOBY.map(function(c){ var x = z[c.dni], ma = e.zralost>=c.dni;
    return '<li class="'+(ma?"ma":c===dal&&!ELX_MIRNE[e.h.id]?"dal":"")+'"><b>'+c.n+' <small>'+(ma?"máš za sebou":c===dal&&!ELX_MIRNE[e.h.id]?elxZbyva(c.dni-e.zralost)+" v rytmu":"")+'</small></b><p>'+esc(x.d==="souvislost"?x.t.replace(/ (Příčinu to nedokazuje|Je to souvislost[^.]*)\.$/,""):x.t)+'</p>'+(x.z&&x.z.u?'<p class="dr">'+esc(CAS_OPORA[x.d]||x.d)+", "+elxZdroj(x.z)+'</p>':"")+'</li>'; }).join("")+
    '</ol>'+(z.dlouho?'<p><b>Proč to držet roky:</b> '+esc(z.dlouho)+(z.dz?' <span class="dr">'+elxZdroj(z.dz)+'</span>':"")+'</p>':"")+'<p class="dr">Studie mluví o průměru skupiny, tvůj výsledek může být jiný. Dny v rytmu se sčítají i přes pauzy, po delší pauze ber přínos jako cíl, ne jako jistotu.</p></section>';
}
/* nabalování: další návyk až ve chvíli, kdy ty rozjeté drží (stupeň II). Hranice je pravidlo appky. */
function casNabal(E){
  /* mírné návyky ani dávno opuštěné se nepočítají: nikoho k nim nepobízet a nový kvůli nim neblokovat */
  var mez = shiftDate(todayISO(),-28), vse = E.length; E = E.filter(function(e){ return !ELX_MIRNE[e.h.id] && (e.rytmus || e.aktivni || !e.stupen || !e.spiOd || e.spiOd>=mez); });
  var M = E.filter(function(e){ return e.rytmus && e.zralost<ELX_STUPNE[1].dni; }).sort(function(a,b){ return b.zralost-a.zralost; }), P = E.filter(function(e){ return e.stupen>1 && !e.rytmus; }), D = E.filter(function(e){ return e.stupen>1 && e.rytmus; }).sort(function(a,b){ return b.zralost-a.zralost; });
  if(!E.length && vse) return {t:"Přidej nejvýš jeden nový návyk a nech ho usadit.", volno:1};
  if(!E.length) return {t:"Začni jedním návykem. Další přidáš, až bude držet."};
  if(P.length) return {t:"Nejdřív vrať do rytmu to, co už umíš: "+P.sort(function(a,b){ return b.zralost-a.zralost; })[0].h.name+". Nový návyk počká."};
  if(M.length>1) return {t:"Právě upevňuješ "+M.length+" "+(M.length<5?"návyky":"návyků")+". Další zatím nepřidávej, nech je dozrát ke stupni II."};
  if(M.length) return {t:"Právě upevňuješ "+M[0].h.name+". Do stupně II "+elxZbyva(ELX_STUPNE[1].dni-M[0].zralost)+" v rytmu, pak bude místo na další návyk."};
  if(D.length) return {t:"Drží ti "+D.length+" "+(D.length===1?"návyk":D.length<5?"návyky":"návyků")+". Je místo na jeden další. Navaž ho na "+D[0].h.name+", který držíš nejdéle.", volno:1};
  return {t:"Začni jedním návykem. Další přidáš, až bude držet."};
}
function renderCesta(){
  var box = document.getElementById("cesta"), E = state.habits.map(elixir).filter(function(e){ return e.zralost; }).sort(function(a,b){ return b.zralost-a.zralost; }), n = casNabal(E), cil = CAS_DOBY[5].dni, byly = box.querySelectorAll("details"), o = byly[0] && byly[0].open;
  box.innerHTML = '<details class="nk"'+(o?" open":"")+'><summary>Cesta k 5 letům <small>'+esc(n.t)+'</small></summary>'+E.map(function(e){ var d = casDalsi(e), u = elxUcinek(e.h);
    return '<button class="cr" data-cesta="'+esc(e.h.id)+'"><span><b>'+esc(e.h.name)+'</b><small>'+nVdny(e.zralost)+(ELX_MIRNE[e.h.id]?" v rytmu":d?", do "+d.g+" "+elxZbyva(d.dni-e.zralost):", 5 let máš za sebou")+'</small></span><i class="lp" style="--c:'+u.c+'"><i style="width:'+Math.min(100,Math.max(1,e.zralost/cil*100)).toFixed(1)+'%"></i></i></button>'; }).join("")+
    (typeof ZISK!=="undefined"&&ZISK.nabal?'<details class="nk"><summary>Jak nabalovat návyky</summary>'+ZISK.nabal.map(function(x){ return '<p>'+esc(x.t)+' <span class="dr">'+esc(x.d==="neví se"?"věda přesné číslo nemá":CAS_OPORA[x.d]||x.d)+(x.z&&x.z.u?", "+elxZdroj(x.z):"")+'</span></p>'; }).join("")+'<p class="dr">Že další návyk přijde na řadu od stupně II, je pravidlo appky.</p></details>':"")+(n.volno?'<button class="odk" data-jdi="oblasti">Vybrat další návyk</button>':"")+'</details>';
}
function initCesta(){
  document.getElementById("cesta").addEventListener("click",function(e){ var b = e.target.closest("[data-cesta]"); if(!b) return;
    elxOtevreny = b.dataset.cesta; elxVse = true; renderElixiry(); var l = [].filter.call(document.querySelectorAll("#elx [data-lahev]"),function(x){ return x.dataset.lahev===elxOtevreny; })[0]; if(l) l.focus({preventScroll:true}); document.getElementById("elxR").scrollIntoView({block:"start"}); });
}

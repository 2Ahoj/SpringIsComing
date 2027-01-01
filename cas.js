/* PŘÍNOSY V ČASE – co návyk skutečně přináší od prvního týdne po 5 let (texty a zdroje zisk.js) a cesta všech návyků k 5 letům.
   Počítají se dny v rytmu (elixiry.js). Po delší pauze jsou přínosy cíl, ne jistota – přínosy ze studií appka netvrdí jako výsledek člověka. */
var CAS_DOBY = [{dni:7,n:"Týden",g:"týdne"},{dni:30,n:"Měsíc",g:"měsíce"},{dni:90,n:"Čtvrt roku",g:"čtvrt roku"},{dni:180,n:"Půl roku",g:"půl roku"},{dni:365,n:"Rok",g:"roku"},{dni:1825,n:"5 let",g:"5 let"}];
var CAS_OPORA = {"studie":"pokus se srovnáním", "souvislost":"sledování lidí, ne důkaz příčiny", "tradice":"učí tradice", "neví se":"pro tuto dobu doklad není"};
/* vztahy nezačínají prvním zápisem: appka u nich počítá dny péče */
var CAS_VZTAH = {rodina:1, "h-rodina":1, "h-zena":1, "h-pratele":1, "h-sdileni":1};
function casZisk(h){ return (typeof ZISK!=="undefined" && ZISK.navyky[elxKlic(h.id)]) || null; }
function casMa(e){ return CAS_DOBY.filter(function(c){ return e.zralost>=c.dni; }).pop() || null; }
function casDalsi(e){ return CAS_DOBY.filter(function(c){ return e.zralost<c.dni; })[0] || null; }
/* věta na kartu: nejdřív zkušenost ze života, u mírných návyků (bez l) jen doložený přínos */
function casVeta(e, dni){
  var z = casZisk(e.h); if(!z) return null; var l = z.l, ma = function(c){ return l || z[c.dni].d!=="neví se"; }, t = function(c){ return l ? l[c.dni] : z[c.dni].t; };
  var d = dni && CAS_DOBY.filter(function(c){ return c.dni===dni; })[0]; if(d && ma(d)) return {n:d.n+" v rytmu", t:t(d)};
  var p = CAS_DOBY.filter(function(c){ return c.dni>e.zralost && ma(c); })[0]; return p ? {n:"Co přináší "+p.n.toLowerCase()+" v rytmu", t:t(p)} : {n:"Proč držet dál", t:l?l.dlouho:z.dlouho};
}
function casStudie(x){ return esc(x.d==="souvislost"?x.t.replace(/ (Příčinu to nedokazuje|Je to souvislost[^.]*)\.$/,""):x.t)+'</p>'+(x.z&&x.z.u?'<p class="dr">'+esc(CAS_OPORA[x.d]||x.d)+", "+elxZdroj(x.z)+'</p>':""); }
function casDlouho(z){ return esc(z.dlouho)+(z.dz?' <span class="dr">'+elxZdroj(z.dz)+'</span>':""); }
/* hlavní slovo má život, studie jsou pod ním sbalené a vždy zvlášť */
function casHtml(e){
  var z = casZisk(e.h); if(!z) return ""; var dal = casDalsi(e), l = z.l, mir = ELX_MIRNE[e.h.id], S = CAS_DOBY.filter(function(c){ return z[c.dni].d!=="neví se"; });
  return '<section class="cas"><h4>'+(CAS_VZTAH[e.h.id]?"Co dává pravidelná péče":"Co ti to dává v čase")+'</h4><p class="dr">'+(CAS_VZTAH[e.h.id]?"Vztah nezačal prvním zápisem. Dny tu počítají, jak dlouho o něj pravidelně pečuješ.":"Dny se počítají od prvního zápisu v appce. Co umíš z dřívějška, to ti zůstává.")+'</p><ol>'+CAS_DOBY.map(function(c){ var ma = e.zralost>=c.dni, d = c===dal&&!mir;
    return '<li class="'+(ma?"ma":d?"dal":"")+'"><b>'+c.n+' <small>'+(ma?"máš za sebou":d?elxZbyva(c.dni-e.zralost)+" v rytmu":"")+'</small></b><p>'+(l?esc(l[c.dni])+'</p>':casStudie(z[c.dni]))+'</li>'; }).join("")+
    '</ol><p><b>Proč to držet roky:</b> '+(l?esc(l.dlouho):casDlouho(z))+'</p>'+
    (l?'<p class="dr">Psáno ze zkušenosti života, ne ze studií. U každého to může být jinak.</p><details class="nk"><summary>Co k tomu říkají studie <small>'+(S.length<6?"pro některé doby žádné nejsou":"pro každou dobu")+'</small></summary>'+S.map(function(c){ return '<p><b>'+c.n+'</b> '+casStudie(z[c.dni]); }).join("")+'<p><b>Dlouhodobě</b> '+casDlouho(z)+'</p><p class="dr">Studie mluví o průměru skupiny, tvůj výsledek může být jiný.</p></details>'
      :'<p class="dr">Studie mluví o průměru skupiny, tvůj výsledek může být jiný. Dny v rytmu se sčítají i přes pauzy, po delší pauze ber přínos jako cíl, ne jako jistotu.</p>')+'</section>';
}
/* nabalování: další návyk až ve chvíli, kdy ty rozjeté drží (stupeň II). Hranice je pravidlo appky. */
function casNabal(E){
  /* mírné návyky ani dávno opuštěné se nepočítají: nikoho k nim nepobízet a nový kvůli nim neblokovat */
  var mez = shiftDate(todayISO(),-28), vse = E.length; E = E.filter(function(e){ return !ELX_MIRNE[e.h.id] && (e.rytmus || e.aktivni || !e.stupen || !e.spiOd || e.spiOd>=mez); });
  var M = E.filter(function(e){ return e.rytmus && e.zralost<ELX_STUPNE[1].dni; }).sort(function(a,b){ return b.zralost-a.zralost; }), P = E.filter(function(e){ return e.stupen>1 && !e.rytmus; }), D = E.filter(function(e){ return e.stupen>1 && e.rytmus; }).sort(function(a,b){ return b.zralost-a.zralost; });
  if(!E.length && vse) return {t:"Přidej nejvýš jeden nový návyk a nech ho usadit.", volno:1};
  if(!E.length) return {t:"Začni jedním návykem. Další přidáš, až bude držet."};
  if(P.length) { var p = P.sort(function(a,b){ return b.zralost-a.zralost; })[0].h; return {t:(CAS_VZTAH[p.id]?"Nejdřív obnov pravidelnou péči: ":"Nejdřív vrať do rytmu to, co už umíš: ")+p.name+". Nový návyk počká."}; }
  if(M.length>1) return {t:"Právě upevňuješ "+M.length+" "+(M.length<5?"návyky":"návyků")+". Další zatím nepřidávej, nech je dozrát ke stupni II."};
  if(M.length) return {t:"Právě upevňuješ "+M[0].h.name+". Do stupně II "+elxZbyva(ELX_STUPNE[1].dni-M[0].zralost)+" v rytmu, pak bude místo na další návyk."};
  if(D.length) return {t:"Drží ti "+D.length+" "+(D.length===1?"návyk":D.length<5?"návyky":"návyků")+". Je místo na jeden další. Navaž ho na "+D[0].h.name+", který držíš nejdéle.", volno:1};
  return {t:"Začni jedním návykem. Další přidáš, až bude držet."};
}
function renderCesta(){
  var box = document.getElementById("cesta"), E = state.habits.map(elixir).filter(function(e){ return e.zralost; }).sort(function(a,b){ return b.zralost-a.zralost; }), n = casNabal(E), cil = CAS_DOBY[5].dni, byly = box.querySelectorAll("details"), o = byly[0] && byly[0].open;
  box.innerHTML = '<details class="nk"'+(o?" open":"")+'><summary>Cesta k 5 letům <small>'+esc(n.t)+'</small></summary>'+E.map(function(e){ var d = casDalsi(e), u = elxUcinek(e.h);
    return '<button class="cr" data-cesta="'+esc(e.h.id)+'"><span><b>'+esc(e.h.name)+'</b><small>'+nVdny(e.zralost)+(ELX_MIRNE[e.h.id]?" v rytmu":CAS_VZTAH[e.h.id]?" pravidelné péče":d?", do "+d.g+" "+elxZbyva(d.dni-e.zralost):", 5 let máš za sebou")+'</small></span><i class="lp" style="--c:'+u.c+'"><i style="width:'+Math.min(100,Math.max(1,e.zralost/cil*100)).toFixed(1)+'%"></i></i></button>'; }).join("")+
    (typeof ZISK!=="undefined"&&ZISK.nabal?'<details class="nk"><summary>Jak nabalovat návyky</summary>'+ZISK.nabal.map(function(x){ return '<p>'+esc(x.t)+' <span class="dr">'+esc(x.d==="neví se"?"věda přesné číslo nemá":CAS_OPORA[x.d]||x.d)+(x.z&&x.z.u?", "+elxZdroj(x.z):"")+'</span></p>'; }).join("")+'<p class="dr">Že další návyk přijde na řadu od stupně II, je pravidlo appky.</p></details>':"")+(n.volno?'<button class="odk" data-jdi="oblasti">Vybrat další návyk</button>':"")+'</details>';
}
function initCesta(){
  document.getElementById("cesta").addEventListener("click",function(e){ var b = e.target.closest("[data-cesta]"); if(!b) return;
    elxOtevreny = b.dataset.cesta; elxVse = true; renderElixiry(); var l = [].filter.call(document.querySelectorAll("#elx [data-lahev]"),function(x){ return x.dataset.lahev===elxOtevreny; })[0]; if(l) l.focus({preventScroll:true}); document.getElementById("elxR").scrollIntoView({block:"start"}); });
}

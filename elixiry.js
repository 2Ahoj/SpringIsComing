/* ELIXÍRY – každý návyk má svůj. Stav se počítá ze záznamů, ukládá se jen den zavedení (elixOd), oznámené stupně (elixVid) a dřívější cíle návyku (h.drive).
   RYTMUS = v posledních 7 dnech (ne od pondělí) je dost splněných dní: týdenní návyk jeho cíl, denní 5 ze 7. Každý den se hodnotí cílem, který tehdy platil.
   ZRALOST = kolik dní už byl návyk v rytmu, od prvního splněného dne, který rytmus založil. Neubývá.
   Stupně: I = 21 dní (pravidlo appky), II = 66 a III = 254 dní (medián a nejdelší odhad, Lally a kol. 2010; šlo o jednoduché denní činnosti).
   AKTIVNÍ = má stupeň a je v rytmu. Bonus k bodům mají jen splněné dny do cíle (v žádných 7 dnech víc než cíl), nad cíl už ne: elixír nikoho nežene do přehánění. */
var ELX_STUPNE = [{n:"I", dni:21, bonus:.1},{n:"II", dni:66, bonus:.2},{n:"III", dni:254, bonus:.3}], ELX_DENNE = 5;
var ELX_JMENA = {fitko:"Síla kořene", behkolo:"Dech větru", yoga:"Pružný luk", spanek:"Spánek krále", noalkohol:"Živá voda", strava:"Zlatá miska", "h-finance":"Klidná pokladna", priroda:"Lesní rosa", "h-otuzovani":"Ledový štít",
  "h-hrani":"Jiskra hry", "h-tvoreni":"Barva tvůrce", "h-prozitek":"Kapka přítomnosti", dailyplan:"Jasný kompas", ejakulace:"Vnitřní oheň", porn:"Čistý pohled", offline:"Hluboká práce", "h-pust":"Půst světla",
  rodina:"Teplé hnízdo", "h-zena":"Společný plamen", "h-pratele":"Kruh přátel", "h-sdileni":"Otevřený hlas", denik:"Tichý inkoust", palac:"Zlatá nit", vzdelavani:"Bystrý pramen", cteni:"Tisíc příběhů",
  meditace:"Dech klidu", "h-modlitba":"Tiché světlo", dohody:"Zrcadlo pravdy"};
var elxPamet = {}, elxOtevreny = null, elxPoradi = 0;
function elxKlic(id){ return id==="h-rodina" ? "rodina" : id; }
function elxJmeno(h){ return ELX_JMENA[elxKlic(h.id)] || "Elixír „"+h.name+"“"; }
function elxVeda(id){ return VEDA.navyky[elxKlic(id)] || null; }
function dopad(id){ var v = elxVeda(id); return v ? v.dopad : ""; }
function elxCil(h){ return h.type==="weekly" ? Math.min(7,Math.max(1,Math.round(+h.weeklyTarget)||1)) : ELX_DENNE; }
/* pravidlo platné v daný den {cil, typ}; h.drive = [{do:den, od kterého platí nové, cil, typ}] od nejstaršího. Změna platí od zítřka, dnešek a minulost se nemění. */
function elxPravidlo(h, den){ var q = h.drive||[]; for(var i=0;i<q.length;i++) if(den<q[i].do) return q[i]; return {cil:elxCil(h), typ:h.type}; }
function elxZmenaCile(h){
  var od = shiftDate(todayISO(),1), q = h.drive||[]; if(q.length && q[q.length-1].do>=od) return;
  if(!Object.keys(state.records).some(function(d){ return isDone(d,h.id); })) return;   /* návyk bez záznamů nemá co chránit */
  h.drive = q.concat({do:od, cil:elxCil(h), typ:h.type});
}
function elxStupen(dni){ var s = 0; ELX_STUPNE.forEach(function(x,i){ if(dni>=x.dni) s = i+1; }); return s; }
function _elxClearCache(){ elxPamet = {}; }

/* projde dny od prvního záznamu; s navic = den, od kterého se bere každý den jako splněný, hledá, kdy zralost dosáhne cílových dní */
function elxPruchod(h, ma, od, dnes, navic, cilDni){
  var bonus = {}, zr = 0, okno = 0, drive = -1, M = [], B = [], sB = 0, den = null;
  if(od) for(var d=od, i=0; d<=dnes; d=shiftDate(d,1), i++){
    M[i] = ma[d]||(navic&&d>=navic?1:0); B[i] = 0; okno += M[i]-(M[i-7]||0); sB -= B[i-7]||0; var pr = elxPravidlo(h,d); if(okno<pr.cil || (d===dnes && !M[i])) continue;   /* dnešek se započte splněním, jinak až skončí */
    var od0 = i; if(drive!==i-1) for(var k0=6;k0>0;k0--) if(M[i-k0] && i-k0>drive){ od0 = i-k0; break; }
    zr += i-od0+1; drive = i; if(navic && d>=navic && zr>=cilDni){ den = d; break; }
    var s = elxStupen(zr); if(M[i] && s && (pr.typ!=="weekly" || sB<pr.cil)){ bonus[d] = ELX_STUPNE[s-1].bonus; B[i] = 1; sB++; }
  }
  return {zr:zr, okno:okno, bonus:bonus, den:den};
}
/* nejbližší den, kdy může dozrát další stupeň, když se bude návyk od teď plnit */
function elxKdy(e){
  var k = "kdy|"+e.h.id, dnes = todayISO(), id = e.h.id; if(elxPamet[k]!==undefined) return elxPamet[k]; if(!e.dalsi) return elxPamet[k] = null;
  var dny = Object.keys(state.records).filter(function(d){ return d<=dnes && isDone(d,id); }).sort(), ma = {}, od = isDone(dnes,id)?shiftDate(dnes,1):dnes; dny.forEach(function(d){ ma[d] = 1; });
  return elxPamet[k] = elxPruchod(e.h,ma,dny[0]||od,shiftDate(dnes,e.dalsi.dni+14),od,e.dalsi.dni).den;
}
function elxZa(den){ return Math.round((fromISO(den)-fromISO(todayISO()))/864e5); }
/* co dělat teď: 1. udržet, co by dnes usnulo, 2. to, co jde získat nebo probudit nejdřív */
function elxCile(n){
  var dnes = todayISO(), U = [], C = [];
  state.habits.map(elixir).forEach(function(e){
    var hot = isDone(dnes,e.h.id);
    if(e.aktivni && !e.vydrzi && !hot) U.push({e:e, co:"udrz", za:-1});
    else if(e.stupen && !e.rytmus) C.push({e:e, co:"probud", za:hot?e.chybi:e.chybi-1});
    else if(e.dalsi){ var d = elxKdy(e); if(d) C.push({e:e, co:"ziskej", za:elxZa(d), den:d}); }
  });
  C.sort(function(a,b){ return a.za-b.za || b.e.zapsano-a.e.zapsano; }); U.sort(function(a,b){ return b.e.stupen-a.e.stupen; });
  return U.concat(C).slice(0,Math.max(n,Math.min(U.length,5)));
}
function elxDenText(den){ var z = elxZa(den); return z<=0?"dnes":z===1?"zítra":(+den.slice(8))+". "+MONTHS[+den.slice(5,7)-1]+(den.slice(0,4)!==todayISO().slice(0,4)?" "+den.slice(0,4):""); }
function elxCilText(c){
  var e = c.e, co = e.typ==="weekly" ? elxDny(e.cil)+" za 7 dní" : "5 dní ze 7";
  if(c.co==="udrz") return "Dnes splň, jinak zítra usne.";
  if(c.co==="probud") return "Spí. Do probuzení chybí "+elxDny(e.typ==="weekly"?Math.max(1,e.cil-e.davky):e.chybi)+".";
  return "Chybí "+nVdny(e.dalsi.dni-e.zralost)+" v rytmu, nejdřív "+elxDenText(c.den)+". Stačí "+co+".";
}
/* po zápisu návyku krátká zpráva, co ještě chybí */
function elxPoZapisu(h){ var e = elixir(h); if(!isDone(todayISO(),h.id)) return; toast(e.dalsi ? elxJmeno(h)+" "+e.dalsi.n+": "+(e.dalsi.dni-e.zralost>0?"chybí "+nVdny(e.dalsi.dni-e.zralost)+" v rytmu":"dozrál") : elxJmeno(h)+": nejvyšší stupeň držíš"); }
function renderElxCile(){
  var C = elxCile(3), u = C.filter(function(c){ return c.co==="udrz"; }), b = document.getElementById("elxHlidej");
  b.hidden = !u.length; b.textContent = u.length===1 ? "Dnes hlídej elixír "+elxJmeno(u[0].e.h)+", jinak usne" : "Dnes hlídej elixíry, jinak usnou: "+u.length;
  document.getElementById("elxCil").innerHTML = C.length ? '<h3>Co získáš dál</h3>'+C.map(function(c){ var e = c.e, h = e.h, uc = elxUcinek(h), s = c.co==="ziskej"?e.stupen+1:e.stupen, hot = isDone(todayISO(),h.id);
    return '<div class="ec">'+elxLahev(e)+'<div><b>'+esc(elxJmeno(h))+" "+ELX_STUPNE[s-1].n+'</b><p>'+esc(h.name)+": "+esc(elxCilText(c))+'</p><p class="dr">'+(uc===ELX_UCINEK.rad?"":"Pro "+uc.n+", ")+'body +'+Math.round(ELX_STUPNE[s-1].bonus*100)+' %</p>'+(c.co==="probud"?"":'<div class="lp" style="--c:'+uc.c+'"><i style="width:'+Math.round(e.napln*100)+'%"></i></div>')+'</div>'+(hot?'<span class="dr">dnes splněno</span>':'<button class="spl" data-davka="'+esc(h.id)+'" aria-label="Dnes splněno: '+esc(h.name)+'">Splněno</button>')+'</div>'; }).join("") : "";
}

/* stav elixíru k dnešku a bonus každého dne s dávkou */
function elixir(h){
  var dnes = todayISO(), klic = h.id+"|"+dnes; if(elxPamet[klic]) return elxPamet[klic];
  var dnesni = elxPravidlo(h,dnes), T = dnesni.cil, dny = Object.keys(state.records).filter(function(d){ return d<=dnes && isDone(d,h.id); }).sort(), ma = {};
  dny.forEach(function(d){ ma[d] = 1; });
  var pr = elxPruchod(h,ma,dny[0],dnes), zr = pr.zr, okno = pr.okno, bonus = pr.bonus;
  var st = elxStupen(zr), v = okno>=T, pocet = function(den, x){ var n = 0; for(var k=0;k<7;k++) if(x[shiftDate(den,-k)]) n++; return n; }, vydrzi = 0, chybi = 0;
  if(v) while(vydrzi<7 && pocet(shiftDate(dnes,vydrzi+1),ma)>=elxPravidlo(h,shiftDate(dnes,vydrzi+1)).cil) vydrzi++;
  else { var x = {}, den = ma[dnes]?shiftDate(dnes,1):dnes; dny.slice(-7).forEach(function(q){ x[q] = 1; }); do{ x[den] = 1; chybi++; if(pocet(den,x)>=elxPravidlo(h,den).cil) break; den = shiftDate(den,1); }while(chybi<7); }
  var od = st?ELX_STUPNE[st-1].dni:0, dal = ELX_STUPNE[st]||null;
  return elxPamet[klic] = {h:h, cil:T, typ:dnesni.typ, zmena:(h.drive||[]).some(function(q){ return q.do>dnes; }), davky:okno, zapsano:dny.length, rytmus:v, zralost:zr, stupen:st, aktivni:v&&st>0, bonusy:bonus, vydrzi:vydrzi, chybi:chybi, dalsi:dal, napln:dal?Math.max((zr-od)/(dal.dni-od), !st&&!zr?Math.min(1,okno/T)*.12:0):1};
}
function elxOblast(id){ return areaHabits(id).map(elixir).sort(function(a,b){ return (b.aktivni-a.aktivni) || b.stupen-a.stupen || b.napln-a.napln; }); }
/* o kolik víc svítí čakra díky nejsilnějšímu aktivnímu elixíru oblasti */
function elxZare(id){ var e = elxOblast(id)[0]; return e && e.aktivni ? .04*e.stupen : 0; }

/* body do dne zavedení nových elixírů se počítají dál podle původních pravidel, aby nikomu neklesl level */
var ELX_STARE = [["meditace",7,"temp",3,.05,"all"],["h-pust",7,"count",3,.06,"all"],["fitko",21,"temp",14,.08,"zaklad"],["spanek",30,"temp",14,.05,"all"],["dohody",30,"temp",30,.1,"autentic"],["offline",30,"temp",30,.1,"osobnost"],
  ["h-otuzovani",90,"while",0,.05,"zaklad"],["h-otuzovani",720,"rok",365,.05,"all"],["noalkohol",365,"perm",0,.08,"zaklad"],["meditace",365,"perm",0,.03,"all"]];
function elxStaryBonus(e, den){
  var k = "stare|"+e.join(), p = elxPamet[k];
  if(!p){ p = elxPamet[k] = {rada:{}, od:null}; Object.keys(state.records).filter(function(d){ return isDone(d,e[0]); }).sort().forEach(function(d,i){ p.rada[d] = (p.rada[shiftDate(d,-1)]||0)+1; if(!p.od && (e[2]==="count"?i+1:p.rada[d])>=e[1]) p.od = d; }); }
  if(e[2]==="while") return (p.rada[den]||0)>=e[1] ? e[4] : 0;
  if(!p.od || den<p.od) return 0;
  if(e[2]==="perm") return e[4];
  if(e[2]==="rok") return den<=shiftDate(p.od,e[3]) ? e[4] : 0;
  for(var i=0;i<e[3];i++) if(p.rada[shiftDate(den,-i)]) return e[4];
  return 0;
}
/* násobič bodů oblasti v daný den: funkce návyku */
function elxNasobic(oblastId, den){
  if(den>=state.elixOd) return function(h){ return 1+(elixir(h).bonusy[den]||0); };
  var m = 1; ELX_STARE.forEach(function(e){ if(e[5]==="all"||e[5]===oblastId) m += elxStaryBonus(e,den); });
  return function(){ return m; };
}
/* nový stupeň se oznámí jednou, i když dozrál přes noc */
function elxOznam(){
  var nove = [], prvni = !state.elixVid; if(prvni) state.elixVid = {};
  state.habits.forEach(function(h){ var s = elixir(h).stupen; if(s>(state.elixVid[h.id]||0)){ state.elixVid[h.id] = s; nove.push(elxJmeno(h)+" "+ELX_STUPNE[s-1].n); } });
  if(!nove.length && !prvni) return; save();
  if(nove.length) toast(prvni && nove.length>2 ? "Tvoje dosavadní návyky už mají stupeň u elixírů: "+nove.length : "Nově dozrálo: "+(nove.length>2 ? nove.length+(nove.length>4?" elixírů":" elixíry") : nove.join(", ")));
}

/* ---- kresba ---- */
/* na co elixír působí; určuje tvar a barvu lahvičky, s oblastí návyku nesouvisí. „řád“ = výhoda pro tělo zatím doložená není */
var ELX_UCINEK = {
  srdce:{n:"srdce", c:"#b8405e", t:"M12.5 8V15C4.5 15 2 21.5 4.3 27.5C6.5 33 12 38 16 41C20 38 25.5 33 27.7 27.5C30 21.5 27.5 15 19.5 15V8"},
  svaly:{n:"svaly", c:"#b5673c", t:"M12.5 8V15.5L5 21V34L16 41L27 34V21L19.5 15.5V8"},
  zotaveni:{n:"zotavení", c:"#5f6bb0", t:"M12.5 8V14.5C11 19 3.5 23 3.5 30.5C3.5 37 9 41 16 41S28.5 37 28.5 30.5C28.5 23 21 19 19.5 14.5V8"},
  vaha:{n:"váha", c:"#8c9440", t:"M12.5 8V15C7 16.5 5.5 20 5.5 25V37Q5.5 41 9.5 41H22.5Q26.5 41 26.5 37V25C26.5 20 25 16.5 19.5 15V8"},
  klid:{n:"klid", c:"#3c9a94", t:"M12.5 8V17A12.2 12.2 0 1 0 19.5 17V8"},
  mysl:{n:"mysl", c:"#c79a3a", t:"M12.5 8V17L4.5 36.5Q3 41 7.5 41H24.5Q29 41 27.5 36.5L19.5 17V8"},
  vztahy:{n:"vztahy", c:"#c07a9c", t:"M12.5 8V14C9.5 17 8.5 21 8.5 26C8.5 35 10.5 41 16 41S23.5 35 23.5 26C23.5 21 22.5 17 19.5 14V8"},
  rad:{n:"řád", c:"#8f8371", t:"M12.5 8V13H9.5V38.5Q9.5 41 12 41H20Q22.5 41 22.5 38.5V13H19.5V8"}};
var ELX_PUSOBI = {behkolo:"srdce", noalkohol:"srdce", priroda:"srdce", fitko:"svaly", yoga:"svaly", spanek:"zotaveni", "h-otuzovani":"zotaveni", strava:"vaha", "h-pust":"vaha",
  meditace:"klid", "h-modlitba":"klid", "h-tvoreni":"klid", "h-hrani":"klid", "h-prozitek":"klid", denik:"klid", offline:"klid", vzdelavani:"mysl", palac:"mysl", cteni:"mysl",
  rodina:"vztahy", "h-zena":"vztahy", "h-pratele":"vztahy", "h-sdileni":"vztahy", dailyplan:"rad", "h-finance":"rad", dohody:"rad", porn:"rad", ejakulace:"rad"};
function elxUcinek(h){ return ELX_UCINEK[ELX_PUSOBI[elxKlic(h.id)]||"rad"]; }
/* lahvička elixíru: hladina = cesta k dalšímu stupni, tři rysky pod ní = dosažené stupně, zátka plná = aktivní, jen obrys = spí */
function elxLahev(e){
  var c = "lx"+(++elxPoradi), y = (41-Math.max(e.napln,e.stupen?.16:0)*24).toFixed(1), s = e.stupen, u = elxUcinek(e.h), t = u.t;
  return '<svg class="lah'+(e.aktivni?" akt":s?" spi":"")+'" style="--e:'+u.c+'" viewBox="0 2 32 45" aria-hidden="true"><clipPath id="'+c+'"><path d="'+t+'Z"/></clipPath><path class="sklo" d="'+t+'Z"/>'+
    (e.napln||s?'<g clip-path="url(#'+c+')"><path class="tek" d="M0 '+y+'H32V42H0Z"/><path class="hla" d="M0 '+y+'H32"/></g>':"")+
    '<path class="obr" d="'+t+'M10.8 7.6H21.2"/>'+(s?'<rect class="zat" x="13" y="3.2" width="6" height="4.2" rx="1"/>':"")+'<path class="lesk" d="M11.3 25V34"/>'+[8,13.5,19].map(function(v,i){ return '<path class="rys'+(i<s?" ma":"")+'" d="M'+v+' 45.2h5"/>'; }).join("")+'</svg>';
}
function elxDny(n){ return n===1?"1 splněný den":n<5?n+" splněné dny":n+" splněných dní"; }
function elxStav(e){
  if(e.aktivni) return "aktivní "+ELX_STUPNE[e.stupen-1].n+", body +"+Math.round(ELX_STUPNE[e.stupen-1].bonus*100)+" %";
  if(e.stupen) return "spí, stupeň "+ELX_STUPNE[e.stupen-1].n+" zůstává";
  return e.rytmus ? "zraje, "+e.zralost+" z "+e.dalsi.dni+" dní" : e.zralost ? "čeká na rytmus, zatím "+e.zralost+" z "+e.dalsi.dni+" dní" : e.davky ? "plní se, za 7 dní splněno "+e.davky+" z "+e.cil : e.zapsano ? "čeká na další splněný den" : "čeká na první splněný den";
}
function elxVeta(e){
  var r;
  if(e.rytmus) r = e.vydrzi ? "V rytmu vydrží bez dalšího splnění ještě "+nVdny(e.vydrzi)+"." : "V rytmu je dnes naposledy, zítra bude potřebovat další splněný den.";
  else if(e.typ==="weekly") r = (e.stupen?"Probudí ho ":"Rytmus založí ")+elxDny(e.cil)+" během 7 dní"+(e.cil>1&&e.cil<7?", po sobě být nemusí":"")+". Za posledních 7 dní máš "+e.davky+".";
  else r = (e.stupen?"Probudí ho ":"Do rytmu chybí ")+elxDny(e.chybi)+(e.chybi>1?" po sobě.":".");
  return r+(e.dalsi ? " Stupeň "+e.dalsi.n+" dozraje za "+nVdny(e.dalsi.dni-e.zralost)+" v rytmu"+(e.rytmus?".":", tyto dny se započítají.") : " Dosáhl nejvyššího stupně.")+(e.zmena?" Změněný cíl platí od zítřka.":"");
}
var ELX_AI = "Texty sestavila umělá inteligence podle odkázaných studií. Nenahrazují lékaře.";
var ELX_DUKAZ = {silny:"silné důkazy", stredni:"střední důkazy", slaby:"slabé důkazy"};
function elxZdroj(z){ return '<a href="'+esc(z.u)+'" target="_blank" rel="noopener">'+esc(z.n)+'</a>'; }
function elxDetail(e){
  var h = e.h, v = elxVeda(h.id), o = VEDA.oblasti[h.area];
  return '<div class="ld"><p>'+esc(elxVeta(e))+'</p><p class="dr">'+esc(elxCisla(h))+'</p>'+(e.dalsi?'<div class="lp"><i style="width:'+Math.round(e.napln*100)+'%"></i></div>':"")+
    (habitMotiv(h)?'<p class="cit">„'+esc(habitMotiv(h))+'“</p>':"")+(v ? '<p><b>'+(elxUcinek(h)===ELX_UCINEK.rad?"Co ti přináší":"Výhoda, "+elxUcinek(h).n)+':</b> '+esc(v.dopad)+'</p><h4>Vědec <small>'+esc(o.vedec.obor)+", "+ELX_DUKAZ[v.dukaz]+'</small></h4><p>'+esc(v.veda)+'</p><p class="zd">'+[v.zdroj].concat(v.dalsi||[]).map(elxZdroj).join("<br>")+'</p><h4>Odborník z praxe <small>'+esc(o.odbornik.obor)+'</small></h4><p>'+esc(v.praxe)+'</p>'+(v.pozor?'<p class="po"><b>Pozor:</b> '+esc(v.pozor)+'</p>':"")
       : '<p>Vlastní návyk zatím nemá rozbor od vědce. Elixír se plní stejně jako ostatní.</p>')+
    (isDone(todayISO(),h.id)?'<p class="dr">Dnešek je zapsaný.</p>':'<button class="spl" data-davka="'+esc(h.id)+'">Dnes splněno</button>')+(v?'<p class="dr">'+ELX_AI+'</p>':"")+'</div>';
}
/* posledních 7 dní, dnešek vpravo */
function elxTyden(h){ var n = 0, t = ""; for(var k=6;k>=0;k--){ var m = isDone(shiftDate(todayISO(),-k),h.id); if(m) n++; t += '<i'+(m?' class="ma"':"")+'></i>'; } return '<span class="tyd" role="img" aria-label="Za 7 dní splněno '+n+'×">'+t+'</span>'; }
function elxCisla(h){ var n = 0, s = habitStreak(h); for(var k=0;k<30;k++) if(isDone(shiftDate(todayISO(),-k),h.id)) n++; return "Za 30 dní splněno "+n+"×. "+(s?"Série "+obSerie(h,s)+", ":"Série teď neběží, ")+"rekord "+obSerie(h,Math.max(s,longestStreak(h)))+"."; }
/* Oblasti: řádek je návyk oblasti, lahvička vpravo je elixír, který za něj zraje */
function elxRadky(id){
  return elxOblast(id).map(function(e){ var o = elxOtevreny===e.h.id;
    return '<div class="lr"><button data-elx="'+esc(e.h.id)+'" aria-expanded="'+o+'"><span><b>'+esc(e.h.name)+'</b>'+elxTyden(e.h)+'<small>'+esc(elxJmeno(e.h))+': '+esc(elxStav(e))+'</small></span>'+elxLahev(e)+'</button>'+(o?elxDetail(e):"")+'</div>'; }).join("");
}
var ELX_POLICE = 8, elxVse = false;
/* Přehled: police s elixíry, napřed aktivní, pak ty nejblíž dozrání. S vybranou čakrou nesouvisí. */
function renderElixiry(){
  elxOznam(); renderElxCile();
  var vse = state.habits.map(elixir).sort(function(a,b){ return (b.aktivni-a.aktivni) || b.stupen-a.stupen || b.napln-a.napln; }), akt = vse.filter(function(e){ return e.aktivni; }), o = vse.filter(function(e){ return e.h.id===elxOtevreny; })[0], na = [];
  akt.forEach(function(e){ var u = elxUcinek(e.h); if(u!==ELX_UCINEK.rad && na.indexOf(u.n)<0) na.push(u.n); });
  document.getElementById("elxN").textContent = vse.length ? akt.length+" z "+vse.length+" aktivních" : "";
  document.getElementById("elxP").textContent = !vse.length ? "Za plnění návyků tu budou zrát elixíry." : na.length ? "Aktivní elixíry máš pro: "+na.join(", ")+"." : "Elixír získáš pravidelným plněním návyku. První dozraje za 21 dní v rytmu.";
  document.getElementById("elx").innerHTML = (elxVse?vse:vse.slice(0,ELX_POLICE)).map(function(e){ var on = e===o;
    return '<button data-lahev="'+esc(e.h.id)+'" class="'+(on?"on":"")+(e.aktivni?"":" ne")+'" aria-expanded="'+on+'" aria-label="'+esc(elxJmeno(e.h)+", "+elxUcinek(e.h).n+", za návyk "+e.h.name+", "+elxStav(e))+'">'+elxLahev(e)+'<b>'+esc(elxJmeno(e.h))+'</b><span>'+elxUcinek(e.h).n+'</span></button>'; }).join("")+
    (vse.length>ELX_POLICE?'<button class="odk" data-elxvse>'+(elxVse?"Zobrazit méně":"Zobrazit všechny: "+vse.length)+'</button>':"");
  document.getElementById("elxR").innerHTML = o ? '<div class="eh"><h3>'+esc(elxJmeno(o.h))+'</h3><p>Za návyk '+esc(o.h.name)+': '+esc(elxStav(o))+'</p></div>'+elxDetail(o) : "";
}
function renderElixiryOblasti(){
  var o = VEDA.oblasti[selArea];
  document.getElementById("elixirBar").innerHTML = elxRadky(selArea)||'<p class="dr">V této oblasti zatím nemáš návyk. Přidáš ho v Nastavení.</p>';
  document.getElementById("vedaOblast").innerHTML = '<h4>Vědec <small>'+esc(o.vedec.obor)+'</small></h4><p>'+esc(o.vedec.text)+'</p><p class="zd">'+elxZdroj(o.zdroj)+'</p><h4>Odborník z praxe <small>'+esc(o.odbornik.obor)+'</small></h4><p>'+esc(o.odbornik.text)+'</p><p class="dr">'+ELX_AI+'</p>';
}
function initElixiry(){
  document.querySelector("main").addEventListener("click",function(e){
    var l = e.target.closest("[data-lahev]"), r = e.target.closest("[data-elx]"), d = e.target.closest("[data-davka]"), v = e.target.closest("[data-elxvse]"), id; if(!l && !r && !d && !v) return;
    if(v){ elxVse = !elxVse; renderElixiry(); document.querySelector("[data-elxvse]").focus({preventScroll:true}); return; }
    if(d){ id = d.dataset.davka; setVal(todayISO(),id,1); elxPoZapisu(state.habits.filter(function(h){ return h.id===id; })[0]); } else id = l?l.dataset.lahev:r.dataset.elx;
    elxOtevreny = !d && elxOtevreny===id ? null : id;
    vykresli();
    if(d && stranka==="prehled") jiskra(state.habits.filter(function(h){ return h.id===id; })[0].area);
    var c = [].filter.call(document.querySelectorAll("#view-"+stranka+" [data-lahev],#view-"+stranka+" [data-elx]"),function(x){ return (x.dataset.lahev||x.dataset.elx)===id; })[0]; if(c) c.focus({preventScroll:true});
    var x = document.querySelector("#view-"+stranka+" .ld"); if(elxOtevreny && !d && x && x.getBoundingClientRect().top>innerHeight-220) x.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  });
}

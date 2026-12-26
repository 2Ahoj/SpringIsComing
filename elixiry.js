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

/* stav elixíru k dnešku a bonus každého dne s dávkou */
function elixir(h){
  var dnes = todayISO(), klic = h.id+"|"+dnes; if(elxPamet[klic]) return elxPamet[klic];
  var dnesni = elxPravidlo(h,dnes), T = dnesni.cil, dny = Object.keys(state.records).filter(function(d){ return d<=dnes && isDone(d,h.id); }).sort(), ma = {}, bonus = {}, zr = 0, okno = 0, drive = -1, M = [], B = [], sB = 0;
  dny.forEach(function(d){ ma[d] = 1; });
  if(dny.length) for(var d=dny[0], i=0; d<=dnes; d=shiftDate(d,1), i++){
    M[i] = ma[d]||0; B[i] = 0; okno += M[i]-(M[i-7]||0); sB -= B[i-7]||0; var pr = elxPravidlo(h,d); if(okno<pr.cil || (d===dnes && !M[i])) continue;   /* dnešek se započte splněním, jinak až skončí */
    var od0 = i; if(drive!==i-1) for(var k0=6;k0>0;k0--) if(M[i-k0] && i-k0>drive){ od0 = i-k0; break; }
    zr += i-od0+1; drive = i;
    var s = elxStupen(zr); if(M[i] && s && (pr.typ!=="weekly" || sB<pr.cil)){ bonus[d] = ELX_STUPNE[s-1].bonus; B[i] = 1; sB++; }
  }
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
/* lahvička: každá oblast má svůj tvar; hladina = cesta k dalšímu stupni, tři rysky pod ní = dosažené stupně, zátka plná = aktivní, jen obrys = spí */
var ELX_TVAR = {
  zaklad:"M12.5 8V15C7 16.5 5.5 20 5.5 25V37Q5.5 41 9.5 41H22.5Q26.5 41 26.5 37V25C26.5 20 25 16.5 19.5 15V8", radost:"M12.5 8V17A12.2 12.2 0 1 0 19.5 17V8", osobnost:"M12.5 8V17L4.5 36.5Q3 41 7.5 41H24.5Q29 41 27.5 36.5L19.5 17V8",
  laska:"M12.5 8V15C4.5 15 2 21.5 4.3 27.5C6.5 33 12 38 16 41C20 38 25.5 33 27.7 27.5C30 21.5 27.5 15 19.5 15V8", autentic:"M12.5 8V14C9.5 17 8.5 21 8.5 26C8.5 35 10.5 41 16 41S23.5 35 23.5 26C23.5 21 22.5 17 19.5 14V8",
  mentalita:"M12.5 8V15.500L5 21V34L16 41L27 34V21L19.5 15.500V8", duchovni:"M12.5 8V14.500C11 19 3.5 23 3.5 30.500C3.5 37 9 41 16 41S28.5 37 28.5 30.500C28.5 23 21 19 19.5 14.500V8"};
function elxLahev(oblastId, e){
  var c = "lx"+(++elxPoradi), y = (41-(e?Math.max(e.napln,e.stupen?.16:0):0)*24).toFixed(1), s = e?e.stupen:0, t = ELX_TVAR[oblastId]||ELX_TVAR.zaklad;
  return '<svg class="lah'+(e&&e.aktivni?" akt":e&&s?" spi":"")+'" viewBox="0 2 32 45" aria-hidden="true"><clipPath id="'+c+'"><path d="'+t+'Z"/></clipPath><path class="sklo" d="'+t+'Z"/>'+
    (e&&(e.napln||s)?'<g clip-path="url(#'+c+')"><path class="tek" d="M0 '+y+'H32V42H0Z"/><path class="hla" d="M0 '+y+'H32"/></g>':"")+
    '<path class="obr" d="'+t+'M10.8 7.6H21.2"/>'+(s?'<rect class="zat" x="13" y="3.2" width="6" height="4.2" rx="1"/>':"")+'<path class="lesk" d="M11.3 25V34"/>'+[8,13.5,19].map(function(v,i){ return '<path class="rys'+(i<s?" ma":"")+'" d="M'+v+' 45.200h5"/>'; }).join("")+'</svg>';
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
    (habitMotiv(h)?'<p class="cit">„'+esc(habitMotiv(h))+'“</p>':"")+(v ? '<p>'+esc(v.dopad)+'</p><h4>Vědec <small>'+esc(o.vedec.obor)+", "+ELX_DUKAZ[v.dukaz]+'</small></h4><p>'+esc(v.veda)+'</p><p class="zd">'+[v.zdroj].concat(v.dalsi||[]).map(elxZdroj).join("<br>")+'</p><h4>Odborník z praxe <small>'+esc(o.odbornik.obor)+'</small></h4><p>'+esc(v.praxe)+'</p>'+(v.pozor?'<p class="po"><b>Pozor:</b> '+esc(v.pozor)+'</p>':"")
       : '<p>Vlastní návyk zatím nemá rozbor od vědce. Elixír se plní stejně jako ostatní.</p>')+
    (isDone(todayISO(),h.id)?'<p class="dr">Dnešek je zapsaný.</p>':'<button class="spl" data-davka="'+esc(h.id)+'">Dnes splněno</button>')+(v?'<p class="dr">'+ELX_AI+'</p>':"")+'</div>';
}
/* posledních 7 dní, dnešek vpravo */
function elxTyden(h){ var n = 0, t = ""; for(var k=6;k>=0;k--){ var m = isDone(shiftDate(todayISO(),-k),h.id); if(m) n++; t += '<i'+(m?' class="ma"':"")+'></i>'; } return '<span class="tyd" role="img" aria-label="Za 7 dní splněno '+n+'×">'+t+'</span>'; }
function elxCisla(h){ var n = 0, s = habitStreak(h); for(var k=0;k<30;k++) if(isDone(shiftDate(todayISO(),-k),h.id)) n++; return "Za 30 dní splněno "+n+"×. "+(s?"Série "+obSerie(h,s)+", ":"Série teď neběží, ")+"rekord "+obSerie(h,Math.max(s,longestStreak(h)))+"."; }
function elxRadky(id){
  return elxOblast(id).map(function(e){ var o = elxOtevreny===e.h.id;
    return '<div class="lr" style="--c:'+oblast(id).color+'"><button data-elx="'+esc(e.h.id)+'" aria-expanded="'+o+'">'+elxLahev(id,e)+'<span><b>'+esc(elxJmeno(e.h))+'</b><small>'+esc(e.h.name)+': '+esc(elxStav(e))+'</small>'+elxTyden(e.h)+'</span></button>'+(o?elxDetail(e):"")+'</div>'; }).join("");
}
/* Přehled: pod každou čakrou nejsilnější elixír oblasti, po výběru oblasti všechny */
function renderElixiry(){
  elxOznam();
  var vse = state.habits.map(elixir), n = vse.filter(function(e){ return e.aktivni; }).length, sel = openChakraArea;
  document.getElementById("elxN").textContent = vse.length ? n+" z "+vse.length+" aktivních" : "";
  document.getElementById("elx").innerHTML = AREAS.map(function(a){ var E = elxOblast(a.id), k = E.filter(function(e){ return e.aktivni; }).length;
    return '<button data-lahev="'+a.id+'" style="--c:'+a.color+'"'+(E.length?"":" disabled")+' class="'+(sel===a.id?"on":"")+'" aria-pressed="'+(sel===a.id)+'" aria-label="Elixíry '+esc(a.name)+", aktivní "+k+" z "+E.length+'">'+elxLahev(a.id,E[0])+'<span>'+(E.length?k+"/"+E.length:"–")+'</span></button>'; }).join("");
  document.getElementById("elxR").innerHTML = sel ? elxRadky(sel) : "";
}
function renderElixiryOblasti(){
  var o = VEDA.oblasti[selArea];
  document.getElementById("elixirBar").innerHTML = elxRadky(selArea)||'<p class="dr">V této oblasti zatím nemáš návyk. Přidáš ho v Nastavení.</p>';
  document.getElementById("vedaOblast").innerHTML = '<h4>Vědec <small>'+esc(o.vedec.obor)+'</small></h4><p>'+esc(o.vedec.text)+'</p><p class="zd">'+elxZdroj(o.zdroj)+'</p><h4>Odborník z praxe <small>'+esc(o.odbornik.obor)+'</small></h4><p>'+esc(o.odbornik.text)+'</p><p class="dr">'+ELX_AI+'</p>';
}
function initElixiry(){
  document.querySelector("main").addEventListener("click",function(e){
    var l = e.target.closest("[data-lahev]"), r = e.target.closest("[data-elx]"), d = e.target.closest("[data-davka]"), id; if(!l && !r && !d) return;
    if(l){ var a = l.dataset.lahev, stejna = openChakraArea===a; openChakraArea = stejna?null:a; elxOtevreny = stejna?null:elxOblast(a)[0].h.id; }
    else if(r) elxOtevreny = elxOtevreny===r.dataset.elx?null:r.dataset.elx;
    else { id = d.dataset.davka; setVal(todayISO(),id,1); elxOtevreny = id; }
    vykresli();
    if(d && stranka==="prehled") jiskra(state.habits.filter(function(h){ return h.id===id; })[0].area);
    var c = document.querySelector("#view-"+stranka+(l?' [data-lahev="'+l.dataset.lahev+'"]':' [data-elx="'+(r?r.dataset.elx:id)+'"]')); if(c) c.focus({preventScroll:true});
    if(elxOtevreny){ var x = document.querySelector("#view-"+stranka+' [aria-expanded="true"][data-elx]'); if(x && x.getBoundingClientRect().bottom>innerHeight-150) x.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}); }
  });
}

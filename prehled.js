/* PŘEHLED – postava s čakrami a dnešek na jednom místě. Data jen čte ze state; návyk zapisuje přes setVal/toggle. */
/* svislé pozice čaker na postavě (% výšky) */
var CHAKRA_Y = {duchovni:26, mentalita:30, autentic:37, laska:44, osobnost:51, radost:56, zaklad:61};
var postava = null, postavaStav = "";

function oblast(id){ return AREAS.filter(function(a){ return a.id===id; })[0]; }
function nVdny(n){ return n===1?"1 den":n>1&&n<5?n+" dny":n+" dní"; }
function nTydny(n){ return n===1?"1 týden":n>1&&n<5?n+" týdny":n+" týdnů"; }
/* splnění návyku za posledních 7 dní 0–1; týdenní návyk proti svému cíli */
function navykTyden(h){
  var n = 0, d = todayISO(); for(var k=0;k<7;k++) if(isDone(shiftDate(d,-k),h.id)) n++;
  return Math.min(1, n/(h.type==="weekly"?Math.max(1,+h.weeklyTarget||1):7));
}
function oblastTyden(id){ var hs = areaHabits(id); return hs.length ? hs.reduce(function(s,h){ return s+navykTyden(h); },0)/hs.length : 0; }
/* záře čakry = kapacita × aktivita.
   Kapacita roste s levelem (L1 25 %, L4 57 %, L10 77 %) a stejnou měrou roste i podíl, který vydrží bez péče.
   Zbytek aktivity dá péče: posledních 7 dní, dnešní impuls a aktivní elixír. Dlouho budovaná čakra tak i po týdnu pauzy svítí víc než nová s plnou péčí. */
function levelPlynule(id){ return areaLevel(id)+(areaQuestPending(id)?1:areaLevelProgress(id)); }
function cakra(L, pece){ var k = L/(L+3), klid = .9*k, akt = klid+(1-klid)*Math.min(1,pece); return {kapacita:k, aktivita:akt, zare:.12+.88*k*akt}; }
function cakraStav(id){ return cakra(levelPlynule(id), oblastTyden(id)+BUCKET_WEIGHT*areaBucket(id)+elxZare(id)); }
function zare(id){ return cakraStav(id).zare; }
/* co v oblasti navrhnout: dnes nesplněný návyk s nejmenším plněním, hlavní napřed */
function navrhNavyku(id){
  var dnes = todayISO();
  return areaHabits(id).filter(function(h){ return !isDone(dnes,h.id); }).map(function(h){ return {h:h, p:navykTyden(h)}; })
    .sort(function(a,b){ return (a.p>=1?1:0)-(b.p>=1?1:0) || (b.h.main?1:0)-(a.h.main?1:0) || a.p-b.p; }).map(function(x){ return x.h; })[0]||null;
}
function nejslabsi(){
  return AREAS.filter(function(a){ return areaHabits(a.id).length; }).map(function(a){ return {a:a.id, p:oblastTyden(a.id)}; }).sort(function(a,b){ return a.p-b.p; }).map(function(x){ return x.a; })[0]||null;
}

function initPrehled(){
  var f = document.getElementById("fig");
  f.innerHTML = '<div id="aura"></div>'+
    AREAS.map(function(a){ return '<div class="z" data-o="'+a.id+'" style="top:'+CHAKRA_Y[a.id]+'%;--c:'+a.color+'"><i></i><i></i></div>'; }).join("")+
    '<div class="telo" role="img" aria-label="Postava s hlavou z neuronů"></div>'+
    AREAS.map(function(a){ return (CHAKRA_Y[a.id]>=34?'<div class="t" data-o="'+a.id+'" style="top:'+CHAKRA_Y[a.id]+'%;--c:'+a.color+'"><i></i><i></i></div>':"")+   /* v hlavě svítí jen zezadu, neurony zůstanou čisté */
      '<button data-a="'+a.id+'" style="top:'+CHAKRA_Y[a.id]+'%" aria-label="'+esc(chakraByArea(a.id).cak)+', '+esc(a.name)+'"></button>'; }).join("")+
    '<div id="stit" hidden></div>';
  document.getElementById("obl").innerHTML = AREAS.map(function(a){ return '<button data-a="'+a.id+'" style="--c:'+a.color+'" aria-label="'+esc(a.name)+'"><u></u><span><b>'+esc(a.name)+'</b><i></i></span></button>'; }).join("");
  function vyber(e){ var b = e.target.closest("[data-a]"); if(!b) return; if(stranka==="oblasti"){ obVyber(b.dataset.a,true); return; } openChakraArea = openChakraArea===b.dataset.a?null:b.dataset.a; openChakraState = null; chakraVic = false; renderOverview(); if(e.currentTarget.id==="obl") window.scrollTo(0,0); }
  f.addEventListener("click",vyber); document.getElementById("obl").addEventListener("click",vyber);
  document.getElementById("sp").addEventListener("click",function(){
    var h = state.habits.filter(function(x){ return x.id===document.getElementById("sp").dataset.h; })[0]; if(!h) return;
    openChakraArea = h.area; setVal(todayISO(),h.id,1); elxPoZapisu(h); renderOverview(); jiskra(h.area);
  });
  /* klepnutí vedle postavy zruší výběr oblasti; karty, tlačítka a detail ho nechají být */
  document.addEventListener("click",function(e){
    if(!openChakraArea || stranka!=="prehled" || !e.target.isConnected || e.target.closest("button,a,input,label,select,textarea,summary,.card,#det,#elx,nav")) return;
    openChakraArea = null; openChakraState = null; chakraVic = false; renderOverview();
  });
  document.getElementById("vic").addEventListener("click",function(){ chakraVic = !chakraVic; renderOverview(); });
  document.getElementById("nav2").addEventListener("change",function(e){
    var h = state.habits.filter(function(x){ return x.id===e.target.dataset.h; })[0]; if(!h) return;
    setVal(todayISO(),h.id,e.target.checked?1:0); elxPoZapisu(h); renderOverview(); if(e.target.checked) jiskra(h.area);
    var n = document.querySelector('#nav2 [data-h="'+h.id+'"]'); if(n) n.focus({preventScroll:true});
  });
  document.getElementById("view-prehled").addEventListener("click",function(e){ var b = e.target.closest("[data-jdi]"); if(!b) return; otevri(b.dataset.jdi);
    if(b.id==="questOdkaz") obNaUkol(); });
}
var chakraVic = false;

/* z čakry vyletí jiskra do neuronů */
function jiskra(id){
  var f = document.getElementById("fig"); if(matchMedia("(prefers-reduced-motion: reduce)").matches || !f.animate) return;
  var e = document.createElement("div"), v = (CHAKRA_Y[id]-22)/100*f.clientHeight; e.className = "jis"; e.style.cssText = "top:"+CHAKRA_Y[id]+"%;--c:"+oblast(id).color; f.appendChild(e);
  e.animate([{transform:"scale(.3)",opacity:0},{transform:"scale(1.5)",opacity:1,offset:.25},{transform:"translateY("+(-v*.75)+"px) scale(.8)",opacity:.9,offset:.8},{transform:"translateY("+(-v)+"px) scale(3)",opacity:0}],
    {duration:1500,easing:"ease-in-out"}).onfinish = function(){ e.remove(); };
}
function hexA(hex,a){ return "rgba("+parseInt(hex.slice(1,3),16)+","+parseInt(hex.slice(3,5),16)+","+parseInt(hex.slice(5,7),16)+","+a.toFixed(3)+")"; }

/* proužek oblastí v hlavičce, společný pro Přehled a Oblasti */
function renderPruh(sel){
  AREAS.forEach(function(a){ var b = document.querySelector('#obl [data-a="'+a.id+'"]'), on = sel===a.id, L = areaLevel(a.id);
    b.style.setProperty("--g",oblastTyden(a.id).toFixed(3)); b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); b.querySelector("i").textContent = "L"+L; b.setAttribute("aria-label",a.name+", level "+L); });
}
function renderPostava(){
  var sel = openChakraArea, tuk = teloTuk(state.telo), fig = tuk?Postava.figuraTuk(tuk.v):null, tma = Vzhled.tma();
  var z = {uroven:Math.max(1,Math.floor(playerLevel())), telo:fig, svetle:!tma, vzhled:{paleta:state.vzhled.paleta}}, stav = JSON.stringify(z);
  if(!postava) postava = Postava.pripoj(document.querySelector("#fig>.telo"),z); else if(stav!==postavaStav) postava.nastav(z);
  postavaStav = stav; renderPruh(sel);
  AREAS.forEach(function(a){
    var g = zare(a.id).toFixed(3);
    document.querySelectorAll('#fig [data-o="'+a.id+'"]').forEach(function(e){ e.style.setProperty("--g",g); e.classList.toggle("on",sel===a.id); });
  });
  document.getElementById("fig").classList.toggle("vyb",!!sel);
  document.getElementById("aura").style.background = "linear-gradient("+AREAS.slice().reverse().map(function(a){
    return hexA(a.color,(!sel||sel===a.id?.1+.34*zare(a.id):.04)*(tma?.8:1))+" "+(CHAKRA_Y[a.id]*1.45-22).toFixed(1)+"%"; }).join()+")";
  var s = document.getElementById("stit"); s.hidden = !sel;
  if(sel){ s.style.cssText = "top:"+CHAKRA_Y[sel]+"%;--c:"+oblast(sel).color; s.innerHTML = "<b>"+esc(oblast(sel).name)+"</b>level "+areaLevel(sel)+"<br>aktivita "+Math.round(cakraStav(sel).aktivita*100)+" %"; }
}
function renderVyber(){
  var sel = openChakraArea, id = sel||nejslabsi(), h = id&&navrhNavyku(id), dnes = todayISO(), t = document.getElementById("dt"), b = document.getElementById("sp"), v = document.getElementById("vic");
  var hs = id?areaHabits(id):[], n = hs.filter(function(x){ return isDone(dnes,x.id); }).length, cisla = "Za 7 dní splněno "+Math.round(oblastTyden(id)*100)+" %, dnes "+n+" z "+hs.length+".";
  t.innerHTML = !id ? "<h3>Zatím bez návyků</h3><p>Přidej první v Nastavení.</p>" :
    !hs.length ? "<h3>"+esc(chakraByArea(id).cak)+"</h3><p>V této oblasti zatím nemáš žádný návyk. Přidáš ho v Nastavení.</p>" :
    "<h3>"+(sel?esc(chakraByArea(id).cak):"Nejvíc pozornosti chce "+esc(oblast(id).name))+"</h3><p>"+cisla+"</p>"+(sel?"":'<p class="dr">'+esc(teloPostavaPopis(teloTuk(state.telo),Math.max(1,Math.floor(playerLevel()))))+"</p>");
  b.hidden = !h; if(h){ b.dataset.h = h.id; b.textContent = "Splnit dnes: "+h.name; }
  v.hidden = !sel; v.textContent = chakraVic?"Skrýt popis čakry":"Popis čakry"; v.setAttribute("aria-expanded",chakraVic);
  if(sel && chakraVic) renderChakraDetail(); else document.getElementById("chakraDetail").innerHTML = "";
}
function renderNavykyDne(){
  var sel = openChakraArea, dnes = todayISO(), hlavni = state.habits.filter(function(h){ return h.main; }), hs = sel ? areaHabits(sel) : hlavni.length ? hlavni : state.habits.slice(0,8);
  hs = hs.slice().sort(function(a,b){ return (b.main?1:0)-(a.main?1:0); });
  document.getElementById("nNadpis").textContent = sel ? "Návyky: "+oblast(sel).name : hlavni.length ? "Hlavní návyky" : "Návyky";
  document.getElementById("nPocet").textContent = hs.filter(function(h){ return isDone(dnes,h.id); }).length+" z "+hs.length;
  document.getElementById("nav2").innerHTML = hs.map(function(h){
    var s = habitStreak(h), v = val(dnes,h.id), a = oblast(h.area)||AREAS[0], p = [sel?null:a.name];
    if(h.type==="weekly") p.push("týdně "+thisWeekCount(h.id)+"/"+(+h.weeklyTarget||1));
    if(h.scoring==="levels" && v) p.push("úroveň "+v);
    if(s) p.push("série "+(h.type==="weekly"?nTydny(s):nVdny(s)));
    return '<label class="r" style="--c:'+a.color+'"><input type="checkbox" data-h="'+esc(h.id)+'"'+(v>=1?" checked":"")+'><span>'+esc(h.name)+"<small>"+esc(p.filter(Boolean).join(", "))+"</small></span></label>";
  }).join("")||'<p class="dr">Žádné návyky.</p>';
}
function cara(r){
  if(r.length<2) return "";
  var od = fromISO(shiftDate(todayISO(),-13)), v = r.map(function(x){ return x.v; }), m = Math.min.apply(null,v), q = Math.max.apply(null,v)-m;
  return '<svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+r.map(function(x){
    return (2+Math.round((fromISO(x.d)-od)/864e5)/13*96).toFixed(1)+","+(q?30-(x.v-m)/q*26:17).toFixed(1); }).join(" ")+
    '" fill="none" stroke="var(--gold)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
function renderTeloKarta(){
  var od = shiftDate(todayISO(),-13), nic = true, h = ["vaha","tuk","tepklid","spanek"].map(function(id){
    var p = TELO_POLE.filter(function(q){ return q.id===id; })[0], r = teloRada(state.telo,id), a = r[r.length-1], o = r.filter(function(x){ return x.d>=od; }), z = o.length>1?a.v-o[0].v:null;
    if(a) nic = false;
    return "<div><span>"+p.n+"</span><b>"+(a?teloFmt(p,a.v).replace(" /min",""):"–")+"</b><span>"+(z!==null?(z>0?"+":z<0?"−":"±")+teloFmt({des:p.des,j:""},Math.abs(z))+" za 14 dní":a?+a.d.slice(8)+". "+(+a.d.slice(5,7))+".":"zatím nic")+"</span>"+cara(o)+"</div>";
  }).join("");
  document.getElementById("mer").innerHTML = nic ? '<p class="dr" style="grid-column:1/-1">Zatím žádné měření. Zapiš váhu nebo nahraj soubor z Garminu či z váhy.</p>' : h;
}
function renderFinKarta(){
  var m = todayISO().slice(0,7), s = finSouhrn(finVse(),m), w = monthWork(m), n = fakNezaplaceno(), p = s.prijem?Math.round(s.vydaj/s.prijem*100):0;
  document.getElementById("finK").innerHTML = '<div class="big">'+fmtKc(w.money||s.prijem)+'</div><p class="dr">'+(w.money?'vyděláno prací, '+String(Math.round(w.hours*100)/100).replace(".",",")+' h':'přijato tento měsíc')+'</p>'+
    (s.prijem?'<div class="pruh"><i style="width:'+Math.min(100,p)+'%"></i></div>':"")+'<p class="dr">'+(w.money?'přijato '+fmtKc(s.prijem)+', ':'')+(s.vyplata?"výplata "+fmtKc(s.vyplata)+", ":"")+"výdaje "+fmtKc(s.vydaj)+'</p>'+
    (n.n?'<p class="dr">na faktury čeká '+kcPresne(n.kc)+(n.po?', <b style="color:var(--cerv)">po splatnosti '+kcPresne(n.po)+'</b>':"")+'</p>':"");
}
function renderDny(){
  var sel = openChakraArea, d = shiftDate(todayISO(),-13), n = state.habits.length||1, h = "", l = "", s = 0;
  for(var i=0;i<14;i++, d=shiftDate(d,1)){
    s += dayPct(d); l += "<span>"+(+d.slice(8))+"</span>";
    h += "<div>"+AREAS.map(function(a){ var k = areaHabits(a.id).filter(function(x){ return isDone(d,x.id); }).length;
      return k?'<i style="height:'+(k/n*96).toFixed(1)+'px;background:'+a.color+(sel&&sel!==a.id?";opacity:.2":"")+'" title="'+esc(a.name)+": "+k+'"></i>':""; }).join("")+"</div>";
  }
  document.getElementById("dny").innerHTML = h; document.getElementById("dnl").innerHTML = l; document.getElementById("dn").textContent = "splněno "+Math.round(s/14)+" %";
}
/* celkový level = průměr levelů sedmi oblastí zaokrouhlený dolů; levely oblastí jsou zvlášť v hlavičce */
function renderLevel(){
  var s = 0, n = AREAS.length; AREAS.forEach(function(a){ s += areaLevel(a.id); });
  var L = Math.floor(s/n), ch = (L+1)*n-s, q = AREAS.filter(function(a){ return obCeka(a.id); })[0], b = AREAS.map(function(a){ return {a:a, p:areaLevelProgress(a.id)}; }).sort(function(x,y){ return y.p-x.p; })[0];
  document.getElementById("lvlC").textContent = L; document.getElementById("lvlP").style.width = Math.round((n-ch)/n*100)+"%";
  document.getElementById("lvlT").textContent = "Do levelu "+(L+1)+" chybí "+(ch===1?"1 level":ch<5?ch+" levely":ch+" levelů")+" v oblastech. "+(q?"Hned postoupíš questem v oblasti "+q.name+".":"Nejblíž je "+b.a.name+", "+Math.round(b.p*100)+" % cesty.");
}
/* rok po měsících: všechny oblasti vedle sebe, nebo jeden návyk */
var nmRok = null, nmCo = "", nmMes = null;
function renderNavMes(){
  var dnes = todayISO().slice(0,7), D = Object.keys(state.records).filter(function(d){ return /^\d{4}-/.test(d); }).sort(), min = D.length?+D[0].slice(0,4):+dnes.slice(0,4), max = +dnes.slice(0,4), h = state.habits.filter(function(x){ return x.id===nmCo; })[0], M = [];
  nmRok = Math.min(max,Math.max(min,nmRok||max)); if(!h) nmCo = ""; if(!nmMes || +nmMes.slice(0,4)!==nmRok) nmMes = nmRok===max?dnes:nmRok+"-12";
  document.getElementById("nmLbl").textContent = nmRok; document.getElementById("nmPred").disabled = nmRok<=min; document.getElementById("nmDalsi").disabled = nmRok>=max;
  document.getElementById("nmCo").innerHTML = '<option value="">Všechny oblasti</option>'+AREAS.map(function(a){ var q = areaHabits(a.id); return q.length?'<optgroup label="'+esc(a.name)+'">'+q.map(function(x){ return '<option value="'+esc(x.id)+'"'+(x.id===nmCo?" selected":"")+'>'+esc(x.name)+'</option>'; }).join("")+'</optgroup>':""; }).join("");
  var R = h ? [{n:h.name, c:(oblast(h.area)||AREAS[0]).color, hs:[h]}] : AREAS.map(function(a){ return {n:a.name, c:a.color, hs:areaHabits(a.id)}; }).filter(function(x){ return x.hs.length; });
  for(var i=1;i<=12;i++){ var ym = nmRok+"-"+p2(i); M.push({ym:ym, p:ym>dnes?[]:R.map(function(r){ return obPlneni(r.hs,ym); })}); }
  document.getElementById("nmGraf").innerHTML = M.map(function(m,i){ var on = m.ym===nmMes; return '<button data-nm="'+m.ym+'" class="'+(on?"on":"")+(h?" jen":"")+'" aria-pressed="'+on+'" aria-label="'+MONTHS_NOM[i]+(h&&m.p[0]!=null?": "+m.p[0]+" %":"")+'">'+(h?'<b>'+(m.p[0]!=null?m.p[0]:"")+'</b>':"")+'<span class="sl">'+m.p.map(function(p,k){ return '<i style="height:'+Math.max(2,p||0)+'%;background:'+R[k].c+'"></i>'; }).join("")+'</span><span>'+MN_SHORT[i]+'</span></button>'; }).join("");
  var v = M.filter(function(m){ return m.ym===nmMes; })[0];
  document.getElementById("nmHod").innerHTML = '<b>'+finJm(nmMes)+'</b>'+(v.p.length?R.map(function(r,k){ return '<span><i style="background:'+r.c+'"></i>'+esc(r.n)+' <b>'+(v.p[k]===null?"–":v.p[k]+" %")+'</b></span>'; }).join(""):'<span>Měsíc teprve přijde.</span>');
}
function initNavMes(){
  var $ = function(i){ return document.getElementById(i); };
  $("nmPred").addEventListener("click",function(){ nmRok--; renderNavMes(); }); $("nmDalsi").addEventListener("click",function(){ nmRok++; renderNavMes(); });
  $("nmCo").addEventListener("change",function(){ nmCo = this.value; renderNavMes(); });
  $("nmGraf").addEventListener("click",function(e){ var b = e.target.closest("[data-nm]"); if(!b) return; nmMes = b.dataset.nm; renderNavMes(); document.querySelector('#nmGraf [data-nm="'+nmMes+'"]').focus({preventScroll:true}); });
  $("elxHlidej").addEventListener("click",function(){ $("elxCil").scrollIntoView({block:"center"}); });
}
function renderOverview(){
  var d = new Date(), dnes = todayISO(), q = CITATY[dayOfYear()%CITATY.length], ceka = window.QUESTS?AREAS.filter(function(a){ return areaQuestPending(a.id) && areaQuests(a.id); }).length:0;
  document.getElementById("den").textContent = DAYS[d.getDay()]+" "+d.getDate()+". "+MONTHS[d.getMonth()];
  document.getElementById("sou").textContent = "Dnes hotovo "+state.habits.filter(function(h){ return isDone(dnes,h.id); }).length+" z "+state.habits.length+" návyků";
  document.getElementById("citatDne").innerHTML = "„"+esc(q.t)+"“ <b>"+esc(q.a)+"</b>";
  var b = document.getElementById("questOdkaz"); b.hidden = !ceka; b.textContent = ceka===1?"Na splnění čeká 1 quest":"Na splnění čekají questy: "+ceka;
  document.getElementById("zal").style.display = zalohaChybi()?"":"none";
  document.getElementById("zalT").textContent = zalohaText();
  renderLevel(); renderPostava(); renderVyber(); renderElixiry(); renderNavykyDne(); renderUkoly(); renderTeloKarta(); renderFinKarta(); renderDny(); renderNavMes();
}

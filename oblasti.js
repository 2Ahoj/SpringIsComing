/* OBLASTI – stránka jedné vybrané oblasti: souhrn a level, quest k postupu, návyky s elixíry, vývoj, věda, pohled tradice, průvodce.
   Oblast se vybírá proužkem v hlavičce (#obl, společný s Přehledem), šipkami nebo v porovnání. */
var OB_MESICE = ["leden","únor","březen","duben","květen","červen","červenec","srpen","září","říjen","listopad","prosinec"], obMesicVyb = null;

/* splnění oblasti za měsíc 0–100 proti cíli návyků (týdenní proti svému cíli); null = bez záznamů */
function obMesic(id, ym){
  var hs = areaHabits(id), dny = Object.keys(state.records).sort(), dnes = todayISO(); if(!hs.length || !dny.length) return null;
  var od = ym+"-01", konec = ym+"-"+p2(new Date(+ym.slice(0,4), +ym.slice(5), 0).getDate()); if(dny[0]>od) od = dny[0]; if(konec>dnes) konec = dnes; if(od>konec) return null;
  var n = 0, ma = {}; for(var d=od; d<=konec; d=shiftDate(d,1)){ n++; hs.forEach(function(h){ if(isDone(d,h.id)) ma[h.id] = (ma[h.id]||0)+1; }); }
  return Math.round(hs.reduce(function(s,h){ return s+Math.min(1,(ma[h.id]||0)/Math.max(1,n*habitDailyWeight(h))); },0)/hs.length*100);
}
function obMinuly(ym){ var r = +ym.slice(0,4), m = +ym.slice(5)-1; return m ? r+"-"+p2(m) : (r-1)+"-12"; }
function obBody(n){ var a = Math.abs(n); return a===1?"bod":a>1&&a<5?"body":"bodů"; }
function obSerie(h, n){ return h.type==="weekly"?nTydny(n):nVdny(n); }
function obCeka(id){ return !!(window.QUESTS && areaQuestPending(id) && areaQuests(id)); }

function obHlava(){
  var a = oblast(selArea), c = chakraByArea(selArea), L = areaLevel(selArea), ceka = areaQuestPending(selArea), ym = todayISO().slice(0,7), p = obMesic(selArea,ym), m = obMesic(selArea,obMinuly(ym)), z = p!==null&&m!==null?p-m:null, q = ceka?1:areaLevelProgress(selArea);
  var s = areaHabits(selArea).map(function(h){ var x = habitStreak(h); return {h:h, n:x, d:h.type==="weekly"?x*7:x}; }).sort(function(x,y){ return y.d-x.d; })[0], imp = activeImpulses().filter(function(i){ return i.area===selArea; }).map(function(i){ return i.label; });
  return '<div class="ob-t"><div><h2>'+esc(a.name)+'</h2><p>'+esc(c.cak)+'</p></div><button data-posun="-1" aria-label="Předchozí oblast">‹</button><button data-posun="1" aria-label="Další oblast">›</button></div>'+
    '<div class="ob-l"><div><p>'+esc(c.essence)+'</p><h3>Level '+L+'</h3><div class="ob-p"><i style="width:'+Math.round(q*100)+'%"></i></div><p class="dr">'+(ceka?(obCeka(selArea)?"Bodů na level "+(L+1)+" máš dost, zbývá splnit quest.":"Bodů na level "+(L+1)+" máš dost."):"Na level "+(L+1)+" máš "+Math.round(q*100)+" % bodů.")+'</p></div>'+elxLahev(selArea,elxOblast(selArea)[0])+'</div>'+
    '<dl><div><dt>Tento měsíc</dt><dd>'+(p===null?"–":p+" %")+'</dd><dd>splněno z cíle</dd></div><div><dt>Změna</dt><dd>'+(z===null?"–":(z>0?"+":z<0?"−":"")+Math.abs(z))+'</dd><dd>'+(z===null?"není s čím srovnat":obBody(z)+" proti minulému")+'</dd></div><div><dt>Běžící série</dt><dd>'+(s&&s.n?obSerie(s.h,s.n):"–")+'</dd><dd>'+(s&&s.n?esc(s.h.name):"zatím žádná")+'</dd></div></dl>'+
    (imp.length?'<p class="dr">Dnešní impuls: '+esc(imp.join(", "))+'. Čakra díky němu svítí víc.</p>':"");
}
function obUkol(){
  var L = areaLevel(selArea), jinde = AREAS.filter(function(a){ return a.id!==selArea && obCeka(a.id); }), je = obCeka(selArea); if(!je && !jinde.length) return "";
  return (je ? '<h3>Quest k levelu '+(L+1)+'</h3><p class="dr">Stačí splnit jeden z nich.</p>'+areaQuests(selArea).map(function(q){ return '<div class="ob-q"><div><b>'+esc(q.t)+'</b><span>'+esc(q.d)+'</span></div><button class="q-done" data-a="'+selArea+'" data-l="'+L+'" aria-label="Splněno: '+esc(q.t)+'">Splněno</button></div>'; }).join("") : '<h3>Questy k postupu</h3>')+
    (jinde.length ? '<p class="dr ob-j">'+(je?"Další čekají":"Čekají")+' v oblastech: '+jinde.map(function(a){ return '<button data-oblast="'+a.id+'">'+esc(a.name)+'</button>'; }).join(" ")+'</p>' : "");
}
function obVyvoj(){
  var dnes = todayISO().slice(0,7), M = [], ym = dnes; for(var i=0;i<12;i++){ M.unshift({ym:ym, p:obMesic(selArea,ym)}); ym = obMinuly(ym); }
  var v = M.filter(function(x){ return x.ym===obMesicVyb; })[0]||M[11], jm = function(y){ return OB_MESICE[+y.slice(5)-1]+" "+y.slice(0,4); };
  return '<h3>Posledních 12 měsíců</h3><p class="ob-v" role="status"><b>'+(v.p===null?"bez záznamů":v.p+" %")+'</b> '+jm(v.ym)+'</p><div class="ob-g">'+M.map(function(x){
      return '<button data-mesic="'+x.ym+'" class="'+(x===v?"on":"")+'" aria-pressed="'+(x===v)+'" aria-label="'+jm(x.ym)+": "+(x.p===null?"bez záznamů":x.p+" %")+'"><span>'+(x.p===null?"":'<i style="height:'+Math.max(2,x.p)+'%"></i>')+'</span>'+(+x.ym.slice(5))+'</button>'; }).join("")+
    '</div><h3>Porovnání oblastí tento měsíc</h3>'+AREAS.map(function(a){ var p = obMesic(a.id,dnes); return '<button class="ob-r'+(a.id===selArea?" on":"")+'" data-oblast="'+a.id+'" style="--c:'+a.color+'"><span>'+esc(a.name)+'</span><u><i style="width:'+(p||0)+'%"></i></u><b>'+(p===null?"–":p+" %")+'</b></button>'; }).join("");
}
function obTradice(){
  var c = chakraByArea(selArea);
  return '<h3>Pohled tradice: '+esc(c.cz)+'</h3><p class="dr">Popis z učení o čakrách, ne z výzkumu.</p>'+[["V rovnováze",c.balance],["Zablokovaná",c.blocked],["Přebuzená",c.over]].map(function(x){ return '<details><summary><b>'+x[0]+'</b><span>'+esc(x[1].s)+'</span></summary><p>'+esc(x[1].d)+'</p></details>'; }).join("")+
    (c.note?'<p>'+esc(c.note)+'</p>':"")+'<p><b>Co ji posiluje:</b> '+esc(c.builds)+'</p>';
}
function obKresli(id, html){ var e = document.getElementById(id); e.innerHTML = html; e.hidden = !html; }

function renderOblasti(){
  document.getElementById("view-oblasti").style.setProperty("--c",oblast(selArea).color);
  renderPruh(selArea); obKresli("obHlava",obHlava()); obKresli("questCards",obUkol()); renderElixiryOblasti(); obKresli("obVyvoj",obVyvoj()); obKresli("obTradice",obTradice());
  document.getElementById("obPruvodce").hidden = !AREA_WIDGETS[selArea];
}
function obVyber(id, nahoru){ selArea = id; elxOtevreny = null; obMesicVyb = null; renderOblasti(); if(nahoru) window.scrollTo(0,0); }
/* z Přehledu: ukaž oblast, kde quest opravdu čeká */
function obNaUkol(){ if(!obCeka(selArea)){ var a = AREAS.filter(function(x){ return obCeka(x.id); })[0]; if(a) obVyber(a.id); } document.getElementById("questCards").scrollIntoView(); }

/* průvodce přes celou obrazovku, zavře ho křížek, Esc i tlačítko Zpět */
function pruvodceOtevri(){
  var o = document.getElementById("pruvodce"); document.getElementById("pruvodceT").textContent = "Průvodce: "+oblast(selArea).name;
  var f = document.createElement("iframe"); f.title = "Průvodce oblastí "+oblast(selArea).name; f.src = AREA_WIDGETS[selArea]; o.appendChild(f);
  o.hidden = false; document.body.style.overflow = "hidden"; history.pushState({pruvodce:1},""); document.getElementById("pruvodceX").focus();
}
function pruvodceZavri(){ var o = document.getElementById("pruvodce"), f = o.querySelector("iframe"); if(o.hidden) return; o.hidden = true; if(f) f.remove(); document.body.style.overflow = ""; document.getElementById("pruvodceB").focus({preventScroll:true}); }

function initOblasti(){
  var v = document.getElementById("view-oblasti");
  v.addEventListener("click",function(e){
    var b = e.target.closest("button"); if(!b) return; var d = b.dataset;
    if(d.posun){ var i = AREAS.map(function(a){ return a.id; }).indexOf(selArea); obVyber(AREAS[(i+ +d.posun+AREAS.length)%AREAS.length].id); v.querySelector('[data-posun="'+d.posun+'"]').focus({preventScroll:true}); }
    else if(d.oblast) obVyber(d.oblast,true);
    else if(d.mesic){ obMesicVyb = d.mesic; obKresli("obVyvoj",obVyvoj()); v.querySelector('[data-mesic="'+d.mesic+'"]').focus({preventScroll:true}); }
    else if(b.id==="pruvodceB") pruvodceOtevri();
    else if(b.classList.contains("q-done")){
      var id = d.a, L = +d.l, n = oblast(id).name; if(!confirm("Opravdu máš quest splněný? Oblast "+n+" postoupí na level "+(L+1)+".")) return;
      completeQuest(id,L); renderOblasti(); toast(n+": level "+areaLevel(id));
    }
  });
  document.getElementById("pruvodceX").addEventListener("click",function(){ history.back(); });
  document.addEventListener("keydown",function(e){ if(e.key==="Escape" && !document.getElementById("pruvodce").hidden) history.back(); });
  window.addEventListener("popstate",pruvodceZavri);
}

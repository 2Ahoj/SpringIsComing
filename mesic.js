/* MĚSÍC – tabulka návyků a hodin, výchozí způsob zápisu (stejná data jako Den: state.records[den][návyk], ._work).
   Klepnutí = jedno políčko. Tažení = obdélník od prvního políčka k prstu: svisle celý den, vodorovně víc dní, šikmo obojí.
   Prázdné první políčko zapisuje, splněné maže. Tabulka se posouvá za jména a dny, dvěma prsty, nebo sama, když tažení dojede k okraji. */
var gridY = 0, gridM = 1; /* zobrazený měsíc, M = 1..12; nastaví initMesic a přepnutí režimu */
var MONTHS_NOM = ["Leden","Únor","Březen","Duben","Květen","Červen","Červenec","Srpen","Září","Říjen","Listopad","Prosinec"];
var WD_SHORT = ["Ne","Po","Út","St","Čt","Pá","So"];
var gridExtraProj = {}; /* dokončené projekty dočasně zobrazené v tabulce */
var gridZpet = [], gridTah = null, gridPrsty = {};

function gridDays(){
  var n = new Date(gridY, gridM, 0).getDate(), out = [];
  for(var d=1; d<=n; d++) out.push(gridY+"-"+p2(gridM)+"-"+p2(d));
  return out;
}
function workHoursFor(date, pid){
  return workEntries(date).reduce(function(s,e){ return s + (e.pid===pid ? (+e.h||0) : 0); }, 0);
}
function setWorkHours(date, pid, hours){
  var list = workEntries(date).filter(function(e){ return e.pid!==pid; });
  if(hours>0) list.push({pid:pid, h:hours});
  if(!state.records[date]) state.records[date]={};
  if(list.length) state.records[date]._work = list;
  else delete state.records[date]._work;
  if(!Object.keys(state.records[date]).length) delete state.records[date];
  save();
}
function fmtH(h){ return String(Math.round(h*100)/100).replace(".",","); }
function renderGrid(){
  var days = gridDays(), today = todayISO();
  document.getElementById("gLbl").textContent = MONTHS_NOM[gridM-1]+" "+gridY;
  function cls(iso){
    var wd = fromISO(iso).getDay(), c = [];
    if(wd===0 || wd===6) c.push("we");
    if(wd===1) c.push("mon");
    if(iso===today) c.push("td-today");
    if(iso>today) c.push("fut");
    return c.join(" ");
  }
  var h = '<thead><tr><th class="nm">'+MONTHS_NOM[gridM-1]+'</th>';
  days.forEach(function(iso){
    h += '<th class="'+cls(iso)+'" data-day="'+iso+'">'+(+iso.slice(8))+
      '<span class="wd">'+WD_SHORT[fromISO(iso).getDay()]+'</span></th>';
  });
  h += '</tr></thead><tbody>';

  AREAS.forEach(function(a){
    var hs = state.habits.filter(function(x){ return x.area===a.id; });
    if(!hs.length) return;
    h += '<tr class="ar"><td class="nm"><span class="dot" style="background:'+a.color+'"></span>'+esc(a.name)+'</td>'+
      days.map(function(iso){ return '<td class="'+cls(iso)+'"></td>'; }).join("")+'</tr>';
    hs.forEach(function(x){
      h += '<tr class="hr"><td class="nm" title="'+esc(x.name)+'">'+esc(x.name)+'</td>';
      days.forEach(function(iso){
        var v = val(iso, x.id);
        var txt = (x.scoring==="levels") ? (v>=1 ? v : "") : (v>=1 ? "✓" : "");
        h += '<td class="c '+cls(iso)+(v>=1?" on":"")+(x.scoring==="levels"?" lv":"")+'" data-d="'+iso+'" data-h="'+esc(x.id)+'">'+txt+'</td>';
      });
      h += '</tr>';
    });
  });

  /* souhrnný řádek — % splnění dne (stejný výpočet jako lišta v denním zápisu) */
  h += '<tr class="sum"><td class="nm">Splněno %</td>'+days.map(function(iso){
    var p = Math.round(dayPct(iso));
    return '<td class="'+cls(iso)+'">'+(p>0?p:"")+'</td>';
  }).join("")+'</tr>';

  /* PRÁCE — aktivní projekty + všechny, které mají v měsíci zapsané hodiny */
  var used = {};
  days.forEach(function(iso){ workEntries(iso).forEach(function(e){ used[e.pid]=1; }); });
  var projs = state.projects.filter(function(p){ return !p.done || used[p.id] || gridExtraProj[p.id]; });
  /* hodiny k projektu, který mezitím zmizel ze seznamu */
  Object.keys(used).forEach(function(pid){ if(!projById(pid)) projs.push({id:pid, name:"(smazaný projekt)", firma:""}); });
  var showDone = state.projects.filter(function(p){ return p.done && !used[p.id] && !gridExtraProj[p.id]; });

  h += '<tr class="ar"><td class="nm"><span class="dot" style="background:var(--gold)"></span>Práce · hodiny</td>'+
    days.map(function(iso){ return '<td class="'+cls(iso)+'"></td>'; }).join("")+'</tr>';
  if(!projs.length){
    h += '<tr><td class="nm" style="color:var(--muted);font-weight:400">Žádné projekty</td>'+
      days.map(function(iso){ return '<td class="'+cls(iso)+'"></td>'; }).join("")+'</tr>';
  }
  projs.forEach(function(p){
    var tot = 0;
    var cells = days.map(function(iso){
      var wh = workHoursFor(iso, p.id); tot += wh;
      return '<td class="w '+cls(iso)+(wh>0?" on":"")+'" data-d="'+iso+'" data-p="'+esc(p.id)+'">'+(wh>0?fmtH(wh):"")+'</td>';
    }).join("");
    h += '<tr><td class="nm" title="'+esc(p.name+(p.firma?" · "+p.firma:""))+'">'+esc(p.name)+
      (tot>0?'<small>'+fmtH(tot)+' h</small>':'')+'</td>'+cells+'</tr>';
  });
  if(showDone.length){
    h += '<tr><td class="nm" id="gAddDone" style="color:var(--gold);font-weight:500;cursor:pointer">+ dokončený projekt…</td>'+
      days.map(function(iso){ return '<td class="'+cls(iso)+'"></td>'; }).join("")+'</tr>';
  }
  h += '<tr class="sum"><td class="nm">Σ hodin</td>'+days.map(function(iso){
    var s = workEntries(iso).reduce(function(a,e){ return a+(+e.h||0); },0);
    return '<td class="'+cls(iso)+'">'+(s>0?fmtH(s):"")+'</td>';
  }).join("")+'</tr>';

  h += '</tbody>';
  var w = document.getElementById("gridWrap"), sl = w.scrollLeft, st = w.scrollTop; document.getElementById("monthGrid").innerHTML = h; w.scrollLeft = sl; w.scrollTop = st;
  document.getElementById("gZpet").disabled = !gridZpet.length; renderVydaje();
}

/* posune tabulku tak, aby byl dnešek vidět uprostřed; jiný měsíc začne prvním dnem */
function gridNaDnes(){
  var w = document.getElementById("gridWrap"), t = w.querySelector("thead .td-today"), n = w.querySelector("thead .nm").offsetWidth;
  w.scrollLeft = t ? t.offsetLeft+2*t.offsetWidth-w.clientWidth : 0;   /* dnešek a zítřek u pravého okraje, vlevo co nejvíc minulých dní */
}
function gridMesic(posun){
  var d = new Date(gridY, gridM-1+posun, 1); gridY = d.getFullYear(); gridM = d.getMonth()+1; renderGrid(); gridNaDnes();
}
function gridStav(text){
  document.getElementById("gStav").textContent = text; document.getElementById("gZpet").disabled = !gridZpet.length;
}

/* políčka pod obdélníkem tažení; do budoucích dnů tažení nezapisuje, pokud v nich nezačalo */
function gridPole(t){
  var out = [], dnes = todayISO();
  for(var r=Math.min(t.r0,t.r); r<=Math.max(t.r0,t.r); r++) for(var c=Math.min(t.c0,t.c); c<=Math.max(t.c0,t.c); c++){
    var b = t.radky[r][c]; if(b.dataset.d<=dnes || t.pole.dataset.d>dnes) out.push(b);
  }
  return out;
}
function gridNahled(t){
  document.querySelectorAll("#monthGrid .tah").forEach(function(b){ b.classList.remove("tah","maz"); });
  if(t) gridPole(t).forEach(function(b){ b.classList.add("tah"); if(t.maze) b.classList.add("maz"); });
}
/* řádek a sloupec pod prstem; mimo tabulku platí nejbližší */
function gridMisto(t){
  var i, r = 0, c = 0, p = t.radky[0];
  for(i=1;i<t.radky.length;i++) if(t.radky[i][0].getBoundingClientRect().top<=t.y) r = i;
  for(i=1;i<p.length;i++) if(p[i].getBoundingClientRect().left<=t.x) c = i;
  if(r===t.r && c===t.c) return;
  t.r = r; t.c = c; if(r!==t.r0 || c!==t.c0) t.pohyb = true; gridNahled(t);
}
/* u okraje se tabulka posouvá sama, ale jen ve směru, kterým prst opravdu jede */
function gridPosuv(){
  var t = gridTah; if(!t) return;
  var w = document.getElementById("gridWrap"), o = w.getBoundingClientRect(), n = w.querySelector("thead .nm").getBoundingClientRect(), k = 28;
  var sx = t.x-t.x0>40 && t.x>o.right-k ? 1 : t.x0-t.x>40 && t.x<n.right+k ? -1 : 0, sy = t.y-t.y0>40 && t.y>o.bottom-k ? 1 : t.y0-t.y>40 && t.y<n.bottom+k ? -1 : 0;
  if(sx || sy){ w.scrollLeft += sx*7; w.scrollTop += sy*7; gridMisto(t); }
  t.raf = requestAnimationFrame(gridPosuv);
}
function gridKonec(){ if(gridTah) cancelAnimationFrame(gridTah.raf); gridTah = null; gridNahled(null); }

function gridZapis(t){
  var pole = gridPole(t), zmeny = [], prvni = t.pole, hodiny = prvni.classList.contains("w"), dny = {}, hod;
  if(hodiny){
    var pr = projById(prvni.dataset.p), d0 = fromISO(prvni.dataset.d), ted = workHoursFor(prvni.dataset.d, prvni.dataset.p);
    var inp = prompt((pr?pr.name:"Projekt")+" · "+(pole.length>1 ? "každý den z "+pole.length+" vybraných" : d0.getDate()+". "+MONTHS[d0.getMonth()])+"\nHodiny (0 nebo prázdné = smazat):", ted>0 ? fmtH(ted) : "");
    if(inp===null) return;
    hod = parseFloat(String(inp).replace(",",".")); if(isNaN(hod) || hod<0) hod = 0; if(hod>24){ toast("Den má jen 24 hodin."); return; }
  }
  pole.forEach(function(b){
    var d = b.dataset.d, h = b.dataset.h, bylo = hodiny ? workHoursFor(d,b.dataset.p) : val(d,h), bude;
    if(hodiny) bude = hod;
    else if(!t.pohyb && b.classList.contains("lv")) bude = bylo>=3 ? 0 : bylo+1;
    else bude = t.maze ? 0 : bylo>=1 ? bylo : 1;   /* zapsanou úroveň tažení nepřepíše */
    if(bude===bylo) return;
    zmeny.push({d:d, h:h, p:b.dataset.p, v:bylo}); dny[d] = 1; if(hodiny) setWorkHours(d,b.dataset.p,bude); else setVal(d,h,bude);
  });
  if(!zmeny.length){ gridStav("Beze změny."); return; }
  gridZpet.push(zmeny); if(gridZpet.length>30) gridZpet.shift();
  renderGrid(); var n = Object.keys(dny).length; gridStav((hodiny?(hod?"Zapsané hodiny: ":"Smazané hodiny: "):t.maze&&(t.pohyb||!prvni.classList.contains("lv"))?"Smazáno: ":"Zapsáno: ")+(hodiny?nVdny(n):zmeny.length+"×, "+nVdny(n))+".");
}
function gridVrat(){
  var z = gridZpet.pop(); if(!z) return;
  z.forEach(function(x){ if(x.p!==undefined) setWorkHours(x.d,x.p,x.v); else setVal(x.d,x.h,x.v); });
  renderGrid(); gridStav("Vráceno.");
}

function initMesic(){
  gridY = +todayISO().slice(0,4); gridM = +todayISO().slice(5,7);
  var w = document.getElementById("gridWrap"), g = document.getElementById("monthGrid"), $ = function(i){ return document.getElementById(i); };
  g.addEventListener("pointerdown",function(e){
    var b = e.target.closest("td[data-d]"); if(!b || (e.pointerType==="mouse" && e.button)) return;
    gridPrsty[e.pointerId] = {x:e.clientX, y:e.clientY};
    if(Object.keys(gridPrsty).length>1){ gridKonec(); return; }   /* druhý prst = posouvání, rozdělané tažení se zahodí */
    e.preventDefault(); w.setPointerCapture(e.pointerId);
    var tr = b.parentNode, hod = b.classList.contains("w"), radky = [].map.call(hod?[tr]:g.querySelectorAll("tr.hr"),function(r){ return [].slice.call(r.querySelectorAll("td[data-d]")); }), r0 = radky.map(function(r){ return r[0].parentNode; }).indexOf(tr), c0 = radky[r0].indexOf(b);
    gridTah = {id:e.pointerId, pole:b, radky:radky, r0:r0, c0:c0, r:r0, c:c0, x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY, maze:!hod && val(b.dataset.d,b.dataset.h)>=1, pohyb:false};
    gridNahled(gridTah); gridPosuv();
  });
  w.addEventListener("pointermove",function(e){
    var p = gridPrsty[e.pointerId]; if(!p) return;
    if(gridTah && gridTah.id===e.pointerId){ gridTah.x = e.clientX; gridTah.y = e.clientY; gridMisto(gridTah); }
    else if(!gridTah){ var n = Object.keys(gridPrsty).length; w.scrollLeft -= (e.clientX-p.x)/n; w.scrollTop -= (e.clientY-p.y)/n; }
    p.x = e.clientX; p.y = e.clientY;
  });
  function pusten(e){
    if(!gridPrsty[e.pointerId]) return; delete gridPrsty[e.pointerId];
    var t = gridTah; if(!t || t.id!==e.pointerId) return; gridKonec(); if(e.type==="pointerup") gridZapis(t);
  }
  window.addEventListener("pointerup",pusten); window.addEventListener("pointercancel",pusten);
  document.addEventListener("keydown",function(e){ if(e.key==="Escape") gridKonec(); });
  g.addEventListener("contextmenu",function(e){ if(e.target.closest("td[data-d]")) e.preventDefault(); });
  g.addEventListener("click",function(e){
    var th = e.target.closest("th[data-day]"); if(th){ selDate = th.dataset.day; setZapisMode("den"); return; }
    if(!e.target.closest("#gAddDone")) return;
    var done = state.projects.filter(function(p){ return p.done && !gridExtraProj[p.id]; });
    var k = parseInt(prompt("Číslo dokončeného projektu, který chceš zobrazit:\n"+done.map(function(p,i){ return (i+1)+") "+p.name+(p.firma?" · "+p.firma:""); }).join("\n"), "1"),10);
    if(k>=1 && k<=done.length){ gridExtraProj[done[k-1].id] = 1; renderGrid(); }
  });
  $("gPrev").addEventListener("click",function(){ gridMesic(-1); }); $("gNext").addEventListener("click",function(){ gridMesic(1); });
  $("gToday").addEventListener("click",function(){ gridY = +todayISO().slice(0,4); gridM = +todayISO().slice(5,7); gridMesic(0); });
  $("gZpet").addEventListener("click",gridVrat);
}

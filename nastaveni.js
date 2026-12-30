/* NASTAVENÍ – vzhled a stáří zálohy. Vzhled zapisuje do state.vzhled, den zálohy do state.zaloha. */
var vzPostava = null;
function vzhledOver(v){
  v = v&&typeof v==="object" ? v : {};
  return {rezim:Vzhled.ma(Vzhled.REZIMY,v.rezim)?v.rezim:"auto", paleta:Vzhled.ma(Postava.PALETY,v.paleta)?v.paleta:"zlata"};
}
function vzhledNastav(co){ Object.assign(state.vzhled,co); save(); Vzhled.pouzij(state.vzhled.rezim); renderVzhled(); }
function renderVzhled(){
  document.getElementById("ukAno").checked = !(state.elixKarta&&state.elixKarta.vyp);
  document.getElementById("rezim").innerHTML = Object.keys(Vzhled.REZIMY).map(function(k){ return '<button data-r="'+k+'" aria-pressed="'+(state.vzhled.rezim===k)+'">'+Vzhled.REZIMY[k]+'</button>'; }).join("");
  var P = Postava.PALETY, tma = Vzhled.tma();
  document.getElementById("palety").innerHTML = Object.keys(P).map(function(k){
    var b = tma?P[k].tmave:P[k].svetle, c = function(x){ return "rgb("+x.join(",")+")"; };
    var pruh = b.length>3 ? "conic-gradient("+b.concat([b[0]]).map(c).join(",")+")" : "radial-gradient(circle at 38% 34%,"+(tma?c(b[1]):c(b[2]))+","+c(b[0])+" 55%,"+(tma?c(b[2]):c(b[1]))+")";
    return '<button class="pal" data-p="'+k+'" aria-pressed="'+(state.vzhled.paleta===k)+'"><i style="background:'+c(b[0])+';background:'+pruh+'"></i>'+P[k].nazev+'</button>'; }).join("");
  var z = {uroven:Math.max(5,Math.floor(playerLevel())), svetle:!tma, vzhled:{paleta:state.vzhled.paleta}};
  if(vzPostava) vzPostava.nastav(z); else vzPostava = Postava.pripoj(document.querySelector("#vzNahled div"),z);
}
/* záloha: data jsou jen v tomto zařízení, proto se připomene po 30 dnech */
function zalohaDni(){ return state.zaloha ? Math.round((fromISO(todayISO())-fromISO(state.zaloha))/864e5) : null; }
function zalohaChybi(){ var d = zalohaDni(); return (d===null || d>30) && Object.keys(state.records).length>=7; }
function zalohaText(){ var d = zalohaDni(); return d===null ? "Zálohu zatím nemáš. Data jsou jen v tomto zařízení." : d===0 ? "Poslední záloha: dnes." : "Poslední záloha je stará "+nVdny(d)+"."; }

function initNastaveni(){
  document.getElementById("rezim").addEventListener("click",function(e){ if(e.target.dataset.r) vzhledNastav({rezim:e.target.dataset.r}); });
  document.getElementById("palety").addEventListener("click",function(e){ var b = e.target.closest("[data-p]"); if(b) vzhledNastav({paleta:b.dataset.p}); });
  document.getElementById("sdilet").addEventListener("click",function(){ sdilejAppku(toast); });
  document.getElementById("impSoubor").addEventListener("change",function(){ var i = this, f = i.files[0]; if(!f) return; f.text().then(importuj).then(function(){ i.value = ""; }); });
}

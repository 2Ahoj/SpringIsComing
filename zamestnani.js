/* ZAMĚSTNÁNÍ – nastavení výplaty (state.zamestnani) a její zápis za měsíc. Částky jsou čisté, tedy to, co přijde na účet.
   V den výplaty se sama započte podle nastavení (vyplataSama), dokud měsíc nemá ručně upravené částky.
   Ručně upravená výplata = položky state.finance: "v-RRRR-MM" mzda, "b-RRRR-MM-<bonus>" bonus, "b-RRRR-MM-mim" mimořádný; měsíc bez výplaty je v bez. */
var ZAM_KDY = {m:"každý měsíc", q:"čtvrtletně (březen, červen, září, prosinec)", p:"pololetně (červen, prosinec)"};
function zamOver(z){
  z = z&&typeof z==="object"?z:{};
  return {ano:!!z.ano, firma:fText(z.firma), mzda:fCislo(z.mzda), den:Math.min(31,Math.floor(fCislo(z.den)))||15, od:/^\d{4}-\d{2}$/.test(z.od)?z.od:"", po:/^\d{4}-\d{2}$/.test(z.po)?z.po:"",
    bez:(Array.isArray(z.bez)?z.bez:[]).filter(function(x){ return /^\d{4}-\d{2}$/.test(x); }), bonusy:(Array.isArray(z.bonusy)?z.bonusy:[]).filter(function(b){ return b && b.id; }).map(function(b){ var k = String(b.kdy); return {id:fText(b.id,40), n:fText(b.n), kc:fCislo(b.kc), kdy:/^(m|q|p|[1-9]|1[0-2])$/.test(k)?k:"m"}; })};
}
function bonusPlati(kdy, mes){ return kdy==="m" || (kdy==="q" ? mes%3===0 : kdy==="p" ? mes%6===0 : +kdy===mes); }
/* co má v měsíci přijít: [{id, n, kc}] */
function vyplataPlan(z, ym){
  if(!z.ano || (z.od && ym<z.od) || (z.po && ym>z.po)) return [];
  return [{id:"v-"+ym, n:"Čistá mzda", kc:z.mzda}].concat(z.bonusy.filter(function(b){ return bonusPlati(b.kdy,+ym.slice(5,7)); }).map(function(b){ return {id:"b-"+ym+"-"+b.id, n:b.n||"Bonus", kc:b.kc}; }));
}
function vyplataDen(z, ym){ return ym+"-"+p2(Math.min(z.den,new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate())); }
function vyplataZapsano(ym){ return state.finance.filter(function(p){ return p.id==="v-"+ym || p.id.indexOf("b-"+ym+"-")===0; }); }
/* měsíce, které už měly výplatní den a nikdo je neupravil */
function vyplataSama(){
  var z = state.zamestnani, dnes = todayISO(), v = []; if(!z.ano || !z.od || z.od<"1990") return v;
  for(var ym=z.od; ym<=dnes.slice(0,7) && (!z.po || ym<=z.po); ym=finPosun(ym,1)){
    var d = vyplataDen(z,ym); if(d>dnes || z.bez.indexOf(ym)>=0 || vyplataZapsano(ym).length) continue;
    vyplataPlan(z,ym).forEach(function(x){ if(x.kc) v.push({id:"", d:d, kc:x.kc, typ:"prijem", kat:x.id.charAt(0)==="v"?"Mzda":"Bonus", pozn:x.id.charAt(0)==="v"?z.firma:x.n}); });
  }
  return v;
}
/* bez měsíce nástupu by se dopočítaly i roky zpátky: platí nejstarší zapsaná výplata, jinak tento měsíc */
function vyplataOd(){
  var z = state.zamestnani; if(!z.ano || z.od) return;
  z.od = state.finance.filter(function(p){ return /^v-\d{4}-\d{2}$/.test(p.id); }).map(function(p){ return p.id.slice(2); }).sort()[0]||todayISO().slice(0,7); save();
}
var vypMesic = null;
function renderVyplata(){
  var ym = vypMesic = vypMesic||todayISO().slice(0,7); document.getElementById("vypLbl").textContent = finJm(ym);
  var z = state.zamestnani, plan = vyplataPlan(z,ym), Z = vyplataZapsano(ym), k = document.getElementById("vypKarta"), bez = z.bez.indexOf(ym)>=0, hot = Z.length>0||bez, soucet = 0, jeCo = plan.length||hot;
  k.style.display = z.ano?"":"none"; ["vypPole","vypZapis"].forEach(function(i){ document.getElementById(i).style.display = jeCo?"":"none"; }); document.getElementById("vypPodle").hidden = !hot;
  if(!jeCo){ document.getElementById("vypStav").textContent = "V tomto měsíci zaměstnání netrvá."; return; }
  Z.forEach(function(p){ if(!plan.some(function(x){ return x.id===p.id; }) && p.id!=="b-"+ym+"-mim") plan.push({id:p.id, n:p.pozn||p.kat, kc:0}); });
  plan.push({id:"b-"+ym+"-mim", n:"Mimořádný bonus", kc:0});
  document.getElementById("vypPole").innerHTML = plan.map(function(x){
    var u = Z.filter(function(p){ return p.id===x.id; })[0], v = hot?(u?u.kc:0):x.kc; soucet += v;
    return '<label>'+esc(x.n)+'<input type="text" inputmode="decimal" data-v="'+esc(x.id)+'" data-n="'+esc(x.n)+'" value="'+(v?String(v).replace(".",","):"")+'" placeholder="0">'+(hot&&x.kc&&x.kc!==v?'<small>podle nastavení '+fmtKc(x.kc)+'</small>':"")+'</label>';
  }).join("");
  document.getElementById("vypStav").textContent = bez ? "Tento měsíc je bez výplaty." : hot ? "Upraveno ručně: "+kcPresne(soucet)+"." : (vyplataDen(z,ym)<=todayISO()?"Započítáno podle nastavení: ":"Započítá se samo "+denCz(vyplataDen(z,ym))+": ")+kcPresne(soucet)+".";
}
function vyplataZapis(ym){
  var nove = [], chyba = false, z = state.zamestnani;
  document.querySelectorAll("#vypPole [data-v]").forEach(function(i){ var t = i.value.trim(), kc = t?cisloZ(t):0, mzda = i.dataset.v==="v-"+ym; if(!(kc>=0) || !isFinite(kc)) chyba = true; else if(kc) nove.push({id:i.dataset.v, d:vyplataDen(z,ym), kc:fHal(kc), typ:"prijem", kat:mzda?"Mzda":"Bonus", pozn:mzda?z.firma:i.dataset.n}); });
  if(chyba){ toast("Zadej částky číslem"); return; }
  var pryc = vyplataZapsano(ym); z.bez = z.bez.filter(function(x){ return x!==ym; }).concat(nove.length?[]:ym);
  state.finance = state.finance.filter(function(p){ return pryc.indexOf(p)<0; }).concat(nove); save(); renderVyplata(); toast("Výplata uložena");
}
/* ---- nastavení ---- */
function renderZam(){
  var z = state.zamestnani; document.getElementById("zamAno").checked = z.ano; document.getElementById("zamTelo").style.display = z.ano?"":"none";
  document.querySelectorAll("#zamTelo [data-z]").forEach(function(i){ var v = z[i.dataset.z]; i.value = v?(typeof v==="number"?String(v).replace(".",","):v):""; });
  document.getElementById("zamBonusy").innerHTML = z.bonusy.map(function(b,i){
    var o = function(k,t){ return '<option value="'+k+'"'+(b.kdy===k?" selected":"")+'>'+t+'</option>'; };
    return '<div class="bon" data-i="'+i+'"><input type="text" data-b="n" value="'+esc(b.n)+'" placeholder="Název bonusu" aria-label="Název bonusu"><button data-pryc aria-label="Smazat bonus">×</button><input type="text" inputmode="decimal" data-b="kc" value="'+(b.kc?String(b.kc).replace(".",","):"")+'" placeholder="Kč čistého" aria-label="Částka v Kč"><select data-b="kdy" aria-label="Jak často">'+
      Object.keys(ZAM_KDY).map(function(k){ return o(k,ZAM_KDY[k]); }).join("")+MONTHS_NOM.map(function(m,j){ return o(String(j+1),"jednou ročně, "+m.toLowerCase()); }).join("")+'</select></div>'; }).join("");
  renderVyplata();
}
function initZam(){
  document.getElementById("vypZapis").addEventListener("click",function(){ vyplataZapis(vypMesic); });
  document.getElementById("vypPred").addEventListener("click",function(){ vypMesic = finPosun(vypMesic,-1); renderVyplata(); }); document.getElementById("vypDalsi").addEventListener("click",function(){ vypMesic = finPosun(vypMesic,1); renderVyplata(); });
  document.getElementById("vypPodle").addEventListener("click",function(){ var pryc = vyplataZapsano(vypMesic), z = state.zamestnani; z.bez = z.bez.filter(function(x){ return x!==vypMesic; }); state.finance = state.finance.filter(function(p){ return pryc.indexOf(p)<0; }); save(); renderVyplata(); toast("Platí částky z nastavení"); });
  document.getElementById("zamAno").addEventListener("change",function(){ state.zamestnani.ano = this.checked; vyplataOd(); save(); renderZam(); });
  document.getElementById("zamTelo").addEventListener("change",function(e){
    var z = state.zamestnani, k = e.target.dataset.z, b = e.target.dataset.b, v = e.target.value.trim(), cis = k==="mzda"||k==="den"||b==="kc";
    if(!k && !b) return; if(cis && v && !(cisloZ(v)>=0)){ toast("Zadej částku číslem"); renderZam(); return; }
    if(cis) v = v?cisloZ(v):0; if(k) z[k] = v; else z.bonusy[+e.target.closest(".bon").dataset.i][b] = v;
    state.zamestnani = zamOver(z); vyplataOd(); save(); renderVyplata();
  });
  document.getElementById("zamBonusy").addEventListener("click",function(e){ if(e.target.dataset.pryc===undefined) return; state.zamestnani.bonusy.splice(+e.target.closest(".bon").dataset.i,1); save(); renderZam(); });
  document.getElementById("zamBonus").addEventListener("click",function(){ state.zamestnani.bonusy.push({id:noveId("b"), n:"", kc:0, kdy:"m"}); save(); renderZam(); });
}
if(typeof module!=="undefined") module.exports = {vyplataPlan:vyplataPlan, zamOver:zamOver, bonusPlati:bonusPlati};

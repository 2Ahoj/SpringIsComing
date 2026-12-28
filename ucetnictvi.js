/* ÚČETNICTVÍ – roční evidence příjmů a výdajů podnikání podle dne zaplacení, jen čtení ze state.faktury a state.finance.
   Paušály § 7 odst. 7 zákona o daních z příjmů: procento z příjmů, nejvýš procento z 2 000 000 Kč. Daň se tu nepočítá. */
var UC_PRIJEM = "Příjem z podnikání", UC_VYDAJ = "Podnikání", UC_ODVODY = "Odvody a daň z podnikání", UC_STROP = 2000000, UC_DPH = 2000000;
function ucto(rok, faktury, finance, pausal){
  var u = {prijmy:[], vydaje:[], mes:[], prijem:0, skut:0, odvody:0, vystaveno:0, faktur:0, cisla:[]}, v = {};
  for(var i=0;i<12;i++) u.mes.push({p:0, v:0});
  faktury.forEach(function(f){
    v[f.c] = (v[f.c]||0)+1; if(f.storno) return; var k = fakSuma(f);
    if(f.vyst.slice(0,4)===rok){ u.vystaveno += k; u.faktur++; }
    f.platby.forEach(function(p){ if(p.d.slice(0,4)===rok) u.prijmy.push({d:p.d, doklad:f.c, t:f.od.nazev, kc:p.kc}); });
  });
  finance.forEach(function(p){
    if(p.d.slice(0,4)!==rok) return;
    if(p.typ==="prijem" && p.kat===UC_PRIJEM) u.prijmy.push({d:p.d, doklad:"", t:p.pozn||p.kat, kc:p.kc});
    if(p.typ==="vydaj" && p.kat===UC_VYDAJ) u.vydaje.push({d:p.d, mes:p.id.indexOf("m-")===0, t:p.pozn||(p.id.indexOf("m-")===0?"Souhrn za měsíc":p.kat), kc:p.kc});
    if(p.typ==="vydaj" && p.kat===UC_ODVODY) u.odvody += p.kc;
  });
  var r = function(a,b){ return a.d<b.d?-1:a.d>b.d?1:0; }; u.prijmy.sort(r); u.vydaje.sort(r);
  u.prijmy.forEach(function(x){ u.prijem += x.kc; u.mes[+x.d.slice(5,7)-1].p += x.kc; });
  u.vydaje.forEach(function(x){ u.skut += x.kc; u.mes[+x.d.slice(5,7)-1].v += x.kc; });
  u.vydaj = pausal ? Math.min(u.prijem,UC_STROP)*pausal/100 : u.skut; u.rozdil = u.prijem-u.vydaj;
  u.cisla = Object.keys(v).filter(function(c){ return v[c]>1; });
  return u;
}
function renderUcto(rok){
  var P = state.dodavatel.vydaje, u = ucto(rok,state.faktury,state.finance,P), R = function(a,b,c){ return '<div class="far'+(c||"")+'"><span>'+a+'</span><b>'+kcPresne(b)+'</b></div>'; };
  document.getElementById("ucRok").textContent = rok;
  document.getElementById("ucTelo").innerHTML = R("Vystavené faktury ("+u.faktur+")",u.vystaveno)+R("Přijaté peníze z podnikání",u.prijem)+R(P?"Výdaje paušálem "+P+" %":"Skutečné výdaje podnikání",u.vydaj)+R("Rozdíl příjmů a výdajů",u.rozdil," sum")+(u.odvody?R("Zaplacené odvody a daň",u.odvody):"")+
    '<table><tr><th>Měsíc</th><th>Příjmy</th>'+(P?"":"<th>Výdaje</th>")+'</tr>'+u.mes.map(function(m,i){ return m.p||m.v?'<tr><td>'+MONTHS_NOM[i]+'</td><td>'+kcPresne(m.p)+'</td>'+(P?"":'<td>'+kcPresne(m.v)+'</td>')+'</tr>':""; }).join("")+'</table>'+
    (u.cisla.length?'<p class="fch">Číslo '+esc(u.cisla.join(", "))+' mají dvě faktury. Jednu přečísluj.</p>':"")+
    (u.vystaveno>=UC_DPH*.8?'<p class="fch">Vystaveno '+kcPresne(u.vystaveno)+'. Při obratu nad '+kcPresne(UC_DPH)+' za kalendářní rok vzniká povinnost registrace k DPH. Do obratu patří i fakturace mimo tuto appku.</p>':"")+
    (!P?'<div class="note">Výdaje zapisuješ jen celkem, proto se do podnikání nepočítají. Pokud uplatňuješ paušál, vyber ho v Nastavení u Fakturace a účetnictví. Skutečné výdaje podle dokladů si veď zvlášť.</div>':"");
}
function uctoSesit(rok){
  var X = window.XLSX, u = ucto(rok,state.faktury,state.finance,state.dodavatel.vydaje), P = state.dodavatel.vydaje, wb = X.utils.book_new();
  var D = function(d){ return d?{t:"n", v:Math.round((Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8))-Date.UTC(1899,11,30))/864e5), z:"d.m.yyyy"}:""; }, K = function(n){ return {t:"n", v:fHal(n), z:'#,##0.00'}; };
  var list = function(n,r,s){ var w = X.utils.aoa_to_sheet(r); w["!cols"] = s.map(function(c){ return {wch:c}; }); X.utils.book_append_sheet(wb,w,n); };
  list("Souhrn",[["Evidence příjmů a výdajů "+rok],[state.dodavatel.nazev, state.dodavatel.ico?"IČO "+state.dodavatel.ico:""],[],["Vystavené faktury",K(u.vystaveno)],["Přijaté peníze z podnikání",K(u.prijem)],["Skutečné výdaje podnikání",K(u.skut)],[P?"Výdaje paušálem "+P+" %":"Uplatněné výdaje",K(u.vydaj)],["Rozdíl příjmů a výdajů",K(u.rozdil)],["Zaplacené odvody a daň",K(u.odvody)],[],["Měsíc","Příjmy","Výdaje"]].concat(u.mes.map(function(m,i){ return [MONTHS_NOM[i],K(m.p),K(m.v)]; })),[34,18,18]);
  list("Faktury",[["Číslo","Odběratel","IČO","Vystaveno","Splatnost","Částka Kč","Zaplaceno Kč","Zbývá Kč","Stav"]].concat(state.faktury.filter(function(f){ return f.vyst.slice(0,4)===rok; }).sort(function(a,b){ return a.c<b.c?-1:1; }).map(function(f){ return [f.c,f.od.nazev,f.od.ico,D(f.vyst),D(f.splat),K(fakSuma(f)),K(fakZaplaceno(f)),K(fakZbyva(f)),f.storno?"storno":fakZbyva(f)?"čeká":"zaplaceno"]; })),[12,32,12,12,12,14,14,14,12]);
  list("Příjmy",[["Datum","Doklad","Popis","Částka Kč"]].concat(u.prijmy.map(function(x){ return [D(x.d),x.doklad,x.t,K(x.kc)]; })),[12,14,40,14]);
  list("Výdaje",[["Datum","Popis nebo doklad","Částka Kč"]].concat(u.vydaje.map(function(x){ return [D(x.d),x.t,K(x.kc)]; })),[12,46,14]);
  return wb;
}
function initUcto(){
  document.getElementById("ucXlsx").addEventListener("click",function(){ var r = finMesic.slice(0,4); toast("Připravuji Excel"); loadSheetJS(function(){ try{ window.XLSX.writeFile(uctoSesit(r),"ucetnictvi-"+r+".xlsx"); toast("Excel stažen"); }catch(e){ toast("Excel se nepodařilo vytvořit"); } }); });
}
if(typeof module!=="undefined") module.exports = {ucto:ucto};

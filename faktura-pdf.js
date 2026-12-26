/* PDF FAKTURY – text s českým písmem, QR platba (formát SPD 1.0). Knihovny se načtou až při prvním PDF. */
function ibanZ(ucet){
  var m = /^(?:(\d{1,6})-)?(\d{2,10})\/(\d{4})$/.exec(String(ucet).replace(/\s/g,"")); if(!m) return "";
  var V = [1,2,4,8,5,10,9,7,3,6], ok = function(c){ for(var s=0,i=0;i<c.length;i++) s += +c[c.length-1-i]*V[i]; return s%11===0; };
  if(!ok(m[1]||"0") || !ok(m[2]) || !+m[2]) return "";
  var b = m[3]+("00000"+(m[1]||"0")).slice(-6)+("000000000"+m[2]).slice(-10), z = b+"123500", r = 0;   /* C=12, Z=35 */
  for(var i=0;i<z.length;i++) r = (r*10+ +z[i])%97;
  return "CZ"+("0"+(98-r)).slice(-2)+b;
}
function platbaSpd(f){
  var iban = ibanZ(f.dod.ucet); if(!iban || f.storno) return "";
  return "SPD*1.0*ACC:"+iban+"*AM:"+fakSuma(f).toFixed(2)+"*CC:CZK*DT:"+f.splat.replace(/-/g,"")+"*X-VS:"+fakVS(f)+"*MSG:FAKTURA "+f.c.toUpperCase().replace(/[^0-9A-Z \/-]/g,"");
}
var pdfPripraveno = null;
function pdfNacti(){
  if(pdfPripraveno) return pdfPripraveno;
  var skript = function(u){ return new Promise(function(ano,ne){ var s = document.createElement("script"); s.src = u; s.onload = ano; s.onerror = ne; document.head.appendChild(s); }); };
  var pismo = function(u){ return fetch(u).then(function(r){ if(!r.ok) throw 0; return r.arrayBuffer(); }).then(function(b){ b = new Uint8Array(b); for(var s="",i=0;i<b.length;i+=8192) s += String.fromCharCode.apply(null,b.subarray(i,i+8192)); return btoa(s); }); };
  pdfPripraveno = Promise.all([pismo("./pisma/figtree-400.ttf"),pismo("./pisma/figtree-600.ttf"),skript("./jspdf.umd.min.js"),skript("./qrcode.js")]);
  pdfPripraveno.catch(function(){ pdfPripraveno = null; });
  return pdfPripraveno;
}
function fakturaPdf(f){
  return pdfNacti().then(function(P){
    var p = new window.jspdf.jsPDF({unit:"mm", format:"a4"}), y, L = 18, R = 192, S = 108;
    p.addFileToVFS("a.ttf",P[0]); p.addFont("a.ttf","F","normal"); p.addFileToVFS("b.ttf",P[1]); p.addFont("b.ttf","F","bold");
    p.setProperties({title:"Faktura "+f.c, author:f.dod.nazev});
    var T = function(t,x,yy,v,tucne,sed,vpravo){ p.setFont("F",tucne?"bold":"normal"); p.setFontSize(v); p.setTextColor(sed?110:30); p.text(t,x,yy,vpravo?{align:"right"}:{}); };
    var cara = function(yy){ p.setDrawColor(205); p.setLineWidth(.25); p.line(L,yy,R,yy); };
    var strana = function(x,yy,nadpis,o,dalsi){ T(nadpis,x,yy,9,false,true); yy += 6; p.setFont("F","bold"); p.setFontSize(11.5);
      p.splitTextToSize(o.nazev,80).forEach(function(r){ T(r,x,yy,11.5,true); yy += 5.4; });
      p.setFont("F","normal"); p.setFontSize(10);
      o.adresa.split(/\n/).concat([""],o.ico?["IČO: "+o.ico]:[],o.dic?["DIČ: "+o.dic]:[],dalsi).forEach(function(r){ if(!r){ yy += 2; return; } p.splitTextToSize(r,80).forEach(function(q){ T(q,x,yy,10); yy += 4.8; }); }); return yy; };
    T("Faktura "+f.c,L,26,22,true); if(f.storno) T("STORNO",R,26,16,true,false,true);
    y = Math.max(strana(L,40,"Dodavatel",f.dod,[f.dod.zapis,"Neplátce DPH",f.dod.kontakt]), strana(S,40,"Odběratel",f.od,[]))+4;
    cara(y); y += 7;
    var iban = ibanZ(f.dod.ucet), U = [["Datum vystavení",denCz(f.vyst)],["Datum splatnosti",denCz(f.splat)]].concat(iban?[["Číslo účtu",f.dod.ucet.replace(/\s/g,"")],["IBAN",iban.replace(/(.{4})(?=.)/g,"$1 ")]]:[],[["Variabilní symbol",fakVS(f)]]);
    U.forEach(function(u){ T(u[0],L,y,10,false,true); T(u[1],L+42,y,10,true); y += 5.6; });
    y += 6;
    var hlava = function(){ T("Popis",L,y,9,false,true); T("Množství",122,y,9,false,true,true); T("Cena za jednotku",158,y,9,false,true,true); T("Celkem",R,y,9,false,true,true); y += 2.5; cara(y); y += 6; };
    hlava();
    f.radky.forEach(function(r){
      p.setFont("F","normal"); p.setFontSize(10.5); var t = p.splitTextToSize(r.t,78), h = t.length*5+3;
      if(y+h>275){ p.addPage(); y = 24; hlava(); }
      T(String(r.mn).replace(".",",")+" "+r.j,122,y,10.5,false,false,true); T(kcPresne(r.kc),158,y,10.5,false,false,true); T(kcPresne(radekKc(r)),R,y,10.5,false,false,true);
      t.forEach(function(q){ T(q,L,y,10.5); y += 5; }); y += 3;
    });
    if(y>210){ p.addPage(); y = 24; }
    cara(y-2.5); y += 7; T("Celkem k úhradě",138,y,11,false,true,true); T(kcPresne(fakSuma(f)),R,y+.6,18,true,false,true); y += 12;
    var spd = platbaSpd(f);
    if(spd){
      var q = qrcode(0,"M"); q.addData(spd); q.make(); var n = q.getModuleCount(), m = 38/n;
      p.setFillColor(0); for(var a=0;a<n;a++) for(var b=0;b<n;b++) if(q.isDark(a,b)) p.rect(L+b*m,y+a*m,m+.01,m+.01,"F");
      T("QR platba",L,y+44,9,false,true);
    }
    if(f.pozn){ p.setFont("F","normal"); p.setFontSize(10); p.splitTextToSize(f.pozn,R-L-(spd?52:0)).slice(0,12).forEach(function(q,i){ T(q,spd?L+52:L,y+4+i*4.8,10); }); }
    return p.output("blob");
  });
}
/* stažení, nebo odeslání přes nabídku telefonu */
function fakturaVen(f, poslat){
  var n = "faktura-"+f.c.replace(/[^\w-]/g,"-")+".pdf"; toast("Připravuji PDF");
  return fakturaPdf(f).then(function(b){
    var s = new File([b],n,{type:"application/pdf"});
    if(poslat && navigator.canShare && navigator.canShare({files:[s]})) return navigator.share({files:[s], title:"Faktura "+f.c}).catch(function(e){ if(e.name!=="AbortError") download(n,b,"application/pdf"); });
    download(n,b,"application/pdf"); toast("PDF staženo");
  }).catch(function(){ toast("PDF se nepodařilo vytvořit. První PDF potřebuje internet."); });
}
if(typeof module!=="undefined") module.exports = {ibanZ:ibanZ};

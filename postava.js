/* Postava: tělo ze spritu postava.webp (5 figur) + hlava ze soustavy pohybujících se neuronů.
   Jediné místo vykreslení – používá ho appka (index.html) i ladicí artefakt.
   Souřadnice = pixely buňky spritu (220 × 560). Úroveň 1–10. */
var Postava = (function(){
  "use strict";
  var BUNKA_W = 220, BUNKA_H = 560, OKRAJ = 90;          /* plátno přesahuje buňku o OKRAJ */
  var KRK = [[113.5,186],[110.5,185],[110.5,184],[112.5,186],[111,186]];
  /* tmave: [barva, jas středu, stín]; svetle: [barva, stín, světlejší]. Nová paleta = řádek sem, v Nastavení se objeví sama. */
  var PALETY = {
    zlata:   {nazev:"Zlatá",   tmave:[[255,214,120],[255,244,214],[214,150,52]],  svetle:[[182,134,40],[176,126,38],[216,162,60]]},
    ledova:  {nazev:"Ledová",  tmave:[[150,214,255],[238,250,255],[72,150,214]],  svetle:[[44,112,160],[20,70,112],[92,160,204]]},
    smaragd: {nazev:"Smaragd", tmave:[[120,226,170],[232,255,240],[52,160,110]],  svetle:[[34,122,82],[20,92,60],[84,164,122]]},
    fialova: {nazev:"Fialová", tmave:[[190,160,255],[244,238,255],[128,88,214]],  svetle:[[110,76,172],[80,48,140],[158,128,210]]},
    ruzova:  {nazev:"Růžová",  tmave:[[255,160,190],[255,238,244],[214,84,132]],  svetle:[[178,62,108],[140,36,80],[214,116,154]]},
    ohniva:  {nazev:"Ohnivá",  tmave:[[255,150,84],[255,236,210],[222,78,44]],    svetle:[[190,78,28],[160,50,20],[222,126,66]]},
    oblasti: {nazev:"Barvy oblastí", tmave:[[198,80,74],[216,118,58],[224,166,62],[95,166,91],[78,134,198],[91,127,199],[155,109,198]],
              svetle:[[198,80,74],[216,118,58],[200,140,40],[75,146,71],[78,134,198],[91,127,199],[155,109,198]]}
  };

  function meze(v,a,b){ return Math.max(a,Math.min(b,v)); }

  /* výchozí vzhled úrovně – JEDINÉ místo, kde se ladí */
  function vychozi(uroven){
    var L = meze(+uroven||1,1,10), t = (L-1)/9;
    return { body:Math.round(4000+5000*t), neurony:Math.round(240+320*t), polomer:Math.round(74+8*t), tvar:0.5, stred:46, spoje:2,
             rychlost:+(0.6+0.5*t).toFixed(2), jas:+(0.8+0.2*t).toFixed(2), impulsy:Math.round(5+35*t), jadro:+(0.3+0.05*t).toFixed(2), paleta:"zlata" };
  }
  function figura(uroven){ return meze(Math.floor(((+uroven||1)-1)/2),0,4); }
  /* postava těla podle tělesného tuku (muž): hranice 25 / 18 / 14 % = ACE (nadváha tuku / průměr / fit / sportovec);
     10 % dělí pásmo sportovce na dvě kreslené postavy – to je volba kresby, ne norma */
  var TUK_HRANICE = [25,18,14,10];
  function figuraTuk(tuk){ var f = 0; while(f<4 && tuk<TUK_HRANICE[f]) f++; return f; }

  /* pevné pořadí náhodných čísel: neuron č. i je vždy stejný, vyšší úroveň jen přidává další */
  function nahoda(seed){
    return function(){ seed=(seed+0x6D2B79F5)|0; var t=Math.imul(seed^seed>>>15,1|seed);
      t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  }
  function neuron(i){
    /* rovnoměrná posloupnost po ploše (bez shluků a děr); nepravidelný tvar dělá až tvar() */
    var r = nahoda(i*7919+13), z = 2*((0.5+i*0.7548777)%1)-1, u = 6.2832*((0.5+i*0.5698403)%1), s = Math.sqrt(1-z*z);
    var d = r()<0.45 ? 0.62+0.24*r() : 0.66*Math.sqrt(r());   /* vlákna končí uvnitř prachu, netrčí z oblaku */
    return {x:d*s*Math.cos(u), y:d*z, z:d*s*Math.sin(u), f:6.2832*r(), v:0.5+r(), b:Math.floor(r()*7),
            r:0.32+2.1*Math.pow(r(),5), zrod:0};
  }

  /* tisíce bodů mezi neurony: většina sotva svítí, málokterý jasně; ke středu houstnou.
     Seřazené podle barvy a síly, aby se při kreslení barva měnila jen párkrát. Pole po 7: x y z fáze síla barva stupeň */
  var STUPNE = 7;
  function prach(kolik){
    var r = nahoda(4242), v = [], stred = meze(0.72-0.3*(kolik-4000)/5000,0.38,0.72);   /* víc bodů = víc do okraje, ne do bílé skvrny */
    for(var i=0;i<kolik;i++){
      var z = 2*r()-1, u = 6.2832*r(), s = Math.sqrt(1-z*z), d = Math.pow(r(),stred)*(0.92+0.22*r()), sila = Math.pow(r(),3.2);
      v.push([d*s*Math.cos(u), d*z, d*s*Math.sin(u), 6.2832*r(), sila, Math.floor(r()*7), Math.min(STUPNE-1,Math.floor(sila*STUPNE))]);
    }
    v.sort(function(a,b){ return a[5]-b[5]||a[6]-b[6]; });
    return v;
  }

  /* nepravidelný tvar oblaku: o kolik se v daném směru vyboulí nebo vtáhne; pomalu se mění, periody vln jsou
     nesouměřitelné, takže se tvar neopakuje. U krku (y → 1) se pohyb tlumí, aby oblak zůstal připojený. */
  function tvar(x,y,z,cas,sila){
    var w = 0.55*Math.sin(2.3*x+1.4*y+cas*0.53)+0.45*Math.sin(3.1*y-2.6*z+cas*0.37+1.7)+
            0.4*Math.sin(2.8*z+3.4*x-cas*0.29+4.1)+0.22*Math.sin(5.7*x-4.9*y+3.8*z+cas*0.71+2.6);
    var dole = Math.max(0,y);
    return Math.max(0.35, 1+sila*w*(1-0.75*dole*dole));
  }

  function pripoj(el, volby){
    volby = volby||{};
    var platno = document.createElement("canvas"), g = platno.getContext("2d");
    platno.setAttribute("aria-hidden","true");
    platno.style.cssText = "position:absolute;pointer-events:none;left:"+(-OKRAJ/BUNKA_W*100)+"%;top:"+(-OKRAJ/BUNKA_H*100)+
      "%;width:"+((BUNKA_W+2*OKRAJ)/BUNKA_W*100)+"%;height:"+((BUNKA_H+2*OKRAJ)/BUNKA_H*100)+"%;z-index:2";
    el.appendChild(platno);

    var uroven = volby.uroven||1, svetle = !!volby.svetle, uprava = volby.vzhled||{}, telo = volby.telo, fig = -1, figPred = -1, figOd = 0;
    var mq = matchMedia("(prefers-reduced-motion: reduce)"), klid = mq.matches;
    var V, N = [], H = [], D = [], klic = "", vynech = 1, pomale = 0, I = [], zare = [], obr = new Image(), cas = 0, minule = 0, raf = 0, videt = true, zivy = true;

    function barvy(){ var p = PALETY[V.paleta]||PALETY.zlata; return svetle?p.svetle:p.tmave; }
    function pripravZare(){
      zare = barvy().map(function(c){
        var k = document.createElement("canvas"), q = k.getContext("2d"); k.width = k.height = 64;
        var gr = q.createRadialGradient(32,32,0,32,32,32), s = c.join(",");
        gr.addColorStop(0,svetle?"rgba("+s+",1)":"rgba(255,252,240,1)"); gr.addColorStop(0.16,"rgba("+s+",.95)");
        gr.addColorStop(0.36,"rgba("+s+","+(svetle?0.1:0.22)+")"); gr.addColorStop(1,"rgba("+s+",0)");
        q.fillStyle = gr; q.fillRect(0,0,64,64); return k;
      });
    }
    /* vlákna jako u skutečného neuronu: strom rostoucí z jádra. Každý neuron se připojí tam, kde je součet (délka spoje +
       část cesty k jádru) nejmenší, takže vznikají větve, ne trojúhelníky; tloušťka větve = kolik neuronů nese.
       V.spoje > 1 přidá tenké krátké spoje mezi sousedními větvemi. Počítá se jen při změně počtu neuronů nebo spojů. */
    var KOREN = {x:0,y:0,z:0};
    function vzdal(a,b){ var x = a.x-b.x, y = a.y-b.y, z = a.z-b.z; return Math.sqrt(x*x+y*y+z*z); }
    function spojeni(){
      var n = N.length, cena = [], rodic = [], cesta = [], hotovo = [], poradi = [], nese = [], je = {};
      for(var i=0;i<n;i++){ cena[i] = vzdal(N[i],KOREN); rodic[i] = -1; cesta[i] = 0; nese[i] = 1; }
      for(var k=0;k<n;k++){
        var m = -1; for(var i=0;i<n;i++) if(!hotovo[i] && (m<0 || cena[i]<cena[m])) m = i;
        hotovo[m] = true; poradi.push(m);
        cesta[m] = rodic[m]<0 ? vzdal(N[m],KOREN) : cesta[rodic[m]]+vzdal(N[m],N[rodic[m]]);
        for(var i=0;i<n;i++) if(!hotovo[i]){
          /* prudké otočení proti směru větve je drahé – neuron se nevrací */
          var o = rodic[m]<0 ? KOREN : N[rodic[m]], A = N[m], C = N[i], d = vzdal(C,A);
          var kos = ((A.x-o.x)*(C.x-A.x)+(A.y-o.y)*(C.y-A.y)+(A.z-o.z)*(C.z-A.z))/(vzdal(A,o)*d||1);
          var c = d*(1+0.9*(1-kos))+0.35*cesta[m]; if(c<cena[i]){ cena[i] = c; rodic[i] = m; } }
      }
      for(var k=n-1;k>=0;k--) if(rodic[poradi[k]]>=0) nese[rodic[poradi[k]]] += nese[poradi[k]];
      H = poradi.map(function(i){ je[Math.min(i,rodic[i])+"-"+Math.max(i,rodic[i])] = 1;
        return {a:rodic[i], b:i, konec:nese[i]===1, w:Math.min(1.5,0.3*Math.pow(nese[i],0.36)), vetev:true}; });
      if(V.spoje>1) for(var i=0;i<n;i++){
        var blizko = []; for(var j=0;j<n;j++) if(j!==i) blizko.push([vzdal(N[i],N[j]),j]);
        blizko.sort(function(a,b){ return a[0]-b[0]; }).slice(0,V.spoje-1).forEach(function(p){
          var h = Math.min(i,p[1])+"-"+Math.max(i,p[1]); if(!je[h]){ je[h] = 1; H.push({a:i, b:p[1], w:0.2, vetev:false}); } });
      }
    }
    function sestav(){
      V = Object.assign(vychozi(uroven), uprava);
      /* tělo: zadaná postava 0–4 (z tělesného tuku), jinak podle úrovně; změna se prolne */
      var nf = typeof telo==="number" ? meze(Math.round(telo),0,4) : figura(uroven);
      if(nf!==fig){ figPred = klid?-1:fig; figOd = cas; fig = nf; }
      var prvni = !N.length;                                   /* poprvé hotová hlava, růst jen při přidání */
      while(N.length<V.neurony){ var n = neuron(N.length); n.zrod = prvni?cas-2:cas; N.push(n); }
      N.length = V.neurony;
      if(klic!==V.neurony+"/"+V.spoje){ klic = V.neurony+"/"+V.spoje; spojeni(); }
      if(D.length!==V.body) D = prach(V.body);
      I = []; for(var k=0;k<V.impulsy;k++) I.push({h:Math.floor(Math.random()*H.length), t:Math.random(), v:0.5+Math.random()});
      pripravZare(); kresli();
    }
    function rozmer(){
      var d = Math.min(window.devicePixelRatio||1,2), w = Math.round(platno.clientWidth*d), h = Math.round(platno.clientHeight*d);
      if(w && (platno.width!==w || platno.height!==h)){ platno.width = w; platno.height = h; }
      kresli();
    }

    function kresli(){
      if(!platno.width || !V) return;
      var m = platno.width/(BUNKA_W+2*OKRAJ), f = fig, krk = KRK[f], R = V.polomer, B = barvy();
      var cx = krk[0], cy0 = krk[1]-R*0.86+7, cy = cy0+V.stred, uhel = cas*0.16, ca = Math.cos(uhel), sa = Math.sin(uhel);
      g.setTransform(m,0,0,m,OKRAJ*m,OKRAJ*m);
      g.clearRect(-OKRAJ,-OKRAJ,BUNKA_W+2*OKRAJ,BUNKA_H+2*OKRAJ);
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      if(obr.complete && obr.naturalWidth){
        var pr = figPred<0 ? 1 : meze((cas-figOd)/0.7,0,1);
        if(pr<1) g.drawImage(obr,figPred*BUNKA_W,0,BUNKA_W,BUNKA_H,0,0,BUNKA_W,BUNKA_H); else figPred = -1;
        g.globalAlpha = pr; g.drawImage(obr,f*BUNKA_W,0,BUNKA_W,BUNKA_H,0,0,BUNKA_W,BUNKA_H); g.globalAlpha = 1;
      }
      /* ve tmě se světla sčítají: čím víc bodů a větví, tím slaběji svítí každý z nich */
      var tlB = svetle?1:Math.min(1,Math.sqrt(4000/Math.max(1,V.body))), tlN = svetle?1:Math.min(1,Math.pow(240/V.neurony,0.6));
      if(!svetle) g.globalCompositeOperation = "lighter";

      /* měkké světlo uvnitř hlavy, které překryje i konec krku */
      var c0 = B[0].join(","), gr = g.createRadialGradient(cx,cy,0,cx,cy,R*1.5);
      gr.addColorStop(0,"rgba("+c0+","+(svetle?0.1:V.jadro)*V.jas+")"); gr.addColorStop(0.5,"rgba("+c0+","+(svetle?0.04:V.jadro/3)*V.jas+")"); gr.addColorStop(1,"rgba("+c0+",0)");
      g.fillStyle = gr; g.fillRect(cx-R*1.5,cy-R*1.5,R*3,R*3);

      /* střed klesne o celé V.stred, horní okraj o necelou polovinu, spodní vůbec – jádro sedí nad krkem a nic nepadá na hruď */
      function niz(x,y,z){ var u = Math.max(0,1-(x*x+y*y+z*z)), o = 0.45*(1-Math.max(0,y)); return cy0+V.stred*(o+(1-o)*u); }
      /* dech celé soustavy + vlastní pohyb každého neuronu */
      var dech = 1+0.025*Math.sin(cas*0.9);
      var P = N.map(function(n){
        var w = 0.075, x = n.x+w*Math.sin(cas*n.v+n.f), y = n.y+w*Math.cos(cas*n.v*0.8+n.f*2), z = n.z+w*Math.sin(cas*n.v*0.7+n.f*3);
        var q = tvar(n.x,n.y,n.z,cas,V.tvar); x *= q; y *= q; z *= q;
        var X = x*ca+z*sa, Z = z*ca-x*sa, p = 1/(1-0.22*Z), rust = klid?1:meze((cas-n.zrod)/1.2,0,1);
        return {x:cx+X*R*dech*p*rust, y:niz(n.x,n.y,n.z)+y*(y>0?0.86:1)*R*dech*p*rust, h:0.35+0.65*(Z+1)/2, s:p*rust};
      });

      /* prach; pár bodů zespodu sahá kousek do těla – na kůži se kreslí zvlášť, matně a bez záře */
      var kl = -1, kuze = [], hrana = krk[1]+10;
      for(var i=0;i<D.length;i+=vynech){
        var b = D[i], kk = b[5]*STUPNE+b[6];
        if(kk!==kl){ kl = kk; g.fillStyle = "rgb("+B[b[5]%B.length].join(",")+")"; g.globalAlpha = Math.min(1,tlB*V.jas*((svetle?0.42:0.26)+0.7*b[6]/(STUPNE-1))); }
        var q = tvar(b[0],b[1],b[2],cas,V.tvar), k = 0.035*Math.sin(cas*0.8+b[3]), bx = (b[0]+k)*q, by = (b[1]-k)*q, bz = b[2]*q;
        var Z = bz*ca-bx*sa, p = 1/(1-0.22*Z), v = (0.6+0.85*b[4])*p*(1+0.25*Math.sin(cas*2+b[3]*5));
        var px = cx+(bx*ca+bz*sa)*R*dech*p, py = niz(b[0],b[1],b[2])+by*(by>0?0.86:1)*R*dech*p;
        var hl = b[1]-0.15, ro = b[0]*b[0]+b[2]*b[2]; if(hl>0) py += 62*Math.pow(hl/0.85,1.2)*(b[3]*b[3]/39.5)*Math.max(0,1-0.8*ro);
        if(py>hrana && Math.abs(px-krk[0])<62){ kuze.push(b[5],px,py,v); continue; }
        if(b[6]<2) g.fillRect(px-v/2,py-v/2,v,v);               /* slabé jsou menší než obrazový bod, stačí čtvereček */
        else g.drawImage(zare[b[5]%zare.length],px-1.7*v,py-1.7*v,3.4*v,3.4*v);
      }

      g.globalCompositeOperation = "source-over";
      for(var i=0;i<kuze.length;i+=4){
        var v = Math.min(1.7,kuze[i+3]); g.globalAlpha = 0.85*meze(1-(kuze[i+2]-hrana)/62,0,1); if(!g.globalAlpha) continue;
        g.fillStyle = "rgb("+B[kuze[i]%B.length].join(",")+")"; g.beginPath(); g.arc(kuze[i+1],kuze[i+2],v/2,0,6.2832); g.fill();
      }
      if(!svetle) g.globalCompositeOperation = "lighter";

      /* vlákna: větev navazuje na směr předchozí větve a k okraji se ztenčuje; co se s tvarem příliš natáhne, zeslábne.
         Do krku vede z jádra svazek vláken, který se v těle ztrácí. */
      var smer = [], krku = [];
      B.forEach(function(c){ var q = g.createLinearGradient(0,krk[1]+44,0,krk[1]+2); q.addColorStop(0,"rgba("+c.join(",")+",0)"); q.addColorStop(1,"rgba("+c.join(",")+",1)"); krku.push(q); });
      var svazek = 0; g.globalCompositeOperation = "source-over";
      for(var i=0;i<N.length && svazek<16;i++){
        var n = N[i]; if(n.x*n.x+n.y*n.y+n.z*n.z>0.3 || n.y<-0.25) continue;
        var p = P[i], t = (svazek*0.618)%1*2-1, hl = (svazek*0.755)%1, kx = krk[0]+t*(11+17*hl), ky = krk[1]+8+34*hl, vl = 1.5*Math.sin(cas*0.6+svazek*1.9);
        g.globalAlpha = (svetle?0.75:0.5)*V.jas; g.strokeStyle = krku[n.b%B.length]; g.lineWidth = 0.35+0.5*((svazek*0.755)%1);
        g.beginPath(); g.moveTo(p.x,p.y); g.bezierCurveTo(p.x*0.6+krk[0]*0.4+vl,p.y*0.5+krk[1]*0.5,krk[0]+t*6-vl,krk[1]+8*hl,kx,ky); g.stroke(); svazek++;
      }
      if(!svetle) g.globalCompositeOperation = "lighter";
      H.forEach(function(h,i){
        var b = P[h.b], a = h.a<0 ? {x:cx, y:cy, h:1} : P[h.a];
        var dx = b.x-a.x, dy = b.y-a.y, L = Math.sqrt(dx*dx+dy*dy)||0.01, s = h.a<0 ? [dx/L,dy/L] : smer[h.a];
        var o = h.vetev ? 0.3 : 0, bok = L*(h.vetev?0.05:0.12)*Math.sin(i*2.4+cas*0.4);
        if(h.vetev && h.a>=0 && s[0]*dx+s[1]*dy<0) o = 0.12;                    /* zpětná větev: bez smyčky */
        var mx = a.x+dx*(0.5-o/2)+s[0]*L*o-dy/L*bok, my = a.y+dy*(0.5-o/2)+s[1]*L*o+dx/L*bok;
        h.k = [a.x,a.y,mx,my,b.x,b.y];
        if(h.vetev){ var ex = b.x-mx, ey = b.y-my, e = Math.sqrt(ex*ex+ey*ey)||1; smer[h.b] = [ex/e,ey/e]; }
        var sila = meze(1.7-L/(R*(h.vetev?0.45:0.24)),h.vetev?0.16:0,1); if(!sila) return;
        var nb = N[h.b], kraj = 1-0.95*Math.min(1,(nb.x*nb.x+nb.y*nb.y+nb.z*nb.z)/0.74);      /* k okraji vlákna mizí v prachu */
        g.globalAlpha = meze(tlN*V.jas*(0.12+0.88*kraj)*(svetle?0.95:0.8)*(h.a<0?tlN:1)*(h.vetev?1:0.5)*sila*(a.h+b.h)/2,0,1);
        g.fillStyle = "rgb("+B[N[h.b].b%B.length].join(",")+")";
        var nx = -dy/L, ny = dx/L, w1 = h.w*0.62, w2 = h.w*0.3, w3 = h.konec?0:w2;      /* poslední větev se ztratí do špičky */
        g.beginPath(); g.moveTo(a.x+nx*w1,a.y+ny*w1); g.quadraticCurveTo(mx+nx*w2,my+ny*w2,b.x+nx*w3,b.y+ny*w3);
        g.lineTo(b.x-nx*w3,b.y-ny*w3); g.quadraticCurveTo(mx-nx*w2,my-ny*w2,a.x-nx*w1,a.y-ny*w1); g.fill();
      });
      /* impulsy běžící po spojích */
      I.forEach(function(q){
        var h = H[q.h], k = h&&h.k, t = q.t, u = 1-t; if(!k) return;
        var x = u*u*k[0]+2*u*t*k[2]+t*t*k[4], y = u*u*k[1]+2*u*t*k[3]+t*t*k[5];
        g.globalAlpha = Math.sin(Math.PI*q.t); g.drawImage(zare[2%zare.length],x-3.2,y-3.2,6.4,6.4);
      });
      g.globalAlpha = 1;
    }
    function krok(ted){
      raf = 0; if(!zivy || !videt) return;
      if(!platno.isConnected){ zrus(); return; }
      var dt = Math.min((ted-minule)/1000||0,0.05); minule = ted; cas += dt*V.rychlost;
      I.forEach(function(q){ q.t += dt*q.v*V.rychlost*1.6; if(q.t>=1){ q.t = 0; q.h = Math.floor(Math.random()*H.length); } });
      kresli();
      /* pomalé zařízení: 40 snímků pod 25/s → kreslí se jen každý 2., nejvýš každý 4. bod */
      pomale = dt>0.04 ? pomale+1 : Math.max(0,pomale-1);
      if(pomale>40 && vynech<4){ vynech++; pomale = 0; }
      raf = requestAnimationFrame(krok);
    }
    function spust(){ if(!klid && !raf && zivy && videt) raf = requestAnimationFrame(krok); }
    function zrus(){ zivy = false; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("resize",rozmer); io.disconnect(); if(mq.removeEventListener) mq.removeEventListener("change",zmenaKlidu); platno.remove(); }

    var nic = {observe:function(){}, disconnect:function(){}};    /* starší Safari: bez sledování velikosti a viditelnosti */
    if(!window.ResizeObserver) window.addEventListener("resize",rozmer);
    var ro = window.ResizeObserver ? new ResizeObserver(rozmer) : nic, io = !window.IntersectionObserver ? nic : new IntersectionObserver(function(z){ videt = z[z.length-1].isIntersecting; spust(); });
    function zmenaKlidu(){ klid = mq.matches; if(klid){ cancelAnimationFrame(raf); raf = 0; kresli(); } else spust(); }
    if(mq.addEventListener) mq.addEventListener("change",zmenaKlidu);   /* Safari do verze 13 ho nemá */
    obr.onload = kresli; obr.src = volby.obrazek||"./postava.webp";
    cas = klid?4:0; sestav(); ro.observe(platno); io.observe(platno); rozmer(); spust();
    return { nastav:function(z){
               if(z.uroven!==undefined) uroven = z.uroven; if(z.svetle!==undefined) svetle = z.svetle; if(z.vzhled!==undefined) uprava = z.vzhled; if(z.telo!==undefined) telo = z.telo;
               sestav(); return V; },
             vzhled:function(){ return Object.assign({},V); }, zrus:zrus };
  }
  return { pripoj:pripoj, vychozi:vychozi, figura:figura, figuraTuk:figuraTuk, TUK_HRANICE:TUK_HRANICE, PALETY:PALETY };
})();

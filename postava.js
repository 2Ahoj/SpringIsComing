/* Postava: tělo ze spritu postava.webp (5 figur) + hlava ze soustavy pohybujících se neuronů.
   Jediné místo vykreslení – používá ho appka (index.html) i ladicí artefakt.
   Souřadnice = pixely buňky spritu (220 × 560). Úroveň 1–10. */
var Postava = (function(){
  "use strict";
  var BUNKA_W = 220, BUNKA_H = 560, OKRAJ = 90;          /* plátno přesahuje buňku o OKRAJ */
  var KRK = [[113.5,186],[110.5,185],[110.5,184],[112.5,186],[111,186]];
  var PALETY = {
    zlata:   {tmave:[[255,214,120],[255,244,214],[214,150,52]],  svetle:[[176,128,34],[120,82,16],[214,158,54]]},
    ledova:  {tmave:[[150,214,255],[238,250,255],[72,150,214]],  svetle:[[44,112,160],[20,70,112],[92,160,204]]},
    oblasti: {tmave:[[198,80,74],[216,118,58],[224,166,62],[95,166,91],[78,134,198],[91,127,199],[155,109,198]],
              svetle:[[198,80,74],[216,118,58],[200,140,40],[75,146,71],[78,134,198],[91,127,199],[155,109,198]]}
  };

  function meze(v,a,b){ return Math.max(a,Math.min(b,v)); }

  /* výchozí vzhled úrovně – JEDINÉ místo, kde se ladí */
  function vychozi(uroven){
    var L = meze(+uroven||1,1,10), t = (L-1)/9;
    return { body:Math.round(4000+6000*t), neurony:Math.round(240+360*t), polomer:Math.round(62+12*t), tvar:0.5, spoje:3,
             rychlost:+(0.6+0.5*t).toFixed(2), jas:+(0.8+0.2*t).toFixed(2), impulsy:Math.round(5+35*t), jadro:+(0.3+0.3*t).toFixed(2), paleta:"zlata" };
  }
  function figura(uroven){ return meze(Math.floor(((+uroven||1)-1)/2),0,4); }

  /* pevné pořadí náhodných čísel: neuron č. i je vždy stejný, vyšší úroveň jen přidává další */
  function nahoda(seed){
    return function(){ seed=(seed+0x6D2B79F5)|0; var t=Math.imul(seed^seed>>>15,1|seed);
      t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  }
  function neuron(i){
    /* rovnoměrná posloupnost po ploše (bez shluků a děr); nepravidelný tvar dělá až tvar() */
    var r = nahoda(i*7919+13), z = 2*((0.5+i*0.7548777)%1)-1, u = 6.2832*((0.5+i*0.5698403)%1), s = Math.sqrt(1-z*z);
    var d = r()<0.45 ? 0.8+0.25*r() : 0.8*Math.sqrt(r());   /* část na okraji, zbytek uvnitř */
    return {x:d*s*Math.cos(u), y:d*z, z:d*s*Math.sin(u), f:6.2832*r(), v:0.5+r(), b:Math.floor(r()*7),
            r:0.32+2.1*Math.pow(r(),5), zrod:0};
  }

  /* tisíce bodů mezi neurony: většina sotva svítí, málokterý jasně; ke středu houstnou.
     Seřazené podle barvy a síly, aby se při kreslení barva měnila jen párkrát. Pole po 7: x y z fáze síla barva stupeň */
  var STUPNE = 7;
  function prach(kolik){
    var r = nahoda(4242), v = [];
    for(var i=0;i<kolik;i++){
      var z = 2*r()-1, u = 6.2832*r(), s = Math.sqrt(1-z*z), d = Math.pow(r(),0.72)*(0.92+0.22*r()), sila = Math.pow(r(),3.2);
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

    var uroven = volby.uroven||1, svetle = !!volby.svetle, uprava = volby.vzhled||{};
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
    /* spoje k nejbližším sousedům – jen při změně počtu neuronů nebo spojů */
    function spojeni(){
      var je = {}; H = [];
      for(var i=0;i<N.length;i++){
        var a = N[i], nej = [];                                 /* V.spoje nejbližších, seřazené */
        for(var j=0;j<N.length;j++){
          if(j===i) continue;
          var b = N[j], x = a.x-b.x, y = a.y-b.y, z = a.z-b.z, d = x*x+y*y+z*z;
          if(nej.length===V.spoje && d>=nej[nej.length-1][1]) continue;
          var k = nej.length; while(k>0 && nej[k-1][1]>d) k--;
          nej.splice(k,0,[j,d]); if(nej.length>V.spoje) nej.pop();
        }
        nej.forEach(function(p){ var h = Math.min(i,p[0])+"-"+Math.max(i,p[0]); if(!je[h]){ je[h] = 1; H.push([i,p[0]]); } });
      }
    }
    function sestav(){
      V = Object.assign(vychozi(uroven), uprava);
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
      var m = platno.width/(BUNKA_W+2*OKRAJ), f = figura(uroven), krk = KRK[f], R = V.polomer, B = barvy();
      var cx = krk[0], cy = krk[1]-R*0.86, uhel = cas*0.16, ca = Math.cos(uhel), sa = Math.sin(uhel);
      g.setTransform(m,0,0,m,OKRAJ*m,OKRAJ*m);
      g.clearRect(-OKRAJ,-OKRAJ,BUNKA_W+2*OKRAJ,BUNKA_H+2*OKRAJ);
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      if(obr.complete && obr.naturalWidth) g.drawImage(obr,f*BUNKA_W,0,BUNKA_W,BUNKA_H,0,0,BUNKA_W,BUNKA_H);
      if(!svetle) g.globalCompositeOperation = "lighter";

      /* měkké světlo uvnitř hlavy, které překryje i konec krku */
      var c0 = B[0].join(","), gr = g.createRadialGradient(cx,cy,0,cx,cy,R*1.5);
      gr.addColorStop(0,"rgba("+c0+","+(svetle?0.1:V.jadro)*V.jas+")"); gr.addColorStop(0.5,"rgba("+c0+","+(svetle?0.04:V.jadro/3)*V.jas+")"); gr.addColorStop(1,"rgba("+c0+",0)");
      g.fillStyle = gr; g.fillRect(cx-R*1.5,cy-R*1.5,R*3,R*3);

      /* dech celé soustavy + vlastní pohyb každého neuronu */
      var dech = 1+0.025*Math.sin(cas*0.9);
      var P = N.map(function(n){
        var w = 0.075, x = n.x+w*Math.sin(cas*n.v+n.f), y = n.y+w*Math.cos(cas*n.v*0.8+n.f*2), z = n.z+w*Math.sin(cas*n.v*0.7+n.f*3);
        var q = tvar(n.x,n.y,n.z,cas,V.tvar); x *= q; y *= q; z *= q;
        var X = x*ca+z*sa, Z = z*ca-x*sa, p = 1/(1-0.22*Z), rust = klid?1:meze((cas-n.zrod)/1.2,0,1);
        return {x:cx+X*R*dech*p*rust, y:cy+y*R*dech*p*rust, h:0.35+0.65*(Z+1)/2, s:p*rust};
      });

      /* prach */
      var kl = -1;
      for(var i=0;i<D.length;i+=vynech){
        var b = D[i], kk = b[5]*STUPNE+b[6];
        if(kk!==kl){ kl = kk; g.fillStyle = "rgb("+B[b[5]%B.length].join(",")+")"; g.globalAlpha = Math.min(1,V.jas*((svetle?0.2:0.13)+0.95*b[6]/(STUPNE-1))); }
        var q = tvar(b[0],b[1],b[2],cas,V.tvar), k = 0.035*Math.sin(cas*0.8+b[3]), bx = (b[0]+k)*q, by = (b[1]-k)*q, bz = b[2]*q;
        var Z = bz*ca-bx*sa, p = 1/(1-0.22*Z), v = (0.42+0.95*b[4])*p*(1+0.25*Math.sin(cas*2+b[3]*5));
        var px = cx+(bx*ca+bz*sa)*R*dech*p, py = cy+by*R*dech*p;
        if(b[6]<2) g.fillRect(px-v/2,py-v/2,v,v);               /* slabé jsou menší než obrazový bod, stačí čtvereček */
        else g.drawImage(zare[b[5]%zare.length],px-1.7*v,py-1.7*v,3.4*v,3.4*v);
      }

      /* vlákna do krku: z nejnižších neuronů do páteře */
      var dole = P.slice(0,90).filter(function(p){ return Math.abs(p.x-cx)<R*0.6; }).sort(function(a,b){ return b.y-a.y; }).slice(0,9);
      g.lineWidth = 0.7;
      dole.forEach(function(p,i){
        var kx = krk[0]+(i-4)*2.6, ky = krk[1]+8+4*((i*5)%4);
        g.globalAlpha = (svetle?0.6:0.35)*V.jas; g.strokeStyle = "rgb("+B[i%B.length].join(",")+")";
        g.beginPath(); g.moveTo(p.x,p.y); g.bezierCurveTo(p.x,p.y+12,kx,krk[1]-8,kx,ky); g.stroke();
        g.globalAlpha = 0.5*V.jas; g.drawImage(zare[i%zare.length],kx-2.5,ky-2.5,5,5);
      });

      g.lineWidth = svetle?0.5:0.34;
      H.forEach(function(h){
        var a = P[h[0]], b = P[h[1]];
        g.globalAlpha = V.jas*(svetle?0.7:0.5)*(a.h+b.h)/2; g.strokeStyle = "rgb("+B[N[h[0]].b%B.length].join(",")+")";
        g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y); g.stroke();
      });
      P.forEach(function(p,i){
        var n = N[i], bl = 0.8+0.2*Math.sin(cas*1.7*n.v+n.f), r = n.r*p.s*3.4;
        g.globalAlpha = meze(V.jas*p.h*bl,0,1); g.drawImage(zare[n.b%zare.length],p.x-r,p.y-r,2*r,2*r);
      });
      /* impulsy běžící po spojích */
      I.forEach(function(q){
        var h = H[q.h]; if(!h) return; var a = P[h[0]], b = P[h[1]], x = a.x+(b.x-a.x)*q.t, y = a.y+(b.y-a.y)*q.t;
        g.globalAlpha = Math.sin(Math.PI*q.t); g.drawImage(zare[1%zare.length],x-5,y-5,10,10);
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
               if(z.uroven!==undefined) uroven = z.uroven; if(z.svetle!==undefined) svetle = z.svetle; if(z.vzhled!==undefined) uprava = z.vzhled;
               sestav(); return V; },
             vzhled:function(){ return Object.assign({},V); }, zrus:zrus };
  }
  return { pripoj:pripoj, vychozi:vychozi, figura:figura };
})();

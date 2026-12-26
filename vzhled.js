/* VZHLED – světlý / tmavý režim. Zdroj: state.vzhled = {rezim:"auto"|"svetly"|"tmavy", paleta:klíč z Postava.PALETY}.
   Načítá se v hlavičce každé stránky (i průvodců v rámu), aby stránka neproblikla ve špatné barvě. */
var Vzhled = (function(){
  "use strict";
  var KLIC = "zjh-tracker-v1", REZIMY = {auto:"Podle zařízení", svetly:"Světlý", tmavy:"Tmavý"}, mq = matchMedia("(prefers-color-scheme: dark)"), rezim = "auto", ohlas = null;
  function ma(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }
  function tma(){ return document.documentElement.getAttribute("data-theme")==="dark"; }
  function pouzij(r){
    rezim = ma(REZIMY,r) ? r : "auto";
    var t = rezim==="tmavy" || (rezim==="auto" && mq.matches), pred = document.documentElement.getAttribute("data-theme");
    document.documentElement.setAttribute("data-theme",t?"dark":"light");
    var m = document.querySelector("meta[name=theme-color]"); if(m) m.setAttribute("content",t?"#17110b":"#fbfaf6");
    if(ohlas && pred!==(t?"dark":"light")) ohlas(t);
  }
  function zUlozeneho(){ var r = ""; try{ r = (JSON.parse(localStorage.getItem(KLIC)).vzhled||{}).rezim; }catch(e){} pouzij(r); }
  function zmena(){ pouzij(rezim); }
  if(mq.addEventListener) mq.addEventListener("change",zmena); else if(mq.addListener) mq.addListener(zmena);
  /* průvodci v rámu a jiné otevřené okno: změna uloženého nastavení se projeví hned */
  window.addEventListener("storage",function(e){ if(e.key===KLIC && !window.state) zUlozeneho(); });
  zUlozeneho();
  return {REZIMY:REZIMY, pouzij:pouzij, tma:tma, priZmene:function(f){ ohlas = f; }, ma:ma};
})();

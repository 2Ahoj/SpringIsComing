/* SDÍLENÍ – posílá se jen adresa appky, žádná data. hlas = funkce, která ukáže potvrzení. */
function sdilejAppku(hlas){
  var url = new URL("./",location.href).href;
  if(navigator.share){ navigator.share({title:"Mapa sebe", text:"Návyky, úkoly, tělo a finance na jednom místě.", url:url}).catch(function(e){ if(e.name!=="AbortError") kopirujAdresu(url,hlas); }); return; }
  kopirujAdresu(url,hlas);
}
function kopirujAdresu(url,hlas){
  var zapis = navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject();
  zapis.then(function(){ hlas("Odkaz zkopírován"); },function(){ prompt("Zkopíruj odkaz:",url); });
}

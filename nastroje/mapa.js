#!/usr/bin/env node
/* Přístup Claude do cloudu appky. Přihlašuje se vlastním účtem, heslo čte z proměnné MAPA_HESLO a nikam ho nevypisuje.
   node nastroje/mapa.js cti stav.json                     uloží celý stav do souboru (mimo repozitář, jsou to osobní data)
   node nastroje/mapa.js den 2027-01-01 den.json "popis"    {"navyky":{"cteni":1},"poznamka":"…","telo":{"vaha":81.2}}; hodnota 0 návyk odškrtne
   node nastroje/mapa.js uloz puvodni.json novy.json "popis"   zapíše rozdíl; co se mezitím změnilo v appce, zůstane
   node nastroje/mapa.js historie                          poslední zápisy
   node nastroje/mapa.js vrat <změna>                      vrátí jeden zápis */
const P = process.env;
if(P.HTTPS_PROXY && !P.NODE_USE_ENV_PROXY && !P.MAPA_EMULATOR_DB){
  const r = require("child_process").spawnSync(process.execPath,process.argv.slice(1),{stdio:"inherit",env:Object.assign({},P,{NODE_USE_ENV_PROXY:"1"})}); process.exit(r.status===null?1:r.status);
}
const fs = require("fs"), path = require("path"), R = path.join(__dirname,"..");
const {goSpoj, goKanon} = require("../google.js"), {clRozloz, clSloz, clRozdil} = require("../cloud.js");
function nastaveni(){
  if(P.MAPA_CLOUD) return JSON.parse(P.MAPA_CLOUD);
  const t = fs.readFileSync(path.join(R,"cloud.js"),"utf8"), k = /apiKey:\s*"([^"]+)"/.exec(t), p = /projectId:\s*"([^"]+)"/.exec(t);
  if(!k || !p) throw new Error("V cloud.js ještě není nastavení projektu Firebase."); return {apiKey:k[1], projectId:p[1]};
}
const N = nastaveni(), EMAIL = P.MAPA_EMAIL||"claude@mapa-sebe.app";
const AUTH = P.MAPA_EMULATOR_AUTH ? "http://"+P.MAPA_EMULATOR_AUTH+"/identitytoolkit.googleapis.com" : "https://identitytoolkit.googleapis.com";
const DB = "projects/"+N.projectId+"/databases/(default)/documents", API = (P.MAPA_EMULATOR_DB ? "http://"+P.MAPA_EMULATOR_DB : "https://firestore.googleapis.com")+"/v1/";
let klic = "";
async function volej(url, telo){
  const r = await fetch(url,{method:telo?"POST":"GET",headers:Object.assign({"Content-Type":"application/json"},klic?{Authorization:"Bearer "+klic}:{}),body:telo?JSON.stringify(telo):undefined});
  const j = await r.json().catch(()=>({})), c = (Array.isArray(j)?j[0]:j).error; if(!r.ok){ const e = new Error("Firebase "+r.status+": "+((c&&(c.status||c.message))||"")); e.stav = c&&c.status; throw e; } return j;
}
async function prihlas(){
  if(!P.MAPA_HESLO) throw new Error("Chybí proměnná prostředí MAPA_HESLO.");
  klic = (await volej(AUTH+"/v1/accounts:signInWithPassword?key="+N.apiKey,{email:EMAIL,password:P.MAPA_HESLO,returnSecureToken:true})).idToken;
}
async function seznam(kolekce){ const o = []; let t = ""; do{ const r = await volej(API+DB+"/"+kolekce+"?pageSize=300"+(t?"&pageToken="+encodeURIComponent(t):"")); o.push(...(r.documents||[])); t = r.nextPageToken; }while(t); return o; }
const txt = (d,k) => (d.fields[k]||{}).stringValue||"", jmeno = d => d.name.split("/").pop();
async function cti(){
  const c = {}; (await seznam("mapa")).forEach(d=>{ c[jmeno(d)] = {json:txt(d,"json"), v:+d.fields.v.integerValue, cas:d.updateTime}; });
  const json = {}; Object.keys(c).forEach(k=>{ json[k] = c[k].json; }); if(!json.habits) throw new Error("Cloud je zatím prázdný. Nejdřív se přihlas v appce."); return {c, json, stav:clSloz(json)};
}
/* uprav: stav → nový stav. Při souběhu s appkou se zkusí znovu nad čerstvým stavem. */
async function zapis(uprav, popis){
  for(let pokus=0; pokus<5; pokus++){
    const S = await cti(), novy = uprav(JSON.parse(JSON.stringify(S.stav))), Z = clRozdil(clRozloz(novy,goKanon),S.json), K = Object.keys(Z);
    if(!K.length) return {zmena:null, casti:[]};
    if(!Array.isArray(novy.habits) || !novy.habits.length) throw new Error("Nový stav nemá návyky, nic se nezapsalo.");
    const zmena = new Date().toISOString().replace(/[:.]/g,"-"), W = [];
    K.forEach(k=>{ const b = S.c[k]; if(k.length>100||/[\/]/.test(k)) throw new Error("Nepovolená část "+k);
      W.push({update:{name:DB+"/historie/"+zmena+"_"+k, fields:{cast:{stringValue:k}, pred:{stringValue:b?b.json:""}, po:{stringValue:Z[k]}, popis:{stringValue:popis}, zmena:{stringValue:zmena}}}, currentDocument:{exists:false}});
      W.push({update:{name:DB+"/mapa/"+k, fields:{json:{stringValue:Z[k]}, v:{integerValue:String((b?b.v:0)+1)}, kdo:{stringValue:"claude"}, popis:{stringValue:popis}, zmena:{stringValue:zmena}}}, updateTransforms:[{fieldPath:"kdy",setToServerValue:"REQUEST_TIME"}], currentDocument:b?{updateTime:b.cas}:{exists:false}});
    });
    try{ await volej(API+DB+":commit",{writes:W}); return {zmena, casti:K}; }catch(e){ if(!/FAILED_PRECONDITION|ABORTED|ALREADY_EXISTS/.test(e.stav||"")) throw e; await new Promise(r=>setTimeout(r,300*(pokus+1))); }
  }
  throw new Error("Appka zrovna zapisuje, zkus to za chvíli.");
}
function den(s, d, x, telo){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d))) throw new Error("Datum má být RRRR-MM-DD.");
  Object.keys(x).forEach(k=>{ if(["navyky","poznamka","telo"].indexOf(k)<0) throw new Error("Neznámý údaj "+k); });
  const r = s.records[d] = s.records[d]||{};
  Object.keys(x.navyky||{}).forEach(id=>{ const v = x.navyky[id]; if(!s.habits.some(h=>h.id===id)) throw new Error("Neznámý návyk "+id+". Známé: "+s.habits.map(h=>h.id).join(", ")); if(typeof v!=="number"||!(v>=0)) throw new Error("Hodnota návyku "+id+" má být číslo."); if(v) r[id] = v; else delete r[id]; });
  if(x.poznamka){ const p = r._note||""; if(p.indexOf(x.poznamka)<0) r._note = p ? p+"\n"+x.poznamka : x.poznamka; }
  if(!Object.keys(r).length) delete s.records[d];
  Object.keys(x.telo||{}).forEach(id=>{ const p = telo.TELO_POLE.filter(q=>q.id===id)[0], v = x.telo[id]; if(!p || typeof v!=="number" || v<p.min || v>p.max) throw new Error("Neplatný údaj těla "+id+" = "+v); });
  if(x.telo) telo.teloUloz(s.telo = s.telo||{},{[d]:x.telo},"rucne");
  return s;
}
function nactiTelo(){ const v = require("vm"), c = {}; v.createContext(c); v.runInContext(fs.readFileSync(path.join(R,"telo.js"),"utf8"),c); return c; }
const J = f => JSON.parse(fs.readFileSync(f,"utf8"));
async function main(a){
  const hlas = v => console.log(v.zmena ? "Zapsáno ("+v.casti.join(", ")+"), změna "+v.zmena : "Beze změny.");
  if(["cti","den","uloz","historie","vrat"].indexOf(a[0])<0) throw new Error("Příkazy: cti, den, uloz, historie, vrat");
  if(a[0]==="cti" && !path.relative(R,path.resolve(a[1]||"")).startsWith("..")) throw new Error("Stav jsou osobní data, ulož ho mimo repozitář.");
  if((a[0]==="den"||a[0]==="uloz") && !a[3]) throw new Error("Chybí popis změny.");
  await prihlas();
  if(a[0]==="cti"){ fs.writeFileSync(a[1],JSON.stringify((await cti()).stav,null,1),{mode:0o600}); console.log("Uloženo do "+a[1]); }
  if(a[0]==="den"){ const x = J(a[2]), t = nactiTelo(); hlas(await zapis(s=>den(s,a[1],x,t),a[3])); }
  if(a[0]==="uloz"){ const z = J(a[1]), n = J(a[2]); hlas(await zapis(s=>goSpoj(z,n,s),a[3])); }
  if(a[0]==="historie"){ const o = {}; (await seznam("historie")).forEach(d=>{ const z = txt(d,"zmena"); (o[z] = o[z]||{popis:txt(d,"popis"),casti:[]}).casti.push(txt(d,"cast")); }); Object.keys(o).sort().slice(-20).forEach(z=>console.log(z+"  "+o[z].popis+"  ["+o[z].casti.join(", ")+"]")); }
  if(a[0]==="vrat"){
    const H = (await seznam("historie")).filter(d=>txt(d,"zmena")===a[1]); if(!H.length) throw new Error("Taková změna v historii není.");
    const po = {}, pred = {}; H.forEach(d=>{ po[txt(d,"cast")] = txt(d,"po"); pred[txt(d,"cast")] = txt(d,"pred"); });
    hlas(await zapis(s=>{ const S = clRozloz(s,goKanon), out = clSloz(S), A = clSloz(po), B = clSloz(pred), ted = {}; Object.keys(po).forEach(k=>{ ted[k] = S[k]; }); const n = goSpoj(A,B,clSloz(ted));
      Object.keys(po).forEach(k=>{ if(k.indexOf("records-")===0){ const r = k.slice(8); Object.keys(out.records).forEach(d=>{ if(d.slice(0,4)===r) delete out.records[d]; }); Object.keys(n.records).forEach(d=>{ if(d.slice(0,4)===r) out.records[d] = n.records[d]; }); } else if(n[k]===undefined) delete out[k]; else out[k] = n[k]; }); return out; },"Vrácení změny "+a[1]));
  }
}
main(process.argv.slice(2)).catch(e=>{ console.error(e.message); process.exit(1); });

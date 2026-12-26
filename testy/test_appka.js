/* node testy/test_appka.js – kontrola celé appky v prohlížeči (Playwright): stránky v obou režimech a čtyřech velikostech,
   zápis, úkoly, barvy, záloha tam a zpět, poškozená a cizí data, převod starých dat, offline, sdílení. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),a=require('assert');
const K=path.join(__dirname,'..'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const p=decodeURIComponent(q.url.split(/[?#]/)[0]),f=path.join(K,p==='/'?'index.html':p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});fs.createReadStream(f).pipe(r)});
const KLIC='zjh-tracker-v1',V=['prehled','zapis','telo','finance','oblasti','nastaveni'];
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://127.0.0.1:${srv.address().port}/`,b=await chromium.launch(),chyby=[];
async function okno(o={}){const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true,...o}),p=await c.newPage();
 p.on('pageerror',e=>chyby.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load resource/.test(m.text()))chyby.push(m.text())});p.on('dialog',d=>d.accept());return{c,p}}
const stav=p=>p.evaluate(k=>{ulozHned();return JSON.parse(localStorage.getItem(k))},KLIC),jdi=(p,v)=>p.click(`nav [data-v=${v}]`);
const ok=t=>console.log('OK  '+t);
const S={
async prvni(){const {c,p}=await okno();await p.goto(U);await p.waitForSelector('#fig canvas');
 const s=await stav(p);a.equal(s.habits.length,12);a.ok(!s.habits.some(h=>/ejakulace|porn|dcer|žen/i.test(h.id+h.name)));a.equal(new Set(s.habits.map(h=>h.area)).size,7);
 a.ok(await p.isHidden('#zal'));ok('první spuštění: obecné návyky, každá oblast má návyk');await c.close()},
async zapis(){const {c,p}=await okno();await p.goto(U);
 const g=()=>p.evaluate(()=>zare('duchovni'));const g0=await g();await p.click('#obl [data-a=duchovni]');a.match(await p.textContent('#stit'),/Duchovní/);await p.click('#sp');a.ok(await g()>g0);a.ok(await p.isChecked('#nav2 [data-h=meditace]'));
 await p.uncheck('#nav2 [data-h=meditace]');a.equal(await g(),g0);await p.click('#vic');a.ok(await p.isVisible('.ch-detail'));await p.click('#obl [data-a=duchovni]');a.ok(await p.isHidden('#stit'));
 await p.fill('#ukText','<b>Servis</b>');await p.fill('#ukDatum','2020-01-05');await p.click('#ukPridat');await p.fill('#ukText','Bez termínu');await p.press('#ukText','Enter');
 a.equal(await p.locator('#ukSeznam .r').count(),2);a.match(await p.textContent('#ukSeznam .r >> nth=0'),/<b>Servis<\/b>po termínu 5. 1. 2020/);
 await p.click('#ukSeznam .ut >> nth=1');await p.fill('#ukText','Upravený');await p.click('#ukPridat');a.match(await p.textContent('#ukSeznam'),/Upravený/);
 await p.click('#ukSeznam input >> nth=0');a.equal(await p.textContent('#ukPocet'),'čeká 1');await p.click('#ukSeznam .r.hot .x');a.equal((await stav(p)).ukoly.length,1);ok('Přehled: čakra, splnění i zrušení, úkoly');
 await jdi(p,'nastaveni');await p.click('#addHabit');await p.keyboard.type('Můj návyk');let s=await stav(p);a.equal(s.habits[12].name,'Můj návyk');
 await p.reload();s=await stav(p);a.equal(s.habits.length,13);a.equal(s.habits[12].area,'zaklad');await jdi(p,'zapis');a.equal(await p.locator('.habit',{hasText:'Můj návyk'}).count(),1);
 await jdi(p,'nastaveni');await p.selectOption('.set-h >> nth=0 >> select[data-f=area]','laska');a.equal((await stav(p)).habits[0].split,undefined);ok('vlastní návyk přežije znovuotevření, změna oblasti přesune body');
 await jdi(p,'zapis');await p.click('#zapisMode [data-m=mesic]');await p.click('#monthGrid td.c >> nth=0');a.equal(await p.locator('#monthGrid td.c.on').count(),1);await p.click('#zapisMode [data-m=den]');
 await p.click('#openProj');await p.click('#projAdd');await p.fill('#projRows input[data-f=name]','Zakázka');await p.fill('#projRows input[data-f=sazba]','500');await p.click('#projClose');await p.fill('#workHours','1,5');await p.click('#addWork');a.match(await p.textContent('#workList'),/750 Kč/);
 await jdi(p,'finance');await p.fill('#finCastka','1 250,50');await p.click('#finPridat');await jdi(p,'telo');await p.fill('#teloPole [data-id=vaha]','82,4');await p.fill('#teloPole [data-id=tuk]','16,8');await p.click('#teloZapis');
 await jdi(p,'prehled');a.match(await p.textContent('#mer'),/82,4 kg/);a.match(await p.textContent('#finK'),/−1 251 Kč/);ok('měsíc, práce, finance, tělo → Přehled');
 await jdi(p,'nastaveni');await p.click('#palety [data-p=ledova]');await p.click('#rezim [data-r=tmavy]');a.equal(await p.getAttribute('html','data-theme'),'dark');
 const [x]=await Promise.all([p.waitForEvent('download'),p.click('#expXlsxWork')]);a.ok(fs.statSync(await x.path()).size>3000);const [v]=await Promise.all([p.waitForEvent('download'),p.click('#expCsv')]);a.ok(fs.statSync(await v.path()).size>50);
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#expJson')]),zal=await d.path();a.match(await p.textContent('#zalN'),/dnes/);
 const pred=await stav(p),o2=await okno();await o2.p.goto(U);await jdi(o2.p,'nastaveni');await o2.p.setInputFiles('#impSoubor',zal);await o2.p.waitForFunction(()=>state.habits.length===13);const po=await stav(o2.p);
 for(const k of['habits','records','projects','telo','finance','ukoly','vzhled','questsDone'])a.deepEqual(po[k],pred[k],k);a.equal(await o2.p.getAttribute('html','data-theme'),'dark');
 await o2.p.reload();a.equal(await o2.p.getAttribute('html','data-theme'),'dark');a.equal(await o2.p.evaluate(()=>postava.vzhled().paleta),'ledova');ok('Excel, CSV, záloha do jiného zařízení včetně barev');await o2.c.close();await c.close()},
async cizi(){const {c,p}=await okno();await p.goto(U);const imp=t=>p.evaluate(x=>importuj(x),t);
 for(const t of['{','null','[]','{"x":1}','5'])a.equal(await imp(t),false);
 const X='<img src=x onerror="window.ZLO=1">',den=await p.evaluate(()=>todayISO());
 await imp(JSON.stringify({habits:[{id:X,name:X,area:X,type:X,levels:X},{id:'a',name:'A',area:'laska'},null],records:{[den]:{a:X,_note:X,_work:[{pid:X,h:X},{pid:'p',h:2}]},[X]:{a:1}},projects:[{id:'p',name:X,firma:X,sazba:X,typ:'hodinova'}],workHistory:{[X]:{kc:X},'2026-01':{kc:X,h:X}},telo:{[den]:{vaha:{v:X}}},finance:[{id:X,d:den,kc:5,typ:'vydaj',kat:X,pozn:X}],ukoly:[{id:X,t:X,d:X}],vzhled:{rezim:'constructor',paleta:'__proto__'},questsDone:{laska:X},baseXp:X}));
 for(const v of V){await jdi(p,v);await p.waitForTimeout(80)}await jdi(p,'zapis');await p.click('#zapisMode [data-m=mesic]');await p.click('#zapisMode [data-m=den]');await p.click('#openProj');await p.waitForTimeout(200);
 a.equal(await p.evaluate(()=>window.ZLO),undefined);a.deepEqual((await stav(p)).vzhled,{rezim:'auto',paleta:'zlata'});ok('cizí a poškozená záloha nic nespustí ani nerozbije');
 await p.goto('about:blank').catch(()=>{});await p.goto(U+'manifest.webmanifest');await p.evaluate(k=>localStorage.setItem(k,'{"habits":[rozbité'),KLIC);await p.goto(U);a.equal(await p.evaluate(()=>localStorage.getItem('zjh-poskozeno')),'{"habits":[rozbité');ok('nečitelná data se odloží stranou');await c.close()},
async stara(){const {c,p}=await okno();await p.goto(U+'manifest.webmanifest');
 const set=o=>p.evaluate(([k,o])=>localStorage.setItem(k,JSON.stringify(o)),[KLIC,o]);
 /* v56/58: 28 návyků, vlastní návyk s chybnou oblastí "zdravi" – nesmí zmizet */
 await p.goto(U);const vych=await p.evaluate(()=>defaultHabits());await p.goto(U+'manifest.webmanifest');
 await set({habits:[...vych,{id:'habc12345xyz',name:'Vlastní',area:'zdravi',type:'daily',scoring:'binary'}],records:{'2026-12-20':{fitko:1,ejakulace:1,habc12345xyz:1,_note:'x'}},baseXp:900,projects:[],workHistory:{},questsDone:{laska:[1]},schemaV7:true,_mainInit:true});
 await p.goto(U);let s=await stav(p);a.equal(s.habits.length,29);a.equal(s.habits[28].area,'zaklad');a.equal(s.records['2026-12-20']._note,'x');a.deepEqual(s.questsDone,{laska:[1]});a.equal(s.baseXp,900);a.deepEqual(s.ukoly,[]);
 await p.goto(U+'manifest.webmanifest');await set({habits:[{id:'fitko',name:'Fitko',area:'fyzicky',type:'daily'},{id:'rodina',name:'Rodina',area:'vztahy'},{id:'stary',name:'S historií',area:'prace'},{id:'nic',name:'Bez historie',area:'prace'}],records:{'2025-01-01':{fitko:1,rodina:1,stary:1}},baseXp:0});
 await p.goto(U);s=await stav(p);a.ok(s.habits.some(h=>h.id==='stary'&&h.area==='osobnost'));a.ok(!s.habits.some(h=>h.id==='nic'));a.equal(s.records['2025-01-01']['h-zena'],1);ok('data z verze 56–58 i ze šesti oblastí se převedou, nic se neztratí');await c.close()},
async stranky(){const d=async(w,h,cs)=>{const {c,p}=await okno({viewport:{width:w,height:h},colorScheme:cs});await p.goto(U);
 await p.evaluate(()=>{for(let i=0;i<40;i++){const d=shiftDate(todayISO(),-i);state.records[d]={};defaultHabits().forEach((h,j)=>{if((i*7+j*3)%4)state.records[d][h.id]=1})}state.habits=defaultHabits();state.finance=[{id:'1',d:todayISO(),kc:1234567,typ:'prijem',kat:'Výplata a fakturace',pozn:''}];state.ukoly=[{id:'1',t:'Dlouhýúkolbezmezer'.repeat(6),d:todayISO(),h:null}];save()});
 for(const v of V){await jdi(p,v);await p.waitForTimeout(120);const r=await p.evaluate(()=>{const kont=[],L=c=>{const q=c.match(/[\d.]+/g).map(Number);return q},jas=q=>{const f=x=>(x/=255)<=.03928?x/12.92:((x+.055)/1.055)**2.4;return .2126*f(q[0])+.7152*f(q[1])+.0722*f(q[2])};
  document.querySelectorAll('.view.on *, header *, nav *').forEach(e=>{if(![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())||!e.offsetParent||e.closest('#pan,.mm-wrap,.fut,.zero,:disabled,#projWheel,.elx-i'))return;let q=e,b;while(q){const x=L(getComputedStyle(q).backgroundColor);if((x[3]===undefined||x[3]>.9)){b=x;break}q=q.parentElement}b=b||L(getComputedStyle(document.body).backgroundColor);
   const t=L(getComputedStyle(e).color);if(t[3]===0)return;const A=jas(t),B=jas(b),k=(Math.max(A,B)+.05)/(Math.min(A,B)+.05);if(k<4.5)kont.push((e.id||e.className||e.tagName)+' '+k.toFixed(1)+' '+e.textContent.trim().slice(0,14))});
  return{pres:document.documentElement.scrollWidth-innerWidth,kont:[...new Set(kont)].slice(0,6)}});
  a.ok(r.pres<=0,`${v} ${w} přetéká o ${r.pres}`);if(r.kont.length)chyby.push(`kontrast ${v} ${w} ${cs}: ${r.kont.join(' | ')}`)}
 for(const f of['navod.html','oblast-zdravi.html','oblast-mentalni.html','oblast-duchovni.html']){await p.goto(U+f);await p.waitForTimeout(100);a.equal(await p.getAttribute('html','data-theme'),cs);a.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,f+' '+w)}await c.close()};
 await Promise.all([d(360,740,'light'),d(390,844,'dark'),d(820,1180,'light'),d(1360,900,'dark')]);ok('6 stránek, návod a 3 průvodci: 4 velikosti, světlý i tmavý, bez přetečení')},
async offline(){const {c,p}=await okno({serviceWorkers:'allow'});await p.goto(U);await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(500);await c.setOffline(true);await p.reload();await p.waitForSelector('#fig canvas');
 for(const v of V)await jdi(p,v);await p.goto(U+'navod.html');a.match(await p.textContent('h1'),/návod/);a.ok(await p.evaluate(()=>document.fonts.load('16px Figtree').then(f=>f.length>0)));ok('bez internetu: appka, návod i písma');await c.close()},
async sdileni(){const {c,p}=await okno();await p.addInitScript(()=>{navigator.share=d=>{window.D=d;return Promise.resolve()}});await p.goto(U);await jdi(p,'nastaveni');await p.click('#sdilet');const d=await p.evaluate(()=>window.D);a.equal(d.url,U);a.ok(!/state|records/.test(JSON.stringify(d)));
 await p.goto(U+'navod.html');await p.click('#sd');a.equal((await p.evaluate(()=>window.D)).url,U);ok('sdílí se jen odkaz');await c.close()},
async pulnoc(){const {c,p}=await okno();await p.clock.install({time:new Date('2026-12-26T23:58:00')});await p.goto(U);await p.clock.setFixedTime(new Date('2026-12-27T07:00:00'));await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));a.match(await p.textContent('#den'),/27\. prosince/);a.equal(await p.evaluate(()=>selDate),'2026-12-27');ok('po půlnoci nový den');await c.close()}
};
let spatne=0;const jen=process.argv.slice(2);await Promise.all(Object.keys(S).filter(k=>!jen.length||jen.includes(k)).map(k=>S[k]().catch(e=>{spatne++;console.log('CHYBA '+k+': '+e.message.slice(0,600))})));
if(chyby.length){spatne++;console.log('CHYBY:\n'+[...new Set(chyby)].join('\n'))}await b.close();srv.close();console.log(spatne?'NEPROŠLO':'VŠE PROŠLO');process.exit(spatne?1:0)})();

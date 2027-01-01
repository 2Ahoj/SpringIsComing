/* CLOUD proti emulátoru Firebase: dvě zařízení, Claude, cizí člověk, souběh, výpadek, pravidla.
   Spouští se přes firebase emulators:exec (auth 9099, firestore 8085), viz firebase/NAVOD_CLOUD.md. Bez emulátoru test skončí chybou. */
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),a=require('assert'),{execFile}=require('child_process'),{chromium}=require('playwright');
const R=path.join(__dirname,'..'),A='127.0.0.1:9099',D='127.0.0.1:8085',T=fs.mkdtempSync(path.join(os.tmpdir(),'mapa-')),ok=t=>console.log('OK  '+t);
const srv=http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(R,u);if(!f.startsWith(R)||!fs.existsSync(f)){s.writeHead(404);return s.end()}
 s.writeHead(200,{'Content-Type':{html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webp:'image/webp'}[u.split('.').pop()]||'application/octet-stream'});s.end(fs.readFileSync(f))});
const ENV={...process.env,MAPA_CLOUD:JSON.stringify({apiKey:'x',projectId:'demo-mapa'}),MAPA_EMULATOR_AUTH:A,MAPA_EMULATOR_DB:D,MAPA_HESLO:'zkouska-hesla'};
const claude=(...x)=>new Promise(r=>execFile('node',[path.join(R,'nastroje/mapa.js'),...x],{env:ENV},(e,o,ch)=>r({kod:e?e.code:0,o:o.trim(),ch:ch.trim()})));
const soubor=(n,x)=>{const f=path.join(T,n);fs.writeFileSync(f,JSON.stringify(x));return f};
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://127.0.0.1:${srv.address().port}/`,b=await chromium.launch();let chyba=0;
const db=(cesta,o={})=>fetch(`http://${D}/v1/projects/demo-mapa/databases/(default)/documents/${cesta}`,{...o,headers:{Authorization:'Bearer '+(o.klic||'owner'),'Content-Type':'application/json'}});
async function zarizeni(mail,o={}){const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',bypassCSP:true}),p=await c.newPage();p.setDefaultTimeout(9000);
 p.on('pageerror',e=>{chyba=1;console.log('CHYBA '+e.message)});p.on('dialog',d=>d.accept());
 await p.addInitScript(()=>{window.CLOUD={apiKey:'x',projectId:'demo-mapa',authDomain:'demo-mapa.firebaseapp.com',emulator:{auth:'http://127.0.0.1:9099',db:8085}}});
 await p.goto(U);const z={c,p,st:()=>p.evaluate(()=>{ulozHned();return JSON.parse(JSON.stringify(state))}),
  zap:(d,i,v=1)=>p.evaluate(([d,i,v])=>{setVal(d,state.habits[i].id,v);return state.habits[i].id},[d,i,v]),
  prihlas:()=>p.evaluate(async m=>{await clNacti();try{await cl.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:m,email:m,email_verified:true})))}catch(e){return e.message}},mail),
  klid:()=>p.waitForFunction(()=>cl.kdo&&cl.casti&&!cl.bezi&&clPamet().zaklad&&!Object.keys(clRozdil(clRozloz(state,goKanon),clJson())).length),
  ceka:(f,x)=>p.waitForFunction(f,x),text:()=>p.textContent('#clText')};return z}
try{
 await fetch(`http://${A}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'claude@mapa-sebe.app',password:'zkouska-hesla'})});
 let r=await claude('cti',path.join(T,'s.json'));a.equal(r.kod,1);a.match(r.ch,/prázdný/);
 const M=await zarizeni('majitel@gmail.com');const h0=await M.zap('2026-12-20',0);await M.zap('2025-03-01',0);await M.prihlas();await M.klid();
 a.match(await M.text(),/Vše je uložené/);a.equal((await db('mapa/records-2025')).status,200);ok('první přihlášení: data v cloudu, po letech');
 const P=await zarizeni('majitel@gmail.com');await P.prihlas();await P.klid();a.equal((await P.st()).records['2026-12-20'][h0],1);ok('druhé zařízení data převezme samo');
 const h1=await M.zap('2026-12-21',1);await P.ceka(([d,h])=>state.records[d]&&state.records[d][h]===1,['2026-12-21',h1]);ok('změna se na druhém zařízení objeví sama, bez tlačítka');
 /* Claude */
 const den=soubor('den.json',{navyky:{[h1]:1},poznamka:'Klidný den',telo:{vaha:81.2}});const t0=Date.now();r=await claude('den','2026-12-22',den,'Shrnutí 22. 12.');a.equal(r.kod,0,r.ch);
 for(const z of [M,P])await z.ceka(()=>state.records['2026-12-22']&&state.records['2026-12-22']._note==='Klidný den'&&state.telo['2026-12-22'].vaha.v===81.2);console.log('    zápis Claude v obou zařízeních za '+(Date.now()-t0)+' ms');
 a.match(await M.p.textContent('#toast'),/Claude zapsal: Shrnutí 22/);ok('Claude zapíše shrnutí dne, obě zařízení ho hned ukážou');
 const zm=/změna (\S+)/.exec(r.o)[1];r=await claude('cti',path.join(T,'s.json'));a.equal(JSON.parse(fs.readFileSync(path.join(T,'s.json'))).records['2026-12-21'][h1],1);ok('Claude čte celý stav');
 r=await claude('den','2026-12-22',soubor('x.json',{navyky:{neznamy:1}}),'x');a.match(r.ch,/Neznámý návyk/);r=await claude('den','2026-12-22',soubor('x.json',{telo:{vaha:900}}),'x');a.match(r.ch,/Neplatný/);r=await claude('cti',path.join(R,'s.json'));a.match(r.ch,/mimo repozitář/);ok('nesmyslný údaj se nezapíše');
 await M.klid();await M.zap('2026-12-23',2);await M.klid();r=await claude('vrat',zm);a.equal(r.kod,0,r.ch);await M.ceka(()=>!state.records['2026-12-22']&&state.records['2026-12-23']);a.ok(!(await M.st()).telo['2026-12-22']);r=await claude('historie');a.match(r.o,/Shrnutí 22/);ok('zápis Claude jde vrátit, pozdější záznamy zůstanou');
 /* úprava plánem: uloz nad starším stavem */
 await claude('cti',path.join(T,'p.json'));const n=JSON.parse(fs.readFileSync(path.join(T,'p.json')));n.habits[0].name='Přejmenovaný';await M.zap('2026-12-24',0);await M.klid();r=await claude('uloz',path.join(T,'p.json'),soubor('n.json',n),'Přejmenování');a.equal(r.kod,0,r.ch);
 await P.ceka(()=>state.habits[0].name==='Přejmenovaný'&&!!state.records['2026-12-24']);ok('úprava od Claude nepřepíše, co mezitím přibylo v appce');
 /* souběh a výpadek */
 await Promise.all([M.klid(),P.klid()]);await Promise.all([M.zap('2026-12-25',0),P.zap('2026-12-25',1),M.zap('2026-12-26',0),claude('den','2026-12-25',soubor('y.json',{navyky:{[(await M.st()).habits[3].id]:1}}),'souběh')]);
 for(const z of [M,P])await z.ceka(()=>{const d=state.records['2026-12-25']||{};return Object.keys(d).length===3&&state.records['2026-12-26']});await Promise.all([M.klid(),P.klid()]);a.deepEqual((await M.st()).records,(await P.st()).records);ok('tři zápisy najednou: nic se neztratí');
 await M.c.setOffline(true);await M.zap('2026-12-27',0);await P.zap('2026-12-27',1);await P.klid();await M.p.waitForTimeout(2500);a.ok((await M.st()).records['2026-12-27']);await M.c.setOffline(false);
 for(const z of [M,P])await z.p.waitForFunction(()=>Object.keys(state.records['2026-12-27']||{}).length===2,null,{timeout:45000});ok('bez internetu se zapisuje dál a potom se vše spojí');
 await M.klid();await M.p.evaluate(()=>{for(let i=0;i<5;i++)setTimeout(()=>setVal('2026-11-0'+(i+1),state.habits[0].id,1),i*420)});await P.ceka(()=>[1,2,3,4,5].every(i=>state.records['2026-11-0'+i]));ok('klepání během ukládání se neztratí');
 await M.zap('2026-11-01',0,0);await P.ceka(()=>!state.records['2026-11-01']);ok('smazání se přenese');
 await M.p.reload();await M.klid();a.ok(await M.p.isHidden('#clLista'));ok('po novém otevření zůstává přihlášeno');
 const v1=(await (await db('mapa/habits')).json()).fields.v.integerValue;await M.p.waitForTimeout(4000);a.equal((await (await db('mapa/habits')).json()).fields.v.integerValue,v1);ok('v klidu se nic nepřepisuje');
 /* cizí */
 const C=await zarizeni('cizi@gmail.com');await C.zap('2026-10-10',0);await C.prihlas();await C.ceka(()=>/soukromý/.test(document.getElementById('clText').textContent));a.equal((await C.st()).records['2026-12-20'],undefined);a.ok(!JSON.stringify(await (await db('mapa/records-2026')).json()).includes('2026-10-10'));ok('cizí účet nic nepřečte ani nezapíše');
 const reg=async(m)=>(await (await fetch(`http://${A}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:m,password:'heslo123',returnSecureToken:true})})).json()).idToken;
 a.equal((await db('mapa',{klic:await reg('majitel2@gmail.com')})).status,403);
 const K=(await (await fetch(`http://${A}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'claude@mapa-sebe.app',password:'zkouska-hesla',returnSecureToken:true})})).json()).idToken;
 a.equal((await db('mapa/habits',{klic:K})).status,200);a.equal((await db('mapa/habits',{klic:K,method:'DELETE'})).status,403);
 a.equal((await db('mapa/habits?updateMask.fieldPaths=json',{klic:K,method:'PATCH',body:JSON.stringify({fields:{json:{stringValue:'[]'}}})})).status,403);a.equal((await fetch(`http://${D}/v1/projects/demo-mapa/databases/(default)/documents/mapa`)).status,403);ok('Claude nesmí mazat ani zapsat bez kopie; nepřihlášený nic');
 await M.p.evaluate(()=>otevri('nastaveni'));await M.p.click('#clOdhlas');await M.ceka(()=>cl.kdo===null);a.ok((await M.st()).records['2026-12-20']);a.match(await M.text(),/Nepřihlášeno/);ok('odhlášení záznamy v zařízení nesmaže');
 if(process.argv[2]){await P.p.evaluate(()=>otevri('nastaveni'));await P.p.locator('#clKarta').screenshot({path:process.argv[2]})}
}catch(e){chyba=1;console.log('CHYBA '+(e.stack||e).slice(0,900))}
await b.close();srv.close();fs.rmSync(T,{recursive:true,force:true});console.log(chyba?'NEPROŠLO':'VŠE PROŠLO');process.exit(chyba)})();

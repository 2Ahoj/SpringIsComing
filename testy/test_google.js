/* GOOGLE: spojení dvou zařízení, ukládání na Disk a čtení zdraví. Google je tu nahrazený napodobeninou podle tvaru Drive API v3 a Google Health API v4. */
const http=require('http'),fs=require('fs'),path=require('path'),a=require('assert'),{chromium}=require('playwright');const R=path.join(__dirname,'..');
global.TELO_POLE=[['vaha',25,300],['tuk',2,75],['tepklid',25,150],['tep',30,220],['spanek',.5,24],['kroky',0,150000]].map(x=>({id:x[0],min:x[1],max:x[2]}));
const G=require('../google.js'),ok=t=>console.log('OK  '+t);
/* spojení */
{const z={h:[{id:'a',n:1},{id:'b',n:1}],r:{d1:{a:1}},x:1};
 a.deepEqual(G.goSpoj(z,{...z,r:{d1:{a:1},d2:{a:1}}},{...z,r:{d1:{a:1,b:1}}}).r,{d1:{a:1,b:1},d2:{a:1}},'dny z obou zařízení');
 a.deepEqual(G.goSpoj(z,{...z,h:[{id:'a',n:1}]},z).h,[{id:'a',n:1}],'smazání tady');a.deepEqual(G.goSpoj(z,z,{...z,h:[{id:'b',n:1}]}).h,[{id:'b',n:1}],'smazání jinde');
 a.deepEqual(G.goSpoj(z,{...z,h:[{id:'a',n:1}]},{...z,h:[{id:'a',n:1},{id:'b',n:5}]}).h,[{id:'a',n:1},{id:'b',n:5}],'upravené se neztratí');
 a.equal(G.goSpoj(z,{...z,x:2},{...z,x:3}).x,2);a.equal(G.goSpoj(z,z,{...z,x:3}).x,3);a.deepEqual(G.goSpoj({},{p:[1,2]},{p:[3]}),{p:[1,2]});ok('spojení změn ze dvou zařízení, i smazání')}
{const c=(h,D)=>({sampleTime:{physicalTime:`2026-12-${D||26}T0${h}:00:00Z`,civilTime:{date:{year:2026,month:12,day:D||26}}}}),d={};
 G.goDny('weight',[{weight:{...c(8),weightGrams:81240}},{weight:{...c(6),weightGrams:82000}}],d);G.goDny('body-fat',[{bodyFat:{...c(7),percentage:17.3}}],d);
 G.goDny('daily-resting-heart-rate',[{dailyRestingHeartRate:{date:{year:2026,month:12,day:5},beatsPerMinute:'52'}}],d);
 a.deepEqual(d,{'2026-12-26':{vaha:81.24,tuk:17.3},'2026-12-05':{tepklid:52}});ok('hodnoty z Google Zdraví: poslední vážení dne, jednotky')}
const srv=http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(R,u);if(!f.startsWith(R)||!fs.existsSync(f)){s.writeHead(404);return s.end()}
 s.writeHead(200,{'Content-Type':{html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webp:'image/webp'}[u.split('.').pop()]||'application/octet-stream'});s.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://127.0.0.1:${srv.address().port}/`,b=await chromium.launch();let chyba=0;
const disk={ucet1:null,ucet2:null},vol=[];
async function zarizeni(ucet){const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await c.newPage(),o={ucet,vypadek:false,dialogy:[]};p.setDefaultTimeout(6000);
 p.on('pageerror',e=>{chyba=1;console.log('CHYBA '+e.message)});p.on('console',m=>{if(/Content Security/.test(m.text())){chyba=1;console.log(m.text())}});p.on('dialog',d=>{o.dialogy.push(d.message());d.accept()});
 await p.addInitScript(()=>{window.GOOGLE_ID='zkouska.apps.googleusercontent.com'});
 await p.route('https://accounts.google.com/**',r=>r.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken(){window.__tok=(window.__tok||0)+1;setTimeout(()=>o.callback({access_token:'t',expires_in:3599,scope:o.scope}),10)}})}}}`}));
 const J=(r,x,s=200)=>r.fulfill({status:s,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(x)});
 await p.route('https://www.googleapis.com/**',r=>{const q=r.request(),u=q.url();if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'}});
  a.equal(q.headers().authorization,'Bearer t');vol.push(q.method()+' '+u);if(o.vypadek)return J(r,{},503);
  if(u.includes('/about'))return J(r,{user:{permissionId:o.ucet}});if(u.includes('/files?spaces'))return J(r,{files:disk[o.ucet]?[{id:'f'}]:[]});if(u.includes('alt=media'))return J(r,JSON.parse(disk[o.ucet]));
  const t=q.postData();if(q.method()==='PATCH')disk[o.ucet]=t;else{a.match(t,/"parents":\["appDataFolder"\]/);disk[o.ucet]=t.split('\r\n\r\n')[2].split('\r\n--')[0]}return J(r,{id:'f'})});
 const D=n=>{const d=new Date();d.setDate(d.getDate()-n);return{year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()}};
 await p.route('https://health.googleapis.com/**',r=>{const q=r.request(),u=decodeURIComponent(q.url());if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
  const s={physicalTime:new Date().toISOString(),civilTime:{date:D(0)}};if(u.includes('/weight/'))return J(r,u.includes('pageToken')?{dataPoints:[{weight:{sampleTime:{...s,civilTime:{date:D(1)}},weightGrams:82100}}]}:{dataPoints:[{weight:{sampleTime:s,weightGrams:81500}}],nextPageToken:'x'});
  if(u.includes('/body-fat/'))return J(r,{dataPoints:[{bodyFat:{sampleTime:s,percentage:16.4}}]});if(u.includes('/steps/')){a.ok(q.postDataJSON().range.end.date.year);return J(r,{rollupDataPoints:[{civilStartTime:{date:D(0)},steps:{countSum:'8123'}}]})}
  if(u.includes('/sleep/'))return J(r,{dataPoints:[{sleep:{interval:{civilEndTime:{date:D(0)}},summary:{minutesAsleep:'432'}}}]});if(u.includes('resting'))return J(r,{},403);return J(r,{})});
 await p.goto(U);return Object.assign(o,{c,p,st:()=>p.evaluate(()=>{ulozHned();return JSON.parse(JSON.stringify(state))}),
  sync:async()=>{await p.click('nav [data-v=nastaveni]');await p.click('#goPripoj');await p.waitForFunction(()=>!goBezi&&goPlati(GO_DISK))},text:()=>p.textContent('#goText')})}
try{
 const A=await zarizeni('ucet1'),B=await zarizeni('ucet1');a.ok(await A.p.isHidden('#goLista'));
 const zap=(z,d,i)=>z.p.evaluate(([d,i])=>{setVal(d,state.habits[i].id,1);ulozHned();return state.habits[i].id},[d,i]);
 const h0=await zap(A,'2026-12-20',0);await A.sync();a.ok(disk.ucet1);a.match(await A.text(),/Naposledy uloženo/);
 await B.sync();a.equal((await B.st()).records['2026-12-20'][h0],1,'nové zařízení převezme data z Googlu');ok('první uložení a převzetí na druhém zařízení');
 const h1=await zap(B,'2026-12-21',1);await B.p.waitForFunction(()=>!goBezi&&goKanon(goPamet().zaklad)===goKanon(JSON.parse(JSON.stringify(state))),null,{timeout:9000});a.equal(JSON.parse(disk.ucet1).records['2026-12-21'][h1],1);ok('změna se uloží sama');
 await zap(A,'2026-12-22',2);await A.p.evaluate(()=>goSync());let s=await A.st();a.ok(s.records['2026-12-21']&&s.records['2026-12-22']&&s.records['2026-12-20']);ok('změny z obou zařízení se spojí');
 A.vypadek=true;const pred=disk.ucet1;await zap(A,'2026-12-23',0);a.equal(await A.p.evaluate(()=>goSync()),false);a.match(await A.text(),/chybou 503/);a.ok((await A.st()).records['2026-12-23']);a.equal(disk.ucet1,pred);
 A.vypadek=false;a.equal(await A.p.evaluate(()=>goSync()),true);a.ok(JSON.parse(disk.ucet1).records['2026-12-23']);ok('výpadek Googlu: v zařízení nic nezmizí, příště se uloží');
 await A.p.reload();a.ok(await A.p.isVisible('#goLista'));await A.p.click('#goLista');await A.p.waitForFunction(()=>!goBezi&&goPlati(GO_DISK));a.ok(await A.p.isHidden('#goLista'));ok('po otevření stačí jedno klepnutí');
 a.ok(!(await A.p.evaluate(()=>JSON.stringify({...localStorage}))).includes('"t":"t"'));a.ok(!JSON.stringify(vol).includes('access_token'));ok('přihlašovací klíč se nikam neukládá');
 const C=await zarizeni('ucet2');await zap(C,'2026-12-24',0);await C.sync();a.equal(JSON.parse(disk.ucet2).records['2026-12-20'],undefined);a.equal(JSON.parse(disk.ucet1).records['2026-12-24'],undefined);ok('dva lidé: každý má data jen u sebe');
 C.ucet='ucet1';await C.p.evaluate(()=>goSync());a.match(C.dialogy.join(),/jiným účtem/);ok('jiný účet: appka se nejdřív zeptá');
 await A.p.click('nav [data-v=telo]');await A.p.click('#goNacti');await A.p.waitForFunction(()=>/Nových|nemá/.test(document.getElementById('goZdraviV').textContent));const t=(await A.st()).telo,d=Object.keys(t).sort().pop();
 a.equal(t[d].vaha.v,81.5);a.equal(t[d].tuk.v,16.4);a.equal(t[d].kroky.v,8123);a.equal(t[d].spanek.v,7.2);a.equal(Object.keys(t).length,2);a.match(await A.p.textContent('#goZdraviV'),/1 ze 6/);ok('Google Zdraví: hodnoty v Těle, chybějící část se ohlásí');
 await A.p.click('nav [data-v=nastaveni]');await A.p.click('#goOdpoj');a.match(await A.text(),/nepřipojeno/);a.ok((await A.st()).records['2026-12-20']);ok('odpojení záznamy nesmaže');
 if(process.argv[2]){await B.p.click('nav [data-v=nastaveni]');await B.p.screenshot({path:process.argv[2]})}
}catch(e){chyba=1;console.log('CHYBA '+(e.stack||e).slice(0,900))}
await b.close();srv.close();console.log(chyba?'NEPROŠLO':'VŠE PROŠLO');process.exit(chyba)})();

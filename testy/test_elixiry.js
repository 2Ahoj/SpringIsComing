/* node testy/test_elixiry.js – aktivace elixírů bez prohlížeče: stupně, vynechaný den, týdenní cíl, spánek a probuzení, body, stará pravidla */
const fs=require('fs'),path=require('path'),vm=require('vm'),a=require('assert'),K=path.join(__dirname,'..');
const pad=n=>String(n).padStart(2,'0'),posun=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let DNES='2026-12-26';const c={state:{records:{},habits:[],elixOd:'2020-01-01'},todayISO:()=>DNES,shiftDate:posun,AREAS:[],save(){c._elxClearCache()},toast(t){c.zprava=t},esc:x=>x,nVdny:n=>n===1?'1 den':n>1&&n<5?n+' dny':n+' dní',Math,Object,console};
c.isDone=(d,h)=>((c.state.records[d]||{})[h]||0)>=1;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(K,'veda.js'),'utf8')+fs.readFileSync(path.join(K,'elixiry.js'),'utf8')+fs.readFileSync(path.join(K,'nauka.js'),'utf8')+fs.readFileSync(path.join(K,'ukazani.js'),'utf8')+(fs.existsSync(path.join(K,'zisk.js'))?fs.readFileSync(path.join(K,'zisk.js'),'utf8'):'')+fs.readFileSync(path.join(K,'cas.js'),'utf8'),c);c.fromISO=s=>new Date(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8));c.MONTHS=['ledna','února','března','dubna','května','června','července','srpna','září','října','listopadu','prosince'];
const den={id:'x',name:'X',type:'daily'},tyd={id:'x',name:'X',type:'weekly',weeklyTarget:2};
/* vzor: řetězec dnů, poslední = dnes */
const e=(h,v)=>{c.state.records={};[...v].forEach((z,i)=>{if(z==='1')c.state.records[posun(DNES,i-v.length+1)]={x:1}});c._elxClearCache();return c.elixir(h)};
let x=e(den,'1'.repeat(20));a.equal(x.zralost,20);a.equal(x.stupen,0);a.equal(x.aktivni,false);
x=e(den,'1'.repeat(21));a.equal(x.zralost,21,'21 dní v řadě = stupeň I');a.ok(x.aktivni);a.equal(x.stupen,1);a.equal(x.bonusy[DNES],.1);a.equal(Object.keys(x.bonusy).length,1);
x=e(den,'1111011'.repeat(3));a.equal(x.stupen,1,'vynechaný den nic nezničí');x=e(den,'1010100'.repeat(20));a.equal(x.zralost,0,'3 ze 7 není rytmus denního návyku');
x=e(tyd,'1001000'.repeat(3)+'1');a.equal(x.zralost,22,'3 týdny 2× týdně');x=e(tyd,'1001000'.repeat(3));a.equal(x.zralost,20,'dnešek bez dávky');a.equal(x.vydrzi,0);a.equal(e(tyd,'1001000'.repeat(9)+'1001').stupen,2);
a.equal(e(den,'1'.repeat(66)).stupen,2);a.equal(e(den,'1'.repeat(253)).stupen,2);x=e(den,'1'.repeat(254));a.equal(x.stupen,3);a.equal(x.napln,0);a.equal(x.dalsi.dni,365);a.equal(x.bonusy[DNES],.3);
x=e(den,'1'.repeat(30)+'000');a.equal(x.aktivni,false,'po 3 vynechaných spí');a.equal(x.stupen,1,'stupeň zůstává');a.equal(x.chybi,1);a.equal(x.zralost,32);
x=e(den,'1'.repeat(30)+'001');a.ok(x.aktivni,'dvě vynechání snese');x=e(den,'1'.repeat(30)+'00000');a.equal(x.chybi,5);x=e(den,'1'.repeat(30)+'0000011111');a.ok(x.aktivni,'po 5 dávkách se probudí');x=e(den,'1'.repeat(30));a.equal(x.vydrzi,2);
x=e(den,'1'.repeat(20)+'0');a.equal(x.zralost,20,'dnešek bez dávky se nepočítá');a.ok(x.rytmus);x=e(den,'');a.equal(x.chybi,5);a.equal(x.napln,0);x=e(tyd,'1');a.equal(x.chybi,1);a.ok(x.napln>0&&x.napln<.12);a.equal(e({...tyd,weeklyTarget:99},'1'.repeat(7)).cil,7);
x=e(den,'1'.repeat(400)+'0'.repeat(400)+'1');a.equal(x.stupen,4);a.equal(x.aktivni,false);a.equal(x.bonusy[posun(DNES,-401)],.3,'před zavedením zůstává starý bonus');
/* nová pravidla (v64) */
c.state.elixDal='2020-01-01';
for(const [n,s,b,v] of [[21,1,.1,3],[66,2,.2,7],[254,3,.3,10],[365,4,.35,14],[730,5,.4,21],[1000,6,.4,30]]){
 a.equal(e(den,'1'.repeat(n-1)).stupen,s-1);x=e(den,'1'.repeat(n));a.equal(x.stupen,s);a.equal(x.bonusy[DNES],b);
 const r=x.stupen<6?n+80:n;let k=0;const plne='1'.repeat(r);x=e(den,plne);const st=x.stupen,cekam=2+(x.vydrz>=0?Math.min([3,7,10,14,21,30][st-1],x.vydrz+1):0),z=x.zbyva;
 while(e(den,plne+'0'.repeat(k)+'0').aktivni)k++;a.equal(k,cekam,'výdrž '+n);a.equal(z,cekam,'zbyva '+n);a.equal(e(den,plne+'0'.repeat(k+300)).stupen,st,'stupeň navždy');}
x=e(den,'1'.repeat(110)+'0'.repeat(4));a.equal(x.stav,'rezerva');a.equal(x.zralost,112,'ve výdrži zralost stojí');a.match(c.elxVeta(x),/čerpá výdrž/);
/* návrat jedním dnem od stupně II, nejvýš jednou za 28 dní */
const dl='1'.repeat(110)+'0'.repeat(60);x=e(den,dl);a.equal(x.aktivni,false);a.equal(x.probudi,1);a.equal(x.spiOd,posun(DNES,-50));x=e(den,dl+'1');a.equal(x.stav,'zkouska');a.equal(x.bonusy[DNES],.2);a.equal(x.zbyva,6);a.ok(e(den,dl+'1000000').aktivni);a.equal(e(den,dl+'10000000').aktivni,false);a.equal(e(den,dl+'10000001').aktivni,false);a.equal(e(den,dl+'1'+'0'.repeat(27)+'1').stav,'zkouska');a.equal(e(den,dl+'11111').stav,'rytmus');
x=e(den,'1'.repeat(40)+'0'.repeat(60)+'1');a.equal(x.aktivni,false,'stupeň I potřebuje rytmus');a.equal(x.probudi,4);
/* pod cílem jde držet nejvýš čtvrtinu dní */
x=e(den,'1'.repeat(300)+'1100000'.repeat(60));{let n=0;const v='1'.repeat(300)+'1100000'.repeat(60);for(let i=400;i<=v.length;i+=1){const y=e(den,v.slice(0,i));n+=y.aktivni}a.ok(n/(v.length-399)<=.26,'zneužití '+n)}
/* strop u citlivých návyků, letokruhy, prahy */
c.state.records={};for(let i=0;i<800;i++)c.state.records[posun(DNES,-i)]={'h-pust':1,porn:1};c._elxClearCache();a.equal(c.elixir({id:'h-pust',name:'P',type:'daily'}).bonusy[DNES],.3);a.equal(c.elixir({id:'porn',name:'P',type:'daily'}).bonusy[DNES],.3);
a.deepEqual([0,21,66,90,180,254,365,540,730,1000,1095].map(z=>c.elxPrah(z).dni),[21,66,90,180,254,365,540,730,1000,1095,1460]);x=e(den,'1'.repeat(1100));a.equal(x.letokruhy,3);a.equal(x.dalsi,null);a.equal(x.kdy[1095],posun(DNES,-5));a.equal(x.kdy[90],posun(DNES,-1010));
/* zavedení uprostřed: starší dny beze změny, kdo je v rytmu, má plnou výdrž */
{const v='1'.repeat(120)+'0'.repeat(9)+'11111'+'1'.repeat(300)+'0';delete c.state.elixDal;const st=e(den,v).bonusy;c.state.elixDal=posun(DNES,-1);x=e(den,v);for(const q in st)if(q<c.state.elixDal)a.equal(x.bonusy[q],st[q]);a.equal(Object.keys(x.bonusy).filter(q=>q<c.state.elixDal).length,Object.keys(st).filter(q=>q<c.state.elixDal).length);a.equal(x.vydrz,14)}
delete c.state.elixDal;
/* budoucí záznam se nepočítá */
e(den,'1'.repeat(20));c.state.records[posun(DNES,1)]={x:1};c._elxClearCache();a.equal(c.elixir(den).stupen,0);
/* stará pravidla do dne zavedení */
c.state.elixOd=DNES;c.state.records={};for(let i=1;i<=10;i++)c.state.records[posun(DNES,-i)]={meditace:1,noalkohol:1};c._elxClearCache();
const m=(o,d)=>Math.round(c.elxNasobic(o,d)({id:'meditace',type:'daily'})*1000)/1000;a.equal(m('laska',posun(DNES,-1)),1.05);a.equal(m('laska',posun(DNES,-5)),1);a.equal(m('laska',DNES),1);
/* změna cíle ani typu nemění dnešek ani minulost, platí od zítřka; platí i přesně na hranici stupně */
c.state.elixOd='2020-01-01';for(const [vz,z,na] of [['1'.repeat(120),den,tyd],['1'.repeat(120),tyd,den],['1'.repeat(21),den,{...tyd,weeklyTarget:7}],['1001000'.repeat(10)+'1001',tyd,{...tyd,weeklyTarget:4}],['1'.repeat(66),tyd,{...tyd,weeklyTarget:6}]]){
 const zm={...z};x=e(zm,vz);const p=JSON.stringify([x.zralost,x.stupen,x.aktivni,x.bonusy]),cely={...x.bonusy};c.elxZmenaCile(zm);zm.type=na.type;zm.weeklyTarget=na.weeklyTarget;c.elxZmenaCile(zm);c._elxClearCache();x=c.elixir(zm);a.equal(JSON.stringify([x.zralost,x.stupen,x.aktivni,x.bonusy]),p);a.equal(zm.drive.length,1);a.match(c.elxVeta(x),/platí od zítřka/);
 DNES=posun(DNES,1);c._elxClearCache();const y=c.elixir(zm);a.ok(y.stupen>=x.stupen);for(const q in cely)a.equal(y.bonusy[q],cely[q]);a.equal(y.cil,na.type==='daily'?5:na.weeklyTarget);DNES=posun(DNES,-1)}
{const novy={...den};c.state.records={};c.elxZmenaCile(novy);a.equal(novy.drive,undefined)}
/* bonus jen do cíle: v žádných 7 dnech jich není víc než cíl */
x=e(tyd,'1'.repeat(140));a.equal(x.zralost,140);const bo=[...Array(140)].map((_,i)=>x.bonusy[posun(DNES,i-139)]?1:0);for(let i=30;i<=133;i++)a.equal(bo.slice(i,i+7).reduce((s,q)=>s+q),2);
/* texty */
a.match(c.elxVeta(e(tyd,'')),/^Rytmus založí 2 splněné dny během 7 dní, po sobě být nemusí\. Za posledních 7 dní máš 0\./);a.match(c.elxVeta(e(den,'1'.repeat(30)+'00000')),/^Probudí ho 5 splněných dní po sobě\./);a.equal(c.elxStav(e(den,'100000000')),'čeká na další splněný den');
/* oznámení jen jednou */
c.state={records:{},habits:[den],elixOd:'2020-01-01'};c.zprava='';e(den,'1'.repeat(21));c.elxOznam();a.match(c.zprava,/dozrálo: Elixír „X“ I$/);c.zprava='';c.elxOznam();a.equal(c.zprava,'');
/* každý návyk z výchozí sady má jméno, rozbor a zdroj; každá oblast vědce a odborníka */
const V=vm.runInContext('VEDA',c),J=vm.runInContext('ELX_JMENA',c),html=fs.readFileSync(path.join(K,'index.html'),'utf8'),ids=[...html.slice(html.indexOf('function defaultHabits'),html.indexOf('function prvniNavyky')).matchAll(/\{id:"([^"]+)"/g)].map(q=>q[1]);
a.equal(ids.length,28);for(const i of ids){a.ok(J[i],'jméno '+i);const v=V.navyky[i];a.ok(v,'rozbor '+i);a.ok(v.dopad&&v.veda&&v.praxe&&/^https:\/\//.test(v.zdroj.u)&&v.zdroj.n,i);a.ok(['silny','stredni','slaby'].includes(v.dukaz),i)}
a.equal(new Set(Object.values(J)).size,28);for(const o of['zaklad','radost','osobnost','laska','autentic','mentalita','duchovni']){const v=V.oblasti[o];a.ok(v.vedec.obor&&v.vedec.text&&v.odbornik.obor&&v.odbornik.text&&/^https:/.test(v.zdroj.u),o)}
/* odhad dne dalšího prahu = skutečnost, když se návyk opravdu plní */
{let q=7;const r=()=>(q=q*48271%2147483647)/2147483647;c.state={records:{},habits:[],elixOd:'2020-01-01',elixDal:'2020-01-01'};for(let k=0;k<60;k++){const h=k%2?{...tyd,weeklyTarget:1+k%5}:den,v=[...Array(5+k*4)].map(()=>r()<.7?1:0).join('')+(k%3?'000000':'')+k%2,z=e(h,v),d=c.elxKdy(z);const D0=DNES;let t=0;while(c.elixir(h).zralost<z.prah.dni){if(t||v.endsWith('1'))DNES=posun(DNES,1);t++;c.state.records[DNES]={x:1};c._elxClearCache()}a.equal(d,DNES,v+' cíl '+z.cil);DNES=D0}}
/* „dnes splň, jinak zítra usne“ platí, jen když splnění opravdu pomůže; den aktualizace nestraší */
{let q=11;const r=()=>(q=q*48271%2147483647)/2147483647;c.state={records:{},habits:[],elixOd:'2020-01-01',elixDal:'2020-01-01'};let pom=0,nep=0;for(let k=0;k<400;k++){const h=k%3?den:{...tyd,weeklyTarget:1+k%7},p=[.6,.5,.2,.65][k%4],v='1'.repeat(30+k)+[...Array(5+k%40)].map(()=>r()<p?1:0).join('')+'0',z=e(h,v),zitra=f=>{const y=v.slice(0,-1)+f+'0',D=DNES;DNES=posun(DNES,1);const o=e(h,y).aktivni;DNES=D;return o};if(z.aktivni){a.equal(z.zbyva>0,zitra('0'),v);if(!z.zbyva){a.equal(z.pomuze,zitra('1'),v);z.pomuze?pom++:nep++}}else a.equal(z.pomuze,false)}a.ok(pom>2&&nep>2,pom+' '+nep);
 c.state.elixDal=posun(DNES,1);x=e(den,'1'.repeat(300)+'00');a.equal(x.zbyva,10);a.equal(x.pomuze,false);
 c.state.elixDal='2020-01-01';const al={id:'noalkohol',name:'No alkohol',type:'daily'};c.state.habits=[al];for(const v of['1'.repeat(40),'1'.repeat(110)+'00','1'.repeat(110)+'0000','1'.repeat(110)+'0'.repeat(9),'1'.repeat(110)+'0'.repeat(60)+'10']){c.state.records={};[...v].forEach((z,i)=>{if(z==='1')c.state.records[posun(DNES,i-v.length+1)]={noalkohol:1}});c._elxClearCache();const t=c.elxVeta(c.elixir(al))+c.elxCile(3).map(q=>c.elxCilText(q)).join('');a.ok(!/ze 7|výdrž|ještě \d/i.test(t),t)}}
/* nauka: každý návyk a oblast má tradici, studii, malý krok, 9 různých kapitol a zdroje */
const N=vm.runInContext('NAUKA',c),kapVse=[];a.equal(Object.keys(N.navyky).length,28);for(const i of ids){const n=N.navyky[i==='h-rodina'?'rodina':i];a.ok(n,'nauka '+i);a.ok(n.tr.n&&n.tr.t&&n.st.n&&n.st.t&&n.maly&&n.veta,i);a.ok(['starý text','moderní zvyk','neověřeno','není z Východu'].includes(n.tr.s),i);for(const z of[n.tr.z,n.st.z,...n.tr.dalsi||[]])a.match(z.u,/^https:\/\//,i);const k=vm.runInContext('ELX_KAPITOLY',c).map(d=>n.kap[d]);a.ok(k.every(Boolean),i);kapVse.push(...k)}a.equal(new Set(kapVse).size,252);for(const o in V.oblasti)a.ok(N.oblasti[o].n&&N.oblasti[o].t&&/^https:/.test(N.oblasti[o].z.u),o);
/* ukázání: rozestup fází, známé novy a úplňky, výběr */
{const F=[...Array(60)].map((_,i)=>c.ukFaze(660+i).den);for(let i=1;i<60;i++){const r=Math.round((Date.parse(F[i])-Date.parse(F[i-1]))/864e5);a.ok(r>=14&&r<=15)}
 const pobliz=(den,n)=>{const f=c.ukPosledni(posun(den,1));a.equal(f.n,n,den);a.ok(Math.abs(Date.parse(f.den)-Date.parse(den))<=864e5,den+' '+f.den)};pobliz('2024-04-08','nov');pobliz('2025-03-14','úplněk');pobliz('2026-08-12','nov');pobliz('2025-09-07','úplněk');
 const H=['meditace','porn','noalkohol','cteni'].map(id=>({id,name:id,type:'daily'}));c.state={records:{},habits:H,elixOd:'2020-01-01',elixDal:'2020-01-01'};const pln=(id,od,kolik)=>{for(let i=od;i<od+kolik;i++)(c.state.records[posun(DNES,-i)]??={})[id]=1;c._elxClearCache()},K=()=>({vid:{},prah:{}});
 pln('porn',0,900);a.equal(c.ukVyber(K(),DNES),null,'citlivý návyk se neukáže');pln('noalkohol',200,300);a.equal(c.ukVyber(K(),DNES),null,'spící alkohol ne');pln('meditace',100,300);a.deepEqual({...c.ukVyber(K(),DNES)},{id:'meditace',druh:'spi',prah:365});a.equal(c.ukVyber({vid:{meditace:posun(DNES,-20)},prah:{}},DNES),null,'spící nejdřív za 8 týdnů');
 pln('cteni',0,60);a.equal(c.ukVyber(K(),DNES).druh,'blizko');a.equal(c.ukVyber(K(),DNES,'blizko').druh,'spi');a.equal(c.ukVyber({vid:{},prah:{'cteni|66':1}},DNES).druh,'spi');
 /* celý rok: počet ukázání, žádná karta dvakrát po zavření, citlivé nikdy */
 c.state.habits=H.concat(['fitko','denik'].map(id=>({id,name:id,type:'daily'})));pln('fitko',0,900);pln('denik',0,500);const videl={},D0=DNES;let karet=0,posledni='';for(let i=400;i>=0;i--){DNES=posun(D0,-i);c._elxClearCache();const k=c.ukKarta();if(!k)continue;a.notEqual(k.e.h.id,'porn');a.ok(!videl[k.klic],'znovu '+k.klic);videl[k.klic]=1;const t=c.ukText(k);a.ok(t.n&&t.t&&!/undefined|NaN/.test(JSON.stringify(t)),JSON.stringify(t));if(k.faze){karet++;a.ok(!(k.druh==='blizko'&&posledni==='blizko'),'blízko dvakrát po sobě');posledni=k.druh}c.state.elixKarta.zav=(c.state.elixKarta.zav||[]).concat(k.klic).slice(-12)}DNES=D0;a.ok(karet>=20&&karet<=28,'karet za rok '+karet);
 c.state.elixKarta={vyp:1,vid:{},prah:{}};a.equal(c.ukKarta(),null)}
/* přínosy v čase: každý návyk nauky má šest dob s oporou a zdrojem, cesta a nabalování */
{const Z=c.ZISK.navyky;a.deepEqual(Object.keys(Z).sort(),Object.keys(c.NAUKA.navyky).sort());for(const k in Z){a.ok(Z[k].dlouho,k);a.equal(!Z[k].l,!!c.ELX_MIRNE[k],k);if(Z[k].l)for(const d of['7','30','90','180','365','1825','dlouho'])a.ok(Z[k].l[d].length>15&&Z[k].l[d].length<130,k+d);for(const d of c.CAS_DOBY){const x=Z[k][d.dni];a.ok(x&&x.t.length>15&&x.t.length<230,k+d.dni);a.ok(c.CAS_OPORA[x.d],k);if(x.d!=='neví se')a.match(x.z.u,/^https:\/\//,k+d.dni);else a.ok(!x.z)}a.ok(c.CAS_DOBY.some(d=>Z[k][d.dni].d!=='neví se'),k+' bez jediného dokladu')}
 c.state.elixDal='2020-01-01';const m={id:'meditace',name:'Meditace',type:'daily'},w={id:'fitko',name:'Cvičení',type:'weekly',weeklyTarget:2},pl=(h,v)=>[...v].forEach((z,i)=>{if(z==='1'){const d=posun(DNES,i-v.length+1);(c.state.records[d]=c.state.records[d]||{})[h.id]=1}}),nove=()=>{c.state.records={};c._elxClearCache()};
 for(const [n,ma,dal] of [[3,null,7],[7,7,30],[29,7,30],[180,180,365],[400,365,1825],[1825,1825,null]]){nove();pl(m,'1'.repeat(n));const q=c.elixir(m);a.equal((c.casMa(q)||{dni:null}).dni,ma,n);a.equal((c.casDalsi(q)||{dni:null}).dni,dal,n)}
 nove();c.state.habits=[m,w];pl(w,'1001000'.repeat(26)+'1');let q=c.elixir(w);a.equal(c.casMa(q).dni,180,'týdenní návyk: půl roku kalendářně');a.equal(c.casNabal([q]).volno,1);
 pl(m,'1'.repeat(10));c._elxClearCache();a.match(c.casNabal([q,c.elixir(m)]).t,/Právě upevňuješ Meditace.*56 dní/);a.equal(c.casNabal([]).volno,undefined);
 /* půst a další mírné: žádná pobídka na začátku ani u nabalování; dávno opuštěný návyk nový neblokuje; bez dokladu pro dobu mluví nejbližší další */
 nove();const pu={id:'h-pust',name:'Půst',type:'daily'};c.state.habits=[pu];c.state.elixKarta={vid:{},prah:{},zav:[]};pl(pu,'1'.repeat(30));a.notEqual((c.ukKarta()||{}).druh,'zacatek');a.doesNotMatch(c.casNabal([c.elixir(pu)]).t,/Půst/);
 nove();pl(w,'1001000'.repeat(26)+'1');pl(m,'1'.repeat(80)+'0'.repeat(60));a.equal(c.casNabal([c.elixir(w),c.elixir(m)]).volno,1);nove();pl(m,'1'.repeat(80)+'0'.repeat(25));a.match(c.casNabal([c.elixir(m)]).t,/vrať do rytmu.*Meditace/);
 for(const k in Z)for(const d of c.CAS_DOBY)a.ok(c.casVeta({h:{id:k},zralost:d.dni},d.dni),k+d.dni);
 /* vztahy: dny péče, ne začátek vztahu */
 nove();const pr={id:'h-pratele',name:'Čas s přáteli',type:'weekly',weeklyTarget:1};c.state.habits=[pr];pl(pr,'1000000'.repeat(20)+'0'.repeat(8));a.match(c.casNabal([c.elixir(pr)]).t,/obnov pravidelnou péči: Čas s přáteli/);a.match(c.casHtml(c.elixir(pr)),/Vztah nezačal prvním zápisem/);a.doesNotMatch(c.casHtml(c.elixir(m)),/Vztah nezačal/);
 /* 14 návyků ve stejný den = jedna karta, zavření ji zavře */
 nove();c.state.habits=Object.keys(Z).filter(k=>!c.ELX_MIRNE[k]).slice(0,14).map(k=>({id:k,name:k,type:'daily'}));c.state.elixKarta={vid:{},prah:{},zav:[]};c.state.habits.forEach(h=>pl(h,'1'.repeat(7)));{const k=c.ukKarta();a.equal(k.druh,'zacatek');a.equal(k.dalsi.length,13);a.match(c.ukText(k).t,/Stejně daleko: .* a další 11\./);c.state.elixKarta.zav=[k.klic];a.notEqual((c.ukKarta()||{}).druh,'zacatek')}
 for(const n of[7,30]){nove();c.state.habits=[m];c.state.elixKarta={vid:{},prah:{},zav:[]};pl(m,'1'.repeat(n));const k=c.ukKarta();a.equal(k.druh,'zacatek');a.equal(k.prah,n);a.match(c.ukText(k).z.n,/v rytmu/);c.state.elixKarta.zav=[k.klic];a.notEqual((c.ukKarta()||{}).druh,'zacatek')}}
console.log('OK');

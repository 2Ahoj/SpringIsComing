/* node testy/test_elixiry.js – aktivace elixírů bez prohlížeče: stupně, vynechaný den, týdenní cíl, spánek a probuzení, body, stará pravidla */
const fs=require('fs'),path=require('path'),vm=require('vm'),a=require('assert'),K=path.join(__dirname,'..');
const pad=n=>String(n).padStart(2,'0'),posun=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let DNES='2026-12-26';const c={state:{records:{},habits:[],elixOd:'2020-01-01'},todayISO:()=>DNES,shiftDate:posun,AREAS:[],save(){c._elxClearCache()},toast(t){c.zprava=t},esc:x=>x,nVdny:n=>n===1?'1 den':n>1&&n<5?n+' dny':n+' dní',Math,Object,console};
c.isDone=(d,h)=>((c.state.records[d]||{})[h]||0)>=1;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(K,'veda.js'),'utf8')+fs.readFileSync(path.join(K,'elixiry.js'),'utf8'),c);
const den={id:'x',name:'X',type:'daily'},tyd={id:'x',name:'X',type:'weekly',weeklyTarget:2};
/* vzor: řetězec dnů, poslední = dnes */
const e=(h,v)=>{c.state.records={};[...v].forEach((z,i)=>{if(z==='1')c.state.records[posun(DNES,i-v.length+1)]={x:1}});c._elxClearCache();return c.elixir(h)};
let x=e(den,'1'.repeat(20));a.equal(x.zralost,20);a.equal(x.stupen,0);a.equal(x.aktivni,false);
x=e(den,'1'.repeat(21));a.equal(x.zralost,21,'21 dní v řadě = stupeň I');a.ok(x.aktivni);a.equal(x.stupen,1);a.equal(x.bonusy[DNES],.1);a.equal(Object.keys(x.bonusy).length,1);
x=e(den,'1111011'.repeat(3));a.equal(x.stupen,1,'vynechaný den nic nezničí');x=e(den,'1010100'.repeat(20));a.equal(x.zralost,0,'3 ze 7 není rytmus denního návyku');
x=e(tyd,'1001000'.repeat(3)+'1');a.equal(x.zralost,22,'3 týdny 2× týdně');x=e(tyd,'1001000'.repeat(3));a.equal(x.zralost,20,'dnešek bez dávky');a.equal(x.vydrzi,0);a.equal(e(tyd,'1001000'.repeat(9)+'1001').stupen,2);
a.equal(e(den,'1'.repeat(66)).stupen,2);a.equal(e(den,'1'.repeat(253)).stupen,2);x=e(den,'1'.repeat(254));a.equal(x.stupen,3);a.equal(x.napln,1);a.equal(x.dalsi,null);a.equal(x.bonusy[DNES],.3);
x=e(den,'1'.repeat(30)+'000');a.equal(x.aktivni,false,'po 3 vynechaných spí');a.equal(x.stupen,1,'stupeň zůstává');a.equal(x.chybi,1);a.equal(x.zralost,32);
x=e(den,'1'.repeat(30)+'001');a.ok(x.aktivni,'dvě vynechání snese');x=e(den,'1'.repeat(30)+'00000');a.equal(x.chybi,5);x=e(den,'1'.repeat(30)+'0000011111');a.ok(x.aktivni,'po 5 dávkách se probudí');x=e(den,'1'.repeat(30));a.equal(x.vydrzi,2);
x=e(den,'1'.repeat(20)+'0');a.equal(x.zralost,20,'dnešek bez dávky se nepočítá');a.ok(x.rytmus);x=e(den,'');a.equal(x.chybi,5);a.equal(x.napln,0);x=e(tyd,'1');a.equal(x.chybi,1);a.ok(x.napln>0&&x.napln<.12);a.equal(e({...tyd,weeklyTarget:99},'1'.repeat(7)).cil,7);
x=e(den,'1'.repeat(400)+'0'.repeat(400)+'1');a.equal(x.stupen,3);a.equal(x.aktivni,false);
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
console.log('OK');

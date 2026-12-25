/* node testy/test_telo.js – čtení dat těla a souhrn financí */
const a=require('assert'),T=require('../telo.js'),F=require('../finance.js');
let v=T.teloCti('Datum;Váha (kg);Tělesný tuk (%);Cosi\n24.12.2026;82,4;21,5;x\n2026-12-25 07:10;82,1;--;y');
a.deepStrictEqual(v.dny,{'2026-12-24':{vaha:82.4,tuk:21.5},'2026-12-25':{vaha:82.1}}); a.deepStrictEqual(v.nezname,['Cosi']); a.strictEqual(v.chyby.length,0);
v=T.teloCti('[{"calendarDate":"2026-12-24","totalSteps":8123,"restingHeartRate":58,"averageStressLevel":-1,"sleepingSeconds":27000}]');
a.deepStrictEqual(v.dny,{'2026-12-24':{kroky:8123,tepklid:58,spanek:7.5}});
v=T.teloCti('date,weight\n03/04/2026,80\n2026-02-30,80\n2026-02-28,800'); a.deepStrictEqual(v.dny,{}); a.strictEqual(v.chyby.length,3);   /* nic se nehádá */
a.strictEqual(T.teloCti('date,weight (lb)\n2026-01-01,180').dny['2026-01-01'].vaha,81.65);
a.strictEqual(T.teloCti('{rozbité').chyby[0],'Neplatný JSON');
const s={}; T.teloUloz(s,{'2026-01-01':{vaha:80}},'rucne'); const n=T.teloUloz(s,{'2026-01-01':{vaha:90,tepklid:55}},'');
a.deepStrictEqual(n,{nove:1,zmenene:0,rucni:1}); a.deepStrictEqual(s['2026-01-01'],{vaha:{v:80,z:'rucne'},tepklid:{v:55,z:'garmin'}});
const f=F.finSouhrn([{d:'2026-12-01',kc:100,typ:'prijem',kat:'x'},{d:'2026-12-02',kc:30.5,typ:'vydaj',kat:'Jídlo'},{d:'2026-11-30',kc:9,typ:'vydaj',kat:'Jídlo'}],'2026-12');
a.strictEqual(f.prijem-f.vydaj,69.5); a.deepStrictEqual(f.kat,{'Jídlo':30.5}); console.log('OK');

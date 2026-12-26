/* node testy/test_faktury.js – součty faktur, číselná řada, IČO, IBAN a roční evidence proti ručně spočteným hodnotám */
const a=require('assert'),F=require('../faktury.js'),P=require('../faktura-pdf.js');Object.assign(global,F);const U=require('../ucetnictvi.js');
a.equal(P.ibanZ('19-2000145399/0800'),'CZ6508000000192000145399');a.equal(P.ibanZ('19-2000145398/0800'),'');a.equal(P.ibanZ('x'),'');
a.ok(F.icoPlati('27082440')&&F.icoPlati('00006947'));a.ok(!F.icoPlati('27082441')&&!F.icoPlati('123'));
a.equal(F.fakDalsi([],'2026'),'2026001');a.equal(F.fakDalsi([{c:'2026009'},{c:'2025050'},{c:'A7'}],'2026'),'2026010');a.equal(F.fakDalsi([{c:'2026999'}],'2026'),'20261000');
a.equal(F.kcPresne(1234567.5),'1\u00a0234\u00a0567,50\u00a0Kč');a.equal(F.kcPresne(.999),'1\u00a0Kč');
const f=(c,v,uhr,kc,st)=>({id:c,c,vyst:v,platby:uhr?[{d:uhr,kc}]:[],storno:!!st,od:{nazev:'X'},radky:[{mn:3,kc:kc/3}]});
const fak=[f('1','2025-12-20','2026-01-05',9000),f('2','2026-03-01','2026-04-02',30000),f('3','2026-05-01',null,5000),f('4','2026-06-01','2026-06-02',7000,1)];
const fin=[{id:'a',d:'2026-04-10',kc:1000,typ:'vydaj',kat:'Podnikání',pozn:''},{id:'m-2026-05-Podnikání',d:'2026-05-01',kc:500,typ:'vydaj',kat:'Podnikání',pozn:''},{id:'b',d:'2026-04-10',kc:900,typ:'vydaj',kat:'Jídlo',pozn:''},{id:'c',d:'2026-07-01',kc:2000,typ:'prijem',kat:'Příjem z podnikání',pozn:''},{id:'d',d:'2026-07-01',kc:40000,typ:'prijem',kat:'Mzda',pozn:''},{id:'e',d:'2026-07-01',kc:300,typ:'vydaj',kat:'Odvody a daň z podnikání',pozn:''}];
let u=U.ucto('2026',fak,fin,0);a.deepEqual([u.vystaveno,u.faktur,u.prijem,u.vydaj,u.rozdil,u.odvody,u.mes[3].p,u.mes[3].v],[35000,2,41000,1500,39500,300,30000,1000]);
a.equal(U.ucto('2026',fak,fin,60).vydaj,24600);a.equal(U.ucto('2026',[f('9','2026-01-01','2026-01-02',3e6)],[],80).vydaj,1600000);
let q=F.fakPorovnani([...fak,{...f('5','2026-03-09',null,1000),platby:[{d:'2027-01-01',kc:400}]}],'2026');a.deepEqual([q.f,q.z,q.zb],[36000,30400,5600]);a.deepEqual(q.mes[2],{f:31000,z:30400,zb:600});
const Z=require('../zamestnani.js'),z=Z.zamOver({ano:1,mzda:100,od:'2026-02',po:'2026-11',bonusy:[{id:1,kc:1,kdy:'m'},{id:2,kc:2,kdy:'q'},{id:3,kc:3,kdy:'p'},{id:4,kc:4,kdy:11}]}),s=m=>Z.vyplataPlan(z,m).reduce((x,y)=>x+y.kc,0);
a.deepEqual(['2026-01','2026-02','2026-03','2026-06','2026-11','2026-12'].map(s),[0,101,103,106,105,0]);console.log('OK');

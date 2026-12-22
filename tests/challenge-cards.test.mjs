import {test} from 'node:test'
import assert from 'node:assert/strict'
import {challengeLists,matchingRaces,needsRoundCheck} from '../public/challenge-cards.js'
const day='2026-12-21'
const week={kind:'week',start:day,end:'2026-12-27'}
const old={kind:'week',start:'2026-12-14',end:'2026-12-20'}
const month={kind:'month',start:'2026-12-01',end:'2026-12-31'}
test('Aktuelle Rennen bleiben auch nach dem Zieleinlauf sichtbar; alte Runden ins Archiv',()=>{
 const list=challengeLists({w:[week,1],p:[old,2],m:[month,3],gone:[null,4],c:[{...week,kind:'custom'},5]},
  {m:{...month,players:[{finish:123}]},gone:week},day)
 assert.deepEqual(list.active.map(r=>r.id),['c','m','w'])
 assert.deepEqual(list.past.map(r=>r.id),['p'])
 assert.equal(list.active[1].players[0].finish,123)
 assert.deepEqual(matchingRaces(list.active,'week',week.start,week.end).map(r=>r.id),['w'])
 assert.deepEqual(matchingRaces(list.active,'month',month.start,month.end).map(r=>r.id),['m'])
 assert.deepEqual(matchingRaces([...list.active,...list.past],'week',old.start,week.end),[])
})
test('Aktualisierte Serienrunde statt ursprünglichem Zeitraum verlinken',()=>{
 const r={...old,repeat:true}
 assert.equal(needsRoundCheck(r,'week',day),true)
 assert.equal(needsRoundCheck({...r,pending:true},'week',day),false)
 assert.equal(needsRoundCheck({...r,repeat:false},'week',day),false)
 assert.equal(needsRoundCheck(r,'month',day),false)
 const {active,past}=challengeLists({a:[r,1],b:[week,2]},{a:{...r,...week,players:[]}},day)
 assert.equal(past.length,0)
 assert.deepEqual(matchingRaces(active,'week',week.start,week.end).map(r=>r.id),['b','a'])
})

test('Private Wochen- und Monatsziele bleiben voneinander und von der Schrittlänge unabhängig',async()=>{
 const {personalGoal,isPersonalGoal}=await import('../public/challenge-cards.js')
 const prefs={week:50000,month:215000}
 assert.equal(personalGoal('week',prefs,74),50000)
 assert.equal(personalGoal('week',{...prefs,week:49000},85),49000)
 assert.equal(personalGoal('month',{...prefs,week:49000},85),215000)
 assert.equal(personalGoal('week',{},70),50000)
 assert.equal(personalGoal('month',{month:-1},75),200000)
 for(const steps of [-1,0,1.1,NaN,'1000',10000001])assert.equal(isPersonalGoal(steps),false)
 assert.throws(()=>personalGoal('custom',prefs,74))
})

test('Zielprognose zählt echte Nulltage und schließt heute und Datenlücken vom Durchschnitt aus',async()=>{
 const {personalPace}=await import('../public/challenge-cards.js')
 const counts={'2026-11-20':9000,'2026-11-23':10000,'2026-12-20':0,'2026-12-21':20000,'2026-12-22':30000,'2026-12-23':35000}
 assert.deepEqual(personalPace(counts,'2026-12-22'),{count:3,daily:10000})
 delete counts['2026-12-20']
 assert.deepEqual(personalPace(counts,'2026-12-22'),{count:2,daily:null})
})
test('Prognose verwendet den verbleibenden Tagesdurchschnitt und zeigt ein verfehltes Zielende',async()=>{
 const {personalForecast}=await import('../public/challenge-cards.js')
 const rows={'2026-12-21':10000,'2026-12-22':6000,'2026-12-23':90000},pace={daily:10000}
 const forecast=(goal,end='2026-12-27',p=pace)=>personalForecast(rows,'2026-12-21',end,goal,'2026-12-22',p)
 assert.deepEqual(forecast(9000),{state:'reached',date:'2026-12-21'})
 assert.deepEqual(forecast(15000),{state:'reached',date:'2026-12-22'})
 assert.deepEqual(forecast(20000),{state:'expected',date:'2026-12-22'})
 assert.deepEqual(forecast(30000),{state:'expected',date:'2026-12-23'})
 assert.deepEqual(forecast(40000,'2026-12-23'),{state:'after',date:'2026-12-24'})
 assert.deepEqual(forecast(40000,'2026-12-26',{daily:0}),{state:'unknown'})
 assert.deepEqual(forecast(9_000_000),{state:'after',date:null})
})
test('Bildlabels verwenden die ISO-Kalenderwoche der Runde und den österreichischen Monatsnamen',async()=>{
 const {challengePeriodLabel}=await import('../public/challenge-cards.js')
 assert.equal(challengePeriodLabel('week','2026-12-21'),'KW 52')
 assert.equal(challengePeriodLabel('week','2026-12-28'),'KW 53')
 assert.equal(challengePeriodLabel('week','2027-01-03'),'KW 53')
 assert.equal(challengePeriodLabel('week','2027-01-04'),'KW 1')
 assert.equal(challengePeriodLabel('month','2026-12-01'),'Dezember')
 assert.equal(challengePeriodLabel('month','2027-01-01'),'Jänner')
 assert.equal(challengePeriodLabel('custom','2027-01-04'),'')
})

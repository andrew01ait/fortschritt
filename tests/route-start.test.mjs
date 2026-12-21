import test from 'node:test'
import assert from 'node:assert/strict'
import {km,range,shift,sum} from '../public/core.js'
import {routeStart,routeTimeline,contributions,prepareDraft} from '../public/journey.js'
import {activityStats,recordPodiums,walkingPace} from '../public/insights.js'

const now='2026-01-03'
const rows=Object.freeze({
 '2024-06-17':6000,'2025-12-30':31000,'2025-12-31':2000,
 '2026-01-01':0,'2026-01-02':4000,'2026-01-03':500
})
const stops=[{i:1,d:2},{i:2,d:6.25}]
const timeline=(start,date=now,unit=3)=>routeTimeline(rows,start,date,unit,now)
const report=t=>contributions(t.eligible,100,t.period,3,stops)

test('Das Startdatum ist pro Strecke inklusiv und ohne Änderung der globalen Daten entfernbar',()=>{
 const a=timeline('2025-12-31'),b=timeline('2026-01-02')
 assert.deepEqual(a.totals.map(t=>t.steps),[500,4500,4500,6500])
 assert.deepEqual(b.totals.map(t=>t.steps),[500,4500,4500,4500])
 assert.equal(a.totals[3].count,4)
 assert.equal(b.totals[3].count,2)
 assert.equal(timeline(undefined).totals[3].steps,43500)
 assert.deepEqual(timeline(undefined),timeline(''))
 assert.equal(sum(rows,...range('2025-12-31',1)).steps,33000)
 assert.equal(activityStats(rows,now,'all',8000).groups[0][0][1],31000)
})
test('Start mitten im Monat begrenzt Tag, Monat, Jahr und Gesamt auch bei späterem Import',()=>{
 const t=timeline('2025-12-31','2025-12-31',1)
 assert.deepEqual(t.totals.map(t=>t.steps),[2000,2000,2000,6500])
 assert.deepEqual(t.period,['2025-12-31','2025-12-31'])
 const more=routeTimeline({...rows,'2022-01-01':7100,'2025-12-31':2600},'2025-12-31',now,3,now)
 assert.equal(more.totals[3].steps,7100)
 assert.equal(timeline(now).totals[3].steps,500)
})
test('Start begrenzt Etappentage, Zieleinlauf, farbige Beiträge und Prognosen',()=>{
 const a=timeline('2025-12-31'),b=timeline('2026-01-02')
 assert.equal(report(a).finished,now)
 assert.equal(report(a).reached[1],'2025-12-31')
 assert.deepEqual(report(a).parts.map(p=>[p.key,p.distance]),[['2025',2],['2026',4.25]])
 assert.equal(report(b).finished,null)
 assert.equal(report(b).reached[1],'2026-01-02')
 assert.equal(report(b).used,km(4500,100))
 assert.equal(walkingPace(a.eligible,100,now,3,now).daily,2)
 assert.equal(walkingPace(b.eligible,100,now,0,now).daily,4)
 assert.equal(walkingPace(timeline(now).eligible,100,now,0,now).daily,null)
})
test('Vor dem Start gibt es weder Beiträge noch eine falsche Ankunft oder Prognose',()=>{
 const planned='2026-01-04'
 for(const unit of [0,1,2,3]){
  const t=timeline(planned,now,unit)
  assert.equal(t.beforeStart,true)
  assert.deepEqual(t.totals[unit],{steps:0,count:0,days:0})
  assert.equal(report(t).finished,null)
  assert.deepEqual(report(t).parts,[])
  assert.equal(walkingPace(t.eligible,100,now,unit,now).daily,null)
 }
 const historical=timeline('2026-01-01','2025-12-31',2)
 assert.equal(historical.beforeStart,true)
 assert.equal(historical.totals[2].steps,0)
 assert.equal(historical.totals[3].steps,4500)
 const next=routeTimeline({...rows,[planned]:500},planned,planned,3,planned)
 assert.equal(next.beforeStart,false)
 assert.equal(next.totals[3].steps,500)
})
test('Alte und neue Strecken, Entwürfe und Datumsprüfung der JSON-Sicherung',()=>{
 const route={id:'a',points:[[48,16],[47,15]],names:['Wien','Ziel'],startDate:'2024-02-29'}
 const copy=prepareDraft(JSON.parse(JSON.stringify(route)))
 assert.equal(routeStart(copy.startDate),'2024-02-29')
 copy.startDate='2026-01-01'
 assert.equal(route.startDate,'2024-02-29')
 for(const v of [undefined,null,''])assert.equal(routeStart(v),'')
 for(const v of ['2025-02-29','2026-13-01','1999-12-31','2025-1-2','2025-12-31T12:00Z',1,{}]){
  assert.throws(()=>routeStart(v),/Startdatum/)
 }
})
test('Beide Stockerl nutzen die Rangliste im Jahresfilter, inklusive Nulltagen und Gleichstand',()=>{
 const data={...rows,'2026-01-04':1200,'2026-01-05':1200,'2026-01-06':7000,'2026-01-07':null,'2026-01-08':99000}
 const ranked=activityStats(data,'2026-01-08','2026',5000).groups[0],original=structuredClone(ranked)
 const {strong,weak}=recordPodiums(ranked)
 assert.deepEqual(strong,[['2026-01-06',7000],['2026-01-02',4000],['2026-01-05',1200]])
 assert.deepEqual(weak,[['2026-01-01',0],['2026-01-03',500],['2026-01-04',1200]])
 assert.deepEqual(ranked,original)
 assert.equal(recordPodiums(activityStats(data,'2026-01-08','all',5000).groups[0]).strong[0][1],31000)
})
test('Monatsstockerl berücksichtigen nur vollständige Monate, leere Plätze bleiben frei',()=>{
 const closed={}
 for(let d='2024-01-01';d<'2024-07-12';d=shift(d,1))closed[d]=1000
 const months=activityStats(closed,'2024-07-12','all',5000).groups[1]
 const {strong,weak}=recordPodiums(months)
 assert.deepEqual(strong.map(p=>p[1]),[31000,31000,31000])
 assert.deepEqual(weak.map(p=>p[1]),[29000,30000,30000])
 for(let i=0;i<3;i++){
  const small=recordPodiums(months.slice(0,i))
  assert.equal(small.strong.length,i)
  assert.equal(small.weak.length,i)
 }
})

import {legShare} from '../public/journey.js'
import {timeAtDistance,minuteProfile,stepsInRange,importedThisWeek,needsWeekImport} from '../public/history.js'
test('Beiträge zählen bei einem Etappenwechsel nur die wirklich überlappende Strecke',()=>{
 const rows={'2026-01-01':7000,'2026-01-02':8000,'2026-01-03':2000}
 const stops=[{i:1,d:8},{i:2,d:12},{i:3,d:20}]
 const report=contributions(rows,100,['2026-01-01','2026-01-03'],0,stops,['2026-01-02','2026-01-02'])
 assert.equal(report.used,17)
 assert.deepEqual(report.reached,{1:'2026-01-02',2:'2026-01-02'})
 const p=report.parts[0]
 assert.equal(report.parts.length,1)
 assert.equal(p.percent,40)
 assert.deepEqual(legShare(p.from,p.to,12,20),{distance:3,percent:37.5})
 assert.deepEqual(legShare(0,7,12,20),{distance:0,percent:0})
 assert.deepEqual(legShare(0,17,12,20),{distance:5,percent:62.5})
 assert.deepEqual(legShare(0,25,12,20),{distance:8,percent:100})
})
test('Uhrzeiten verwenden Wiener Minutenwerte, keine Importzeit oder Hochrechnung aus einem Tageswert',()=>{
 const day='2026-12-19',t=Date.parse(day+'T11:23:00Z')/60000
 const packet={day,days:{[day]:3500},slots:[[t,1000],[t+7,2000],[t+78,500]]}
 const p=minuteProfile(packet,day)
 assert.equal(timeAtDistance(p,.74,74),'12:23')
 assert.equal(timeAtDistance(p,1.48,74),'12:30')
 assert.equal(timeAtDistance(p,9.25,74,9000),'13:41')
 assert.equal(timeAtDistance(p,3,74),null)
 assert.equal(timeAtDistance(null,.9,74),null)
 assert.equal(timeAtDistance(p,2,100,3000),null)
 assert.equal(minuteProfile({...packet,slots:[]},day),null)
 assert.throws(()=>minuteProfile(packet,now))
 for(const slots of [[[t+1440,100]],[[t,50],[t,9]],[[t,-1]],[[t+1,60],[t,12]]])assert.throws(()=>minuteProfile({...packet,slots},day))
 const summer='2026-06-10'
 const sample=minuteProfile({day:summer,days:{[summer]:200},slots:[[Date.parse('2026-06-09T22:37:00Z')/60000,200]]},summer)
 assert.equal(timeAtDistance(sample,.1,100),'00:37')
})
test('Wochenhinweis ab Montag nur bei fehlendem Abruf, JSON-Export filtert inklusive beider Grenzen',()=>{
 const monday='2026-12-14',today='2026-12-20'
 const stored={'2026-12-13':[3000,70],[monday]:[0,100],'2026-12-15':[null,13],[today]:[3189,112]}
 assert.deepEqual(stepsInRange(stored,monday,today),{[monday]:0,[today]:3189})
 assert.throws(()=>stepsInRange(stored,today,monday))
 assert.equal(importedThisWeek({[today]:3333},stored,monday,today),false)
 assert.equal(importedThisWeek({'2026-12-13':3000},stored,monday,today),false)
 assert.equal(importedThisWeek({[monday]:0},stored,monday,today),true)
 assert.equal(needsWeekImport({hcWeek:monday},monday,stored),false)
 assert.equal(needsWeekImport({skipWeek:monday},monday,stored),false)
 assert.equal(needsWeekImport({skipWeek:monday},'2026-12-21',stored),true)
 assert.equal(needsWeekImport({hcWeek:monday},'2026-12-21',stored),true)
})

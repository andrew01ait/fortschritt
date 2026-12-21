import {test} from 'node:test'
import assert from 'node:assert/strict'
import {walkingPace,arrivalDates,remainingDays,activityStats,trendWindow} from '../public/insights.js'
import {shift,range} from '../public/core.js'

test('Ziele haben den ersten Tag des Erreichens im gewählten Zeitraum, auch bei Gleichstand',()=>{
 const rows={'2026-01-03':7500,'2026-01-01':2000,'2026-01-02':0,'2025-12-30':20000,'2026-01-04':null}
 const thresholds=[1,2,2.1,9.5,10].map(d=>({d}))
 assert.deepEqual(arrivalDates(rows,100,...range('2026-01-03',2),thresholds),['2026-01-01','2026-01-01','2026-01-03','2026-01-03'])
 assert.deepEqual(arrivalDates(rows,100,...range('2026-01-03',0),thresholds),['2026-01-03','2026-01-03','2026-01-03'])
 assert.deepEqual(arrivalDates(rows,50,...range('2026-01-03',2),thresholds),['2026-01-01','2026-01-03','2026-01-03'])
})
test('Persönlicher Schnitt ist je Ansicht anders und schließt offene Tage aus',()=>{
 const now='2026-12-20'
 const rows={'2024-12-31':12000,'2026-02-01':7000,'2026-11-19':9500,'2026-11-20':2000,'2026-12-01':null,'2026-12-13':8000,'2026-12-14':0,'2026-12-20':500,'2026-12-21':9900}
 const pace=unit=>walkingPace(rows,100,now,unit,now)
 assert.equal(pace(0).start,'2026-11-20')
 assert.equal(pace(0).daily,10/3)
 assert.equal(pace(1).daily,4)
 assert.equal(pace(2).daily,26.5/5)
 assert.equal(pace(3).daily,38.5/6)
 assert.equal(walkingPace(rows,100,'2026-02-11',1,now).daily,7)
 assert.equal(walkingPace(rows,100,'2026-11-19',0,now).daily,9.5)
 assert.equal(remainingDays(4.01,pace(1)),2)
 assert.equal(remainingDays(8,pace(1)),2)
 assert.equal(remainingDays(0,pace(1)),0)
 assert.equal(remainingDays(.1,{daily:null}),null)
 assert.equal(remainingDays(10,{daily:0}),null)
})
test('Statistik filtert nach Jahr, schließt heute aus und zählt echte Nulltage',()=>{
 const rows={'2025-12-31':6500,'2026-01-05':7000,'2026-01-12':0,'2026-01-19':null,'2026-01-27':9000,'2026-01-28':60000}
 const s=activityStats(rows,'2026-01-28','2026',7000)
 assert.equal(s.count,3)
 assert.equal(s.means[0],16000/3)
 assert.equal(s.means[1],null)
 assert.equal(s.weekdays[0].mean,3500)
 assert.equal(s.weekdays[0].count,2)
 assert.equal(s.best.i,1)
 assert.equal(s.hits,2)
 assert.equal(s.ratio,2/3)
 const all=activityStats(rows,'2026-01-28','all',10000)
 assert.equal(all.count,4)
 assert.equal(all.hits,0)
 const empty=activityStats({},'2026-01-28','all',10000)
 assert.deepEqual(empty.means,[null,null])
 assert.equal(empty.best,null)
})
test('Monatsmittel und Schaltjahr, keine angebrochenen Monate in der Rangliste',()=>{
 const rows={}
 for(let i=0;i<61;i++)rows[shift('2024-01-01',i)]=1000
 const stats=activityStats(rows,'2024-03-02','all',1000)
 assert.equal(stats.means[1],30000)
 assert.equal(stats.hits,61)
 assert.equal(stats.ratio,1)
 const trend=trendWindow(stats.groups[1],1)
 assert.deepEqual(trend.points.map(p=>p.value),[31000,29000])
 delete rows['2024-02-29']
 assert.equal(activityStats(rows,'2024-03-02','all',1000).means[1],31000)
})
test('Verlauf ist chronologisch, lässt Lücken offen und überspringt vollständig leere Seiten',()=>{
 const list=[['2026-01-30',100],['2024-01-01',5000],['2026-01-28',0],['2026-01-04',9000]]
 const recent=trendWindow(list,0)
 assert.equal(recent.points.length,14)
 assert.deepEqual(recent.points.slice(-3).map(p=>p.value),[0,null,100])
 assert.equal(recent.older,true)
 assert.equal(recent.newer,false)
 assert.equal(trendWindow(list,0,1).points.some(p=>p.value===9000),true)
 assert.deepEqual(trendWindow(list,0,2).lastRecord,{date:'2024-01-01',value:5000})
 assert.equal(trendWindow(list,0,3).older,false)
 assert.equal(trendWindow([],1),null)
 const months=[['2024-01-01',2],['2024-12-01',3],['2026-01-01',4]]
 assert.equal(trendWindow(months,1).points.length,12)
 assert.equal(trendWindow(months,1,1).lastRecord.value,3)
 assert.equal(trendWindow(months,1,2).lastRecord.value,2)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recordedYears,walkingPace,arrivalDates,activityStats} from '../public/insights.js'
import {earthPeriods} from '../public/earth.js'

test('Jahreswerte und Gesamt enthalten erfasste Nulltage und heute, nie zukünftige Werte',()=>{
 const now='2026-12-21'
 const rows={'2026-12-21':11000,'2024-12-31':12000,'2026-01-03':0,'2026-12-20':1000,
  '2026-12-22':21000,'2025-01-01':null,'2025-02-31':9000,'2100-01-01':9000}
 const years=recordedYears(rows,now),{total}=earthPeriods(rows,74,now,now)
 assert.deepEqual(years,[{year:'2024',steps:12000,count:1,first:'2024-12-31',last:'2024-12-31'},
  {year:'2026',steps:12000,count:3,first:'2026-01-03',last:now}])
 assert.equal(years.reduce((n,y)=>n+y.steps,0),total.steps)
 assert.equal(total.distance,17.76)
 assert.equal(activityStats(rows,now,'2026',8000).means[0],500)
})

test('Gesamtziel berücksichtigt Vorjahre; die Tempo-Prognose bleibt ohne heute',()=>{
 const now='2026-12-21', rows={'2022-12-06':12000,'2026-12-21':6000}
 assert.equal(earthPeriods(rows,100,now,now).total.distance,18)
 assert.equal(walkingPace(rows,100,now,3,now).daily,12)
 assert.deepEqual(arrivalDates(rows,100,'2000-01-01',now,[{d:10},{d:18}]),['2022-12-06',now])
 assert.deepEqual(recordedYears({},now),[])
})

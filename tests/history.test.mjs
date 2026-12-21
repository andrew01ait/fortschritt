import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readHistory,previewHistory,importedDays} from '../public/history.js'
import {parseSteps,sum,byDay} from '../public/core.js'
import {random,seal,openBox} from '../public/network.js'
const handoff=(months,count)=>({format:'fort.months.1',months,count})
const raw=handoff({
 '2024-02':[...Array(27).fill(null),0,7051],
 '2019-06':[null,8782],
 '2000-01':[27]
},4)
const already={'2024-02-28':[0,9],'2024-02-29':[7010,4],'2020-03-16':[26,7]}
test('Kontinuierliche und lückenhafte Jahre, Schalttag und echte Null',()=>{
 const {steps,allYears}=readHistory(raw,true)
 assert.equal(allYears,true)
 assert.deepEqual(steps,{'2000-01-01':27,'2019-06-02':8782,'2024-02-28':0,'2024-02-29':7051})
 const preview=previewHistory(steps,already)
 assert.deepEqual([preview.first,preview.last,preview.count,preview.added,preview.same,preview.changed],['2000-01-01','2024-02-29',4,2,1,1])
 assert.deepEqual(preview.years.map(v=>[v.year,v.days,v.added,v.changed]),[['2024',2,0,1],['2019',1,1,0],['2000',1,1,0]])
 assert.equal(steps['2024-02-27'],undefined)
})
test('Vorhandene Werte behalten, explizit ersetzen und erneute Übernahme ohne Duplikate',()=>{
 const {steps}=readHistory(raw,true)
 const result=importedDays(already,steps,false,13)
 assert.deepEqual(result['2024-02-29'],[7010,4])
 assert.equal(Object.keys(result).length,5)
 assert.deepEqual(result['2024-02-28'],[0,9])
 assert.deepEqual(result['2020-03-16'],[26,7])
 assert.deepEqual(importedDays(result,steps,false,16),result)
 const replaced=importedDays(result,steps,true,17)
 assert.deepEqual(replaced['2024-02-29'],[7051,17])
 assert.deepEqual(importedDays(replaced,steps,true,18),replaced)
 assert.deepEqual(already['2024-02-29'],[7010,4])
 assert.equal(sum(byDay(replaced),'2000-01-01','2026-12-20').steps,27+8782+26+7051)
})
test('Ältere Connect-Version kann keine vollständige Historie vortäuschen',()=>{
 const classic={'2026-12-20':2100}
 assert.deepEqual(readHistory(classic,false),{steps:classic,allYears:false})
 assert.throws(()=>readHistory(classic,true),/aktualisiere/)
 assert.equal(readHistory(raw,false).allYears,true)
})
test('Ungültige, unvollständige und zukünftige Werte werden abgewiesen',()=>{
 for(const bad of [handoff({'2025-02':Array(29).fill(3)},29),
  handoff({'2022-01':[3]},2),handoff({'2022-13':[1]},1),handoff({'2019-11':[-1]},1),
  handoff({'2019-11':['7000']},1),handoff({'2019-11':[300001]},1),
  handoff({'2019-11':[.51]},1),handoff({'2019-11':[null]},0),{},null,{app:'Fort.Schritt',days:{}}]){
  assert.throws(()=>readHistory(bad,true))
 }
 const {steps}=readHistory(handoff({'2027-01':[1]},1),true)
 assert.throws(()=>parseSteps(JSON.stringify(steps),'2026-12-20'))
})
test('Vollständiger Kalender seit 2000 passt gemeinsam in die verschlüsselte Übergabe',async()=>{
 const months={}
 for(let year=2000;year<=2026;year++)for(let month=1;month<=12;month++){
  const days=year===2026&&month===12?20:new Date(Date.UTC(year,month,0)).getUTCDate()
  months[year+'-'+('0'+month).slice(-2)]=Array(days).fill(300000)
 }
 const value=handoff(months,9851)
 const key=random(),encoded=await seal(key,value)
 assert.ok(encoded.length<100000)
 const result=readHistory(await openBox(key,encoded),true)
 const days=parseSteps(JSON.stringify(result.steps),'2026-12-20')
 assert.equal(Object.keys(days).length,9851)
 assert.equal(days['2000-02-29'],300000)
 assert.equal(days['2026-12-20'],300000)
 assert.equal(previewHistory(days,{}).years.length,27)
})
test('Beide Aufrufe und der Offline-Cache enthalten die passende Unterstützung',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 assert.match(read('public/main.js'),/health:all/)
 assert.match(read('public/main.js'),/connectIntent.*allYears/)
 assert.match(read('public/sw.js'),/['"]\/history\.js['"]/)
 assert.match(read('android/src/StepHistory.java'),/fort.months.1/)
 assert.match(read('android/src/MainActivity.java'),/getQueryParameter\("history"\)/)
})

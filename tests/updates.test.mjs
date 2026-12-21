import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {targets} from '../public/places.js'
import {pictureFor,postcard} from '../public/postcards.js'
import {dist,splitRoute,range} from '../public/core.js'
import {earthPeriods,earthPercent,shareOfEarth} from '../public/earth.js'
import {routeProgress,contributions,prepareDraft,removeStop,restoreStop,raceGap,fitRoute,routeSection} from '../public/journey.js'

const near=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance, a+' ≠ '+b)
test('88 Motive, Tag und Nacht, eigene Koordinaten und gleichnamige Orte',()=>{
 const list=targets([0,0])
 assert.equal(list.length,88)
 assert.equal(new Set(list.map(postcard)).size,list.length)
 for(const place of list){
  assert.notEqual(pictureFor(place),'atlas')
  const a=postcard(place)
  assert.ok(a.includes('art-day')&&a.includes('art-night'))
  assert.doesNotMatch(a,/NaN|undefined/)
 }
 const dubai=list.find(p=>p.name==='Dubai')
 assert.match(postcard(dubai),/dubai-night.webp/)
 assert.match(postcard(list.find(p=>p.name==='Delhi')),/delhi-day.webp/)
 const other={name:'Dubai',p:[48,14],special:true}
 assert.equal(pictureFor(other),'atlas')
 assert.match(postcard(other),/48.00° N · 14.00° O/)
})
test('Alle lokalen Dateien der Offline-Installation sind vorhanden',()=>{
 const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8')
 const assets=sw.split('const core=')[1].split('\n')[0].match(/\/[^']+/g)
 for(const path of assets)assert.ok(existsSync(new URL('../public'+path,import.meta.url)),path)
 for(const path of ['/history.js','/insights.js','/sights.js','/journey.js','/earth.js','/postcards.js','/postcards/atlas.svg','/postcards/dubai-day.webp','/postcards/dubai-night.webp','/postcards/trophy.webp'])assert.ok(assets.includes(path))
})
test('Umfang bleibt bei sehr kleinen Tageswerten und über einer Runde korrekt',()=>{
 assert.equal(earthPercent(null),'–')
 assert.equal(earthPercent(0),'0 %')
 assert.equal(earthPercent(.00074),'< 0,00001 %')
 assert.equal(earthPercent(3371.1),'8,41 %')
 assert.equal(earthPercent(40074.95),'99,99 %')
 assert.equal(shareOfEarth(40075*2),200)
})
test('Woche Mo–So über den Jahreswechsel, Gesamt ohne Lückenfüller und Zukunft',()=>{
 const r={'2023-02-01':123,'2024-12-29':400,'2024-12-30':200,'2024-12-31':0,'2025-01-01':100,'2025-01-03':null,'2025-01-04':100,'2025-01-05':700}
 const g=earthPeriods(r,100,'2025-01-01','2025-01-04')
 assert.equal(g.total.steps,923);assert.equal(g.week.steps,400);assert.equal(g.day.steps,100)
 assert.equal(g.month.steps,200);assert.equal(g.year.distance,.2);assert.equal(g.week.count,4)
 assert.equal(earthPeriods(r,100,'2025-01-03','2025-01-04').day.distance,null)
})
test('Wegpunkt entfernen, zurückholen und Bearbeitung abbrechen lässt Original unberührt',()=>{
 const r={points:[[0,0],[1,1],[0,2]],names:['Start','B','Ziel']}
 const draft=prepareDraft(r),old=removeStop(draft,1)
 assert.deepEqual(draft.names,['Start','Ziel']);assert.equal(r.points.length,3)
 assert.equal(removeStop(draft,2),null)
 restoreStop(draft,old);assert.deepEqual(draft,r)
 const start=removeStop(draft,0),last=removeStop(draft,1)
 restoreStop(draft,last);restoreStop(draft,start);assert.deepEqual(draft,r)
})
test('Rundweg unterscheidet Luftlinie und summierte Etappen auch am Startpunkt',()=>{
 const r={points:[[0,0],[1,1],[0,2],[0,0]]},g=routeProgress(r,180)
 assert.equal(g.direct,0);assert.equal(g.earned.length,1);assert.equal(g.next.i,2)
 near(g.total,splitRoute(r.points,180).total)
 near(g.remaining,g.total-180)
})
test('Tages-, Monats- und Jahresbeiträge stoppen am tatsächlichen Zieltag',()=>{
 const r={'2026-04-04':18000,'2024-01-05':1000,'2025-02-05':3000,'2025-01-07':1000,'2025-02-06':7000,'2025-02-07':32000,'2025-02-04':null}
 const stops=[{i:1,d:2},{i:2,d:6.25}]
 const all=contributions(r,100,['2000-01-01','2026-12-20'],3,stops)
 assert.equal(all.finished,'2025-02-06');assert.equal(all.reached[1],'2025-01-07');assert.equal(all.reached[2],all.finished)
 assert.deepEqual(all.parts.map(s=>[s.key,s.distance]),[['2024',1],['2025',5.25]])
 near(all.parts.reduce((n,p)=>p.percent+n,0),100)
 const year=contributions(r,100,range('2025-04-04',2),2,stops)
 assert.deepEqual(year.parts.map(p=>[p.key,p.distance]),[['2025-01',1],['2025-02',5.25]])
 const month=contributions(r,100,range('2025-02-02',1),1,stops)
 assert.deepEqual(month.parts.map(p=>[p.key,p.distance]),[['2025-02-05',3],['2025-02-06',3.25]])
 assert.equal(contributions(r,100,['2025-02-01','2025-02-05'],1,stops).finished,null)
 assert.equal(contributions(r,70,range('2025-02-05',0),0,stops).used,2.1)
})
test('Tag und Monat zeigen nur den gegangenen Abschnitt, Gesamt die Route',()=>{
 const p=[[48.20849,16.37208],[47.4979,19.0402],[41.0082,28.9784],[25.2048,55.27]]
 near(dist(p[0],fitRoute(p,3,0).at(-1)),3)
 near(dist(p[0],fitRoute(p,125,1).at(-1)),125)
 near(dist(p[0],fitRoute(p,0,0).at(-1)),1)
 assert.deepEqual(fitRoute(p,100,1,true),p)
 assert.deepEqual(fitRoute(p,100,3),p)
 const a=routeSection(p,90,560),b=routeSection(p,560,625)
 near(dist(a.at(-1),b[0]),0)
 near(splitRoute(a,0).total,470)
})
test('Abstand bis zur nächsten Position und keine irreführende Führung bei Zieleinlauf',()=>{
 const r={start:'2026-12-01',end:'2026-12-31',players:[{nickname:'A',distance:5051},{nickname:'B',distance:4899,me:1}]}
 const day='2026-12-20'
 assert.deepEqual(raceGap(r,day),{ahead:false,name:'A',distance:.152})
 r.players[0].me=1;r.players[1].me=0
 assert.deepEqual(raceGap(r,day),{ahead:true,name:'B',distance:.152})
 r.players[0].finish=1000
 assert.equal(raceGap(r,day),null)
})

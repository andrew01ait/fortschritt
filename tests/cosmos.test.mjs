import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cosmosAvailable,cosmosProgress,cosmosArrival,cosmosArtwork,SPACE_MILESTONES} from '../public/cosmos.js'
import {walkingPace} from '../public/insights.js'
import {earthPeriods} from '../public/earth.js'

test('only the all-time air-distance map has the optional universe view',()=>{
 assert.equal(cosmosAvailable(0,'circle',3),true)
 for(const a of [[0,'circle',0],[0,'circle',1],[0,'circle',2],[1,'circle',3],[0,'route',3],[0,'circle',3,true]])assert.equal(cosmosAvailable(...a),false)
})
test('lifetime comparisons are precise, stage boundaries and no-data/zero are distinct',()=>{
 assert.deepEqual(SPACE_MILESTONES.map(a=>a.distance),[12742,35786,40075,384400,149597870.7])
 const m=cosmosProgress(13975,{daily:10})
 assert.deepEqual(m.reached.map(a=>a.id),['diameter']);assert.equal(m.next.id,'geo');assert.equal(m.left,21811);assert.equal(m.days,2182)
 assert.equal(m.stage,0);assert.ok(m.radius>51&&m.radius<86)
 const zoomed=cosmosProgress(13975,{daily:10},2);assert.equal(zoomed.stage,2);assert.equal(zoomed.autoStage,0);assert.equal(zoomed.next.id,'geo');assert.equal(zoomed.left,m.left)
 assert.equal(cosmosProgress(400000,{},0).stage,2)
 assert.equal(cosmosProgress(40074.999).stage,0);assert.equal(cosmosProgress(40075).stage,1)
 assert.equal(cosmosProgress(384400).stage,2)
 assert.equal(cosmosProgress(0,{daily:0}).known,true);assert.equal(cosmosProgress(null).known,false)
 assert.equal(cosmosProgress(null).days,null);assert.equal(cosmosProgress(0,{daily:0}).days,null)
 assert.equal(cosmosProgress(NaN).known,false);assert.equal(cosmosProgress(-1).known,false)
 for(const distance of [0,12742,35786,40075,384400,149597870.7,1e15]){
  const p=cosmosProgress(distance)
  assert.ok(p.radius>=25&&p.radius<=111)
  assert.doesNotMatch(cosmosArtwork(p),/NaN|undefined|Infinity/)
 }
 assert.equal(cosmosProgress(149597870.7).finished,true)
 assert.equal(cosmosProgress(1e15).next,null);assert.equal(cosmosProgress(1e15).days,null)
})
test('forecast uses exact all-time km including today, recorded closed-day pace, and safe dates',()=>{
 const rows={'2022-01-01':10000,'2026-12-20':0,'2026-12-22':20000,'2026-12-23':30000}
 const now='2026-12-22', pace=walkingPace(rows,100,now,3,now),{total}=earthPeriods(rows,100,now,now)
 assert.equal(total.distance,30);assert.equal(pace.daily,5)
 const p=cosmosProgress(total.distance,pace);assert.equal(p.days,2543);assert.equal(cosmosArrival(now,1),'2026-12-23')
 assert.equal(cosmosArrival(now,Infinity),null);assert.equal(cosmosArrival(now,1e15),null)
 assert.equal(cosmosProgress(1,{daily:Number.MIN_VALUE}).days,null)
})

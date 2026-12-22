import {test} from 'node:test'
import assert from 'node:assert/strict'
import {point,DEFAULT,shift} from '../public/core.js'
import {fromHome,MAX_AIR_RADIUS,useWorldCircle,worldCircleFrame} from '../public/world-circle.js'
import {recordedYears,fullYearAverage} from '../public/insights.js'

test('13,975 km from Vienna forms an exact circle even across the date line',()=>{
 const radius=13975.4
 for(let b=0;b<360;b++){
  const p=point(DEFAULT,radius,b),xy=fromHome(DEFAULT,p)
  assert.ok(Math.abs(Math.hypot(...xy)-radius)<.00001)
  assert.ok(Math.hypot(...fromHome(DEFAULT,[p[0],p[1]-360]).map((v,i)=>v-xy[i]))<.00001)
 }
 assert.ok(useWorldCircle('circle',3,radius))
 assert.equal(useWorldCircle('route',3,radius),false)
 assert.equal(useWorldCircle('circle',2,radius),false)
})
test('Whole ring fits above mobile sheet and beside desktop panel',()=>{
 for(const [w,h,offset,mobile] of [[360,600,354,true],[390,715,354,true],[1080,655,340,false]]){
  for(const d of [3500,13975.4,MAX_AIR_RADIUS+1])for(const extraTop of [0,48]){
   const f=worldCircleFrame(w,h,offset,mobile,d,extraTop)
   assert.ok(f.radius>14)
   assert.ok(f.x-f.radius>f.left&&f.x+f.radius<f.right&&f.y-f.radius>f.top&&f.y+f.radius<f.bottom)
   assert.ok(Math.abs(Math.min(MAX_AIR_RADIUS,d)*f.scale-f.radius)<1e-8)
  }
 }
})
test('Year average uses full years only, including leap day and recorded zeroes',()=>{
 const now='2026-12-21',rows={'2022-12-31':1,'2026-12-21':54000}
 for(let d='2023-01-01';d<='2025-12-31';d=shift(d,1)){
  if(d==='2025-03-04')continue
  rows[d]=d==='2024-02-29'?0:100
 }
 const years=recordedYears(rows,now)
 assert.equal(fullYearAverage(years,now),36500)
 assert.equal(fullYearAverage(years,'2024-12-31'),36500)
 assert.equal(fullYearAverage(years.filter(y=>y.year>='2025'),now),null)
})

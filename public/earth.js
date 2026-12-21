import {km,range,week,today,valid} from './core.js'

// Equatorial circumference in km, only used for the walking comparison.
export const EQUATOR_KM=40075
export const shareOfEarth=distance=>100*distance/EQUATOR_KM
export function earthPercent(distance){
 if(distance==null)return '–'
 const value=shareOfEarth(distance)
 if(!value)return '0 %'
 if(value<.00001)return '< 0,00001 %'
 const digits=value>=1?2:Math.min(5,Math.max(3,1-Math.floor(Math.log10(value))))
 // Avoid showing a lap as complete while the last few metres are missing.
 const safe=(Math.round(value*100)/100)%100===0 && value>=99.995 && value%100>99.99
 return (safe?Math.floor(value*100)/100:value).toLocaleString('de-AT',{maximumFractionDigits:digits})+' %'
}

export function earthPeriods(rows,stride,anchor,asOf=today()){
 const spans={total:['2000-01-01',asOf],day:range(anchor,0),week:week(anchor),month:range(anchor,1),year:range(anchor,2)}
 const result={}
 const dates=Object.keys(rows).filter(d=>valid(d)&&d<=asOf&&Number.isFinite(rows[d])&&rows[d]>=0)
 for(const [key,[start,end]] of Object.entries(spans)){
  let steps=0,count=0,first=null,last=null
  for(const d of dates){
   if(d<start||d>end)continue
   if(!first||d<first)first=d
   if(!last||d>last)last=d
   count++;steps+=rows[d]
  }
  result[key]={start,end,first,last,count,steps,distance:count?km(steps,stride):null}
 }
 return result
}

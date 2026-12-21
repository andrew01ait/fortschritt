import {DAY,range,shift} from './core.js'

// Consecutive calendar days in Vienna, without DST-dependent hour arithmetic.
// Custom races covering an entire month stay aligned to calendar months.
function cadence({kind,start,end}){
 if(kind==='month'||start.endsWith('-01')&&range(start,1)[1]===end)return 'month'
 return 1+(Date.parse(end)-Date.parse(start))/DAY
}
export function repeatLabel(r){
 const days=cadence(r)
 return days==='month'?'Monatlich':days===7?'Wöchentlich':days===1?'Täglich':'Alle '+days+' Tage'
}
export function racePeriod(r,date){
 if(date<=r.end)return {start:r.start,end:r.end}
 const days=cadence(r)
 if(days==='month'){
  const [start,end]=range(date,1)
  return {start,end}
 }
 const elapsed=(Date.parse(date)-Date.parse(r.start))/DAY
 const start=shift(r.start,Math.floor(elapsed/days)*days)
 return {start,end:shift(start,days-1)}
}

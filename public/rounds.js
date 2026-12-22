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

// The grace period is 48 elapsed hours from the Vienna midnight immediately
// after the final day. Use an actual instant, including across DST changes.
const viennaOffset=new Intl.DateTimeFormat('en',{timeZone:'Europe/Vienna',timeZoneName:'longOffset'})
export const LATE_SCORING_FROM='2026-12-22'
export function graceDeadline(end){
 const midnight=Date.parse(shift(end,1)+'T00:00:00Z')
 let instant=midnight
 for(let i=0;i<3;i++){
  const zone=viennaOffset.formatToParts(instant).find(part=>part.type==='timeZoneName')?.value
  const offset=zone?.match(/^GMT([+-])(\d\d):(\d\d)$/)
  const minutes=offset?(Number(offset[2])*60+Number(offset[3]))*(offset[1]==='-'?-1:1):0
  instant=midnight-minutes*60000
 }
 return instant+2*DAY
}
export function lateRoundOpen(end,date,now){
 return end>=LATE_SCORING_FROM&&end<date&&now<graceDeadline(end)
}
export function raceReport(rows,round,cm,day){
 let steps=0,through=null
 for(const [date,value] of Object.entries(rows)){
  if(date<round.start||date>round.end||date>day||!Number.isFinite(value)||value<0)continue
  steps+=value
  if(!through||date>through)through=date
 }
 return through?{through,distance:Math.round(steps*cm/100)}:null
}

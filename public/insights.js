import {km,range,shift,sum,records,valid} from './core.js'

export const average=values=>values.length?values.reduce((n,x)=>n+x,0)/values.length:null
const earlier=(a,b)=>a<b?a:b

// One sample per recorded day. Today's distance counts toward targets but
// an unfinished day would bias the average. A recorded zero is a valid sample.
export function walkingPace(rows,stride,date,unit,now){
 const lastClosed=shift(now,-1)
 const [from,to]=unit===3?['2000-01-01',now]:range(date,unit)
 const end=earlier(to,lastClosed)
 const start=unit===0?shift(end,-29):from
 const {steps,count}=sum(rows,start,end)
 return {start,end,count,daily:count?km(steps,stride)/count:null}
}

export function remainingDays(distance,pace){
 if(distance<=0)return 0
 if(!(pace.daily>0))return null
 return Math.max(1,Math.ceil(distance/pace.daily-1e-10))
}

// Distances in targets() are already sorted. Several thresholds may fall on
// one day. Recompute after imports or stride changes, never use the import date.
export function arrivalDates(rows,stride,start,end,targets){
 const dates=Object.keys(rows).filter(d=>d>=start&&d<=end&&rows[d]!=null).sort()
 const arrivals=[]
 let index=0,steps=0
 for(const d of dates){
  steps+=rows[d]
  const walked=km(steps,stride)
  while(index<targets.length&&targets[index].d<=walked)arrivals[index++]=d
  if(index===targets.length)break
 }
 return arrivals
}

export function activityStats(rows,now,year,goal){
 const groups=records(rows,now,year)
 const byWeekday=Array.from({length:7},()=>[])
 let hits=0
 for(const [d,n] of groups[0]){
  byWeekday[(new Date(d+'T00:00:00Z').getUTCDay()+6)%7].push(n)
  if(n>=goal)hits++
 }
 const means=groups.map(list=>average(list.map(r=>r[1])))
 const weekdays=byWeekday.map((v,i)=>({i,count:v.length,mean:average(v)}))
 const best=weekdays.reduce((a,b)=>b.mean!=null&&(!a||b.mean>a.mean)?b:a,null)
 const count=groups[0].length
 return {groups,means,weekdays,best,hits,count,ratio:count?hits/count:null}
}

// Use the same tie order as the two directions of the full ranking.
// slice() keeps the source in strongest-first order for the charts.
export function recordPodiums(ranked){
 return {strong:ranked.slice(0,3),weak:ranked.slice(-3).reverse()}
}

// A page is a fixed calendar window. A missing bar is not a zero-step day.
// Jump across empty pages in sparse imports without filling gaps with invented data.
export function trendWindow(list,unit,page=0){
 if(!list.length)return null
 const span=unit===0?14:12
 const entries=new Map(list)
 const dates=[...entries.keys()].filter(valid).sort()
 const last=dates.at(-1),first=dates[0]
 const delta=d=>unit?(+last.slice(0,4)- +d.slice(0,4))*12+Number(last.slice(5,7))-Number(d.slice(5,7)):(Date.parse(last)-Date.parse(d))/86400000
 const windows=[...new Set(dates.map(d=>Math.floor(delta(d)/span)))].reverse()
 page=Math.max(0,Math.min(windows.length-1,page))
 const end=shift(last,-windows[page]*span,unit)
 const start=shift(end,1-span,unit)
 const points=[]
 for(let i=0;i<span;i++){
  const date=shift(start,i,unit)
  if(date<first)continue
  points.push({date,value:entries.get(date)??null})
 }
 return {points,lastRecord:points.filter(p=>p.value!=null).at(-1),start:points[0].date,end,page,older:page<windows.length-1,newer:page>0}
}

// Totals count only the steps actually recorded, including today and zeros.
export function recordedYears(rows,now){
 const years=new Map()
 for(const [d,steps] of Object.entries(rows)){
  if(!valid(d)||d>now||!Number.isFinite(steps)||steps<0)continue
  const year=d.slice(0,4)
  const entry=years.get(year)||{year,count:0,steps:0,first:d,last:d}
  entry.count++
  entry.steps+=steps
  if(d<entry.first)entry.first=d
  if(d>entry.last)entry.last=d
  years.set(year,entry)
 }
 return [...years.values()].sort((a,b)=>a.year.localeCompare(b.year))
}

// Compare like with like: partial first/current years and years with gaps
// contribute to lifetime totals, never to the full-year average.
export function fullYearAverage(years,now){
 return average(years.filter(({year,count,first,last})=>
  last<now&&first===year+'-01-01'&&last===year+'-12-31'&&count===1+(Date.parse(last)-Date.parse(first))/86400000
 ).map(y=>y.steps))
}

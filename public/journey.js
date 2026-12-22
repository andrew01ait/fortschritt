import {dist,km,valid,leg,range,sum} from './core.js'

// A missing date on an existing route or backup means the entire history.
export function routeStart(value){
 if(value==null||value==='')return ''
 if(!valid(value))throw Error('Bitte prüfe das Startdatum der Strecke.')
 return value
}

// Keep all global step data intact. Use the same calendar days for the map,
// arrival dates, contributions and pace, including the entire start day.
export function routeTimeline(rows,value,date,unit,now){
 const startDate=routeStart(value)
 const eligible=Object.fromEntries(Object.entries(rows).filter(([d,n])=>
  d>=startDate&&d<=now&&valid(d)&&Number.isFinite(n)&&n>=0))
 const periods=[range(date,0),range(date,1),range(date,2),['2000-01-01',now]]
  .map(([a,b])=>[a<startDate?startDate:a,b>now?now:b])
 const totals=periods.map(([a,b])=>a>b?{steps:0,count:0,days:0}:sum(eligible,a,b))
 const period=periods[unit]
 return {startDate,eligible,totals,period,beforeStart:period[1]<startDate}
}

// Index 0 is the starting position, not an earned milestone. Repeated locations
// (including a loop ending at the start) keep their own cumulative distances.
export function routeProgress(route,walked,places=[],home,homeName){
 const {points,names=[]}=route
 const origin=points[0]
 let total=0
 const stops=points.slice(1).map((p,j)=>{
  const i=j+1,part=dist(points[j],p)
  total+=part
  const place=places.find(t=>dist(t.p,p)<.08)
  const isEnd=i===points.length-1
  const known=typeof names[i]==='string'?names[i]:''
  const name=known||place?.name||(home&&dist(home,p)<.08?homeName:'')||(isEnd?'Streckenziel':'Wegpunkt '+(i+1))
  return {i,p,part,d:total,direct:dist(origin,p),isEnd,name,special:true,done:total<=walked}
 })
 const earned=stops.filter(s=>s.done),next=stops.find(s=>!s.done)
 return {stops,earned,next,total,direct:stops.at(-1)?.direct??0,remaining:Math.max(0,total-walked)}
}

export function prepareDraft(route){
 return {...route,points:route.points.map(p=>[...p]),names:route.points.map((_,i)=>typeof route.names?.[i]==='string'?route.names[i]:'')}
}
export function removeStop(route,index){
 if(!Number.isInteger(index)||index<0||index>=route.points.length)return null
 return {index,point:route.points.splice(index,1)[0],name:route.names.splice(index,1)[0]}
}
export function restoreStop(route,removed){
 if(!removed||removed.index>route.points.length||route.points.length>=100)return
 route.points.splice(removed.index,0,removed.point)
 route.names.splice(removed.index,0,removed.name)
}

export function raceGap(r,today){
 const players=r.players.filter(p=>!p.unreported)
 const i=players.findIndex(p=>p.me)
 if(i<0||players.length<2||today<r.start||today>r.end)return null
 const me=players[i],other=players[i?i-1:1]
 if(me.finish||other.finish)return null
 return {distance:Math.abs(me.distance-other.distance)/1000,ahead:i===0,name:other.nickname}
}

const inks=['#087e90','#dd692c','#8452ca','#1f9369','#3370ca','#c9426a']
// Intersect a calendar contribution [from,to] with one leg. A day crossing
// several waypoints can only contribute the overlapping distance to this leg.
export function legShare(from,to,start,end){
 const distance=Math.max(0,Math.min(to,end)-Math.max(from,start))
 return {distance,percent:end>start?distance/(end-start)*100:0}
}
export function contributions(rows,stride,period,unit,stops,visible=period){
 const [a,b]=period,ordered=Object.keys(rows).filter(d=>d>=a&&d<=b&&valid(d)&&Number.isFinite(rows[d])&&rows[d]>=0).sort()
 const goal=stops.at(-1)?.d||0
 const parts=[],reached={}
 let steps=0,used=0,n=0,finished=null
 for(const d of ordered){
  steps+=rows[d]
  const to=Math.min(goal,km(steps,stride))
  while(n<stops.length&&stops[n].d<=to)reached[stops[n++].i]=d
  if(to<=used)continue
  // The goals view shows lifetime arrivals, with the selected period
  // highlighting only its own section of the route.
  if(d<visible[0]||d>visible[1]){
   used=to
   if(used===goal){finished=d;break}
   continue
  }
  const key=d.slice(0,unit===3?4:unit===2?7:10)
  let part=parts.at(-1)
  if(part?.key!==key){
   part={key,day:d,from:used,ink:inks[parts.length%inks.length]}
   parts.push(part)
  }
  part.to=to;part.distance=to-part.from;part.percent=goal?part.distance/goal*100:0
  used=to
  if(used===goal){finished=d;break}
 }
 return {parts,finished,used,reached,first:ordered[0]}
}

// Include ordinary route vertices as well as boundaries between calendar periods.
// Interpolate along the same great-circle legs as the progress marker on the map.
export function routeSection(points,from,to){
 const section=[]
 let at=0
 for(let i=1;i<points.length&&at<to;i++){
  const a=points[i-1],b=points[i],length=dist(a,b),end=at+length
  if(length>0&&end>from){
   const start=Math.max(from,at),stop=Math.min(end,to)
   if(!section.length)section.push(leg(a,b,(start-at)/length))
   const count=Math.max(1,Math.ceil((stop-start)/25))
   for(let j=1;j<=count;j++)section.push(leg(a,b,((start-at)+(stop-start)*j/count)/length))
  }
  at=end
 }
 return section
}
export function fitRoute(points,walked,unit,full=false){
 if(full||unit>=2||points.length<2)return points
 // On a day without any steps keep a short view around the start.
 return routeSection(points,0,walked>0?walked:unit===0?1:5)
}

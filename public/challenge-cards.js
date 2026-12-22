import {shift,sum,valid,DAY} from './core.js'
import {racePeriod} from './rounds.js'

export function challengeLists(stored, latest, day){
 const races=Object.entries(stored)
  .filter(([, [saved]])=>saved)
  .sort((a,b)=>b[1][1]-a[1][1])
  .map(([id,[saved]])=>({...latest[id]??{...saved,players:[]},id}))
 return {active:races.filter(r=>r.end>=day),past:races.filter(r=>r.end<day)}
}

export function matchingRaces(races,kind,start,end){
 return races.filter(r=>r.kind===kind&&r.start===start&&r.end===end)
}

// A saved recurring race may not have refreshed after rollover yet. Don't
// open the create form until that race's current round has been checked.
export function needsRoundCheck(race,kind,day){
 return race.kind===kind&&race.repeat&&!race.pending&&race.end<day&&racePeriod(race,day).end>=day
}

export const MAX_PERSONAL_GOAL=10_000_000
export const isPersonalPeriod=kind=>kind==='week'||kind==='month'
export const isPersonalGoal=steps=>Number.isSafeInteger(steps)&&steps>=1&&steps<=MAX_PERSONAL_GOAL
export function personalGoal(kind,saved,stride){
 if(!isPersonalPeriod(kind))throw new Error('Unbekannter Zielzeitraum.')
 const steps=saved?.[kind]
 return isPersonalGoal(steps)?steps:Math.round((kind==='week'?35:150)*100000/stride)
}

export function personalPace(rows,day){
 const {steps,count}=sum(rows,shift(day,-30),shift(day,-1))
 return {count,daily:count>=3?steps/count:null}
}

export function personalForecast(rows,start,end,goal,day,pace){
 let walked=0
 for(const date of Object.keys(rows).filter(d=>d>=start&&d<=end&&d<=day).sort()){
  walked+=rows[date]??0
  if(walked>=goal)return {state:'reached',date}
 }
 if(!(pace.daily>0))return {state:'unknown'}
 const todayBudget=Math.max(0,pace.daily-(rows[day]??0))
 const remaining=goal-walked-todayBudget
 const days=Math.max(0,Math.ceil(remaining/pace.daily-1e-10))
 if(days>30)return {state:'after',date:null}
 const date=shift(day,days)
 return {state:date>end?'after':'expected',date}
}

const months={
 long:new Intl.DateTimeFormat('de-AT',{timeZone:'UTC',month:'long'}),
 short:new Intl.DateTimeFormat('de-AT',{timeZone:'UTC',month:'short'})
}
export function challengePeriodLabel(kind,start,short=false){
 if(!valid(start))return ''
 if(kind==='month')return months[short?'short':'long'].format(new Date(start))
 if(kind!=='week')return ''
 // ISO weeks belong to the year of their Thursday, even across Dec/Jan.
 const day=new Date(start)
 const thursday=new Date(+day+(3-(day.getUTCDay()+6)%7)*DAY)
 return 'KW '+Math.ceil((1+(+thursday-Date.UTC(thursday.getUTCFullYear(),0,1))/DAY)/7)
}

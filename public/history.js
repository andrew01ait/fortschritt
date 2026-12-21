import {pad,valid,range} from './core.js'

// The calendar format is only used inside the encrypted Health Connect handoff.
// Standalone JSON exports and single-period transfers still contain ISO dates.
export function readHistory(payload,requireAll=false){
 const broken=()=>{throw Error('Die Übergabe ist unvollständig. Bitte rufe die Schritte erneut ab oder importiere die JSON-Datei.')}
 if(!payload||typeof payload!=='object'||Array.isArray(payload))broken()
 if(payload.format!=='fort.months.1'){
  if(requireAll)throw Error('Bitte aktualisiere fort.schritt Connect auf 0.1.4 oder neuer und tippe erneut auf „Alle Jahre abrufen“.')
  if(!Object.keys(payload).every(valid))broken()
  return {steps:payload,allYears:false}
 }
 const {months,count}=payload
 if(!months||typeof months!=='object'||Array.isArray(months)||!Number.isInteger(count)||count<1)broken()
 const steps={}
 for(const [month,values] of Object.entries(months)){
  const start=month+'-01'
  if(!valid(start)||!Array.isArray(values)||!values.length||values.length>Number(range(start,1)[1].slice(-2)))broken()
  for(let i=0;i<values.length;i++){
   const value=values[i]
   if(value===null)continue
   if(!Number.isInteger(value)||value<0||value>300000)broken()
   steps[month+'-'+pad(i+1)]=value
  }
 }
 if(Object.keys(steps).length!==count)broken()
 return {steps,allYears:true}
}

export function previewHistory(steps,stored){
 const dates=Object.keys(steps).sort()
 const years=new Map()
 let added=0,changed=0
 for(const d of dates){
  const year=d.slice(0,4)
  if(!years.has(year))years.set(year,{year,days:0,added:0,changed:0})
  const bin=years.get(year),old=stored[d]?.[0]
  bin.days++
  if(old==null){added++;bin.added++}
  else if(old!==steps[d]){changed++;bin.changed++}
 }
 return {first:dates[0],last:dates.at(-1),count:dates.length,added,changed,
  same:dates.length-added-changed,years:[...years.values()].reverse()}
}

// Preserve matching timestamps so repeated imports do not create new sync conflicts.
export function importedDays(stored,steps,overwrite,stamp){
 const result={...stored}
 for(const [day,value] of Object.entries(steps)){
  const old=stored[day]?.[0]
  if(old==null||overwrite&&old!==value)result[day]=[value,stamp]
 }
 return result
}

// Local-only intraday profiles. UTC minutes preserve both occurrences of a
// repeated hour in Vienna. No times are inferred from a daily total.
const viennaDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit'})
const viennaTime=new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export const localDay=stamp=>viennaDay.format(stamp)
export function minuteProfile(payload,expected){
 const {day,slots,days}=payload
 const invalid=()=>{throw Error('Der Tagesverlauf passt nicht zum angeforderten Tag. Bitte erneut abrufen.')}
 if(!valid(day)||day!==expected||!Array.isArray(slots)||slots.length>1500||!days||!Number.isInteger(days[day]))invalid()
 let prior=0,total=0
 const samples=slots.map(row=>{
  if(!Array.isArray(row)||row.length!==2)invalid()
  const [minute,n]=row
  if(!Number.isInteger(minute)||minute<=prior||minute>70000000||localDay(minute*60000)!==day||!Number.isInteger(n)||n<1||n>300000)invalid()
  prior=minute;total+=n
  return [minute,total]
 })
 return samples.length?{day,steps:days[day],samples}:null
}
export function timeAtDistance(profile,distance,stride,previousSteps=0){
 if(!profile?.samples?.length||!(stride>0))return null
 const required=Math.ceil(distance*100000/stride-1e-8)-previousSteps
 if(required<=0||required>profile.steps)return null
 // Rounding and a moving current-day total can cause a discrepancy. Only
 // display a time when both extremes still give the same minute.
 const difference=profile.samples.at(-1)[1]-profile.steps
 const find=threshold=>profile.samples.find(([,count])=>count>=threshold)?.[0]
 const minute=find(required)
 if(minute==null||required+difference<=0||minute!==find(required+difference))return null
 return viennaTime.format(minute*60000)
}

export function stepsInRange(stored,from,to){
 if(!valid(from)||!valid(to)||to<from)throw Error('Bitte prüfe den Zeitraum.')
 return Object.fromEntries(Object.keys(stored).sort().filter(d=>d>=from&&d<=to&&stored[d]?.[0]!=null).map(d=>[d,stored[d][0]]))
}
export function importedThisWeek(incoming,stored,monday,today){
 return Object.entries(incoming).some(([d,n])=>d>=monday&&d<=today&&stored[d]?.[0]===n)
}
export function needsWeekImport(opts,monday,stored){
 if(opts.skipWeek===monday||opts.hcWeek===monday)return false
 if(Object.hasOwn(opts,'hcWeek'))return true
 // For installations predating the dedicated marker, require both a recent
 // import and an actual value from this week.
 return !(opts.hc&&localDay(opts.hc)>=monday&&Object.keys(stored).some(d=>d>=monday&&stored[d]?.[0]!=null))
}

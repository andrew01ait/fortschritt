export const DAY=86400000,EARTH=6371.0088,DEFAULT=[48.20849,16.37208],rad=Math.PI/180
export const pad=n=>String(n).padStart(2,'0'),iso=t=>new Date(t).toISOString().slice(0,10)
export const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Vienna",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
export const valid=s=>typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&iso(Date.parse(s))===s
export function shift(s,n,unit=0) {
 const d=new Date(s+'T00:00:00Z')
 if(!unit)return iso(+d+n*DAY)
 const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n*(unit===2?12:1))
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
 d.setUTCDate(Math.min(last,day));return iso(d)
}
export function range(date,u){
 const a=u===0?date:u===1?date.slice(0,7)+'-01':date.slice(0,4)+'-01-01'
 return [a,shift(shift(a,1,u),-1)]
}
export function week(date){let a=shift(date,-((new Date(date).getUTCDay()+6)%7));return [a,shift(a,6)]}
export function sum(rows,a,b){
 let steps=0,count=0
 for(const [d,n] of Object.entries(rows))if(d>=a&&d<=b&&n!=null){steps+=n;count++}
 return {steps,count,days:1+(Date.parse(b)-Date.parse(a))/DAY}
}
export function byDay(data){return Object.fromEntries(Object.entries(data).filter(([d,r])=>r[0]!==null).map(([d,r])=>[d,r[0]]))}
export const km=(n,cm)=>n*cm/100000
export function dist(a,b){
 const s=Math.sin((b[0]-a[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((b[1]-a[1])*rad/2)**2
 return 2*EARTH*Math.asin(Math.min(1,Math.sqrt(s)))
}
export function point(a,k,b){
 const δ=k/EARTH,θ=b*rad,φ=a[0]*rad
 const lat=Math.asin(Math.sin(φ)*Math.cos(δ)+Math.cos(φ)*Math.sin(δ)*Math.cos(θ))
 return [lat/rad,a[1]+Math.atan2(Math.sin(θ)*Math.sin(δ)*Math.cos(φ),Math.cos(δ)-Math.sin(φ)*Math.sin(lat))/rad]
}
export function demo(t){
 let rows={},d=(+t.slice(0,4)-1)+'-01-01'
 while(d<=t){
  const i=Date.parse(d)/DAY,rnd=Math.abs(Math.sin(i*81.273)*23757.15)%1
  rows[d]=Math.round(2350+12050*rnd+(i%7===2?2600:0))
  d=shift(d,1)
 }
 const fixed=[8240,10294,4830,12654,7360,9634,13625,6827,10238,5360,7589,14712,4592,10850,9310,11407,8270,12765,9530,8684]
 fixed.forEach((v,i)=>{const a=t.slice(0,8)+pad(i+1);if(a<=t)rows[a]=v})
 return rows
}
export function records(rows,t,year='all'){
 const days=Object.entries(rows).filter(([d,v])=>d<t&&v!=null&&(year==='all'||d.startsWith(year)))
 const months={}
 for(const [d,n] of days){let m=d.slice(0,7);months[m]??=[0,0];months[m][0]+=n;months[m][1]++}
 const sort=a=>a.sort((x,y)=>y[1]-x[1]||y[0].localeCompare(x[0]))
 return [sort(days),sort(Object.entries(months).filter(([m,[,n]])=>range(m+'-01',1)[1]<t&&n===Number(range(m+'-01',1)[1].slice(-2))).map(([m,[v]])=>[m+'-01',v]))]
}
export function streak(rows,t,goal){
 let i=0,d=(rows[t]||0)>=goal?t:shift(t,-1)
 while(rows[d]>=goal&&i<40000){i++;d=shift(d,-1)}
 return i
}
export function parseSteps(body,t=today()){
 const result={}
 const put=(d,n)=>{
  if(!valid(d)||d>t||!(typeof n==='number'||typeof n==='string'&&/^\d+$/.test(n))||!Number.isInteger(+n)||+n<0||+n>300000)throw Error('Ungültiger Tag oder Schrittwert. Bitte prüfe die Datei.')
  if(d in result)throw Error('Mehrere Werte für denselben Tag.')
  result[d]=+n
 }
 if(body.trim().startsWith('{')||body.trim().startsWith('[')){
  const obj=JSON.parse(body),data=obj.days??obj
  if(Array.isArray(data))data.forEach(r=>put(r.date,r.steps));else Object.entries(data).forEach(([d,n])=>put(d,n))
 }else{
  const lines=body.trim().split(/\r?\n/)
  if(/datum|date/i.test(lines[0]))lines.shift()
  lines.filter(s=>s.trim()).forEach(s=>{const values=s.split(/[,;\t]/).map(v=>v.trim().replace(/^"|"$/g,''));if(values.length!==2)throw Error('CSV erwartet zwei Spalten für Datum und Schritte.');let [d,n]=values;d=d.replace(/^(\d\d)\.(\d\d)\.(\d{4})$/,'$3-$2-$1');put(d,n)})
 }
 if(!Object.keys(result).length)throw Error('Keine Tageswerte gefunden.')
 return result
}
export function merge(a,b){
 const result={};for(const k of ['days','prefs','races']){
  result[k]={...a[k]}
  for(const [key,entry] of Object.entries(b[k]||{})){
   const current=result[k][key]
   if(!current||entry[1]>current[1]||(entry[1]===current[1]&&JSON.stringify(entry)>JSON.stringify(current)))result[k][key]=entry
  }
 }
 return result
}
export function leg(a,b,p){
 const δ=dist(a,b)/EARTH
 if(δ<1e-8||Math.abs(δ-Math.PI)<1e-8)return a.map((v,i)=>v+(b[i]-v)*p)
 const u=Math.sin((1-p)*δ)/Math.sin(δ),v=Math.sin(p*δ)/Math.sin(δ),φ=a[0]*rad,ψ=b[0]*rad,λ=a[1]*rad,µ=b[1]*rad
 const x=u*Math.cos(φ)*Math.cos(λ)+v*Math.cos(ψ)*Math.cos(µ),y=u*Math.cos(φ)*Math.sin(λ)+v*Math.cos(ψ)*Math.sin(µ)
 return [Math.atan2(u*Math.sin(φ)+v*Math.sin(ψ),Math.hypot(x,y))/rad,Math.atan2(y,x)/rad]
}
export function splitRoute(points,d){
 let total=0,done=[],rest=[]
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],len=dist(a,b)
  const n=Math.max(1,Math.ceil(len/25))
  for(let j=0;j<n;j++){
   const k=total+len*j/n,l=total+len*(j+1)/n,at=leg(a,b,j/n)
   if(k<=d)done.push(at)
   if(k>=d)rest.push(at)
   if(k<d&&l>d){const m=leg(a,b,(d-total)/len);done.push(m);rest.push(m)}
  }
  total+=len
 }
 if(points.length){if(total<=d)done.push(points.at(-1));if(total>d)rest.push(points.at(-1))}
 return {total,done,rest}
}

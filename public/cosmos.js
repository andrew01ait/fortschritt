import {remainingDays} from './insights.js'

// Fixed, explicitly different kinds of distance comparisons (not rocket flight paths).
// NASA/JPL Earth diameter, lunar distance and AU; ESA geostationary altitude.
export const SPACE_MILESTONES=Object.freeze([
 {id:'diameter',name:'Erddurchmesser',short:'Durchmesser',distance:12742,detail:'Mittlerer Durchmesser der Erde',icon:'earth'},
 {id:'geo',name:'Geostationäre Höhe',short:'GEO',distance:35786,detail:'Höhe über dem Äquator',icon:'circle-dot'},
 {id:'equator',name:'Erdumfang',short:'Erdumfang',distance:40075,detail:'Einmal um den Äquator',icon:'earth'},
 {id:'moon',name:'Mondentfernung',short:'Mond',distance:384400,detail:'Mittlere Entfernung der Mittelpunkte von Erde und Mond',icon:'moon'},
 {id:'sun',name:'Sonnenentfernung',short:'Sonne',distance:149597870.7,detail:'1 Astronomische Einheit (mittlere Entfernung Erde–Sonne)',icon:'sun'}
].map(Object.freeze))

export const cosmosAvailable=(tab,mode,unit,editing=false)=>tab===0&&mode==='circle'&&unit===3&&!editing
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))

// Use stage-specific, piecewise-linear radial scales so the small Earth-system
// comparisons do not vanish when the lifetime distance becomes very large.
// The diagram is deliberately schematic: the exact progress is always numeric.
export function cosmosProgress(distance,pace={},viewStage=null){
 const known=Number.isFinite(distance)&&distance>=0
 const walked=known?distance:0
 const reached=known?SPACE_MILESTONES.filter(m=>walked>=m.distance):[]
 const next=SPACE_MILESTONES.find(m=>walked<m.distance)||null
 const stage=walked<40075?0:walked<384400?1:2
 const level=Number.isInteger(viewStage)?clamp(viewStage,stage,2):stage
 const scene=[
  {label:'Erdnähe',ids:['diameter','geo','equator'],radii:[51,86,111]},
  {label:'Erde & Mond',ids:['equator','moon'],radii:[46,111]},
  {label:'Sonnensystem',ids:['moon','sun'],radii:[42,111]}
 ][level]
 const rings=scene.ids.map((id,i)=>({...SPACE_MILESTONES.find(m=>m.id===id),radius:scene.radii[i],reached:known&&walked>=SPACE_MILESTONES.find(m=>m.id===id).distance}))
 let prev={distance:0,radius:25},radius=25
 for(const ring of rings){
  if(walked<=ring.distance){radius=prev.radius+(ring.radius-prev.radius)*clamp((walked-prev.distance)/(ring.distance-prev.distance),0,1);break}
  prev=ring;radius=ring.radius
 }
 const left=next?Math.max(0,next.distance-walked):0
 const days=known&&next&&Number.isFinite(pace.daily)?remainingDays(left,pace):null
 return {known,walked,reached,next,left,days:Number.isFinite(days)?days:null,percent:known&&next?clamp(walked/next.distance*100,0,100):null,stage:level,autoStage:stage,label:scene.label,rings,radius,finished:known&&!next}
}

// Future calendar dates beyond 9999 are not representable in the app; still show a duration.
export function cosmosArrival(now,days){
 if(!Number.isFinite(days)||days<0)return null
 const d=new Date(Date.parse(now+'T00:00:00Z')+days*86400000)
 if(!Number.isFinite(+d)||d.getUTCFullYear()>9999)return null
 return d.toISOString().slice(0,10)
}

// The drawing is inline, tiny and offline-safe; all dynamic SVG values are numbers
// or constants. Labels live in HTML for mobile readability and accessibility.
export function cosmosArtwork(model){
 const {rings,radius,known,stage}=model
 const a=-.3,x=180+radius*Math.cos(a),y=125+radius*Math.sin(a)
 const stars=Array.from({length:42},(_,i)=>`<circle cx="${(i*83+21)%350+5}" cy="${(i*59+14)%242+4}" r="${i%7===0?1.25:.55}" fill="#cfe7f3" opacity="${i%3===0?.85:.4}"/>`).join('')
 const markers=rings.map((ring,i)=>{
  const angle=[-2.14,-1.02,1.95][i],rx=180+ring.radius*Math.cos(angle),ry=125+ring.radius*Math.sin(angle)
  const tx=rx+(i===1?10:-10),anchor=i===1?'start':'end',ty=ry+(i===2?11:-8)
  const col=ring.reached?'#74d8c8':'#7b9fbb'
  return `<circle cx="180" cy="125" r="${ring.radius}" fill="none" stroke="${col}" stroke-opacity="${ring.reached?.83:.44}" stroke-width="${ring.reached?1.6:1}" stroke-dasharray="${ring.reached?'none':'3 5'}"/><g transform="translate(${rx} ${ry})"><circle r="${ring.id==='sun'?8:ring.id==='moon'?6:4}" fill="${ring.id==='sun'?'#ffcd79':ring.id==='moon'?'#d2dee6':col}" stroke="#152a41" stroke-width="1.5"/>${ring.id==='moon'?'<circle cx="-1.6" cy="1.5" r="1.3" fill="#8da8b9"/><circle cx="1.4" cy="-2.4" r=".8" fill="#8da8b9"/>':''}</g><text class="space-orbit-label" x="${tx}" y="${ty}" text-anchor="${anchor}" fill="${col}" font-size="6.4" font-weight="650">${ring.short}</text>`
 }).join('')
 return `<svg class="cosmos-art" viewBox="0 0 360 250" aria-hidden="true"><defs><radialGradient id="cosmos-glow"><stop stop-color="#20465c" stop-opacity=".87"/><stop offset="1" stop-color="#172b46" stop-opacity="0"/></radialGradient><radialGradient id="cosmos-ocean" cx="29%" cy="26%"><stop stop-color="#5ed4d3"/><stop offset=".8" stop-color="#187fa1"/><stop offset="1" stop-color="#175075"/></radialGradient><clipPath id="cosmos-land"><circle r="20"/></clipPath></defs>
 <ellipse cx="180" cy="125" rx="164" ry="125" fill="url(#cosmos-glow)"/>${stars}${markers}
 <circle cx="180" cy="125" r="24" fill="none" stroke="#72ccdb" opacity=".23" stroke-width="4"/><g transform="translate(180 125)"><circle r="20" fill="url(#cosmos-ocean)"/><g clip-path="url(#cosmos-land)" fill="#85d6a5"><path d="M-23-15-9-18-5-14 3-13 6-7 0-5-3 1-9 3-11-3-16-2-22-9zM2 3 12 0 17 4 14 12 8 19 5 13 3 8zM15-18 25-13 22-4 17-5 11-11z"/><path fill="#d5eee6" opacity=".55" d="M-14-19 1-22 8-17-1-15zM-6 19 7 19 11 24-9 25z"/></g><path d="M11-17C25-4 24 13 7 19" stroke="#0a354f" opacity=".35" stroke-width="5" fill="none"/></g>
 ${known?`<path d="M${180+21*Math.cos(a)} ${125+21*Math.sin(a)}L${x} ${y}" stroke="#ffc17b" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round"/><g class="cosmos-craft" transform="translate(${x} ${y}) rotate(73)"><circle r="13" fill="#f2ab5b" opacity=".11"/><path d="M-4 7 0 15 4 7" fill="#ec9b47"/><path d="M-6 4-10 10-10 1-5-4M6 4 10 10 10 1 5-4" fill="#65d1c5"/><path d="M0-12C5-8 7-2 5 7H-5C-7-2-5-8 0-12Z" fill="#ffe4b2" stroke="#122b40" stroke-width="1"/><circle cy="-3" r="2.6" fill="#2584a0"/></g>`:''}
 ${stage===2?'<path d="M16 38c10-11 20-11 31 0" stroke="#cda771" stroke-opacity=".4" fill="none" stroke-width="2"/>':''}</svg>`
}

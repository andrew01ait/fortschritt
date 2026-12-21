import {VectorTile,Pbf} from './lib/maptools.js'
export const colors={
 light:{land:'#f4f3e8',grass:'#e4efd7',forest:'#bbdfbd',park:'#cee9c8',city:'#e6e3df',water:'#92cfe9',border:'#a2a3ae',region:'#c6c1bc',road:'#fff',ed:'#dcd7ce',high:'#fffcf3',text:'#39484b',town:'#62716e',halo:'#fffff9',country:'#818d8b'},
 dark:{land:'#162937',grass:'#1c3539',forest:'#124639',park:'#194139',city:'#303e4d',water:'#24547a',border:'#758298',region:'#465569',road:'#394959',ed:'#233646',high:'#646157',text:'#e6efec',town:'#a7c0cc',halo:'#132530',country:'#91b2b2'}
}
function path(ctx,parts,scale){
 ctx.beginPath()
 for(const pts of parts){for(let i=0;i<pts.length;i++){const p=pts[i];if(i===0)ctx.moveTo(p.x*scale,p.y*scale);else ctx.lineTo(p.x*scale,p.y*scale)}}
}
export function tile(buf,z,dark,makeCanvas=()=>document.createElement("canvas")){
 const t=new VectorTile(new Pbf(new Uint8Array(buf))),c=dark?colors.dark:colors.light
 const s=768,canvas=makeCanvas();canvas.width=canvas.height=s
 const ctx=canvas.getContext('2d',{alpha:false}),labels=[]
 ctx.lineCap=ctx.lineJoin='round';ctx.fillStyle=c.land;ctx.fillRect(0,0,s,s)
 function draw(key,styles){
  const l=t.layers[key];if(!l)return
  for(let i=0;i<l.length;i++){
   const f=l.feature(i),p=f.properties,k=p.class
   const rule=styles(k,p);if(!rule)continue
   const [color,w,dash,alpha]=rule;ctx.globalAlpha=alpha??1;path(ctx,f.loadGeometry(),s/f.extent)
   if(w){ctx.setLineDash(dash||[]);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()}
   else {ctx.fillStyle=color;ctx.fill('evenodd')}
  }
  ctx.globalAlpha=1
 }
 draw('park',(k,p)=>[c.park])
 draw('landcover',k=>k==='wood'?[c.forest]:['grass','wetland','scrub'].includes(k)?[c.grass]:null)
 draw('landuse',k=>['residential','industrial','commercial','retail','suburb'].includes(k)?[c.city]:['park','cemetery'].includes(k)?[c.park]:null)
 draw('water',()=>[c.water]);draw('waterway',(k,p)=>k==='river'?[c.water,p.name==='Danube'||p['name:de']==='Donau'?5:2.2]:null)
 draw('boundary',(k,p)=>p.maritime?null:p.admin_level==2?[c.border,2.4,[11,6,2,6]]:p.admin_level<=6?[c.region,1.3,[5,6]]:null)
 for(const edge of [true,false]){
  draw('transportation',(k,p)=>{
   const w={motorway:4.15,trunk:3.7,primary:2.45,secondary:2,tertiary:1.55,minor:1.35,service:1.1,path:0.85,track:0.85}[k]
   if(!w||z<=4)return null
   return [edge?c.ed:w>3?c.high:c.road,w+(edge?1.95:0),null,p.brunnel==='tunnel'?.55:1]
  })
 }
 const l=t.layers.place
 if(l)for(let i=0;i<l.length;i++){
  const f=l.feature(i),p=f.properties,k=p.class
  if(!['city','town','country','suburb','village','neighbourhood'].includes(k))continue
  const pnt=f.loadGeometry()[0][0],x=pnt.x/f.extent,y=pnt.y/f.extent
  if(x<0||y<0||x>=1||y>=1)continue
  let name=p['name:de']||p['name:latin']||p.name
  if(!name||name.length>27)continue
  if(k==='country'&&z>=7)continue
  if(p.name==='Győr'||p.name==='Sopron'||p.name==='Szombathely')name=p.name
  labels.push({name,x,y,k,rank:p.rank||20,cap:p.capital})
 }
 return {canvas,labels}
}

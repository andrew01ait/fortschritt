import './lib/leaflet.js'
import {fitRoute,routeSection} from './journey.js'
import {tile,colors} from './tiles.js'
import {point,dist,splitRoute,DEFAULT,EARTH,rad} from './core.js'
import {fromHome,MAX_AIR_RADIUS,useWorldCircle,worldCircleFrame} from './world-circle.js'
const L=window.L
const bounded=(x,a,b)=>x>=a&&x<=b
const local=(z,x,y)=>z===7&&bounded(x,68,71)&&bounded(y,43,45)||z===11&&bounded(x,1116,1118)&&bounded(y,709,711)||z===4&&bounded(x,7,9)&&bounded(y,4,6)
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
export function makeMap(host,act){
 const map=L.map(host,{attributionControl:false,zoomControl:false,zoomSnap:0,zoomDelta:.75,wheelPxPerZoomLevel:100,zoomAnimation:false,fadeAnimation:false,minZoom:1.25,maxZoom:18,worldCopyJump:true,preferCanvas:true})
 const cv=document.createElement('canvas');cv.className='base';host.append(cv)
 const ctx=cv.getContext('2d'),cache=new Map(),pending=new Set(),failed=new Set()
 let state,raf=0,world,places=[],night=false,activeHandles=[],moving=false,locLabels={}
 fetch('/data/labels.json').then(r=>r.json()).then(l=>{locLabels=l;schedule()}).catch(()=>{})
 const marker=(id)=>document.querySelector('#'+id)
 const pos=(el,[x,y])=>{el.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-50%)'}
 const schedule=()=>{if(!raf)raf=requestAnimationFrame(draw)}
 const origin=()=>map.project(map.getCenter()).subtract(map.getSize().divideBy(2))
 function projection([y,x],z=map.getZoom()){
  const w=256*2**z
  return [(x+180)*w/360,(1-Math.asinh(Math.tan(clamp(y,-85.05,85.05)*rad))/Math.PI)*w/2]
 }
 Promise.all(['/data/world.json','/data/cities.json'].map(url=>fetch(url).then(r=>r.json()))).then(([w,ps])=>{world=w;places=ps;schedule()}).catch(()=>{})
 async function request(z,x,y,key){
  const isLocal=local(z,x,y),isNight=night
  if(!isLocal&&(!state.online||!navigator.onLine)||pending.has(key)||failed.has(key))return
  pending.add(key)
  try{
   let data
   if(isLocal){
    const name=[z,x,y].join('_')
    const canvas=new Image();canvas.decoding='async';canvas.src='/data/'+name+(isNight?'n':'d')+'.webp'
    await canvas.decode()
    data={canvas,get labels(){return (locLabels[name]||[]).map(([x,y,name,k,rank,cap])=>({x:x/4096,y:y/4096,name,k,rank,cap}))}}
   }else{
    if(moving)return
    const url='https://tiles.openfreemap.org/planet/latest/'+z+'/'+x+'/'+y+'.pbf'
    const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)})
    if(!r.ok)throw Error()
    data=tile(await r.arrayBuffer(),z,isNight)
   }
   if(cache.size>35)cache.delete(cache.keys().next().value)
   cache.set(key,data);schedule()
  }catch{failed.add(key);setTimeout(()=>{failed.delete(key)},40000)}finally{pending.delete(key)}
 }
 window.addEventListener('online',()=>{failed.clear();schedule()})
 let atlasLand=null,atlasHome=''
 function drawWorld(w,h,c){
  const {home,km,show,goal,accent}=state,distance=km[3]
  const mobile=matchMedia('(max-width:760px)').matches
  const f=worldCircleFrame(w,h,state.offset,mobile,distance,state.cosmosSwitch?(mobile?10:48):0)
  const homeEl=marker('homePin'),goalEl=marker('flagPin'),kmEl=marker('kmPin')
  for(const el of [homeEl,goalEl,kmEl])el.hidden=true
  marker('approx').hidden=true
  ctx.fillStyle=c.water;ctx.fillRect(0,0,w,h)
  if(!f)return
  const {x,y,radius,scale,left,right,top,bottom}=f
  const project=([dx,dy])=>[x+dx*scale,y+dy*scale]
  const disk=(r)=>{ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI)}
  const key=home.join(',')
  if(world&&(key!==atlasHome||!atlasLand)){
   atlasHome=key;atlasLand=world.map(poly=>poly.map(([lon,lat])=>fromHome(home,[lat,lon])))
  }
  ctx.save()
  disk(MAX_AIR_RADIUS*scale);ctx.clip()
  ctx.strokeStyle=c.border;ctx.fillStyle=c.land;ctx.lineWidth=.65
  for(const poly of atlasLand||[]){
   // Don't fill across the projection singularity at the antipode.
   if(poly.some((p,i)=>i&&Math.hypot(p[0]-poly[i-1][0],p[1]-poly[i-1][1])>MAX_AIR_RADIUS/2))continue
   ctx.beginPath()
   poly.forEach((p,i)=>{const [u,v]=project(p);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v)})
   ctx.closePath();ctx.fill();ctx.stroke()
  }
  ctx.restore()
  disk(radius);ctx.fillStyle=accent+'1c';ctx.fill()
  if(show)for(const i of [2,1,0]){
   const r=km[i]*scale
   if(r<17||r>=radius-4)continue
   disk(r);ctx.setLineDash([4,4]);ctx.strokeStyle=state.colors[i];ctx.lineWidth=1.5;ctx.stroke()
  }
  ctx.setLineDash([])
  disk(radius);ctx.strokeStyle='#ffffffed';ctx.lineWidth=5;ctx.stroke()
  ctx.strokeStyle=accent;ctx.lineWidth=2.8;ctx.stroke()
  homeEl.hidden=false;pos(homeEl,[x,y])
  if(goal){
   const [gx,gy]=project(fromHome(home,goal))
   if(Math.hypot(gx-x,gy-y)>27&&gx>left+17&&gx<right-17&&gy>top+12&&gy<bottom-12){
    goalEl.classList.toggle('flip',gx>w-158);goalEl.hidden=false;pos(goalEl,[gx,gy])
   }
  }
 }
 function draw(){
  raf=0;if(!map._loaded||!state)return
  const z=map.getZoom(),o=origin(),{x:w,y:h}=map.getSize(),dpr=Math.min(2,window.devicePixelRatio||1)
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){
   cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cv.style.width=w+'px';cv.style.height=h+'px'
  }
  ctx.setTransform(dpr,0,0,dpr,0,0)
  const c=colors[night?'dark':'light'],worldsize=256*2**z
  if(state.worldCircle){drawWorld(w,h,c);return}
  const project=a=>{let [x,y]=projection(a,z);x-=o.x;y-=o.y;x+=worldsize*Math.round((w/2-x)/worldsize);return [x,y]}
  const tz=z<3.05?Math.max(1,Math.floor(z)-1):z<6.45?4:z<9.5?7:z<10.85?Math.floor(z)-1:z<13.45?11:Math.min(14,Math.floor(z)-1)
  const size=256*2**(z-tz),tiles=[],count=2**tz,labels=[],absent=[]
  for(let i=Math.floor(o.x/size);i<Math.ceil((o.x+w)/size);i++)for(let j=Math.max(0,Math.floor(o.y/size));j<Math.min(count,Math.ceil((o.y+h)/size));j++){
   const x=(i%count+count)%count,key=[tz,x,j,night].join('_'),dx=i*size-o.x,dy=j*size-o.y
   const data=cache.get(key)
   if(data)tiles.push({data,dx,dy})
   else{absent.push([dx,dy]);request(tz,x,j,key)}
  }
  ctx.fillStyle=absent.length&&world?c.water:c.land;ctx.fillRect(0,0,w,h)
  if(absent.length&&world){
   ctx.fillStyle=c.land;ctx.strokeStyle=c.border;ctx.lineWidth=1.1
   for(const poly of world){
    ctx.beginPath();let start=true
    for(const [x,y] of poly){let [u,v]=projection([y,x],z);u-=o.x;v-=o.y;if(start)ctx.moveTo(u,v);else ctx.lineTo(u,v);start=false}
    ctx.closePath();ctx.fill();ctx.stroke()
   }
   for(const [name,y,x,_,pop,cap] of places){
    if(!cap&&pop<(z>7?80000:1100000))continue
    let [u,v]=project([y,x]);if(u<0||v<0||u>w||v>h||!absent.some(([a,b])=>a<=u&&b<=v&&a+size>u&&b+size>v))continue
    labels.push({name,x:u,y:v,k:'city',rank:cap?5:12})
   }
  }
  for(const {data,dx,dy} of tiles){
   const l=Math.round(dx*dpr)/dpr,t=Math.round(dy*dpr)/dpr
   ctx.drawImage(data.canvas,l,t,Math.round((dx+size)*dpr)/dpr-l+.35,Math.round((dy+size)*dpr)/dpr-t+.35)
   for(const a of data.labels)labels.push({...a,x:dx+size*a.x,y:dy+size*a.y})
  }
  const {home,km,unit,show,route,goal,accent,mode,goalName}=state
  const [hx,hy]=project(home),used=[]
  const vis=(el,b)=>el.hidden=!b
  const dot=(x,y,r,color,border=2)=>{ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();if(border){ctx.lineWidth=border;ctx.strokeStyle='#fff';ctx.stroke()}}
  const line=(points,col,width,dash=[])=>{
   ctx.beginPath();ctx.lineJoin=ctx.lineCap='round'
   let prev;points.forEach(([x,y],i)=>{if(!i||Math.abs(x-prev)>worldsize/2)ctx.moveTo(x,y);else ctx.lineTo(x,y);prev=x})
   ctx.setLineDash(dash);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([])
  }
  const reserve=(x,y,ww,hh)=>used.push([x-ww/2,y-hh/2,x+ww/2,y+hh/2])
  const circles=mode==='circle'
  const homeEl=marker('homePin'),goalEl=marker('flagPin'),kmEl=marker('kmPin')
  for(const el of [homeEl,goalEl,kmEl])vis(el,false)
  if(circles||mode==='home'){
   if(circles){
    for(const i of unit===3?[3,2,1,0]:[2,1,0]){
     if((!show&&unit!==i)||!km[i])continue
     const k=km[i],sel=i===unit,color=sel?accent:state.colors[i]
     if(k>=Math.PI*EARTH)continue
     const px=k/40030.23*worldsize/Math.cos(home[0]*rad)
     if(px<4||px>Math.max(w,h)*6)continue
     const ring=Array.from({length:361},(_,a)=>project(point(home,k,a)))
     const wrap=ring.some(([x],n)=>n&&Math.abs(x-ring[n-1][0])>worldsize/2)
     line(ring,night?'rgba(0,0,0,.2)':'rgba(255,255,255,.82)',sel?5.8:3.8)
     if(!wrap&&k<Math.PI*EARTH/2){ctx.fillStyle=color+(sel?'20':'06');ctx.fill()}
     line(ring,color,sel?3.5:2.1,sel?[]:[7,5])
     if(sel&&px>58){
      const [x,y]=project(point(home,k,56));reserve(x,y,20,20)
      line([[hx,hy],[x,y]],'#ffffffdd',3.3,[6,6]);line([[hx,hy],[x,y]],color,2.2,[6,6])
      dot(x,y,5.7,color,2.6)
      const xx=hx+(x-hx)*.64,yy=hy+(y-hy)*.64
      if(px>98){vis(kmEl,true);pos(kmEl,[xx,yy]);reserve(xx,yy,92,37)}
     }
    }
    if(goal){
     const [x,y]=project(goal)
     if(Math.hypot(hx-x,hy-y)>45){goalEl.classList.toggle('flip',x>w-158);vis(goalEl,true);pos(goalEl,[x,y]);reserve(x+32,y,117,43)}
    }
   }
   pos(homeEl,[hx,hy]);vis(homeEl,true);reserve(hx,hy+9,122,82)
  }else if(route.length){
   const {done,rest}=splitRoute(route,state.preview?0:km[unit])
   const ps=done.map(project),rs=rest.map(project)
   const active=state.fragment||state.sections[state.selected]
   line(ps,'white',8);line(ps,active?'#79919c':accent,5)
   for(const section of active?[active]:state.sections){
    const points=section.points.map(project)
    if(!points.length)continue
    line(points,section.ink,active?8:5)
    if(active)for(const p of [points[0],points.at(-1)])dot(...p,6,section.ink)
   }
   line(rs,'#fff',6);line(rs,'#384354',3.5,[7,7])
   if(!state.preview){
    for(const p of route)dot(...project(p),5,'#182729')
    const [gx,gy]=project(goal||route.at(-1)),[sx,sy]=project(route[0])
    pos(homeEl,[sx,sy]);vis(homeEl,Math.hypot(gx-sx,gy-sy)>40)
    goalEl.classList.toggle('flip',gx>w-158);pos(goalEl,[gx,gy]);vis(goalEl,true)
    if(ps.length){dot(...ps.at(-1),7,accent,3);pos(kmEl,[ps.at(-1)[0],ps.at(-1)[1]-36]);vis(kmEl,true)}
   }
  }
  if(tz===7){
   for(const [name,y,x] of [['ÖSTERREICH',47.59,14.05],['SLOWAKEI',48.71,19.1],['UNGARN',47.08,18.55],['TSCHECHIEN',49.53,15.78],['SLOWENIEN',46.11,14.9]]){const [cx,cy]=project([y,x]);labels.push({name,x:cx,y:cy,k:'country',rank:1})}
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
  const seen=new Set()
  labels.sort((a,b)=>a.rank-b.rank)
  for(const {x,y,name,k,rank,cap} of labels){
   if(x<0||x>w||y<0||y>h||seen.has(name))continue
   const country=k==='country',major=k==='city'&&rank<=10,mid=k==='city'||k==='suburb'
   if(country&&tz<=4&&rank>3||tz<4&&!country&&rank>4||tz===4&&z<5&&rank>9)continue
   const f=country?13:major?(rank<6?18:16):mid?14:12
   const label=country?name.toUpperCase().split('').join(' '):name
   ctx.font=(major||country?'700 ':mid?'600 ':'500 ')+f+'px "Manrope", sans-serif'
   const ww=ctx.measureText(label).width+14,yy=y+(country?0:f/2+6),hh=f+11
   if(used.some(([l,t,r,b])=>x+ww/2>l&&x-ww/2<r&&yy+hh/2>t&&yy-hh/2<b))continue
   reserve(x,yy,ww,hh);seen.add(name)
   if(!country&&k!=='suburb'&&k!=='neighbourhood')dot(x,y,major?3.3:mid?2.45:1.8,major?c.text:c.town,night?0:1.35)
   ctx.strokeStyle=c.halo;ctx.lineWidth=country?1.8:3.1;ctx.globalAlpha=country?.74:.93;ctx.strokeText(label,x,yy);ctx.fillStyle=country?c.country:major||mid?c.text:c.town;ctx.fillText(label,x,yy);ctx.globalAlpha=1
  }
  marker('approx').hidden=!absent.length||!!tiles.length&&navigator.onLine&&state.online
  const per=40030.23*Math.cos(map.getCenter().lat*rad)/worldsize,v=per*82,n=10**Math.floor(Math.log10(v)),legend=n*(v/n>5?5:v/n>2?2:1)
  const bar=marker('scale');bar.style.width=legend/per+'px';bar.textContent=legend>=1?Math.round(legend)+' km':Math.round(legend*1000)+' m'
 }
 function center(home,z,extra=[0,0]){
  const sz=map.getSize(),mobile=window.matchMedia('(max-width: 760px)').matches
  let shift=mobile?[0,-state.offset/2+16]:[state.offset/2-10,0]
  return map.unproject(map.project(home,z).subtract([shift[0]-extra[0],shift[1]-extra[1]]),z)
 }
 function fit(animated=false,whole=false,section=null){
  if(!state)return
  if(!section){state.fragment=null;state.selected=-1;marker('sectionFocus').hidden=true}
  const {home,unit,km,mode,route}=state,sz=map.getSize(),mobile=window.matchMedia('(max-width: 760px)').matches
  const minSide=Math.min(sz.x-(mobile?0:state.offset),sz.y-(mobile?state.offset:0)),radius=Math.max(45,Math.min(minSide*.365,mobile?Math.max(45,(sz.y-state.offset-88)*.5):Infinity))
  let target=home,z
  if(mode==='route'&&route.length>1){
   const points=section||fitRoute(route,km[unit],unit,whole||state.preview)
   const box=L.latLngBounds(points.length?points:[route[0]])
   const edge=mobile?Math.min(126,Math.max(52,sz.y-state.offset-90)):165
   z=clamp(map.getBoundsZoom(box,false,[mobile?116:state.offset+160,mobile?state.offset+edge:edge]),1.25,17)
   target=map.unproject(map.project(box.getSouthWest(),z).add(map.project(box.getNorthEast(),z)).divideBy(2),z)
  }else{
   const r=mode==='home'?.7:km[unit]||4
   z=clamp(Math.log2(40030.23*Math.cos(home[0]*rad)*radius/(256*r)),1.25,17)
   if(r>600)z=Math.max(1.25,z-Math.min(.8,r/6400))
  }
  const to=center(target,z)
  map.stop()
  if(animated&&map._loaded&&!matchMedia('(prefers-reduced-motion: reduce)').matches)map.flyTo(to,z,{duration:.56})
  else map.setView(to,z,{animate:false})
  schedule()
 }
 function handles(){
  activeHandles.forEach(m=>m.remove());activeHandles=[]
  if(!state.preview&&state.mode!=='home')return
  const points=state.mode==='home'?[state.home]:state.route
  points.forEach(([lat,lng],i)=>{
   const m=L.marker([lat,lng],{draggable:true,icon:L.divIcon({className:state.mode==='home'?'dragHome':'handle',html:state.mode==='home'?'':String(i+1),iconSize:[32,32]}),bubblingMouseEvents:false,title:state.preview?'Wegpunkt '+(i+1)+' · Tippen zum Entfernen, ziehen zum Verschieben':'Zuhause verschieben'}).addTo(map)
   if(state.preview)m.on('click',e=>{L.DomEvent.stopPropagation(e);act([lat,lng],i,'select')})
   m.on('dragend',()=>{const p=m.getLatLng().wrap();act([p.lat,p.lng],i)})
   activeHandles.push(m)
  })
 }
 map.on('click',e=>{const p=e.latlng.wrap();act([p.lat,p.lng])})
 map.on('movestart',()=>{moving=true});map.on('moveend',()=>{moving=false;schedule()});map.on('move resize zoom',schedule);document.fonts.ready.then(schedule)
 return {
  update(s,reset=false,animate=false){
   s.worldCircle=useWorldCircle(s.mode,s.unit,s.km[s.unit])
   if(!state||s.worldCircle!==state.worldCircle){
    const method=s.worldCircle?'disable':'enable'
    for(const k of ['dragging','scrollWheelZoom','doubleClickZoom','touchZoom','keyboard','boxZoom'])map[k]?.[method]()
    host.parentElement.classList.toggle('world-circle',s.worldCircle)
   }
   s.selected=!reset&&!s.preview&&s.mode==='route'?state?.selected??-1:-1
   state=s;night=s.night
   s.sections=s.parts.map(({from,to,ink})=>({points:routeSection(s.route,from,to),ink}))
   marker('sectionFocus').hidden=!s.sections[s.selected]
   handles();schedule();if(reset)fit(animate)
  },
  section(i,part){
   state.fragment=part?{points:routeSection(state.route,part.from,part.to),ink:part.ink}:null
   const section=state.fragment||state.sections[i]
   if(!section?.points.length)return
   state.selected=part?-1:i;marker('sectionFocus').hidden=false
   fit(false,false,section.points)
  },
  resize(){map.invalidateSize({animate:false});fit()},
  focus(p,z=14){if(state.worldCircle)return;map.setView(center(p,z),z,{animate:false})},fit,zoom:v=>map.setZoom(clamp(map.getZoom()+v,1.25,18)),
  center:()=>map.getCenter(),getz:()=>map.getZoom()
 }
}

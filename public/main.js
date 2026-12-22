import {icons} from './lib/icons.js'
import {qr} from './lib/maptools.js'
import {DEFAULT,EARTH,shift,range,sum,demo,streak,records,km,byDay,valid,parseSteps,pad,today,week,dist,splitRoute} from './core.js'
import {cityList,targets,skyline} from './places.js'
import {api,random,openBox,exchange,seal} from './network.js'
import {earthPeriods,earthPercent,shareOfEarth,EQUATOR_KM} from './earth.js'
import {postcard} from './postcards.js'
import {routeProgress,routeStart,routeTimeline,legShare,prepareDraft,removeStop,restoreStop,raceGap,contributions} from './journey.js'
import {readHistory,previewHistory,importedDays,minuteProfile,timeAtDistance,stepsInRange,importedThisWeek,needsWeekImport} from './history.js'
import {walkingPace,remainingDays,arrivalDates,activityStats,trendWindow,recordPodiums,recordedYears,fullYearAverage} from './insights.js'
import {makeMap} from './map.js'
import {repeatLabel,raceReport,lateRoundOpen} from './rounds.js'
import {challengeLists,matchingRaces,needsRoundCheck,personalGoal,isPersonalPeriod,isPersonalGoal,MAX_PERSONAL_GOAL,personalPace,personalForecast,challengePeriodLabel} from './challenge-cards.js'
import {connectChannel,connectIntent} from './connect.js'
import {APP_SHARE_URL,shareApp} from './share-app.js'
import {SPACE_MILESTONES,cosmosAvailable,cosmosProgress,cosmosArrival,cosmosArtwork} from './cosmos.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s??'').replace(/[<>"'&]/g,x=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[x]))
const I=(k,s=20)=>`<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]||icons.info}</svg>`
const btn=(a,ic,l,cl='')=>`<button type="button" class="${cl}" data-a="${a}">${ic?I(ic):''}${l}</button>`
const ico=(a,ic,l,cl='ico',attrs='')=>`<button type="button" data-a="${a}" class="${cl}" title="${l}" aria-label="${l}" ${attrs}>${I(ic,21)}</button>`
const line=(a,ic,l,sub='')=>btn(a,ic,`<span>${l}${sub?`<small>${sub}</small>`:''}</span>${I('chevron-right',17)}`,'line')
const seg=(key,values,selected)=>`<div class="seg">${values.map(([id,text])=>`<button type="button" data-a="${key}:${id}" class="${selected==id?'on':''}" aria-pressed="${selected==id}">${text}</button>`).join('')}</div>`
const units=['Tag','Monat','Jahr'],names=['Karte','Ziele','Challenge','Statistik'],ics=['map','flag','trophy','chart-no-axes-column']
const periodsList=[...units,'Gesamt']
const datefmt=(d,u=0,short=false)=>new Intl.DateTimeFormat('de-AT',{timeZone:'UTC',...u===2?{year:'numeric'}:u===1?{month:'long',year:'numeric'}:short?{day:'2-digit',month:'2-digit',year:'numeric'}:{day:'numeric',month:'long',year:'numeric'}}).format(new Date(d))
const short=d=>datefmt(d,0,true),when=ms=>new Date(ms).toLocaleString('de-AT',{dateStyle:'short',timeStyle:'short'})
const int=n=>Math.round(n).toLocaleString('de-DE'),num=(n,k=1)=>n.toLocaleString('de-DE',{minimumFractionDigits:k,maximumFractionDigits:k})
const len=k=>k<1&&k>0?int(k*1000)+' m':num(k)+' km'
const remaining=k=>k<=0?'Ziel erreicht':k<1?'Noch '+Math.ceil(k*1000)+' m':'Noch '+num(k)+' km'
const progress=(d,g,tag='div')=>{
 const pct=g>0?Math.min(100,d/g*100):100
 return `<${tag} class="track" role="progressbar" aria-label="Fortschritt" aria-valuenow="${Math.min(pct===100?100:99,Math.round(pct))}" aria-valuemin="0" aria-valuemax="100"><b style="width:${pct}%"></b></${tag}>`
}
const read=(k,v)=>{try{return JSON.parse(localStorage.getItem('fort.'+k))??v}catch{return v}}
const write=(k,v)=>localStorage.setItem('fort.'+k,JSON.stringify(v))
let data=read('data',{days:{},prefs:{},races:{}})
const opts={home:DEFAULT,homeName:'Wien',theme:'city',light:'auto',online:true,show:true,auto:true,routes:[],routeId:0,deviceName:/Android|iPhone/i.test(navigator.userAgent)?'Smartphone':'Computer',extra:[],pin:{},...read('options',{})}
let now=today(),date=now,u=1,tab=0,mode='circle',draft=null,homeDraft=null,expanded=false,mini=false,statsUnit=0,statsYear='all',statsDir=1,viewList='next'
let highlighted=null,selectedStop=null,globe,road,removed=[],pace,spaceView=false,lastCosmosStage=null,cosmosZoom=null
const canCosmos=()=>cosmosAvailable(tab,mode,u,!!(draft||homeDraft))
const inCosmos=()=>canCosmos()&&spaceView
const cosmos=()=>cosmosProgress(globe.total.distance,pace,cosmosZoom)
if(opts.travelMode==='route'&&opts.routes.length)mode='route'
let dev=read('device',null),deviceList=[],pending=null,activity={},night=false,plan,installEvent=null,goalList=[],rows,steps,distances,demoMode,focus,earned,activeGoal
let syncJob,refreshJob,toastTimer,cityData=[],codeURL='',viewRace='',lastSync=read('lastSync',0)
const pref=(k,v)=>data.prefs[k]?.[0]??v,stride=()=>pref('stride',74),goal=()=>pref('goal',8000)
const prefset=(k,v)=>data.prefs[k]=[v,Date.now()]
const settings=()=>write('options',opts)
const save=()=>{write('data',data);settings()}
const hasData=()=>Object.keys(byDay(data.days)).length>0
const mob=()=>matchMedia('(max-width:760px)').matches
const palette={city:['#167fa7','#fb541f','#805cc6'],danube:['#cf6421','#077ca6','#925dc4'],park:['#3273c4','#008763','#b1538b']}
const accent=()=>u===3?'#087e90':palette[opts.theme][u]
const journey=()=>opts.routes.find(r=>r.id===opts.routeId)||opts.routes[0]
function theme(){
 const h=Number(new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',hour:'numeric',hourCycle:'h23'}).format(new Date()))
 night=opts.light==='dark'||opts.light==='auto'&&(h<7||h>=19)
 document.documentElement.dataset.mode=night?'dark':'light'
 document.documentElement.dataset.theme=opts.theme
 document.documentElement.style.setProperty('--ac',accent())
 document.querySelectorAll('meta[name=theme-color]').forEach(m=>m.content=night?'#122136':'#ffffff')
}
function calculate(){
 now=today()
 demoMode=!hasData()&&!opts.blank
 rows=demoMode?demo(now):byDay(data.days)
 globe=earthPeriods(rows,stride(),date,now)
 const route=mode==='route'?journey():null
 const timeline=route&&routeTimeline(rows,route.startDate,date,u,now)
 steps=timeline?.totals??[...units.map((_,i)=>sum(rows,...range(date,i))),globe.total]
 distances=steps.map(s=>km(s.steps,stride()))
 goalList=targets(opts.home,opts.extra)
 pace=walkingPace(timeline?.eligible??rows,stride(),date,u,now)
 if(mode==='circle'){
  const [a,b]=u===3?[globe.total.start,now]:range(date,u)
  const arrivals=arrivalDates(rows,stride(),a,b>now?now:b,goalList)
  goalList.forEach((g,i)=>g.reached=arrivals[i])
  if(highlighted)highlighted=goalList.find(g=>g.name===highlighted.name&&g.d===highlighted.d)||null
 }
 const places=goalList.filter(a=>u>0||a.d<=30)
 const auto=places.find(a=>a.d>distances[u])||goalList.find(a=>a.d>distances[u])
 const pin=opts.pin[u]
 activeGoal=goalList.find(a=>a.name===pin&&a.d>distances[u])||auto
 earned=goalList.filter(a=>a.d<=distances[u])
 // In Goals the selected period highlights a contribution. It must not
 // move the next waypoint back to the beginning of a long route.
 focus=distances[route&&tab===1?3:u]
 road=route?routeProgress(route,focus,goalList,opts.home,opts.homeName):null
 if(road){
  road.startDate=timeline.startDate
  road.beforeStart=tab===1?timeline.startDate>now:timeline.beforeStart
  const whole=[timeline.startDate||'2000-01-01',now]
  road.report=contributions(timeline.eligible,stride(),tab===1?whole:timeline.period,u,road.stops,timeline.period)
  for(const s of road.stops)s.reached=road.report.reached[s.i]
  road.stage=road.next||road.stops.at(-1)
  road.prior=road.stops[road.stage.i-2]
  road.selection=legShare(road.report.parts[0]?.from||0,road.report.parts.at(-1)?.to||0,0,road.total)
  road.stageSelection=legShare(road.report.parts[0]?.from||0,road.report.parts.at(-1)?.to||0,road.prior?.d||0,road.stage.d)
  road.previousSteps=tab===1&&u===0?sum(timeline.eligible,whole[0],shift(date,-1)).steps:0
 }
 theme()
}
$('#root').innerHTML=`<header><button class="brand" data-a="tab:0" aria-label="fort.schritt – Karte"><img src="/icon.svg" width="42" height="42" alt=""><svg viewBox="0 0 2052 498" aria-hidden="true"><use href="/wordmark.svg#wordmark"></use></svg></button>
<nav id="tabs" aria-label="Hauptnavigation">${names.map((n,i)=>btn('tab:'+i,ics[i],`<span>${n}</span>`)).join('')}</nav>
<div class="account"><button id="source" data-a="source" aria-label="Datenquelle und Import"></button>${ico('share-app','share-2','App teilen')}${ico('settings','settings','Einstellungen')}</div></header>
<div id="space"><div id="map" aria-label="Interaktive Karte der zurückgelegten Distanz"></div><section id="cosmos" aria-label="Weltraumvergleich" hidden></section>
<div class="over">
<div id="pins"><button id="homePin" data-a="home" hidden></button><button id="flagPin" data-a="goal" hidden></button><div id="kmPin" hidden></div></div>
<div id="switch"></div><div id="cosmosTools" hidden></div>
<div id="tools">${ico('layers','layers','Kartendarstellung','mapbtn')}<div class="zooms">${ico('plus','plus','Vergrößern','mapbtn')}${ico('minus','minus','Verkleinern','mapbtn')}</div>${ico('fit','locate-fixed','Karte zentrieren','mapbtn')}${ico('fitAll','expand','Ganze Strecke zeigen','mapbtn','hidden')}</div>
<button id="sectionFocus" data-a="fit" title="Zum Zeitraum zurückkehren" hidden></button><div id="legend"></div>
<div class="attribution"><span id="scale"></span><button data-a="credits"><span id="approx" hidden>Übersicht · </span><span class="standard-credit">OpenFreeMap · © OpenStreetMap</span><span class="world-credit">Weltübersicht · Natural Earth</span></button></div>
</div>
<aside id="panel" aria-label="Übersicht"><button id="grip" data-a="grip" aria-label="Ansicht vergrößern oder verkleinern"><i></i></button><div id="body"></div></aside></div>
<aside id="weekPrompt" hidden role="status"></aside>
<aside id="pwaUpdate" hidden aria-label="App-Update"><span role="status">Neue Version verfügbar</span>${btn('applyPwaUpdate','refresh-cw','Neu laden','primary')}</aside>
<dialog id="modal"><div id="dialogBody"></div></dialog><div id="toast" role="status" hidden></div><input hidden type="file" id="pick" accept=".json,.csv,.txt,application/json,text/csv">`
const map=makeMap($('#map'),(p,i,action)=>{
 if(draft&&action==='select'){pointOptions(i);return}
 if(Math.abs(p[0])>85)return
 if(homeDraft){homeDraft.p=p;homeDraft.name='Zuhause';render(false);return}
 if(draft){
  if(i==null)return addPoint(p)
  removed=[];draft.points[i]=p;draft.names[i]='';render(false)
 }
})
const modal=$('#modal')
const close=()=>{modal.close();viewRace=''}
function show(title,html,small=false){
 $('#dialogBody').innerHTML=`<div class="dialogHead"><h2>${title}</h2>${ico('close','x','Schließen')}</div><div class="content">${html}<p id="error" role="alert" hidden></p></div>`
 modal.classList.toggle('small',small)
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function toast(text,ms=3500){
 clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,ms)
}
const error=e=>{if(modal.open&&$('#error')){$('#error').textContent=e.message;$('#error').hidden=false;$('#error').scrollIntoView({block:'nearest'})}else toast(e.message,5300)}
function summary(){
 const selected=steps[u],label=road?.beforeStart?'0,0':selected.count?num(focus,focus>0&&focus<.1?3:1):'–'
 return `<div class="summary"><div><div class="big">${label}<span> km</span></div><div class="stepcount">${I('footprints',19)} ${road?.beforeStart?'Start am '+short(road.startDate):selected.count?int(selected.steps)+' Schritte':'Keine Tageswerte'}</div></div>${skyline(night)}</div>`
}
const periodLabel=()=>u===3?'Gesamt':datefmt(date,u)
const contributionTitle=()=>u===3?'Gesamt':u===0?(date===now?'Heute':short(date)):periodLabel()
function period(){
 if(u===3){
  const from=road?.startDate||globe.total.first
  const label=road?.beforeStart?'Start am '+short(from):from?short(from)+' – '+short(now):'Alle erfassten Tage'
  return `<div class="dates all-dates">${I('calendar-range',17)}${label}</div>`
 }
 return `<div class="dates">${ico('back','chevron-left','Zurück','navbtn',date<='2000-01-01'?'disabled':'')}<button class="calendar" data-a="date">${I('calendar-days',17)}${datefmt(date,u)}</button>${ico('next','chevron-right','Weiter','navbtn',range(date,u)[1]>=now?'disabled':'')}</div>`
}
function periods(){return seg('unit',periodsList.map((t,i)=>[i,t]),u)+period()}
function chart(){
 const days=[],labels=[],ids=[],chosen=[]
 let start=range(date,u)[0]
 if(u===0)start=week(date)[0]
 const n=u===0?7:u===1?Number(range(date,1)[1].slice(-2)):12
 for(let i=0;i<n;i++){
  const d=shift(start,i,u===2?1:0),s=sum(rows,...range(d,u===2?1:0))
  days.push(s.count?s.steps:null);ids.push(d);chosen.push(u===0?d===date:u===1?d===now:d.slice(0,7)===now.slice(0,7))
  labels.push(u===2?'JFMAMJJASOND'[i]:u===0?['Mo','Di','Mi','Do','Fr','Sa','So'][i]:[0,4,9,14,19,24,n-1].includes(i)?i+1:'')
 }
 const max=Math.max(...days.filter(Boolean),1)
 return `<div class="chart">${days.map((v,i)=>`<button type="button" data-a="bar:${ids[i]}" ${ids[i]>now?'disabled':''} title="${short(ids[i])} · ${v==null?'Keine Daten':int(v)+' Schritte'}" aria-label="${short(ids[i])} · ${v==null?'Keine Daten':int(v)+' Schritte'}" class="${chosen[i]?'active':''}"><span><i style="height:${v==null?9:Math.max(4,v/max*100)}%" class="${v==null?'empty':''}"></i></span><b>${labels[i]}</b></button>`).join('')}</div>`
}
function earthTeaser(){
 if(u===3)return `<button data-a="earth" class="earth-strip">${I('earth',19)} <span>Erdumfang gesamt <b>${esc(earthPercent(globe.total.distance))}</b></span>${I('chevron-right',16)}</button>`
 const selected=globe[['day','month','year'][u]]
 return `<button data-a="earth" class="earth-strip" title="Anteil am Erdumfang">${I('earth',19)}<span>Gesamt <b>${esc(earthPercent(globe.total.distance))}</b></span><i></i><span>${units[u]} <b>${esc(earthPercent(selected.distance))}</b></span>${I('chevron-right',16)}</button>`
}
function earthBadge(total){
 const pct=shareOfEarth(total.distance||0)
 const arc=pct>0&&pct%100===0?100:pct%100
 return `<div class="planet"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${arc} 100" stroke-linecap="${arc?'round':'butt'}"/></svg>${I('earth',47)}</div>
 <span><small>${demoMode?'Beispieldaten · ':''}Erdumfang gesamt</small><strong>${esc(earthPercent(total.distance))}</strong><small>${total.count?len(total.distance)+' · '+int(total.count)+' '+(total.count===1?'Tag':'Tage'):'Keine Tageswerte'}</small></span>`
}
function earthDetail(anchor=date){
 const g=earthPeriods(rows,stride(),anchor,now)
 const titles={day:'Tag',week:'Woche',month:'Monat',year:'Jahr'}
 const info={day:short(anchor),week:short(g.week.start)+' – '+short(g.week.end),month:datefmt(anchor,1),year:datefmt(anchor,2)}
 show('Einmal um die Erde',`<div class="earth-hero">${earthBadge(g.total)}</div>
 <p class="note">${demoMode?'Vorschau mit Beispieldaten. ':''}100 % entsprechen ${int(EQUATOR_KM)} km am Äquator. Gesamt zählt alle erfassten Tage${g.total.first?' seit '+short(g.total.first):''}.</p>
 <div class="earth-dates"><label for="earthDate">Bezugstag</label><div class="earth-picker">${I('calendar-days',17)}${short(anchor)}<input id="earthDate" lang="de-AT" type="date" min="2000-01-01" max="${now}" value="${anchor}"></div></div>
 <div class="earth-rows">${Object.keys(titles).map(key=>`<div><div><b>${titles[key]}</b><small>${info[key]}</small></div><div><b>${esc(earthPercent(g[key].distance))}</b><small>${g[key].count?len(g[key].distance):'Keine Daten'}</small></div></div>`).join('')}</div>
 <p class="note">Die Woche läuft von Montag bis Sonntag. Die Strecke ergibt sich aus deinen Schritten und deiner Schrittlänge von ${stride()} cm.</p>`)
}
function durationLabel(g){
 const n=remainingDays(g.d-focus,pace)
 if(n===null)return 'Noch keine Prognose'
 if(!n)return 'Ziel erreicht'
 if(n>730)return 'ca. '+num(n/365.25)+' Jahre'
 return 'ca. '+int(n)+(n===1?' Tag':' Tage')
}
function paceLabel(){
 return pace.daily==null?'Noch kein Tagesdurchschnitt':'Ø '+len(pace.daily)+' pro Tag'
}
function paceInfo(){
 const name=['die letzten 30 Kalendertage','den gewählten Monat','das gewählte Jahr','alle erfassten Jahre'][u]
 return `<p>Der Schnitt für ${name} beruht auf ${int(pace.count)} ${pace.count===1?'abgeschlossenen Tag':'abgeschlossenen Tagen'} mit Daten.${road?.startDate?' Für diese Strecke zählen nur Tage ab '+short(road.startDate)+'.':''} Null Schritte zählen mit. Fehlende Tage bleiben offen.</p>
 <p>Die Reststrecke berücksichtigt auch die heutigen Schritte. Für die Schätzung teilen wir sie durch den Tagesdurchschnitt und runden auf ganze Tage auf.</p>
 ${road&&tab===1?'<p class="note">Die Strecke zählt ab dem Start. Der gewählte Zeitraum bestimmt den hervorgehobenen Beitrag und den Durchschnitt für die Prognose.</p>':u<3?'<p class="note">Die Schätzung gilt bei gleichbleibendem Schnitt. Sie kann über das Ende des gewählten Zeitraums hinausreichen. Mit Beginn des nächsten Zeitraums startet die Ansicht wieder bei null.</p>':''}`
}
function milestoneDetail(g){
 if(g.reached)return `<div class="milestone-note">${I('calendar-check',23)}<div><strong>Erreicht · ${arrivalLabel(g)}</strong><small>${u===0&&clockFor(g.reached)?'Aus Minutenwerten, Wiener Zeit.':'Aus deinen Tageswerten'}</small></div></div>`
 if(g.d<=focus)return ''
 const n=remainingDays(g.d-focus,pace)
 return `<div class="milestone-note">${I('clock-3',22)}<div><strong>${n?'Noch '+durationLabel(g):'Noch keine Prognose'}</strong>
 <small>${paceLabel()}${n>730?' · '+int(n)+' Tage':''}</small></div></div>
 <details class="pace-note"><summary>Wie wird das geschätzt?</summary>${paceInfo()}</details>`
}
function nextGoal(){
 const a=highlighted||activeGoal
 if(!a)return btn('goals','award','Alle Ziele erreicht','primary')
 return `<button class="banner" data-a="goal">${postcard(a)}<div class="eyebrow">${I(a.reached?'calendar-check':'flag',16)} ${a.reached?'Erreicht':opts.pin[u]===a.name?'Dein Ziel':'Nächstes Ziel'}</div><strong>${esc(a.name)}</strong><span>${a.reached?'Am '+short(a.reached):remaining(a.d-focus)}</span>${progress(focus,a.d)}</button>`
}
function metrics(){
 const s=streak(rows,now,goal())
 const count=road?road.earned.length:earned.length
 return `<div class="metrics">${btn('goals',road?'route':'flag',`<span><b>${count}</b> ${road?'Etappen':'Ziele'} erreicht</span>`)}${btn('streak','flame',`<span><b>${s}</b> ${s===1?'Tag':'Tage'} in Folge</span>`)}</div>`
}
const bucketTitle=()=>['Tag','Tagen','Monaten','Jahren'][u]
const stageTitle=part=>u===3?part.key:u===2?datefmt(part.day,1):short(part.day)
const stagePercent=p=>p>=100?'100 %':p<=0?'0 %':p<.01?'< 0,01 %':num(Math.min(p,99.99),p<1||p>99.9?2:1)+' %'
function partsButton(){
 if(road.beforeStart)return `<button class="partsBtn" data-a="routeDate">${I('calendar-days',17)}<span>Start am ${short(road.startDate)}</span>${I('chevron-right',15)}</button>`
 const {finished}=road.report
 return `<button class="partsBtn" data-a="contributions">${I(finished?'circle-check':'chart-column',17)}<span>${finished?'Ziel am '+short(finished):u?'Beiträge nach '+bucketTitle():'Tagesbeitrag'}</span>${finished?'<b>Beiträge</b>':''}${I('chevron-right',15)}</button>`
}
function partsList(parts){
 const stage=road.stage,detail=tab===1||u===3
 return `<div class="parts-list">${parts.map((p,i)=>{
  const share=legShare(p.from,p.to,road.prior?.d||0,stage.d)
  return `<button data-a="part:${i}" style="--part:${p.ink}"><span><i></i>${stageTitle(p)}</span><b>${len(p.distance)}</b><small>${esc(stagePercent(p.percent))}</small>${I('chevron-right',15)}
  ${detail?`<small class="leg-note">Etappe ${stage.i} · ${len(share.distance)} · ${esc(stagePercent(share.percent))}</small>`:''}
  <span class="meter"><i style="width:${detail?share.percent:p.percent}%"></i></span></button>`
 }).join('')}</div>`
}
function partsDetail(){
 const {parts,finished,used,first}=road.report
 show(u?'Beiträge nach '+bucketTitle():'Tagesbeitrag',`<div class="report-summary"><small>${esc(journey().name)} · ${periodLabel()}</small>
 <strong>${finished?I('flag',19)+' Ziel erreicht am '+short(finished):remaining(road.total-used)}</strong>
 ${progress(used,road.total)}<span>${len(used)} von ${len(road.total)}</span></div>
 <p class="note">${demoMode?'Vorschau mit Beispieldaten. ':''}${first?'Berechnet ab '+short(first)+' mit '+stride()+' cm Schrittlänge. ':''}${finished?'Am Zieltag zählt nur noch der fehlende Teil. ':''}${tab===1||u===3?'Oben steht der Anteil an der gesamten Strecke. Der Balken zeigt den Anteil an Etappe '+road.stage.i+' bis '+esc(road.stage.name)+'.':'Die Prozentwerte beziehen sich auf die ganze Strecke.'}</p>
 ${parts.length?'<p class="note">Tippe auf einen Zeitraum, um den Abschnitt auf der Karte zu sehen.</p>'+partsList(parts):'<p>Für diesen Zeitraum liegen keine gegangenen Kilometer vor.</p>'}`)
}
function routeCard(){
 const r=journey();if(!r)return ''
 const total=road.total
 return `<div class="routeinfo"><div class="between"><button class="road-title" data-a="goals">${I("route",16)}<span>${esc(r.name)}</span></button><div class="title-tools">${routeDateButton(r)}${ico('routes','settings-2','Strecken verwalten')}</div></div>
 ${progress(focus,total)}<div class="between"><b>${len(Math.min(focus,total))} / ${len(total)}</b><span>${remaining(total-focus)}</span></div>${partsButton()}</div>`
}
function coverage(){
 if(u===3||road)return ''
 const s=steps[u],end=range(date,u)[1],n=sum({},range(date,u)[0],end>now?now:end).days
 return n>s.count&&s.count>0?`<small class="coverage">${s.count} von ${n} Tagen mit Daten</small>`:''
}
function cosmosEta(model){
 if(model.days===null)return 'Noch keine Prognose'
 const arrival=cosmosArrival(now,model.days)
 if(model.days<=730&&arrival)return 'ca. '+short(arrival)
 return arrival?'ca. '+arrival.slice(0,4):'ca. '+int(model.days/365.25)+' Jahre'
}
function cosmosCard(){
 const m=cosmos(),next=m.next
 if(!m.known)return `<button class="cosmos-card" data-a="cosmosDetail"><span><b>Dein Weltraumvergleich</b><small>Keine Tageswerte · Meilensteine ansehen</small></span>${I('chevron-right',17)}</button>`
 if(m.finished)return `<button class="cosmos-card" data-a="cosmosDetail"><span><b>${I('trophy',17)} Alle Meilensteine erreicht!</b><small>Mindestens eine Astronomische Einheit</small></span>${I('chevron-right',17)}</button>`
 return `<button class="cosmos-card" data-a="cosmosDetail" aria-label="Weltraum-Meilensteine ansehen"><span class="cosmos-card-main"><small>Nächster Meilenstein · ${esc(stagePercent(m.percent))}</small><b>${I(next.icon,17)} ${next.name}</b><span>${remaining(m.left)} · ${cosmosEta(m)}</span>${progress(m.walked,next.distance,'span')}</span>${I('chevron-right',17)}</button>`
}
function cosmosDetail(){
 const m=cosmos(),achieved=new Set(m.reached.map(a=>a.id))
 show('Deine Weltraumreise',`<p>Vergleich deiner insgesamt gegangenen Kilometer mit astronomischen Größen. Die Illustration nutzt einen gestauchten Maßstab und ist keine echte Flugbahn.</p>
 <div class="cosmos-detail">${SPACE_MILESTONES.map(a=>`<div class="space-milestone ${achieved.has(a.id)?'reached':''}"><span class="space-symbol">${I(achieved.has(a.id)?'circle-check':a.icon,21)}</span><div><b>${a.name}</b><small>${a.detail}</small><small>${int(a.distance)} km${achieved.has(a.id)?' · Erreicht':m.known?' · '+esc(stagePercent(m.walked/a.distance*100)):''}</small>${m.known?progress(m.walked,a.distance):''}</div></div>`).join('')}</div>
 <p class="note">${demoMode?'Beispieldaten. ':''}${m.known?'Deine Strecke: '+len(m.walked)+'. ':''}${m.next?'Nächstes Ziel: '+m.next.name+' · '+cosmosEta(m)+'. ':''}${paceLabel()}. Die Schätzung nutzt abgeschlossene Tage mit Daten; heute zählt nur zur Strecke. Je weiter das Ziel, desto unsicherer die Prognose.</p>
 <p class="note">Quellen: <a href="https://www.jpl.nasa.gov/edu/resources/lesson-plan/modeling-the-earth-moon-system/" target="_blank" rel="noreferrer">NASA/JPL · Erde und Mond</a> · <a href="https://science.nasa.gov/moon/by-the-numbers/" target="_blank" rel="noreferrer">NASA · Größenvergleich</a> · <a href="https://www.esa.int/media/geostationary-orbit" target="_blank" rel="noreferrer">ESA · Satellitenhöhe</a> · <a href="https://cneos.jpl.nasa.gov/glossary/au.html" target="_blank" rel="noreferrer">NASA/JPL · AU</a></p>`)
}
function drawCosmos(){
 const m=cosmos(),node=$('#cosmos'),changed=lastCosmosStage!==m.stage
 lastCosmosStage=m.stage
 const caption=m.known?(m.finished?'Jenseits der Sonnenentfernung':m.next?'Nächstes Ziel: '+m.next.name:''):'Noch keine eigenen Tageswerte'
 $('#cosmosTools').innerHTML=ico('cosmosZoom:in','plus','Weltraum: näher heranzoomen','mapbtn',m.stage===m.autoStage?'disabled':'')+ico('cosmosZoom:out','minus','Weltraum: weiter hinauszoomen','mapbtn',m.stage===2?'disabled':'')
 node.innerHTML=`<div class="cosmos-scene${changed?' enter':''}">${cosmosArtwork(m)}</div><div class="cosmos-label"><strong>${m.label}</strong><small>${demoMode?'Beispieldaten · ':''}${caption}</small></div><div class="cosmos-scale">Symbolischer, gestauchter Maßstab · keine Flugbahn</div>`
 node.style.setProperty('--cosmos-panel',mob()?$('#panel').offsetHeight+'px':'0px')
}
function overview(){
 if(homeDraft)return `<div class="title">${I('house')} Zuhause festlegen</div><p>Tippe auf die Karte oder verschiebe das Haus.</p><div class="coords">${homeDraft.p.map(n=>n.toFixed(5)).join(' · ')}</div><div class="buttons">${btn('cancel',null,'Abbrechen','secondary')}${btn('saveHome','check','Übernehmen','primary')}</div>`
 if(draft)return `<div class="between editorBar"><strong>${draft.points.length} ${draft.points.length===1?'Wegpunkt':'Wegpunkte'} · ${len(splitRoute(draft.points,0).total)}</strong>
 <div class="title-tools">${ico('pointList','signpost-big','Wegpunkte bearbeiten','ico',draft.points.length?'':'disabled')}${ico('undoPoint','rotate-ccw','Letzten Punkt entfernen','ico',draft.points.length?'':'disabled')}</div></div>
 ${removed.length?btn('restorePoint','history','Punkt '+(removed.at(-1).index+1)+' wiederherstellen','text restore'):'<p class="edit-help">Karte antippen zum Hinzufügen. Nummer ziehen zum Verschieben oder antippen zum Entfernen.</p>'}
 <div class="buttons">${btn('cancel',null,'Abbrechen','secondary')}${btn('addPlace','search','Ort','secondary')}${btn('nameRoute','check','Fertig','primary')}</div>`
 if(inCosmos())return `${periods()}${summary()}${cosmosCard()}${earthTeaser()}${!steps[u].count?btn('source','plus','Schritte hinzufügen','secondary full'):''}${metrics()}`
 return `${periods()}${summary()}${earthTeaser()}${coverage()}${road||u===3?'':'<div class="chartWrap">'+chart()+'</div>'}${!road&&u===3&&focus>=Math.PI*EARTH?'<p class="note">Mit dieser Strecke liegt jeder Ort der Erde innerhalb deines Luftlinienradius.</p>':''}${!steps[u].count&&!road?.beforeStart?btn('source','plus','Schritte hinzufügen','secondary full'):''}${mode==='circle'?nextGoal():routeCard()}${road&&road.report.parts.length?`<div class="route-breakdown"><h3>${u?'Beiträge nach '+bucketTitle():'Tagesbeitrag'}</h3>${partsList(road.report.parts.slice(0,3))}${road.report.parts.length>3?btn('contributions',null,'Alle Beiträge anzeigen','text'):''}</div>`:''}${metrics()}`
}
function drawMap(reset,animate){
 const name=homeDraft?.name||opts.homeName
 const h=homeDraft?.p||opts.home,route=draft?.points||journey()?.points||[]
 const marked=mode==='circle'?(highlighted||activeGoal):(road?.stops.find(s=>s.i===selectedStop)||road?.stops.at(-1))
 const flag=marked?.name||'Ziel'
 const subtitle=marked?.reached?'Erreicht '+short(marked.reached):marked&&pace.daily>0?durationLabel(marked):''
 $('#homePin').innerHTML=`<span>${I('house',23)}</span><b>${esc(mode==='route'?'Start':name)}</b>`
 $('#kmPin').textContent=len(mode==='route'?Math.min(focus,splitRoute(route,0).total):focus)
 $('#flagPin').innerHTML=`<span>${I(marked?.reached?'check':'flag',18)}</span><b><span>${esc(flag)}</span>${subtitle?'<small>'+subtitle+'</small>':''}</b>`
 $('#flagPin').classList.toggle('arrived',!!marked?.reached)
 const offset=mob()?$('#panel').offsetHeight:$('#panel').offsetWidth+24
 map.update({home:h,km:distances,unit:road&&tab===1?3:u,mode:homeDraft?'home':mode,preview:!!draft,route,parts:!draft&&road?road.report.parts:[],colors:palette[opts.theme],accent:accent(),night,online:opts.online,show:opts.show,offset,cosmosSwitch:canCosmos(),goal:marked?.p,goalName:flag},reset,animate)
}
function render(reset=false,animate=false){
 calculate()
 const was=$('#body').scrollTop
 $('#source').innerHTML=(demoMode?I('database',16):I('refresh-cw',17))+'<span>'+(demoMode?'Beispieldaten':opts.hc?'Health Connect':'Meine Daten')+'</span>'
 $('#source').title='Datenquelle und Import'
 weeklyPrompt()
 all('#tabs button').forEach((el,i)=>{el.classList.toggle('selected',tab===i);el.setAttribute('aria-pressed',String(tab===i))})
 $('#body').innerHTML=[overview,goals,challenge,statistics][tab]()
 if(!tab&&mode==='route'&&!draft&&!homeDraft)$('#panel').dataset.route='yes';else delete $('#panel').dataset.route
 $('#body').scrollTop=reset?0:was
 const showMap=tab===0,showCosmos=inCosmos()
 document.body.className=(showMap?'onMap ':'')+(draft||homeDraft?'editing ':'')+(expanded?'expanded ':'')+(mini?'mini ':'')+(showCosmos?'cosmos-mode ':'')
 $('#switch').classList.toggle('has-cosmos',canCosmos())
 $('#switch').innerHTML=seg('mode',[['circle',I('circle-dot',17)+'Kreise'],['route',I('route',17)+'Strecke']],mode)+(canCosmos()?`<div class="cosmos-switch">${seg('spaceView',[['earth',I('earth',16)+'Erde'],['space',I('moon',16)+'Weltraum']],showCosmos?'space':'earth')}</div>`:'')
 $('#cosmos').hidden=!showCosmos
 $('#cosmosTools').hidden=!showCosmos
 $('#map').inert=showCosmos
 $('#pins').inert=showCosmos
 $('#tools').inert=showCosmos
 $('#legend').innerHTML=periodsList.map((a,i)=>`<button type="button" class="${u===i?'on':''}" data-a="unit:${i}" style="--sw:${i===3?'#087e90':palette[opts.theme][i]}"><i></i><span>${a}</span><b>${steps[i].count?len(distances[i]):'–'}</b></button>`).join('')
 $('[data-a="fitAll"]').hidden=!road||!!draft||u>=2
 $('#legend').hidden=mode!=='circle'||!!homeDraft
 $('#switch').hidden=!!draft||!!homeDraft
 if(showCosmos)drawCosmos();else{lastCosmosStage=null;if(!mob()||showMap)drawMap(reset,animate)}
}
function arrivalLabel(g){
 if(!g.reached)return 'Erreicht'
 const day=short(g.reached)
 if(u!==0)return 'Am '+day
 const time=arrivalClock(g.reached,g.d,road?.previousSteps||0)
 return day+(time?' · ca. '+time+' Uhr':' · Uhrzeit fehlt')
}
function timeAction(){
 if(u!==0)return ''
 const saved=!!clockFor(date)
 return `<button type="button" class="pace-caption" data-a="health:day">${I('clock-3',18)}<span>${saved?'Uhrzeiten aktualisieren':'Uhrzeiten aus Health Connect laden'}</span>${I('refresh-cw',16)}</button>`
}
function stageMeter(walked,start,end,part){
 const share=legShare(0,walked,start,end)
 const pos=part?legShare(0,part.from,start,end).percent:0
 const width=part?legShare(part.from,part.to,start,end).percent:0
 return `<span class="stage-values"><b>${len(share.distance)} von ${len(end-start)}</b><b>${esc(stagePercent(share.percent))}</b></span>
 <span class="stage-bar" role="progressbar" aria-label="Etappenfortschritt" aria-valuenow="${Math.floor(share.percent)}" aria-valuetext="${esc(stagePercent(share.percent))}"><i style="width:${share.percent}%"></i>${width?`<em style="left:${pos}%;width:${width}%"></em>`:''}</span>`
}
function openStage(){
 const g=road.stage,prior=road.prior?.d||0,from=road.prior?.name||journey().names?.[0]||'Start'
 const parts=road.report.parts
 const span=u!==3&&parts.length?{from:parts[0].from,to:parts.at(-1).to}:null
 const contribution=road.stageSelection
 const label=road.next?'Etappe '+g.i+' von '+road.stops.length:'Letzte Etappe'
 return `<button class="destination first open-stage" data-a="stop:${g.i}">
 <span class="banner">${postcard(g)}<div class="eyebrow">${I(g.reached?'calendar-check':'flag',15)} ${label}</div><strong>${esc(g.name)}</strong>
 <span>${g.reached?'Erreicht am '+short(g.reached):road.beforeStart?'Start am '+short(road.startDate):remaining(g.d-focus)}</span>
 ${!g.reached&&!road.beforeStart?`<b class="eta">${I('clock-3',15)}${durationLabel(g)}</b>`:''}</span>
 <span class="stage-data"><small>Ab ${esc(from)}${I('chevron-right',15)}</small>
 ${stageMeter(focus,prior,g.d,span)}
 ${u===3?'':`<span class="period-share">${contributionTitle()} · ${len(contribution.distance)} · ${esc(stagePercent(contribution.percent))} der Etappe</span>`}
 </span></button>`
}
function journeyFeed(){
 const allGoals=road?road.stops:goalList
 const reached=(road?road.earned:earned).slice().reverse()
 const [a,b]=u===3?['2000-01-01',now]:range(date,u)
 const done=road?reached.filter(g=>g.reached>=a&&g.reached<=b):reached
 const upcoming=allGoals.filter(g=>g.d>focus)
 if(!road&&activeGoal&&upcoming.includes(activeGoal)){
  upcoming.splice(upcoming.indexOf(activeGoal),1)
  upcoming.unshift(activeGoal)
 }
 const action=g=>road?'stop:'+g.i:'target:'+goalList.indexOf(g)
 const description=g=>road?'Etappe '+g.i+' · '+len(g.d)+' ab Start':esc(g.country)+' · '+len(g.d)
 const controls=`<div class="between goal-count"><strong>${reached.length} von ${allGoals.length} ${road?'Etappen':'Zielen'} erreicht</strong>${road?btn('routeMap','map','Zur Karte','text'):btn('badges','award','Abzeichen','text')}</div>
 ${seg('list',[['next','Vor dir'],['done','Erreicht']],viewList)}`
 const featured=(g,i,arrived=false)=>{
  const title=arrived?(i?'Erreicht':'Zuletzt erreicht'):road?(g.isEnd?'Streckenziel':'Etappe '+g.i):opts.pin[u]===g.name?'Dein Ziel':i?'Weiteres Ziel':'Nächstes Ziel'
  const start=earned.at(-1)?.d||0
  const radius=!road&&!i&&!arrived
  return `<button class="destination ${i?'':'first'} ${arrived?'arrived':''}" data-a="${action(g)}">
  <span class="banner">${postcard(g)}<div class="eyebrow">${I(arrived?'calendar-check':'flag',15)} ${title}</div><strong>${esc(g.name)}</strong>
  ${arrived?`<b class="eta">${I('circle-check',16)}${arrivalLabel(g)}</b>${i?'':progress(1,1)}`:
  `<span>${remaining(g.d-focus)}</span><b class="eta">${I('clock-3',15)}${durationLabel(g)}</b>`}</span>
  ${radius?`<span class="stage-data"><small>${start?'Seit '+esc(earned.at(-1).name):'Ab '+esc(opts.homeName)} · Luftlinie</small>${stageMeter(focus,start,g.d)}</span>`:''}
  <span class="destination-meta">${description(g)}${I('chevron-right',16)}</span></button>`
 }
 if(viewList==='done'){
  const recent=done.slice(0,3).map((g,i)=>featured(g,i,true)).join('')
  const rest=done.slice(3).map(g=>line(action(g),'circle-check',esc(g.name),`${description(g)}<b>${arrivalLabel(g)}</b>`)).join('')
  return controls+timeAction()+(recent||'<p>In diesem Zeitraum hast du noch kein Ziel erreicht.</p>')+(rest?`<div class="list arrived-list">${rest}</div>`:'')+earthTeaser()
 }
 if(!upcoming.length)return controls+`<div class="milestone-note">${I('trophy',24)}<div><strong>Alle Ziele erreicht</strong><small>${done[0]?.reached?'Zuletzt am '+short(done[0].reached):periodLabel()}</small></div></div>`+earthTeaser()
 const periodName=u===0?'30 Tage':periodLabel()
 return controls+`<button data-a="pace" class="pace-caption">${I('gauge',18)}<span>${paceLabel()} · ${periodName}</span>${I('info',16)}</button>
 ${road?'':featured(upcoming[0],0)}${upcoming.slice(1,3).map((g,i)=>featured(g,i+1)).join('')}${earthTeaser()}
 <div class="list pending-list">${upcoming.slice(3).map(g=>line(action(g),road?'map-pin':'flag',esc(g.name),`${description(g)}<b>${remaining(g.d-focus)} · ${durationLabel(g)}</b>`)).join('')}</div>`
}
function routeGoals(){
 const r=journey(),{total,direct,selection,report}=road
 const overview=`<div class="route-summary">
 <div class="between"><strong>Gesamt · ${len(report.used)} / ${len(total)}</strong><b>${esc(stagePercent(report.used/total*100))}</b></div>${progress(report.used,total)}
 ${u===3?'':`<small>${contributionTitle()} · ${len(selection.distance)} · ${esc(stagePercent(selection.percent))} gesamt</small>`}
 <small>${remaining(total-focus)} · Luftlinie ${len(direct)}</small>${partsButton()}</div>`
 return `<div class="between road-head"><button class="road-title" data-a="routes">${I('route')}<span>${esc(r.name)}</span>${I('chevron-down',17)}</button><div class="title-tools">${routeDateButton(r)}${ico('editRoute','pencil','Strecke bearbeiten')}</div></div>
 ${viewList==='next'?openStage():''}${overview}${journeyFeed()}`
}
function showStop(i){
 const s=road?.stops[i-1]
 if(!s)return
 show(esc(s.name),`<p class="note">${esc(journey().name)} · ${periodLabel()}</p><div class="banner">${postcard(s)}<span>Etappe ${s.i} von ${road.stops.length}</span><strong>${remaining(s.d-focus)}</strong><span>${len(s.d)} ab Start</span>${progress(focus,s.d)}</div><div class="stage-data"><small>Fortschritt dieser Etappe</small>${stageMeter(focus,s.d-s.part,s.d)}</div>${milestoneDetail(s)}
 <div class="earth-rows"><div>Dieses Teilstück<b>${len(s.part)}</b></div><div>Strecke ab Start<b>${len(s.d)}</b></div><div>Luftlinie ab Start<b>${len(s.direct)}</b></div></div>
 ${btn('locateStop:'+i,'map-pin','Auf der Karte ansehen','primary')}${btn('editRoute','pencil','Strecke bearbeiten','secondary')}`)
}
function goals(){
 const head=`<div class="title">Reiseziele <div class="title-tools">${road?ico('routes','settings-2','Meine Strecken'):ico('findGoal','search','Ziel suchen')}</div></div>
 ${seg('goalMode',[['circle',I('circle-dot',17)+'Luftlinie'],['route',I('route',17)+'Eigene Strecke']],mode)}${periods()}`
 return head+(road?routeGoals():`<div class="between air-total"><strong>Gesamt · ${len(globe.total.distance||0)}</strong><span>${u===3?(steps[u].count?int(steps[u].steps)+' Schritte':'Keine Tageswerte'):units[u]+' · '+len(focus)}</span></div>`+journeyFeed())
}
let annualYear='',statsPage=0,selectedSample='',weekday=null,rankPage=0
const weekNames=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag']
const recordDay=d=>statsUnit?datefmt(d,1):short(d)
const monthlyShort=d=>d.slice(5,7)+'.'+d.slice(0,4)
function resetStats(){
 statsPage=rankPage=0;selectedSample='';weekday=null
}
function averageTab(mean,unit){
 const selected=unit===statsUnit,title=unit?'Monat':'Tag'
 return `<button type="button" class="average-tab" data-a="stats:${unit}" aria-pressed="${selected}">
 <span>Ø pro ${title} ${I(unit?'calendar-range':'footprints',17)}</span>
 <strong>${mean==null?'–':int(mean)}</strong>
 <small>${mean==null?'Keine Daten':'Schritte · '+len(km(mean,stride()))}</small></button>`
}
function trendPlot(stats){
 const group=stats.groups[statsUnit],mean=stats.means[statsUnit]
 const window=trendWindow(group,statsUnit,statsPage)
 if(!window)return `<p class="stat-empty">${statsUnit?'Noch kein vollständig erfasster Monat. Für einen Monatsvergleich braucht jeder Tag einen Schrittwert.':'Noch keine abgeschlossenen Tage mit Daten.'}</p>`
 const {points,end,start,older,newer}=window
 const selected=points.find(p=>p.date===selectedSample&&p.value!=null)||window.lastRecord
 const max=Math.max(1,mean,...points.map(p=>p.value||0))
 const total=selected.value
 const label=statsUnit?monthlyShort:short
 const diff=mean?Math.round((total/mean-1)*100):0
 const title=start===end?label(end):label(start)+' – '+label(end)
 return `<section class="trend-panel">
 <div class="between"><strong>${statsUnit?'Monatsverlauf':'Tagesverlauf'}</strong>
 <button class="plot-help" data-a="statsInfo" aria-label="Durchschnitt und Datenbasis">Ø ${int(mean)} ${I('info',15)}</button></div>
 <div class="plot-period">${ico('plot:older','chevron-left','Früherer Verlauf','navbtn',older?'':'disabled')}<b>${title}</b>${ico('plot:newer','chevron-right','Späterer Verlauf','navbtn',newer?'':'disabled')}</div>
 <div class="barfield" style="--reference:${mean/max*100}%">
 ${points.map(({date:d,value:n},i)=>{
  const missing=n==null,caption=statsUnit?'JFMAMJJASOND'[Number(d.slice(5,7))-1]:points.length<=8||i%2===0?Number(d.slice(-2))+'.':''
  const hint=recordDay(d)+' · '+(missing?'Keine Daten':int(n)+' Schritte')
  return `<button data-a="sample:${d}" title="${hint}" aria-label="${hint}" aria-pressed="${d===selected.date}" ${missing?'disabled':''}>
  <span><i style="height:${n==null?0:n/max*100}%" class="${missing?'unknown':n?'':'empty-bar'}"></i></span><small>${caption}</small></button>`
 }).join('')}</div>
 <button class="plot-readout" data-a="record:${selected.date}"><span><small>${recordDay(selected.date)}</small><b>${int(total)} Schritte · ${len(km(total,stride()))}</b></span><em>${diff>0?'+':''}${diff} %</em>${I('chevron-right',16)}</button>
 </section>`
}
function weekdaysPlot(stats){
 const chosen=stats.weekdays[weekday]?.count?stats.weekdays[weekday]:stats.best
 const max=Math.max(1,...stats.weekdays.map(p=>p.mean||0))
 return `<section class="weekday-panel">
 <div class="between"><strong>Deine Wochentage</strong><small>Ø Schritte</small></div>
 <div class="weekday-bars">${stats.weekdays.map(p=>{
  const label=weekNames[p.i]+(p.count?' · '+int(p.mean)+' Schritte im Schnitt':' · Keine Daten')
  return `<button data-a="weekday:${p.i}" aria-pressed="${chosen.i===p.i}" title="${label}" aria-label="${label}" ${p.count?'':'disabled'}><span><i style="height:${(p.mean||0)/max*100}%"></i></span><b>${weekNames[p.i].slice(0,2)}</b></button>`
 }).join('')}</div>
 <div class="weekday-detail">${I(chosen.mean===stats.best.mean?'trophy':'calendar-days',19)}<span><b>${weekNames[chosen.i]}</b> · Ø ${int(chosen.mean)} Schritte<small>${len(km(chosen.mean,stride()))} · ${int(chosen.count)} ${chosen.count===1?'Tageswert':'Tageswerte'}</small></span></div>
 </section>`
}
function dailyGoalCard(stats){
 const pct=stats.ratio*100
 const rate=pct>0&&pct<1?'&lt;1':pct>99&&pct<100?'&gt;99':int(pct)
 return `<button class="goal-frequency" data-a="profile"><span class="target-ring" style="--hit:${pct}%"><b>${rate} %</b></span>
 <span><b>Tagesziel erreicht</b><strong>${int(stats.hits)} von ${int(stats.count)} Tagen</strong>
 <small>Ziel · ${int(goal())} Schritte</small></span>${I('chevron-right',17)}</button>`
}
function statPodium(entries,strong){
 const title=(strong?'Stärkste ':'Schwächste ')+(statsUnit?'Monate':'Tage')
 const place=rank=>{
  const result=entries[rank-1]
  const step=`<span class="podium-base"><b>${rank}</b></span>`
  if(!result)return `<span class="podium-place vacant" aria-hidden="true">–${step}</span>`
  const [day,count]=result,distance=len(km(count,stride()))
  const label=`Platz ${rank}, ${recordDay(day)}, ${int(count)} Schritte, ${distance}`
  return `<button type="button" class="podium-place" data-a="record:${day}" aria-label="${label}">
  <time datetime="${day}">${statsUnit?monthlyShort(day):short(day)}</time>
  <strong>${int(count)}</strong><small>${distance}</small>${step}</button>`
 }
 return `<section class="stat-podium" aria-label="${title}">
 <div class="between"><strong>${I(strong?'trophy':'trending-down',18)}${title}</strong><small>Schritte</small></div>
 <div class="podium-steps">${[1,2,3].map(place).join('')}</div></section>`
}
function totalTab(label,item,unit){
 const selected=unit===statsUnit
 return `<button type="button" class="average-tab" data-a="stats:${unit}" aria-pressed="${selected}">
 <span>${label} ${I(unit===2?'calendar-days':'chart-no-axes-column',17)}</span>
 <strong>${item?.count?int(item.steps):'–'}</strong>
 <small>${item?.count?'Schritte · '+len(km(item.steps,stride())):'Keine Daten'}</small></button>`
}
function totalsPlot(years,selected,total){
 const value=statsUnit===2?selected:total
 if(!value?.count)return '<p class="stat-empty">Noch keine erfassten Schritte.</p>'
 const max=Math.max(1,...years.map(y=>y.steps))
 return `<section class="trend-panel annual-panel">
 <div class="between"><strong>${statsUnit===2?'Jahr '+selected.year:'Gesamtübersicht'}</strong><small>${int(value.count)} ${value.count===1?'Tag':'Tage'} mit Daten</small></div>
 <div class="annual-values"><b>${int(value.steps)} Schritte · ${len(km(value.steps,stride()))}</b><small>${short(value.first)} – ${short(value.last)}</small></div>
 <strong class="annual-title">Beiträge nach Jahren</strong>
 <div class="barfield annual-bars" aria-label="Erfasste Schritte nach Jahren">${years.map(y=>
 `<button type="button" data-a="annual:${y.year}" aria-pressed="${statsUnit===2&&y===selected}" aria-label="${y.year}: ${int(y.steps)} Schritte, ${len(km(y.steps,stride()))}, ${int(y.count)} Tage mit Daten">
 <span><i style="height:${y.steps/max*100}%"></i></span><small>${y.year}</small></button>`).join('')}</div>
 <small class="note">Summen zählen nur erfasste Tage inklusive heute. Für Ø pro Jahr zählen nur abgeschlossene Kalenderjahre mit Tageswerten für jeden Tag.</small>
 ${btn('mapTotal','map',statsUnit===2?'Jahr auf der Karte':'Gesamt auf der Karte','secondary full')}
 </section>`
}
const selectedYear=years=>years.find(y=>y.year===(statsYear==='all'?annualYear:statsYear))||years.at(-1)
function statistics(){
 const stats=activityStats(rows,now,statsYear,goal()),arr=stats.groups[statsUnit]??[]
 const years=recordedYears(rows,now)
 const selected=selectedYear(years),annualAverage=fullYearAverage(years,now)
 const annualTile=statsYear==='all'?totalTab('Ø pro Jahr',annualAverage==null?null:{count:1,steps:annualAverage},2):totalTab('Jahr '+statsYear,selected,2)
 const {strong,weak}=recordPodiums(arr)
 return `<div class="title">Statistik${statsUnit<3?`<select id="year" aria-label="Jahresfilter">${['all',...new Set(Object.keys(rows).map(s=>s.slice(0,4)).sort().reverse())].map(y=>`<option value="${y}" ${statsYear===y?'selected':''}>${y==='all'?'Alle Jahre':y}</option>`).join('')}</select>`:''}</div>
 <div class="duo averages">${stats.means.map(averageTab).join('')}${annualTile}${totalTab('Gesamt',globe.total,3)}</div>
 ${statsUnit<2?trendPlot(stats):totalsPlot(years,selected,globe.total)}
 ${statsUnit<2&&stats.count?weekdaysPlot(stats)+dailyGoalCard(stats):''}
 ${arr.length?`<div class="stat-records">${statPodium(strong,true)}${statPodium(weak,false)}</div>
 ${btn('rankings','chart-no-axes-column','Alle Ergebnisse ('+int(arr.length)+')','secondary full')}`:''}
 <button class="earth-hero" data-a="earth">${earthBadge(globe.total)}${I('chevron-right',19)}</button>
 ${statsUnit<2?btn('statsInfo','info','So werden die Werte berechnet','text'):''}`
}
function statsInfo(){
 show('Deine Durchschnittswerte',`<p>Für den Tagesdurchschnitt zählen alle abgeschlossenen Tage mit einem Wert. Auch 0 Schritte zählen. Für den Monatsdurchschnitt muss für jeden Tag des abgeschlossenen Monats ein Wert vorliegen.</p>
 <p>Die gestrichelte Linie zeigt den Durchschnitt aller ausgewerteten Tage oder Monate im Jahresfilter. Die Prozentzahl vergleicht den gewählten Balken mit diesem Schnitt. Punkte an der Grundlinie markieren fehlende Daten.</p>
 <p>Tippe auf einen Balken für die genauen Werte und auf das Ergebnis für die Karte. Bei den Wochentagen vergleichen wir die Tagesdurchschnitte von Montag bis Sonntag.</p>
 <p>Auf den beiden Stockerln stehen die drei höchsten und die drei niedrigsten Schrittzahlen im Jahresfilter. Tage mit 0 Schritten zählen mit. Ein Tipp auf einen Platz öffnet den Zeitraum auf der Karte.</p>
 <p class="note">Der Anteil am Erdumfang zählt alle erfassten Tage einschließlich heute, unabhängig vom Jahresfilter.</p>`)
}
function rankings(){
 const arr=records(rows,now,statsYear)[statsUnit],ranked=statsDir===1?arr:[...arr].reverse()
 const limit=12,pages=Math.max(1,Math.ceil(arr.length/limit))
 rankPage=Math.min(Math.max(0,rankPage),pages-1)
 const first=rankPage*limit
 show('Alle Ergebnisse',`<div class="between"><b>${statsUnit?'Monate':'Tage'} · ${statsYear==='all'?'Alle Jahre':statsYear}</b>${btn('sort',statsDir===1?'trending-down':'trending-up',statsDir===1?'Stärkste zuerst':'Schwächste zuerst','text')}</div>
 ${pages>1?`<div class="between">${ico('rankPage:prev','chevron-left','Vorherige Ergebnisse','navbtn',rankPage?'':'disabled')}<span>${first+1}–${Math.min(first+limit,arr.length)} von ${int(arr.length)}</span>${ico('rankPage:next','chevron-right','Weitere Ergebnisse','navbtn',rankPage+1<pages?'':'disabled')}</div>`:''}
 <div class="list">${ranked.slice(first,first+limit).map(([d,n],i)=>`<button class="rank" data-a="record:${d}"><span>${first+i+1}</span><span>${recordDay(d)}<small>${int(n)} Schritte · ${esc(earthPercent(km(n,stride())))}</small></span><b>${len(km(n,stride()))}</b></button>`).join('')}</div>`)
}
function raceFacts(r){
 const i=r.players?.findIndex(p=>p.me)??-1
 const mine=r.players?.[i],me=mine?.unreported?null:mine,win=r.players?.find(p=>p.finish)
 const gap=me?raceGap(r,now):null
 const label=now<r.start?'Start am '+short(r.start):win?(r.players.length===1?'Ziel erreicht':win.me?'Du hast gewonnen!':'Sieg für '+esc(win.nickname)):r.graceUntil>Date.now()?'Endstand vorläufig':now>r.end?'Rennen beendet':mine?.unreported?'Noch nicht synchronisiert':me?remaining((r.target-me.distance)/1000):'Bis '+short(r.end)
 const lead=gap?(gap.distance?len(gap.distance)+(gap.ahead?' vor ':' hinter '):'Gleichauf mit ')+esc(gap.name):''
 return {me,win,label,lead,rank:me?'Platz '+(i+1)+' von '+r.players.filter(p=>!p.unreported).length:''}
}
const raceType=kind=>kind==='week'?'week':kind==='month'?'month':'custom'
const scheduledTitle=kind=>kind==='week'?'Wochenchallenge':'Monatschallenge'
const dateCaption=(s,e)=>short(s)+' – '+short(e)
const periodBadge=(kind,start)=>{
 const label=challengePeriodLabel(kind,start)
 return label?`<span class="race-period-badge">${label}</span>`:''
}
function compactRace(r,illustrated=false,detail=false){
 const {me,win,label,lead,rank}=raceFacts(r),type=raceType(r.kind)
 const name=type==='custom'?r.name:scheduledTitle(type)
 const tag=periodBadge(type,r.start)||'Eigenes Rennen'
 const tagName=detail?'section':'button', attrs=detail?'aria-label="Rundenübersicht"':`type="button" data-a="race:${r.id}" title="${esc(name)}"`
 return `<${tagName} ${attrs} class="compact-race ${type}${illustrated?' illustrated-race':''}${detail?' race-detail-summary':''}">
 <span class="race-thumb" aria-hidden="true"></span>
 <span class="race-lines"><span class="race-kicker"><span>${tag}</span><span class="race-kicker-rank"><span>${rank||'–'}</span>${illustrated&&!detail?I('chevron-right',14):''}</span></span>
 <strong>${esc(name)}</strong><small>${dateCaption(r.start,r.end)}${r.repeat?I('refresh-cw',13):''}</small>
 <span class="race-state">${win?I(r.players.length===1?'circle-check':'trophy',15):''}<span>${lead||label}</span></span>
 <span class="race-metric">${me?len(me.distance/1000)+' / ':''}${len(r.target/1000)}</span>
 ${progress(me?.distance||0,r.target,'span')}</span>
 ${detail||illustrated?'':I('chevron-right',18)}</${tagName}>`
}
const forecastDate=new Intl.DateTimeFormat('de-AT',{timeZone:'UTC',weekday:'short',day:'numeric',month:'numeric'})
function personalEstimate(estimate){
 const date=estimate.date?forecastDate.format(new Date(estimate.date)):''
 switch(estimate.state){
  case 'reached':return 'Erreicht '+(estimate.date===now?'heute':'am '+date)
  case 'expected':return estimate.date===now?'Voraussichtlich heute':'Voraussichtlich '+date
  case 'after':return date?'Bei diesem Tempo erst '+date+' · nach Zielende':'Beim aktuellen Tempo nicht bis Zielende'
  default:return 'Noch keine Prognose'
 }
}
function challenge(){
 const {active,past}=challengeLists(data.races,activity,now), stepPace=personalPace(rows,now)
 const fixed=(kind,s,e)=>{
  const walked=sum(rows,s,e).steps,g=personalGoal(kind,opts.personalGoals,stride())
  const pct=Math.min(100,Math.floor(walked/g*100)),estimate=personalForecast(rows,s,e,g,now,stepPace)
  return `<section class="personal-quest ${kind}">
   <div class="personal-hero"><div class="personal-hero-copy"><div class="personal-hero-heading"><strong>${I(kind==='week'?'footprints':'mountain',18)} ${kind==='week'?'Wochenziel':'Monatsziel'}</strong>${periodBadge(kind,s)}</div>
    <small>${dateCaption(s,e)}</small><b class="personal-steps">${int(walked)}</b><small>von ${int(g)} Schritten</small></div><div class="personal-hero-art" aria-hidden="true"></div></div>
   <div class="personal-foot"><div class="between"><strong>${walked>=g?I('circle-check',16)+' Geschafft!':'Noch '+int(g-walked)+' Schritte'}</strong><b>${pct} %</b></div>
    ${progress(walked,g)}
    <div class="personal-forecast ${estimate.state}">${I(estimate.state==='reached'?'circle-check':'clock',15)}<span>${personalEstimate(estimate)}</span></div>
    <div class="between"><small>${len(km(walked,stride()))} / ${len(km(g,stride()))}</small>${btn('personalGoal:'+kind,'pencil','Ziel ändern','text')}</div></div></section>`
 }
 const archiveOpen=$('#pastChallenges')?.open
 return `<div class="title">Challenges ${ico('raceRefresh','refresh-cw','Rangliste aktualisieren')}</div>
 <section class="race-actions"><div><strong>Gemeinsam ins Ziel</strong><small>Starte ein Rennen mit Freunden.</small></div>
 <div class="duo">${btn('create','plus','Erstellen','primary')}${btn('join','link','Beitreten','secondary')}</div></section>
 ${active.length||past.length?`<h3>Gemeinsame Rennen</h3>${active.map(r=>compactRace(r,true)).join('')}` : ''}
 ${past.length?`<details class="past-challenges" id="pastChallenges" ${archiveOpen?'open':''}>
 <summary>Abgeschlossene Rennen <span>${past.length}</span></summary>
 <div>${past.map(r=>compactRace(r)).join('')}</div></details>`:''}
 <h3>Persönliche Ziele</h3>${demoMode?'<p class="note">Vorschau mit Beispieldaten. In Rennen zählen nur deine eigenen Schritte.</p>':''}
 ${fixed('week',...week(now))}${fixed('month',...range(now,1))}
 <p class="note">${stepPace.daily>0?'Prognose: Ø '+int(stepPace.daily)+' Schritte pro Tag aus erfassten, abgeschlossenen Tagen der letzten 30 Tage.':'Für eine Prognose braucht es mindestens drei erfasste, abgeschlossene Tage der letzten 30 Tage und einen positiven Schrittdurchschnitt.'} Fehlende Tage zählen nicht.</p>`
}
async function openScheduledRace(kind){
 const [start,end]=kind==='week'?week(now):range(now,1)
 let list=challengeLists(data.races,activity,now)
 if(list.past.some(r=>needsRoundCheck(r,kind,now))){
  await refreshRaces(false)
  list=challengeLists(data.races,activity,now)
 }
 const matches=matchingRaces(list.active,kind,start,end)
 if(!matches.length)return createRace(kind)
 if(matches.length===1)return raceDetails(matches[0].id)
 show(scheduledTitle(kind),'<p>Welches gemeinsame Rennen möchtest du öffnen?</p><div class="list">'+
  matches.map(r=>line('race:'+r.id,'users-round',esc(r.players.filter(p=>!p.me).map(p=>p.nickname).join(', ')||'Nur du'),dateCaption(r.start,r.end))).join('')+'</div>')
}

function chooseRace(){
 show('Gemeinsames Rennen',`<div class="list">
 ${line('raceKind:week','footprints','Wochenchallenge','35 km · Montag bis Sonntag')}
 ${line('raceKind:month','calendar-days','Monatschallenge','150 km · Kalendermonat')}
 ${line('raceKind:custom','flag','Eigenes Rennen','Name, Distanz und Zeitraum selbst wählen')}
 </div><p class="note">Falls du für diesen Zeitraum schon ein Rennen hast, öffnet sich die Rangliste. Lade Freunde dort direkt ein.</p>`)
}
function editPersonalGoal(kind){
 if(!isPersonalPeriod(kind))return
 const title=kind==='week'?'Wochenziel':'Monatsziel'
 show(title+' ändern',form('personalGoalForm',`<input type="hidden" name="kind" value="${kind}">
 ${input('steps','Dein Schrittziel',personalGoal(kind,opts.personalGoals,stride()),'type="number" inputmode="numeric" min="1" max="'+MAX_PERSONAL_GOAL+'" step="1" required')}
 <div class="duo">${btn('goalDown','minus','1.000 weniger','secondary')}${btn('goalUp','plus','1.000 mehr','secondary')}</div>
 <p class="note">Das Ziel gilt ab sofort und wiederholt sich ${kind==='week'?'jede Woche':'jeden Monat'}. Es bleibt auf diesem Gerät. Erfasste Schritte und gemeinsame Rennen ändern sich nicht.</p>`))
}

const displayDate=value=>valid(value)?short(value):'TT.MM.JJJJ'
function input(name,label,value='',attrs=''){
 const field=`<input name="${name}" value="${esc(value)}" ${attrs}>`
 const control=attrs.includes('type="date"')?`<span class="local-date"><span aria-hidden="true">${displayDate(value)}</span>${I('calendar-days',18)}${field}</span>`:field
 return `<label>${label}${control}</label>`
}
function displayField(field){
 const label=field.closest('.local-date')?.querySelector('span')
 if(label)label.textContent=displayDate(field.value)
}
const check=(id,t,on)=>`<label class="check">${t}<input type="checkbox" id="${id}" ${on?'checked':''}></label>`
const form=(type,body,title='Speichern')=>`<form id="${type}">${body}<button class="primary" type="submit">${title}</button></form>`
function options(){
 show('Einstellungen',`<div class="list">
 ${line('source','footprints','Schritte & Health Connect',demoMode?'Beispieldaten aktiv':int(Object.keys(rows).length)+' Tageswerte')}
 ${line('homeSettings','house','Zuhause',esc(opts.homeName)+' · nur auf diesem Gerät')}
 ${line('profile','ruler','Schrittlänge & Tagesziel',stride()+' cm · '+int(goal())+' Schritte')}
 ${line('theme','palette','Design & Tageszeit',({city:'Wien',park:'Prater',danube:'Donau'})[opts.theme]+' · '+({auto:'Automatisch',light:'Hell',dark:'Dunkel'})[opts.light])}
 ${line('devices','monitor-smartphone','Geräte verbinden',dev?'Gekoppelt · '+(opts.auto?'Automatischer Abgleich':'Manueller Abgleich'):'Handy und Rechner per QR-Code koppeln')}
 ${line('backup','file-json','Export & Import','JSON-Sicherung und CSV-Dateien')}
 ${line('routes','route','Meine Strecken',opts.routes.length+' gespeichert')}
 ${line('layers','layers','Kartendarstellung')}
 ${line('install','download','App installieren')}
 ${line('credits','info','Datenschutz & Kartenquellen')}</div>`)
}
function weeklyPrompt(){
 const monday=week(now)[0],box=$('#weekPrompt')
 const hidden=box.hidden
 const due=!!(opts.hc||!demoMode&&/android/i.test(navigator.userAgent)&&hasData())&&needsWeekImport(opts,monday,data.days)
 $('#source').classList.toggle('sync-due',due)
 box.hidden=!due||tab!==0||!!draft||!!homeDraft
 if(box.hidden!==hidden)requestAnimationFrame(()=>{if(!tab)map.resize()})
 if(!box.hidden)box.innerHTML=`${I('refresh-cw',20)}<button data-a="source:week"><strong>Schritte für diese Woche abrufen</strong><small>Seit Montag fehlt der Abgleich.</small></button>${ico('skipWeek','x','Für diese Woche ausblenden')}`
}
function hcDefault(){
 if(tab===3&&statsYear!=='all')return [statsYear+'-01-01',statsYear+'-12-31']
 if(tab===2)return week(now)
 if(u===3)return [road?.startDate&&road.startDate<=now?road.startDate:'2000-01-01',now]
 return range(date,u)
}
function chooseHistoryPeriod(){
 const type=$('#hcRange').value
 const [from,end]=type==='view'?hcDefault():type==='today'?[now,now]:type==='week'?week(now):
  type==='recent'?[shift(now,-29),now]:type==='custom'?[$('[name=hcFrom]').value,$('[name=hcTo]').value]:
  type==='all'?['2000-01-01',now]:[type+'-01-01',type+'-12-31']
 const to=end>now?now:end
 $('#hcCustom').hidden=type!=='custom'
 if(type!=='custom'){
  $('[name=hcFrom]').value=from;$('[name=hcTo]').value=to
  all('#hcCustom input').forEach(displayField)
 }
 const ok=valid(from)&&valid(to)&&from<=to&&(type!=='custom'||end<=now)
 const clock=from===to?from:to===now&&from>=shift(now,-799)?now:null
 const allYears=type==='all'||type==='view'&&u===3&&from==='2000-01-01'&&to===now
 $('#hcDates').textContent=ok?(allYears?'Alle verfügbaren Jahre ab 2000':short(from)+(to===from?'':' – '+short(to)))+(clock&&!allYears?' · mit Minutenwerten für '+(clock===now?'heute':short(clock)):''):'Bitte prüfe die Datumsangaben.'
 $('[data-a="health"]').disabled=!ok
 $('[data-a="stepsJson"]').disabled=!ok||!hasData()
 return {from,to,allYears,clock:allYears?null:clock,ok}
}
function source(preset='view'){
 const dates='type="date" min="2000-01-01" max="'+now+'" required'
 const years=Array.from({length:Number(now.slice(0,4))-1999},(_,i)=>Number(now.slice(0,4))-i)
 show('Schritte & Health Connect',`<p class="note">${demoMode?'Du siehst Beispieldaten. Eigene Werte ersetzen diese Vorschau.':int(Object.keys(rows).length)+' Tage mit eigenen Werten.'}${opts.hc?' Letzter Import am '+when(opts.hc)+'.':''}</p>
 <div class="date-fields"><label>Zeitraum<select id="hcRange">
 <option value="view">Aktuelle Ansicht</option><option value="today">Heute</option><option value="week">Diese Woche</option><option value="recent">Letzte 30 Tage</option>
 <option value="custom">Von … bis …</option><option value="all">Alle Jahre</option>${years.map(y=>`<option value="${y}">${y}</option>`).join('')}</select></label>
 <div class="duo" id="hcCustom" hidden>${input('hcFrom','Von',now,dates)}${input('hcTo','Bis',now,dates)}</div>
 <small id="hcDates" aria-live="polite"></small></div>
 <div class="date-fields"><label>Connect-Version <select id="hcChannel">
 <option value="sideload">Direktinstallation (APK)</option><option value="play">Google Play (interner Test)</option>
 </select></label></div>
 ${btn('health','refresh-cw','Schritte abrufen','primary full')}
 ${btn('health:all','history','Alle Jahre abrufen','secondary full history-btn')}
 ${btn('stepsJson','file-down','Zeitraum als JSON speichern','secondary full history-btn')}
 <p class="note">Connect öffnet sich mit deiner Auswahl. Bestätige dort die Übergabe und prüfe hier den Import. Für ältere Tage braucht Connect deine Verlaufsfreigabe. Der JSON-Export enthält nur bereits gespeicherte Tageswerte.</p>
 <a href="/Fort.Schritt-Connect.apk?v=0.1.5" class="secondary full" download="fort.schritt-Connect-0.1.5.apk">${I('download')} Connect für Android laden · 0.1.5</a>
 <p class="note">Ab Android 14. Für die Zeitraumwahl und Uhrzeiten brauchst du Connect 0.1.5. Minutenwerte bleiben auf diesem Gerät.</p>
 <div class="list">${line('manual','pencil','Tageswert eintragen oder ändern')+line('import','file-up','Datei importieren','CSV oder JSON')+(!hasData()?line('demo','database',demoMode?'Beispieldaten ausblenden':'Beispieldaten anzeigen'):'')}</div>`)
 $('#hcRange').value=preset
 $('#hcChannel').value=connectChannel(read('hcChannel',null))
 chooseHistoryPeriod()
}
function startHealth(arg){
 if(!/android/i.test(navigator.userAgent))throw Error('Öffne fort.schritt auf deinem Android-Handy oder importiere die JSON-Datei.')
 const dayOnly=arg==='day'
 const selected=dayOnly?{from:date,to:date,clock:date,ok:true}:arg==='all'?{allYears:true,ok:true}:chooseHistoryPeriod()
 if(!selected.ok)throw Error('Bitte prüfe den Zeitraum.')
 const {allYears=false,from,to,clock}=selected
 const secret=random()
 write('hcKey',{secret,time:Date.now(),allYears,from,to,clock,dayOnly,screen:{date,u,tab,viewList,statsYear,statsUnit}})
 const params=allYears?'':'&from='+from+'&to='+to+(clock?'&clock='+clock:'')
 location.href=connectIntent(read('hcChannel',null),secret,allYears?'all':dayOnly?'day':'choose',params,location.origin)
}
function clockFor(day){
 if(demoMode)return null
 const profile=read('clock.'+day,null),row=data.days[day]
 return row&&profile?.steps===row[0]&&profile?.stamp===row[1]?profile:null
}
function arrivalClock(day,distance,previousSteps){
 return timeAtDistance(clockFor(day),distance,stride(),previousSteps)
}
function home(){
 show('Zuhause festlegen',`<p>Der Mittelpunkt bleibt lokal. Die Kreise zeigen deine gesamte Gehstrecke als Radius ab diesem Punkt.</p>
 ${btn('pickHome','map-pin','Auf der Karte setzen','primary full')}
 ${btn('gps','locate-fixed','Aktuellen Standort verwenden','secondary full')}
 <h3>Koordinaten</h3>
 ${form('setHome',input('label','Bezeichnung',opts.homeName,'required maxlength="28"')+`<div class="duo">${input('lat','Breitengrad',opts.home[0].toFixed(6),'required inputmode="decimal"')}${input('lon','Längengrad',opts.home[1].toFixed(6),'required inputmode="decimal"')}</div>`)}
 ${btn('resetHome',null,'Wiener Innenstadt verwenden','text')}`)
}
function themeSettings(){
 const place=road?(road.next||road.stops.at(-1)):activeGoal
 const sample=place?`<div class="banner">${postcard(place)}<div class="eyebrow">${I(night?'moon':'sun',17)} ${night?'Nacht':'Tag'}</div><strong>${esc(place.name)}</strong></div>`:`<div class="summary">${skyline(night)}</div>`
 show('Design & Tageszeit',`${sample}${seg('theme',[['city','Wien'],['park','Prater'],['danube','Donau']],opts.theme)}
 <h3>Tageszeit</h3>${seg('light',[['auto','Auto'],['light',I('sun',17)+'Tag'],['dark',I('moon',17)+'Nacht']],opts.light)}
 <p>Im Automatikmodus beginnt der Tag um 7 Uhr und die Nacht um 19 Uhr Wiener Zeit. Tippe auf Tag oder Nacht, um das Motiv zu wechseln.</p>${btn('settings',null,'Fertig','primary')}`)
}
function layers(){
 show('Kartendarstellung',`${check('allRings','Tag, Monat und Jahr gemeinsam einblenden',opts.show)}<p class="note">Der gewählte Zeitraum bestimmt den Zoom. Größere Kreise liegen oft außerhalb des Ausschnitts. Kleinere können unter dem Haus verschwinden.</p>
 ${check('online','Weitere Kartendetails online laden',opts.online)}
 <p class="note">Für weitere Ausschnitte erhält OpenFreeMap die angeforderten Kartenkacheln und deine IP-Adresse. Ohne Online-Karte bleibt die lokale Übersicht verfügbar.</p>
 ${btn('theme','palette','Design & Tageszeit','secondary')}${btn('close',null,'Fertig','primary')}`)
}
function showGoal(g=activeGoal){
 if(!g)return badges()
 plan=g
 show(esc(g.name),`<p class="note">${esc(g.country)} · ${len(g.d)} Luftlinie von ${esc(opts.homeName)}</p>
 <div class="banner">${postcard(g)}<span>${periodLabel()}</span><strong>${remaining(g.d-focus)}</strong><span>${len(focus)} geschafft</span>${progress(focus,g.d)}</div>
 ${milestoneDetail(g)}
 ${g.d>focus?'<p>Für dieses Ziel fehlen noch rund '+int(Math.ceil((g.d-focus)*100000/stride()))+' Schritte.</p>':''}
 ${btn('viewGoal','map-pin','Auf der Karte ansehen','primary')}
 ${g.d>focus?btn('pin','flag',opts.pin[u]===g.name?'Automatisches Ziel verwenden':'Als Ziel festlegen','secondary'):''}
 ${btn('goalRoute','route','Strecke ab Zuhause erstellen','secondary')}${btn('findGoal','search','Anderen Ort suchen','text')}`)
}
function badges(){
 const v=Object.values(rows),total=v.reduce((x,y)=>x+y,0)
 const r=records(rows,now)
 show('Abzeichen',`<div class="duo">${[['footprints','Erster Schritt','1.000 Schritte',total>=1000],['flame','In Schwung','3 Tage am Stück',Object.keys(rows).some(d=>rows[d]>=goal()&&rows[shift(d,-1)]>=goal()&&rows[shift(d,-2)]>=goal())],['trophy','Fünfstellig','10.000 an einem Tag',Math.max(...v)>=10000],['mountain','Gipfelstürmer','20 km an einem Tag',km(Math.max(...v),stride())>=20],['award','Monatsstar','150 km im Monat',km(Math.max(steps[1].steps,r[1][0]?.[1]||0),stride())>=150],['earth','Weltenbummler','1.000 km insgesamt',km(total,stride())>=1000]].map(([ic,n,s,ok])=>`<div class="badge ${ok?'unlocked':''}">${I(ok?ic:'lock-keyhole',30)}<strong>${n}</strong><small>${s}</small></div>`).join('')}</div>
 <p class="note">${demoMode?'Vorschau mit Beispieldaten. ':''}Die Auszeichnungen ergeben sich aus deinen gespeicherten Schritten und deinem Tagesziel.</p>`)
}
function editDay(d=now){
 show('Tageswert',form('manual',input('date','Datum',d,'type="date" min="2000-01-01" max="'+now+'" required')+input('steps','Schritte',data.days[d]?.[0]??'','type="number" step="1" required min="0" max="300000" placeholder="z. B. 8100"')+'<p class="note">Der Wert ersetzt den bisherigen Tag. 0 bedeutet, dass du keine Schritte gegangen bist.</p>')+btn('eraseDay','trash-2','Wert löschen','text'))
}
function backup(){
 show('Export & Import',`<p>Die Sicherung enthält eigene Schritte, Einstellungen, Zuhause und Strecken. Geräte- und Challenge-Schlüssel sowie Beispieldaten bleiben außen vor.</p>
 ${btn('export','file-down','JSON-Sicherung speichern','primary')}
 ${btn('allJson','file-json','Schritte als JSON speichern','secondary')}
 ${btn('csv','download','Schritte als CSV speichern','secondary')}
 ${btn('import','upload','CSV oder JSON importieren','secondary')}
 <p class="note">CSV mit den Spalten „Datum“ und „Schritte“. Als Datum funktioniert 2026-12-01 oder 01.12.2026. Beim Import siehst du vor der Übernahme eine Vorschau.</p>${btn('reset','trash-2','Lokale Daten zurücksetzen','dangerLight')}`)
}
function downloadSteps(from,to){
 const values=stepsInRange(data.days,from,to)
 if(!Object.keys(values).length)throw Error('Keine eigenen Tageswerte im gewählten Zeitraum.')
 saveFile(JSON.stringify(values,null,2),'Schritte_'+from+'_'+to+'.json','application/json')
}
function saveFile(file,name,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([file],{type}))
 a.download=now.replaceAll('-','')+'_FortSchritt_'+name
 a.hidden=true;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function download(csv){
 const file=csv?['Datum;Schritte',...Object.entries(byDay(data.days)).sort().map(([d,n])=>d+';'+n)].join('\\r\\n'):JSON.stringify({app:'Fort.Schritt',version:1,days:byDay(data.days),settings:{home:opts.home,homeName:opts.homeName,light:opts.light,theme:opts.theme,stride:stride(),goal:goal(),routes:opts.routes,show:opts.show,extra:opts.extra,pin:opts.pin}},null,2)
 saveFile(file,csv?'Schritte.csv':'Sicherung.json',csv?'text/csv':'application/json')
}
const coords=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=85&&Math.abs(p[1])<=180
function showHistoryImport(steps){
 const info=previewHistory(steps,data.days)
 const {years,first,last,count,added,changed,same}=info
 const countLabel=years.length===1?'1 Jahr':years.length+' Jahre'
 const decisions=changed?check('overwrite',changed===1?'1 abweichenden Tageswert ersetzen':int(changed)+' abweichende Tageswerte ersetzen',false):''
 const summary=years.map(y=>`<div><b>${y.year}</b><span>${int(y.days)} ${y.days===1?'Tag':'Tage'}</span><span>${int(y.added)} neu</span></div>`).join('')
 show('Import prüfen',`<div class="history-overview"><div>${I('history',18)} Health Connect · ${countLabel}</div>
 <strong>${int(count)} ${count===1?'Tageswert':'Tageswerte'}</strong><span>${short(first)} – ${short(last)}</span></div>
 <div class="history-stats"><span><b>${int(added)}</b>Neu</span><span><b>${int(same)}</b>Identisch</span><span><b>${int(changed)}</b>Abweichend</span></div>
 <details class="history-years" ${years.length<=4?'open':''}><summary>Gefundene Jahre (${years.length})</summary>${summary}</details>
 ${decisions}
 <p class="note">${changed?'Vorhandene Werte bleiben erhalten, solange du das Ersetzen nicht aktivierst.':added?'Fehlende Tage werden ergänzt.':'Alle Tageswerte sind bereits vorhanden.'} Pro Tag zählt ein Wert.</p>
 ${btn('applyImport','check',added||changed?'Übernehmen':'Fertig','primary full')}
 ${added||changed?btn('close',null,'Abbrechen','secondary full'):''}`)
}
function prepareImport(text,hc=false,allYears=false,session=null,profile=null){
 const obj=text.trim().startsWith('{')?JSON.parse(text):{},s=obj.app==='Fort.Schritt'?obj.settings:null
 const steps=s&&obj.days&&Object.keys(obj.days).length===0?{}:parseSteps(text,now)
 const days=Object.keys(steps).sort(),dupes=days.filter(d=>data.days[d]?.[0]!=null).length
 if(s&&(!coords(s.home)||typeof s.homeName!=='string'||!Number.isInteger(s.stride)||s.stride<30||s.stride>150||!Number.isInteger(s.goal)||s.goal<100||s.goal>150000||!['city','park','danube'].includes(s.theme)||!['auto','dark','light'].includes(s.light)||!Array.isArray(s.routes)||s.routes.some(r=>typeof r.name!=='string'||!Array.isArray(r.points)||r.points.length<2||r.points.length>100||!r.points.every(coords))))throw Error('Einstellungen der Sicherung sind ungültig.')
 if(s)for(const route of s.routes)routeStart(route.startDate)
 if(session?.from&&days.some(d=>d<session.from||d>session.to))throw Error('Der Abruf hat einen anderen Zeitraum geliefert. Bitte aktualisiere Connect auf 0.1.5.')
 pending={steps,s,hc,allYears,session,profile}
 if(allYears)return showHistoryImport(steps)
 show('Import prüfen',`<h3>${days.length} ${days.length===1?'Tageswert':'Tageswerte'}</h3>${days.length?'<p>'+short(days[0])+(days.length>1?' bis '+short(days.at(-1)):'')+'</p>':''}${dupes?check('overwrite',dupes===1?'Vorhandenen Wert ersetzen':dupes+' vorhandene Werte ersetzen',true):''}${s?check('restore','Einstellungen und Strecken ersetzen',true):''}${profile?`<p>Mit Minutenwerten für ${short(profile.day)}. Die Uhrzeiten werden nur auf diesem Gerät berechnet.</p>`:session?.clock?'<p>Für diesen Tag liegen keine Minutenwerte vor. Die Tagessummen kannst du trotzdem übernehmen.</p>':''}<p>Andere Tage bleiben erhalten. Beispieldaten werden ausgeblendet.</p>${btn('applyImport','check','Übernehmen','primary')}${btn('close',null,'Abbrechen','secondary')}`)
}
function applyImport(){
 const {steps,s,hc,allYears,session,profile}=pending,stamp=Date.now()
 const overwrite=allYears?!!$('#overwrite')?.checked:$('#overwrite')?.checked!==false
 data.days=importedDays(data.days,steps,overwrite,stamp)
 if(s&&$('#restore').checked){
  opts.home=s.home;opts.homeName=s.homeName.slice(0,28);opts.light=s.light;opts.theme=s.theme;opts.show=!!s.show;opts.routes=s.routes.map(r=>({name:r.name.slice(0,48),startDate:routeStart(r.startDate),points:r.points,names:r.points.map((_,i)=>typeof r.names?.[i]==='string'?r.names[i].slice(0,80):''),id:random().slice(0,12)}));opts.routeId=opts.routes[0]?.id
  opts.extra=Array.isArray(s.extra)?s.extra.filter(a=>Array.isArray(a)&&typeof a[0]==='string'&&coords(a.slice(1,3))&&/^[A-Z]{2}$/.test(a[3])).slice(0,100):[]
  opts.pin=s.pin&&typeof s.pin==='object'?s.pin:{};prefset('stride',s.stride);prefset('goal',s.goal)
 }
 let message='Daten übernommen.'
 if(hc){
  opts.hc=stamp
  const monday=week(now)[0]
  if(importedThisWeek(steps,data.days,monday,now))opts.hcWeek=monday
  else opts.hcWeek??=''
  if(profile&&profile.steps===data.days[profile.day]?.[0]){
   try{write('clock.'+profile.day,{...profile,stamp:data.days[profile.day][1]})}
   catch{message='Tageswerte übernommen. Zu wenig Speicher für Minutenwerte.'}
  }
 }
 opts.blank=true;pending=null;date=Object.keys(hc?steps:byDay(data.days)).sort().at(-1)||now
 if(hc&&date.slice(0,4)!==now.slice(0,4)&&u!==3)u=2
 statsYear='all';resetStats();if(!journey())mode='circle';tab=0
 const screen=session?.screen
 if(screen&&valid(screen.date)&&screen.date<=now&&[0,1,2,3].includes(screen.tab)&&[0,1,2,3].includes(screen.u)){
  tab=screen.tab;u=screen.u;date=screen.date;viewList=screen.viewList==='done'?'done':'next'
  statsYear=screen.statsYear;statsUnit=screen.statsUnit
 }
 close();changed();toast(message)
}
function routeDateButton(r,index){
 const label=r.startDate?'Ab '+short(r.startDate):'Startdatum'
 const hint='Startdatum für '+esc(r.name)+(r.startDate?' ändern, ab '+short(r.startDate):' festlegen')
 return `<button type="button" class="route-date" data-a="routeDate${index==null?'':':'+index}" aria-label="${hint}" title="${hint}">${I(r.startDate?'calendar-check':'calendar-days',16)}${label}</button>`
}
function routeDateFields(r){
 return `<div class="date-fields">
 ${input('startDate','Schritte zählen ab (optional)',r.startDate||'','lang="de-AT" type="date" min="2000-01-01" max="2099-12-31" aria-describedby="startHint"')}
 <div class="buttons">${btn('setStart:today','calendar-days','Heute','secondary')}${btn('setStart:clear','rotate-ccw','Alle Tage','secondary')}</div>
 <small id="startHint">Der Starttag zählt mit. Ohne Datum zählen alle erfassten Tage.</small>
 </div><output id="routePreview" aria-live="polite"></output>`
}
function previewStart(){
 displayField($('[name=startDate]'))
 const start=$('[name=startDate]').value
 const output=$('#routePreview')
 if(start&&!valid(start)){output.textContent='Bitte prüfe dein Startdatum.';return}
 const {steps,count}=sum(rows,start||'2000-01-01',now)
 const title=start>now?'Start am '+short(start):start?'Gesamt ab '+short(start):'Gesamt · alle Tage'
 const results=count||start>now?int(steps)+' Schritte · '+len(km(steps,stride())):'Noch keine Tageswerte'
 output.innerHTML=`${I('footprints',22)}<span><small>${demoMode?'Beispieldaten · ':''}${title}</small><b>${results}</b></span>`
}
let dateEditor=null
function editStart(arg){
 const route=arg==null?journey():opts.routes[+arg]
 if(!route)return
 dateEditor={route,fromList:arg!=null}
 show('Startdatum',form('startForm',`<strong class="route-name">${esc(route.name)}</strong>`+routeDateFields(route)))
 previewStart()
}
function saveRouteDialog(){
 const distance=splitRoute(draft.points,0).total
 if(draft.points.length<2||distance<.001)throw Error('Setze mindestens zwei verschiedene Punkte.')
 show('Strecke speichern',form('routeForm',input('name','Name der Strecke',draft.name||'Meine Strecke','required maxlength="48"')
  +`<small>${len(distance)} · ${draft.points.length} Wegpunkte</small>`+routeDateFields(draft)))
 previewStart()
}
function routes(){
 show('Meine Strecken',`<p>Setze deine Wegpunkte auf der Karte und wähle für jede Strecke ein Startdatum. „Gesamt“ zeigt dir alle Schritte seit dem Start.</p>
 ${btn('newRoute','plus','Strecke zeichnen','primary')}
 <div class="list">${opts.routes.map((r,i)=>`<div class="saved-route">
 ${btn('chooseRoute:'+i,'route',`<span>${esc(r.name)}<small>${len(splitRoute(r.points,0).total)} · ${r.points.length} Punkte</small></span>`,'line')}
 ${routeDateButton(r,i)}</div>`).join('')}</div>
 ${journey()?`<h3>${esc(journey().name)}</h3><div class="buttons">${btn('editRoute','pencil','Bearbeiten','secondary')}${btn('deleteRoute','trash-2','Löschen','dangerLight')}</div>`:''}`)
}
function addPoint(p,name=''){
 if(draft.points.length>=100){if(modal.open)throw Error('Maximal 100 Wegpunkte.');return toast('Maximal 100 Wegpunkte.')}
 removed=[];draft.points.push(p);draft.names.push(name)
 if(name)close()
 render(!!name)
}
function pointOptions(i){
 if(!draft?.points[i])return
 const label=draft.names[i]
 show('Wegpunkt '+(i+1),`<p>${label?esc(label)+' · ':''}${draft.points[i].map(n=>n.toFixed(5)).join(' · ')}</p>
 ${btn('removePoint:'+i,'trash-2','Punkt entfernen','danger')}${btn('close',null,'Abbrechen','secondary')}`,true)
}
function pointList(){
 show('Wegpunkte',`<p>Wähle eine Nummer zum Entfernen. Ziehe einen Punkt auf der Karte, um ihn zu verschieben.</p><div class="list">${draft.points.map((p,i)=>line('pickPoint:'+i,'map-pin',(i+1)+'. '+esc(draft.names[i]||(i===0?'Start':i===draft.points.length-1?'Ziel':'Wegpunkt')),p.map(n=>n.toFixed(5)).join(' · '))).join('')}</div>`)
}
function beginRoute(r=null){
 close();tab=0;mini=expanded=false;mode='route';homeDraft=null
 removed=[];draft=prepareDraft(r||{points:[opts.home],names:[opts.homeName],name:'',id:random().slice(0,12)})
 render(false);if(r)map.fit()
}
function placeSearch(route=false){
 show(route?'Wegpunkt hinzufügen':'Reiseziel suchen',input('city','Stadt oder Wahrzeichen','','placeholder="z. B. Teheran" autocomplete="off"')+'<div class="searchlist" id="results"></div>')
 const el=$('[name=city]')
 function results(){
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'')
  const s=norm(el.value),choices=[...cityList,...cityData].filter(a=>norm(a[0]).includes(s)&&a[3]!=='-99')
  const found=[];for(const c of choices){if(found.length>25)break;if(!found.some(a=>a[0]===c[0])&&(!c[3]||/^[A-Z]{2}$/.test(c[3])))found.push(c)}
  $('#results').innerHTML=found.map(([n,y,x],i)=>line('city:'+i,'map-pin',esc(n),len(dist(opts.home,[y,x])))).join('')||'<p>Kein Treffer im Ortsverzeichnis.</p>'
  $('#results').onclick=e=>{
   const a=e.target.closest('button');if(!a)return
   const c=found[Number(a.dataset.a.split(':')[1])],p=c.slice(1,3)
   if(route){if(draft.points.length>=100)return error(Error('Maximal 100 Wegpunkte.'));addPoint(p,c[0])}
   else{
    if(dist(opts.home,p)<.07)return error(Error('Das ist bereits dein Mittelpunkt.'))
    if(!goalList.some(g=>g.name===c[0])){opts.extra.push(c.slice(0,4));settings();calculate()}
    showGoal(goalList.find(g=>g.name===c[0]))
   }
  }
 }
 el.oninput=results;results();el.focus()
 if(!cityData.length)fetch('/data/cities.json').then(r=>r.json()).then(a=>{cityData=a;if($('#results'))results()}).catch(()=>{})
}

let proposed='',queuedInvite='',joiningSeries=false,pairParts,confirmed=null
const nickname=()=>input('nick','Dein Anzeigename',opts.nick||'','required maxlength="24" autocomplete="nickname" placeholder="Spitzname"')
const fair=`<p class="note">Die Gruppe sieht deinen Anzeigenamen, die Gesamtstrecke und bis zu welchem Tag Daten vorliegen. Es zählen auch manuell erfasste Schritte. Nur der erste Zieleinlauf, der während der Runde gemeldet wird, gewinnt. Bis 48 Stunden nach Rundenende kann sich die Enddistanz noch ändern.</p>`
function createRace(kind){
 viewRace=''
 proposed=kind
 const custom=kind==='custom',w=kind==='week'
 const [a,b]=w?week(now):range(now,1)
 const fields=custom?input('name','Name der Challenge','','required maxlength="52" placeholder="Unser Wettlauf nach Graz"')+input('target','Ziel in km','50','required type="number" step="0.1" min="0.1" max="20000"')+`<div class="duo">${input('start','Beginn',now,'type="date" min="'+now+'" required')}${input('end','Ende',shift(now,13),'type="date" min="'+now+'" required')}</div>`:`<p>${w?35:150} km · ${short(a)} – ${short(b)}</p>`
 const repeat=`<div class="repeat-panel">${check('repeatRace','Automatisch wiederholen',false)}
 <small id="repeatHint"></small></div>`
 show(custom?'Neue Challenge':'Gemeinsame '+scheduledTitle(kind),form('createRace',fields+repeat+nickname()+fair,'Rennen erstellen'))
 repeatHint()
}
function repeatHint(){
 const [start,end]=proposed==='custom'?[$('[name=start]').value,$('[name=end]').value]:proposed==='week'?week(now):range(now,1)
 const hint=$('#repeatHint')
 if(!valid(start)||!valid(end)||end<start){hint.textContent='Wähle zuerst den Zeitraum.';return}
 const label=repeatLabel({kind:proposed,start,end})
 hint.textContent=label+' · '+($('#repeatRace').checked?'Nächster Start am '+short(shift(end,1))+'. Die Gruppe bleibt, alle starten wieder bei 0 km.':'Aktivieren, um mit derselben Gruppe weiterzumachen.')
}
async function previewInvite(invite){
 if(!/^[a-f0-9]{32}$/.test(invite))throw Error('Bitte gib einen gültigen Einladungslink oder Code ein.')
 const r=await api('preview',{invite})
 if(data.races[r.id]?.[0])return raceDetails(r.id)
 queuedInvite=invite;joiningSeries=r.repeat
 const notice=r.repeat?`<div class="repeat-panel"><strong>${I('refresh-cw',17)} ${r.cadence}</strong><small>Mit deinem Beitritt nimmst du auch an den folgenden Runden teil und teilst deine jeweilige Distanz mit der Gruppe. Du kannst jederzeit aussteigen.</small></div>`:''
 show('Einladung',`<h3>${esc(r.name)}</h3><p>${len(r.target/1000)} · ${short(r.start)} – ${short(r.end)}</p>`+notice+(now>r.end?'<p>Dieses Rennen ist beendet.</p>':form('joinRace',nickname()+fair,r.repeat?'Serie beitreten':'Challenge beitreten')))
}
async function getRace(id,op='score'){
 const r=data.races[id]?.[0];if(!r)throw Error('Kein Zugang zu diesem Rennen.')
 const access={id,token:r.token}
 const report=round=>raceReport(byDay(data.days),round,stride(),now)
 const score=round=>{
  const value=report(round)
  return value?api('score',{...access,roundStart:round.start,...value}):api('status',access)
 }
 const known=activity[id]||r
 const active=period=>period.start<=now&&now<=period.end
 let res=op==='score'?(active(known)?await score(known):await api('status',access)):await api(op,access)
 // On rollover the server selects the range before we send any new total.
 if((op==='score'&&res.start!==known.start||op==='repeat'||op==='continue')&&active(res))res=await score(res)
 if(op==='score'){
  let updateDisplayed=false
  for(const round of res.graceRounds||[]){
   const value=report(round)
   if(!value||round.through>value.through||round.through===value.through&&round.distance===value.distance)continue
   try{
    await api('lateScore',{...access,roundStart:round.start,...value})
    updateDisplayed=true
   }catch(e){if(e.status!==409)throw e} // Deadline may expire between requests.
  }
  if(updateDisplayed)res=await api('status',access)
 }
 if(op!=='leave'&&data.races[id]?.[0]?.token===r.token)activity[id]=res
 return res
}
async function refreshRaces(quiet=true){
 if(refreshJob)return refreshJob
 const ids=Object.keys(data.races).filter(id=>data.races[id][0]&&(tab===2||!activity[id]||activity[id].repeat||activity[id].end>=now||lateRoundOpen(activity[id].end,now,Date.now())))
 if(!ids.length)return
 refreshJob=(async()=>{
  for(const id of ids){
   try{await getRace(id)}catch(e){
    if(e.status===404){data.races[id]=[null,Date.now()];save();if(!quiet)toast('Das Rennen wurde aufgelöst.')}
    else if(!quiet)throw e
   }
  }
  if(tab===2)render()
  if(viewRace&&modal.open&&activity[viewRace])raceCard(activity[viewRace])
 })().finally(()=>refreshJob=null)
 return refreshJob
}
async function raceDetails(id){
 const r=await getRace(id)
 raceCard(r)
}
const raceTime=ms=>new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',dateStyle:'short',timeStyle:'short'}).format(ms)
function graceNotice(r){
 return r.graceUntil>Date.now()?`<p class="race-grace note"><strong>Vorläufiger Endstand</strong><small>Enddistanzen können bis ${raceTime(r.graceUntil)} Uhr (Wien) nachgetragen werden. Der Sieg ändert sich dadurch nicht.</small></p>`:''
}
function raceRanking(r){
 return `<div class="race-standings">${r.players.map((p,i)=>{
  const updated=p.through?'Daten bis '+short(p.through):''
  const state=p.unreported?'Noch nicht synchronisiert':p.finish?'Im Ziel · '+raceTime(p.finish):Math.floor(p.distance/r.target*100)+' %'
  return `<div class="race-standing ${p.me?'my-row':''}"><span class="race-position ${!p.unreported&&i<3?'position-'+(i+1):''}">${p.unreported?'–':i+1}</span>
   <div class="race-person"><strong>${esc(p.nickname)}${p.me?' <span class="race-me">(du)</span>':''}</strong>
   <small>${state}${updated?' · '+updated:''}</small></div>
   <b>${p.unreported?'–':len(p.distance/1000)}</b>
   ${p.unreported?'':progress(p.distance,r.target)}</div>`
 }).join('')}</div>`
}
function repeatControl(r){
 if(r.pending)return `<div class="repeat-panel"><strong>${I('refresh-cw',17)} ${r.cadence} weitermachen?</strong>
 <small>Deine Gruppe spielt weiter. Bestätige einmalig, um ab der aktuellen Runde dabei zu sein.</small>
 ${btn('continue:'+r.id,'check','Weitere Runden mitmachen','primary full')}</div>`
 if(!r.repeat&&!r.owner)return ''
 const next=r.repeat?'Nächste Runde ab '+short(shift(r.end,1))+' mit derselben Gruppe.':r.series?'Die automatische Wiederholung ist beendet.':'Mit derselben Gruppe und demselben Ziel weitermachen.'
 return `<div class="repeat-panel"><strong>${I('refresh-cw',17)} ${r.repeat?r.cadence:'Wiederholung aus'}</strong>
 <small>${next}</small>
 ${r.owner?btn((r.repeat?'stopRepeat:':'repeat:')+r.id,null,r.repeat?'Wiederholung beenden':'Automatisch wiederholen','secondary full'):''}</div>`
}
function raceCard(r){
 viewRace=r.id
 const win=r.players.find(p=>p.finish)
 const lastOpen=r.graceRounds?.some(round=>round.start===r.previous)
 show('Rennübersicht',`<div class="race-details ${raceType(r.kind)}">${compactRace(r,true,true)}${graceNotice(r)}
 ${!win&&now>r.end?`<p class="note">Niemand hat das Ziel während der Runde gemeldet.</p>`:''}
 ${r.pending?repeatControl(r):''}
 <div class="between race-standing-head"><strong>Rangliste</strong>${ico('race:'+r.id,'refresh-cw','Aktualisieren')}</div>
 ${raceRanking(r)}
 ${r.previous?btn('past:'+r.previous,'history',lastOpen?'Vorige Runde · vorläufig':'Frühere Runden','secondary full'):''}
 ${r.pending?'':repeatControl(r)}
 ${r.owner?btn('invite:'+r.id,'user-plus','Freunde einladen','primary full'):''}
 <p class="note">Dein Stand wird beim Öffnen und beim Einlesen neuer Daten aktualisiert. Gewinnen kann nur, wer das Ziel während der Runde meldet.</p>
 ${btn('leave:'+r.id,null,r.owner?'Challenge löschen':'Challenge verlassen','text')}</div>`)
}
async function pastRound(id,roundStart){
 const r=await api('history',{id,roundStart,token:data.races[id][0].token})
 viewRace=''
 show('Frühere Runden',`<div class="race-details ${raceType(r.kind)}"><div class="between round-nav">
 ${ico('olderRound:'+r.previous,'chevron-left','Vorherige Runde','navbtn',r.previous?'':'disabled')}
 <strong>Runde wählen</strong>
 ${ico('olderRound:'+r.next,'chevron-right','Nächste Runde','navbtn',r.next?'':'disabled')}</div>
 ${compactRace(r,true,true)}${graceNotice(r)}${raceRanking(r)}
 ${btn('race:'+id,'refresh-cw','Zur aktuellen Runde','secondary full')}</div>`)
 $('#dialogBody').dataset.history=id
}
function changeRepeat(id,op){
 const r=activity[id],stop=op==='stop',join=op==='continue'
 const title=stop?'Wiederholung beenden?':join?'Weitere Runden mitmachen?':'Automatisch wiederholen?'
 const text=stop?'Die aktuelle Runde endet am '+short(r.end)+'. Bisherige Ergebnisse bleiben erhalten.':
  r.cadence+' · '+len(r.target/1000)+' pro Runde. '+(join?'Ab der aktuellen Runde teilst du deine Distanz automatisch mit der Gruppe, bis du die Challenge verlässt.':'Alle starten pro Runde bei 0 km. Bisherige Mitspieler bestätigen die Teilnahme einmal in der App. Der Einladungslink bleibt gültig.')
 ask(title,text,stop?'Beenden':join?'Mitmachen':'Aktivieren',async()=>{
  const result=await getRace(id,op)
  render();raceCard(result)
 },false)
}
function shareDialog(title,fragment,description,isDevice=false){
 viewRace=''
 codeURL=location.origin+'/#'+fragment
 const gen=qr(0,'M');gen.addData(codeURL);gen.make()
 show(title,`<p>${description}</p><div class="sharing">${gen.createSvgTag(4,15)}</div>
 ${input('link','Link',codeURL,'readonly')}
 <div class="buttons">${btn('copy','copy','Kopieren','secondary')}${navigator.share?btn('share','share-2','Teilen','primary'):''}</div>
 ${isDevice?'<p class="note">Dieser private Link enthält den Schlüssel für deine Daten. Öffne ihn nur auf einem eigenen Gerät. Er ist einmalig und 10 Minuten gültig.</p>':btn('rotate:'+fragment.split('.')[1],null,'Bisherigen Link ungültig machen','text')}`)
}
function invite(r){
 shareDialog('Freunde einladen','race='+r.invite+'.'+r.id,'Über diesen Link können andere deiner Challenge „'+esc(r.name)+'“ beitreten. Teile ihn nur mit deiner Gruppe.')
}
const deviceInput=()=>input('device','Gerätename',opts.deviceName,'required maxlength="36"')
const privacy=`<p class="note">Schritte, Tagesziel, Schrittlänge und Challenge-Zugänge werden verschlüsselt über den Server zusammengeführt. Bei Änderungen am selben Tag zählt der zuletzt gespeicherte Wert. Zuhause, Strecken und Design bleiben lokal. Gerätenamen und letzte Verbindung sind am Server lesbar.</p>`
function devices(){
 show('Geräte verbinden',`${dev?`<div class="between"><strong>${esc(opts.deviceName)}</strong>${ico('rename','pencil','Gerät umbenennen')}</div>
 <small>${lastSync?'Letzter Abgleich am '+when(lastSync):'Noch kein Abgleich'}</small>${check('auto','Automatisch abgleichen',opts.auto)}
 ${btn('sync','refresh-cw','Jetzt abgleichen','primary')}
 ${deviceList.map(d=>`<div class="device">${I('monitor-smartphone')}<span>${esc(d.label)}${d.id===dev.id?' (hier)':''}<small>${when(d.updated)}</small></span>${ico('unlink:'+d.id,'link-2-off','Gerät trennen')}</div>`).join('')}
 ${btn('pair','qr-code','Weiteres Gerät koppeln','secondary')}
 ${btn('drop',null,'Alle trennen und Serverkopie löschen','text')}`:`${privacy}${form('register',deviceInput(),'Kopplungslink erstellen')}
 ${btn('pastePair','link','Link von anderem Gerät eingeben','secondary')}`}${dev?privacy:''}`)
}
async function sync(){
 if(!dev)return
 if(syncJob)return syncJob
 const initial=dev
 syncJob=exchange(dev,()=>data,d=>{if(dev===initial){data=d;save()}}).then(list=>{
  if(dev===initial){deviceList=list;lastSync=Date.now();write('lastSync',lastSync);if(!draft&&!homeDraft)render(false);refreshRaces()}
 }).catch(e=>{if(e.status===403&&dev===initial){forgetDevice();toast('Gerätekopplung beendet. Deine lokalen Daten bleiben erhalten.')}throw e}).finally(()=>syncJob=null)
 return syncJob
}
function forgetDevice(){dev=null;deviceList=[];lastSync=0;write('device',null);write('lastSync',0)}
async function pair(){
 const {code}=await api('pair',{token:dev.token})
 shareDialog('Gerät koppeln','pair='+code+'.'+dev.secret,'Scanne den QR-Code mit der Kamera deines zweiten Geräts oder öffne dort den Link.',true)
}
function connectDialog(s){
 if(dev)throw Error('Dieses Gerät ist schon gekoppelt. Trenne es, bevor du es neu verbindest.')
 if(!/^[a-f0-9]{64}\\.[a-f0-9]{64}$/.test(s))throw Error('Ungültiger Kopplungslink.')
 pairParts=s.split('.')
 show('Dieses Gerät koppeln',privacy+form('connect',deviceInput()+check('autoConnect','Automatisch abgleichen',opts.auto),'Verbinden und zusammenführen'))
}
function changed(){
 const before=!demoMode&&activeGoal,unitBefore=u
 save();render(true)
 const reached=before&&goalList.find(g=>g.name===before.name&&g.d===before.d)?.reached
 if(reached&&unitBefore===u&&tab===0&&mode==='circle'&&hasData()){
  setTimeout(()=>{if(!modal.open)show('Ziel erreicht!', '<div class="banner">'+postcard(before)+'<span>Am '+short(reached)+'</span><strong>'+esc(before.name)+'</strong><span>'+len(before.d)+' ab '+esc(opts.homeName)+'</span></div><p>Du hast die Entfernung bis '+esc(before.name)+' geschafft.</p>'+btn('goals','flag','Weitere Ziele','primary')+btn('close',null,'Zur Karte','secondary'))},500)
 }
 if(dev&&opts.auto)sync().catch(error)
 refreshRaces()
}
function ask(title,desc,yes,fn,destructive=true){
 viewRace='';confirmed=fn
 show(title,`<p>${desc}</p><div class="buttons">${btn('close',null,'Abbrechen','secondary')}${btn('confirmed',null,yes,destructive?'danger':'primary')}</div>`)
}
function go(t){
 close();tab=t;draft=homeDraft=null;mini=expanded=false;spaceView=false;cosmosZoom=null
 if(mode==='route'&&!journey())mode='circle'
 if(opts.travelMode!==mode){opts.travelMode=mode;settings()}
 render(true);if(tab===2)refreshRaces()
}
function setHome(p,name){
 if(!coords(p))throw Error('Bitte prüfe die Koordinaten.')
 opts.home=p;opts.homeName=name||'Zuhause';opts.pin={};mode='circle';settings();go(0)
}
async function submit(id,v){
 const n=x=>Number(String(x).replace(',','.'))
 if(id==='setHome')setHome([n(v.lat),n(v.lon)],v.label)
 if(id==='manual'){
  const steps=parseSteps(JSON.stringify({[v.date]:n(v.steps)}),now)
  data.days[v.date]=[steps[v.date],Date.now()];opts.blank=true;date=v.date;close();changed();toast('Tageswert gespeichert')
 }
 if(id==='personalGoalForm'){
  const steps=n(v.steps)
  if(!isPersonalPeriod(v.kind)||!isPersonalGoal(steps))throw Error('Bitte gib eine gültige Schrittzahl ein.')
  opts.personalGoals={...opts.personalGoals,[v.kind]:steps}
  settings();close();render();toast('Schrittziel gespeichert');return
 }
 if(id==='profile'){
  prefset('stride',n(v.stride));prefset('goal',n(v.goal));close();changed()
 }
 if(id==='dateForm'){if(!valid(v.d)||v.d>now)throw Error('Bitte wähle ein gültiges Datum.');date=v.d;close();render(true,true)}
 if(id==='startForm'){
  const {route,fromList}=dateEditor
  route.startDate=routeStart(v.startDate)
  settings();dateEditor=null;close();render(true)
  if(fromList)routes()
  else toast(route.startDate?'Schritte zählen ab '+short(route.startDate)+'.':'Alle erfassten Tage zählen.')
 }
 if(id==='routeForm'){
  draft.startDate=routeStart(v.startDate)
  draft.name=v.name.trim()||'Meine Strecke'
  const idx=opts.routes.findIndex(r=>r.id===draft.id)
  if(idx>=0)opts.routes[idx]=draft;else opts.routes.push(draft)
  opts.routeId=draft.id;settings();draft=null;mode='route';viewList='next';go(0)
 }
 if(id==='checkInvite')return previewInvite(v.link.trim().split('race=').at(-1).split('.')[0])
 if(id==='createRace'||id==='joinRace'){
  const token=random(),r=await api(id==='createRace'?'create':'join',{token,nick:v.nick,repeat:id==='createRace'?$('#repeatRace').checked:joiningSeries,kind:proposed,name:v.name,start:v.start,end:v.end,target:Math.round(n(v.target)*1000),invite:queuedInvite})
  opts.nick=v.nick;data.races[r.id]=[{...r,token},Date.now()];tab=2;close();changed()
  await raceDetails(r.id)
 }
 if(id==='register'||id==='connect'){
  const token=random(),secret=id==='register'?random():pairParts[1]
  const {id:did}=await api(id,{token,label:v.device,...(id==='register'?{payload:await seal(secret,data)}:{code:pairParts[0]})})
  dev={id:did,token,secret};write('device',dev);opts.deviceName=v.device;if(id==='connect')opts.auto=$('#autoConnect').checked
  settings();await sync()
  if(id==='register')await pair();else devices()
 }
 if(id==='rename'){await api('rename',{token:dev.token,label:v.device});opts.deviceName=v.device;settings();await sync();devices()}
 if(id==='pastePair')connectDialog(v.link.trim().split('pair=').at(-1))
}
async function action(key,arg,el){
 if(['tab','goals','unit','bar','record','back','next','today','mode','goalMode','chooseRoute','editRoute','routeMap','part','newRoute','pin','applyImport','homeSettings','pickHome'].includes(key)){
  highlighted=null;selectedStop=null
 }
 switch(key){
  case 'close':close();break
  case 'applyPwaUpdate':if(draft||homeDraft)toast('Bitte beende zuerst deine Kartenbearbeitung.');else location.reload();break
  case 'confirmed':close();await confirmed();break
  case 'share-app':
   if(await shareApp()==='fallback')
    show('fort.schritt teilen', '<p>Teile den öffentlichen App-Link. Deine Schritte und Strecken bleiben privat.</p>'
     +input('appLink','App-Link',APP_SHARE_URL,'readonly')
     +btn('copy-app-link','copy','Link kopieren','primary full'),true)
   break
  case 'copy-app-link':{
   try{await navigator.clipboard.writeText(APP_SHARE_URL);el.textContent='Link kopiert'}
   catch{const link=$('[name=appLink]');link.focus();link.select();el.textContent='Link zum Kopieren markiert'}
   break
  }
  case 'settings':options();break
  case 'source':source(arg);break
  case 'skipWeek':opts.skipWeek=week(now)[0];settings();weeklyPrompt();break
  case 'stepsJson':{const selection=chooseHistoryPeriod();if(selection.ok)downloadSteps(selection.from,selection.to);break}
  case 'allJson':downloadSteps('2000-01-01',now);break
  case 'tab':go(+arg);break
  case 'goals':go(1);break
  case 'unit':u=+arg;spaceView=false;cosmosZoom=null;render(true,true);break
  case 'spaceView':if(canCosmos()){spaceView=arg==='space';cosmosZoom=null;render(true,true)}break
  case 'cosmosZoom':if(inCosmos()){let m=cosmos();cosmosZoom=Math.max(m.autoStage,Math.min(2,m.stage+(arg==='out'?1:-1)));if(cosmosZoom===m.autoStage)cosmosZoom=null;render(false)}break
  case 'cosmosDetail':if(inCosmos())cosmosDetail();break
  case 'bar':date=arg;u=u===2?1:0;render(true,true);break
  case 'record':
   date=arg;u=statsUnit
   // A global record must open at its full value, even before a route began.
   if(road?.startDate>range(date,u)[0])mode='circle'
   go(0);break
  case 'back':case 'next':{
   const next=shift(date,key==='back'?-1:1,u)
   date=range(next,u)[0]===range(now,u)[0]?now:next<now?next:now
   if(date<'2000-01-01')date='2000-01-01';render(true,true);break}
  case 'date':show('Zeitraum wählen',form('dateForm',input('d','Datum im gewünschten Zeitraum',date,'type="date" required min="2000-01-01" max="'+now+'"'),'Anzeigen')+btn('today','calendar-days','Zum aktuellen Zeitraum','secondary'));break
  case 'today':date=now;close();render(true,true);break
  case 'grip':if(!draft&&!homeDraft){expanded=!expanded;mini=false;render(true)}break
  case 'fitAll':map.fit(true,true);break
  case 'contributions':if(road)partsDetail();break
  case 'part':{
   const p=road.report.parts[+arg]
   const title=stageTitle(p),absolute=tab===1&&u!==3
   if(absolute)u=3
   close();go(0)
   $('#sectionFocus').innerHTML=`<i style="background:${p.ink}"></i>${title} · ${len(p.distance)}${I('x',15)}`
   map.section(+arg,absolute?p:null)
   break
  }
  case 'fit':render();map.fit(true);break
  case 'plus':case 'minus':map.zoom(key==='plus'?1:-1);break
  case 'layers':layers();break
  case 'theme':if(arg){opts.theme=arg;settings();render()}themeSettings();break
  case 'light':opts.light=arg;settings();render();themeSettings();break
  case 'profile':show('Deine Ziele',form('profile',input('stride','Schrittlänge in cm',stride(),'type="number" min="30" max="150" step="1" required')+input('goal','Tagesziel in Schritten',goal(),'type="number" min="100" max="150000" required')+'<p class="note">Alle Kilometer sind Schätzungen aus der Zahl deiner Schritte und dieser Schrittlänge. Änderungen gelten auch rückwirkend.</p>'));break
  case 'streak':show('Deine Serie',`<h3>${streak(rows,now,goal())} Tage in Folge</h3><p>Jeder Tag mit mindestens ${int(goal())} Schritten zählt. Für heute hast du noch bis Mitternacht Zeit.</p>${progress(rows[now]||0,goal())}<small>Heute ${int(rows[now]||0)} von ${int(goal())} Schritten</small>${btn('profile','target','Tagesziel ändern','secondary')+btn('badges','award','Alle Abzeichen','primary')}`);break
  case 'home':if(mode==='route')routes();else home();break
  case 'homeSettings':home();break
  case 'pickHome':close();homeDraft={p:opts.home,name:opts.homeName};mode='circle';tab=0;draft=null;mini=expanded=false;render(true);break
  case 'saveHome':setHome(homeDraft.p,homeDraft.name);break
  case 'gps':
   if(!navigator.geolocation)throw Error('Standort nicht verfügbar. Verwende die Karte.')
   navigator.geolocation.getCurrentPosition(p=>{if(!modal.open)return;close();tab=0;mini=expanded=false;draft=null;mode='circle';homeDraft={p:[p.coords.latitude,p.coords.longitude],name:'Zuhause'};render(true)},()=>error(Error('Der Standort konnte nicht ermittelt werden. Bitte setze das Haus auf der Karte.')),{enableHighAccuracy:true,timeout:14000});break
  case 'resetHome':setHome(DEFAULT,'Wien');break
  case 'manual':editDay(date);break
  case 'eraseDay':{let d=$('#manual [name=date]').value;if(!valid(d)||data.days[d]?.[0]==null)throw Error('Für diesen Tag ist kein eigener Wert vorhanden.');ask('Tag löschen?',short(d)+' wird auch auf gekoppelten Geräten entfernt.','Löschen',()=>{data.days[d]=[null,Date.now()];localStorage.removeItem('fort.clock.'+d);changed()});break}
  case 'demo':opts.blank=demoMode;close();settings();render(true);break
  case 'backup':backup();break
  case 'import':$('#pick').value='';$('#pick').click();break
  case 'applyImport':applyImport();break
  case 'csv':case 'export':download(key==='csv');break
  case 'reset':if(dev)throw Error('Trenne dieses Gerät vor dem Zurücksetzen unter „Geräte verbinden“.');if(Object.values(data.races).some(([r])=>r))throw Error('Verlasse oder lösche zuerst deine Challenges, damit du den Zugriff nicht verlierst.');ask('Lokal zurücksetzen?','Alle lokalen Einstellungen, Schritte und Strecken gehen verloren.','Zurücksetzen',()=>{for(const k of Object.keys(localStorage))if(k.startsWith('fort.'))localStorage.removeItem(k);location.reload()});break
  case 'earth':earthDetail();break
  case 'stats':statsUnit=+arg;resetStats();render();break
  case 'annual':if(statsYear==='all')annualYear=arg;else statsYear=arg;statsUnit=2;resetStats();render();break
  case 'mapTotal':{
   const years=recordedYears(rows,now)
   const selected=selectedYear(years)
   mode='circle';highlighted=null;u=statsUnit===2?2:3;date=u===2?selected?.last||now:now;go(0);break
  }
  case 'statsInfo':statsInfo();break
  case 'sample':selectedSample=arg;render();break
  case 'plot':statsPage+=arg==='older'?1:-1;selectedSample='';render();break
  case 'weekday':weekday=+arg;render();break
  case 'rankings':rankPage=0;rankings();break
  case 'sort':statsDir*=-1;rankPage=0;rankings();break
  case 'rankPage':rankPage+=arg==='prev'?-1:1;rankings();break
  case 'list':viewList=arg;render(true);break
  case 'badges':badges();break
  case 'pace':show('Deine Prognose',`<h3>${paceLabel()}</h3>${paceInfo()}`);break
  case 'goal':if(road)showStop(selectedStop||road.stops.length);else showGoal(highlighted||activeGoal);break
  case 'target':showGoal(goalList[+arg]);break
  case 'findGoal':placeSearch();break
  case 'goalRoute':beginRoute({points:[opts.home,plan.p],names:[opts.homeName,plan.name],id:random().slice(0,12),name:opts.homeName+' – '+plan.name});break
  case 'pin':opts.pin[u]=opts.pin[u]===plan.name?'':plan.name;settings();mode='circle';go(0);break
  case 'viewGoal':highlighted=plan;mode='circle';go(0);map.focus(plan.p,plan.d>500?6:plan.d>25?9:14);break
  case 'goalMode':
   if(arg==='route'&&!journey()){routes();break}
   mode=arg;viewList='next';go(1);break
  case 'stop':showStop(+arg);break
  case 'routeMap':u=3;go(0);break
  case 'locateStop':{const s=road.stops[+arg-1];selectedStop=s.i;if(tab===1)u=3;go(0);map.focus(s.p,s.part>100?7:s.part>10?11:14);break}
  case 'mode':if(arg==='route'&&(!journey()||mode==='route')){routes();break}mode=arg;go(0);break
  case 'routes':routes();break
  case 'routeDate':editStart(arg);break
  case 'setStart':$('[name=startDate]').value=arg==='today'?today():'';previewStart();break
  case 'chooseRoute':opts.routeId=opts.routes[+arg].id;settings();mode='route';viewList='next';go(tab===1?1:0);break
  case 'newRoute':beginRoute();break
  case 'editRoute':beginRoute(journey());break
  case 'deleteRoute':ask('Strecke löschen?',esc(journey().name)+' wird von diesem Gerät entfernt.','Löschen',()=>{const r=journey();opts.routes=opts.routes.filter(a=>a!==r);opts.routeId=opts.routes[0]?.id;settings();go(0)});break
  case 'pointList':pointList();break
  case 'pickPoint':pointOptions(+arg);break
  case 'undoPoint':case 'removePoint':{
   const undo=removeStop(draft,key==='undoPoint'?draft.points.length-1:+arg)
   if(undo)removed.push(undo)
   close();render();break
  }
  case 'restorePoint':restoreStop(draft,removed.pop());render();break
  case 'addPlace':placeSearch(true);break
  case 'cancel':go(0);break
  case 'nameRoute':saveRouteDialog();break
  case 'create':chooseRace();break
  case 'raceKind':if(arg==='custom')createRace(arg);else if(isPersonalPeriod(arg))await openScheduledRace(arg);break
  case 'personalGoal':editPersonalGoal(arg);break
  case 'goalDown':case 'goalUp':{
   const field=$('#personalGoalForm [name=steps]')
   if(field){const value=field.valueAsNumber,base=Number.isSafeInteger(value)?value:0
    field.value=Math.max(1,Math.min(MAX_PERSONAL_GOAL,base+(key==='goalUp'?1000:-1000)))}
   break
  }
  case 'join':show('Challenge beitreten',form('checkInvite',input('link','Einladungslink oder Code','','required autocomplete="off"'),'Einladung prüfen'));break
  case 'raceRefresh':await refreshRaces(false);toast('Rangliste aktualisiert.');break
  case 'race':await raceDetails(arg);break
  case 'repeat':case 'continue':changeRepeat(arg,key);break
  case 'stopRepeat':changeRepeat(arg,'stop');break
  case 'past':await pastRound(viewRace,arg);break
  case 'olderRound':{
   const id=$('#dialogBody').dataset.history
   if(arg===activity[id].start)await raceDetails(id);else await pastRound(id,arg)
   break
  }
  case 'invite':invite(activity[arg]);break
  case 'rotate':invite(await getRace(arg,'rotate'));break
  case 'leave':{const r=activity[arg];ask(r.owner?'Rennen löschen?':'Rennen verlassen?',r.owner?'Die Challenge und die Ergebnisse werden für alle gelöscht.':'Dein Eintrag wird aus allen Runden entfernt und du nimmst an keiner weiteren Runde teil.',r.owner?'Löschen':'Verlassen',async()=>{await getRace(arg,'leave');delete activity[arg];data.races[arg]=[null,Date.now()];changed()});break}
  case 'devices':devices();if(dev)await sync().then(()=>{if($('#auto')&&modal.open)devices()});break
  case 'sync':await sync();devices();break
  case 'pair':await sync();await pair();break
  case 'pastePair':show('Gerät koppeln',form('pastePair',input('link','Kopplungslink','','required autocomplete="off"'),'Weiter'));break
  case 'rename':show('Gerät umbenennen',form('rename',deviceInput()));break
  case 'unlink':ask('Gerät trennen?','Lokale Daten bleiben erhalten. Der Abgleich endet für dieses Gerät.','Trennen',async()=>{await api('unpair',{token:dev.token,id:arg});if(arg===dev.id)forgetDevice();else await sync();devices()});break
  case 'drop':ask('Abgleich beenden?','Die verschlüsselte Serverkopie wird gelöscht und alle Geräte werden getrennt. Lokale Daten bleiben erhalten.','Alle trennen',async()=>{await api('drop',{token:dev.token});forgetDevice();devices()});break
  case 'copy':try{await navigator.clipboard.writeText(codeURL);el.textContent='Kopiert'}catch{$('[name=link]').select();el.textContent='Zum Kopieren markiert'}break
  case 'share':await navigator.share({title:'fort.schritt',url:codeURL});break
  case 'health':startHealth(arg);break
  case 'install':if(installEvent){await installEvent.prompt();installEvent=null;close()}else show('App installieren',`<p>Öffne fort.schritt in Chrome. Tippe im Menü oben rechts auf „Zum Startbildschirm hinzufügen“ und dann auf „Installieren“.</p><p class="note">Für den direkten Schrittimport brauchst du zusätzlich den Android-Helfer.</p>${btn('source','footprints','Health Connect einrichten','primary')}`);break
  case 'credits':show('Über fort.schritt',`<p>fort.schritt · Testversion 0.1.5</p><p>Schritte und Einstellungen liegen in deinem Browser. Das Haus bleibt auf diesem Gerät. Die App zeichnet keine GPS-Wege auf. Die Gehstrecke basiert auf deiner Schrittlänge. Luftlinie misst die direkte Entfernung von Zuhause. Eigene Strecken verbinden deine Wegpunkte in der gewählten Reihenfolge.</p>${privacy}
 <p class="note">Im Wettbewerb speichert der Server pro Runde Anzeigenamen, Distanz und Zeitpunkt des letzten Stands sowie des Zieleinlaufs. Wer einen Link besitzt, kann beitreten. Verlasse eine Challenge, um deinen Eintrag zu löschen. Als Ersteller kannst du das Rennen löschen.</p>
 <p class="note">Karten von <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a>. Daten © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap-Mitwirkende</a> (ODbL). Übersicht und Städte von <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>. Für zusätzliche Kacheln wird OpenFreeMap aufgerufen.</p><p class="note">Leaflet · Lucide · Manrope · QR Code Generator</p>${btn('layers','layers','Kartendarstellung','secondary')}`);break
 }
}

let busy=false
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-a]');if(!el)return
 const [k,arg]=el.dataset.a.split(':')
 if(k==='city'||el.disabled||busy)return
 if(modal.open)$('#error').hidden=true
 try{busy=true;await action(k,arg,el)}catch(e){if(e.name!=='AbortError')error(e)}finally{busy=false}
})
document.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return
 const el=e.target.querySelector('[type=submit]');el.disabled=true;busy=true
 try{await submit(e.target.id,Object.fromEntries(new FormData(e.target)))}catch(e){error(e)}finally{el.disabled=busy=false}
})
document.addEventListener('change',async e=>{
 const el=e.target
 if(el.type==='date')displayField(el)
 if(el.id==='hcChannel')write('hcChannel',connectChannel(el.value))
 if(el.id==='hcRange'||['hcFrom','hcTo'].includes(el.name))chooseHistoryPeriod()
 if(el.name==='startDate')previewStart()
 if(el.closest('#createRace')&&['start','end','repeatRace'].includes(el.name||el.id))repeatHint()
 if(el.id==='earthDate'){
  if(valid(el.value)&&el.value<=now){earthDetail(el.value);$('#earthDate').focus({preventScroll:true})}
  else el.value=el.defaultValue
 }
 if(el.id==='year'){statsYear=el.value;annualYear='';resetStats();render(true)}
 if(el.id==='auto'){opts.auto=el.checked;settings();if(dev&&opts.auto)sync().catch(error)}
 if(el.id==='online'||el.id==='allRings'){opts[el.id==='online'?'online':'show']=el.checked;settings();render()}
 if(el.name==='date'&&$('#manual'))$('[name=steps]').value=data.days[el.value]?.[0]??''
 if(el.id==='pick'&&el.files[0]){
  try{if(el.files[0].size>3000000)throw Error('Datei ist größer als 3 MB.');prepareImport(await el.files[0].text())}catch(e){error(e instanceof SyntaxError?Error('Ungültige JSON-Datei.'):e)}
 }
})
modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}})
modal.addEventListener('cancel',()=>viewRace='')
let sy=0
$('#grip').onpointerdown=e=>{sy=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}
$('#grip').onpointerup=e=>{
 const dy=e.clientY-sy
 if(draft||homeDraft||Math.abs(dy)<20)return
 e.preventDefault()
 if(dy<0){expanded=!mini;mini=false}else{mini=!expanded;expanded=false}
 render(true)
 const no=e=>{e.preventDefault();e.stopPropagation()}
 $('#grip').addEventListener('click',no,{once:true});setTimeout(()=>$('#grip').removeEventListener('click',no),350)
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
let resize
window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if(!modal.open){render(true);if(!inCosmos())map.resize()}},130)})
async function links(){
 const hash=location.hash.slice(1);if(!hash)return
 history.replaceState(null,'',location.pathname)
 if(hash.startsWith('race=')){go(2);return previewInvite(hash.slice(5).split('.')[0])}
 if(hash.startsWith('pair='))return connectDialog(hash.slice(5))
 if(hash==='helper'){source();throw Error(connectChannel(read('hcChannel',null))==='play'?'Öffne den Testlink in Google Play und installiere Connect Play, oder wähle „Direktinstallation (APK)“.':'Installiere Connect per APK oder wähle die bereits installierte Play-Version.')}
 if(hash==='health-play'){write('hcChannel','play');source();return}
 if(hash==='health'){source();return}
 if(hash.startsWith('hc=')){
  const session=read('hcKey',null)
  if(!session||Date.now()-session.time>600000)throw Error('Anfrage abgelaufen oder in einem anderen Browser gestartet. Tippe in fort.schritt erneut auf „Schritte abrufen“.')
  const obj=await openBox(session.secret,hash.slice(3))
  write('hcKey',null)
  try{
   const timed=obj.format==='fort.minutes.1'
   if(session.dayOnly&&!timed)throw Error('Für Uhrzeiten brauchst du fort.schritt Connect 0.1.5. Bitte installiere das Update.')
   const profile=timed?minuteProfile(obj,session.clock):null
   const result=readHistory(timed?obj.days:obj,session.allYears)
   prepareImport(JSON.stringify(result.steps),true,result.allYears,session,profile)
  }catch(e){source();throw e}
 }
}
window.addEventListener('hashchange',()=>links().catch(error))
window.addEventListener('storage',e=>{
 if(e.key==='fort.data'){data=read('data',data);render(true)}
 if(e.key==='fort.device')dev=read('device',null)
})
function update(){
 if(document.hidden)return
 const old=now,dim=night
 theme();if(old!==today()){if(date===old)date=today();render(true)}else if(dim!==night){render();if(modal.open&&$('[data-a="light:auto"]'))themeSettings()}
 if(!navigator.onLine)return
 if(dev&&opts.auto&&Date.now()-lastSync>30000)sync().catch(()=>{})
 if(tab===2||viewRace||Object.values(data.races).some(([r])=>r&&(!activity[r.id]||activity[r.id].repeat&&!activity[r.id].pending&&activity[r.id].end<now||lateRoundOpen(activity[r.id].end,now,Date.now()))))refreshRaces()
}
setInterval(update,30000);document.addEventListener('visibilitychange',update)
render(true);links().catch(error);update()
if(location.protocol==='https:'&&navigator.serviceWorker){
 const sw=navigator.serviceWorker
 let hasController=!!sw.controller,lastCheck=0
 sw.addEventListener('controllerchange',()=>{
  if(hasController&&!document.hidden)$('#pwaUpdate').hidden=false
  else if(hasController)document.addEventListener('visibilitychange',()=>{
   if(!document.hidden)$('#pwaUpdate').hidden=false
  },{once:true})
  hasController=!!sw.controller
 })
 sw.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden||!navigator.onLine||Date.now()-lastCheck<60000)return
   lastCheck=Date.now();reg.update().catch(()=>{})
  })
 }).catch(()=>toast('Offline-Modus konnte nicht aktiviert werden.'))
}


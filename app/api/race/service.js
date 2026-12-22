import {racePeriod,repeatLabel,graceDeadline,lateRoundOpen} from '../../../public/rounds.js'
import {today,valid,shift,week,range,DAY} from '../../../public/core.js'
const fail=(msg,status=400)=>{throw Object.assign(Error(msg),{status})}
const random=()=>crypto.randomUUID().replaceAll('-','')
const hash=async t=>{
 if(typeof t!=='string'||!/^[a-f0-9]{64}$/.test(t))fail('Ungültiger Schlüssel.',403)
 const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))
 return [...new Uint8Array(h)].map(n=>n.toString(16).padStart(2,'0')).join('')
}
function label(t,len=24){
 if(typeof t!=='string'||!t.trim()||t.length>len||/[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(t))fail('Bitte einen gültigen Namen eingeben.')
 return t.trim()
}
const field=t=>typeof t==='string'&&/^[a-f0-9]{32}$/.test(t)?t:fail('Ungültiger Code.')
// Keep the original range immutable. A series ends with its last scheduled
// round, even if nobody opens the app on the day the next one would start.
function currentPeriod(r,date){
 if(!r.series)return {start:r.start,end:r.end}
 return racePeriod(r,r.lastDay&&r.lastDay<date?r.lastDay:date)
}
function describe(r,period){
 const {id,name,kind,target}=r
 return {id,name,kind,target,...period,series:!!r.series,repeat:!!r.series&&!r.lastDay,cadence:repeatLabel(r)}
}
function canSee(r,start){
 if(start===(r.joinedRound||r.start))return true
 return !!r.continuingFrom&&start>=r.continuingFrom
}
export async function execute(db,b,now=Date.now(),date=today()){
 const q=(s,...a)=>a.length?db.prepare(s).bind(...a):db.prepare(s)
 const one=(s,...a)=>q(s,...a).first(),all=async(s,...a)=>(await q(s,...a).all()).results
 const op=b.op,token=op==='preview'?null:await hash(b.token)
 const payload=()=>{if(typeof b.payload!=='string'||b.payload.length>1350000||!/^[a-zA-Z0-9_=-]{36,}$/.test(b.payload))fail('Sicherung zu groß oder ungültig.');return b.payload}
 if(op==='register'||op==='connect'){
  const id=random(),nick=label(b.label,36)
  if(op==='register'){
   const gid=random()
   await db.batch([q('INSERT INTO snapshots VALUES (?,?,1)',gid,payload()),q('INSERT INTO devices VALUES(?,?,?,?,?)',id,gid,token,nick,now)])
  }else{
   const code=await hash(b.code)
   const result=await db.batch([q('INSERT INTO devices SELECT ?,gid,?,?,? FROM pairs WHERE code=? AND expires>?',id,token,nick,now,code,now),q('DELETE FROM pairs WHERE code=?',code)])
   if(!result[0].meta.changes)fail('Der Kopplungslink ist abgelaufen oder wurde schon verwendet.',410)
  }
  return {id}
 }
 if(['sync','push','pair','unpair','rename','drop'].includes(op)){
  const device=await one('SELECT id,gid FROM devices WHERE token=?',token)
  if(!device)fail('Dieses Gerät ist nicht mehr gekoppelt.',403)
  const {id,gid}=device
  if(op==='pair'){
   const code=random()+random()
   await q('INSERT INTO pairs VALUES(?,?,?) ON CONFLICT(gid) DO UPDATE SET code=excluded.code,expires=excluded.expires',gid,await hash(code),now+600000).run()
   return {code}
  }
  if(op==='rename'){await q('UPDATE devices SET label=? WHERE id=?',label(b.label,36),id).run();return {ok:true}}
  if(op==='unpair'){
   await db.batch([q('DELETE FROM pairs WHERE gid=?',gid),q('DELETE FROM devices WHERE gid=? AND id=?',gid,field(b.id)),q('DELETE FROM snapshots WHERE id=? AND NOT EXISTS (SELECT 1 FROM devices WHERE gid=?)',gid,gid)])
   return {ok:true}
  }
  if(op==='drop'){
   await db.batch([q('DELETE FROM pairs WHERE gid=?',gid),q('DELETE FROM devices WHERE gid=?',gid),q('DELETE FROM snapshots WHERE id=?',gid)])
   return {ok:true}
  }
  if(op==='push'){
   const r=await q('UPDATE snapshots SET payload=?,version=version+1 WHERE id=? AND version=?',payload(),gid,b.version).run()
   return {ok:!!r.meta.changes}
  }
  await q('UPDATE devices SET updated=? WHERE id=?',now,id).run()
  return {...await one('SELECT payload,version FROM snapshots WHERE id=?',gid),devices:await all('SELECT id,label,updated FROM devices WHERE gid=? ORDER BY updated DESC',gid)}
 }
 const seriesQuery=`SELECT r.*,s.race AS series,s.last_day AS lastDay FROM races r LEFT JOIN race_series s ON r.id=s.race`
 if(op==='preview'||op==='join'){
  const r=await one(seriesQuery+' WHERE r.invite=?',field(b.invite))
  if(!r)fail('Diese Einladung ist ungültig oder das Rennen wurde gelöscht.',404)
  const info=describe(r,currentPeriod(r,date))
  if(op==='preview')return info
  if(info.end<date)fail('Dieses Rennen ist schon beendet.')
  if(info.repeat!==(b.repeat===true))fail('Die Wiederholung hat sich geändert. Bitte öffne die Einladung erneut.',409)
  await q(`INSERT INTO players (race,player,nickname,updated,joined_round,continuing_from)
   VALUES(?,?,?,?,?,?) ON CONFLICT(race,player) DO NOTHING`,
   r.id,token,label(b.nick),now,info.start,info.repeat?info.start:null).run()
  return info
 }
 if(op==='create'){
  const kind=b.kind, [start,end]=kind==='week'?week(date):kind==='month'?range(date,1):[b.start,b.end]
  if(!['week','month','custom'].includes(kind)||!valid(start)||!valid(end)||end<start||end>shift(start,365)||(kind==='custom'&&(start<date||start>shift(date,365))))fail('Bitte prüfe den Zeitraum.')
  const target=kind==='week'?35000:kind==='month'?150000:b.target
  if(!Number.isInteger(target)||target<100||target>20000000)fail('Zieldistanz von 0,1 bis 20.000 km eingeben.')
  const id=random(),invite=random(),name=kind==='week'?'Wochenchallenge':kind==='month'?'Monatschallenge':label(b.name,52)
  const series=b.repeat===true
  const entries=[q('INSERT INTO races VALUES (?,?,?,?,?,?,?,?)',id,invite,token,name,kind,start,end,target),
   q('INSERT INTO players (race,player,nickname,updated,joined_round,continuing_from) VALUES(?,?,?,?,?,?)',id,token,label(b.nick),now,start,series?start:null)]
  if(series)entries.push(q('INSERT INTO race_series (race) VALUES(?)',id))
  await db.batch(entries)
  return describe({id,name,kind,target,series,start,end},{start,end})
 }
 const id=field(b.id)
 const readRace=()=>one(`SELECT r.*,s.race AS series,s.last_day AS lastDay,
   p.joined_round AS joinedRound,p.continuing_from AS continuingFrom
   FROM races r JOIN players p ON p.race=r.id LEFT JOIN race_series s ON s.race=r.id
   WHERE r.id=? AND p.player=?`,id,token)
 let r=await readRace()
 if(!r)fail('Du bist nicht mehr in dieser Challenge.',404)
 const owner=token===r.owner
 if(op==='leave'){
  if(owner)await q('DELETE FROM races WHERE id=?',id).run()
  else await q('DELETE FROM players WHERE race=? AND player=?',id,token).run()
  return {ok:true}
 }
 if(['rotate','repeat','stop'].includes(op)&&!owner)fail('Nur der Ersteller kann diese Einstellung ändern.',403)
 if(op==='rotate'){r.invite=random();await q('UPDATE races SET invite=? WHERE id=?',r.invite,id).run()}
 if(op==='repeat'||op==='stop'||op==='continue'){
  const period=currentPeriod(r,date)
  if(op==='repeat'){
   await db.batch([q('INSERT INTO race_series (race) VALUES(?) ON CONFLICT(race) DO UPDATE SET last_day=NULL',id),
    q('UPDATE players SET continuing_from=? WHERE race=? AND player=?',r.start,id,token)])
  }else if(op==='stop'){
   await q('UPDATE race_series SET last_day=? WHERE race=? AND last_day IS NULL',period.end,id).run()
  }else{
   if(!r.series||r.lastDay)fail('Die Wiederholung ist beendet.')
   await q('UPDATE players SET continuing_from=? WHERE race=? AND player=? AND continuing_from IS NULL',period.start,id,token).run()
  }
  r=await readRace()
  if(!r)fail('Diese Challenge besteht nicht mehr.',404)
 }
 const current=currentPeriod(r,date)
 const pending=!!r.series&&!r.lastDay&&!r.continuingFrom
 // People who joined a one-off race only see and score its original round
 // until they opt in. Never repurpose an old client's score for a new round.
 let period=canSee(r,current.start)?current:racePeriod(r,r.joinedRound||r.start)
 if(op==='history'){
  if(!r.series||!valid(b.roundStart)||b.roundStart<r.start||b.roundStart>=period.start||!canSee(r,b.roundStart))fail('Diese Runde ist nicht verfügbar.',403)
  period=racePeriod(r,b.roundStart)
  if(period.start!==b.roundStart)fail('Ungültiger Rundenbeginn.')
 }
 const ownScore=(round)=>round.start===r.start
  ?one('SELECT distance,data_through AS through FROM players WHERE race=? AND player=?',id,token)
  :one('SELECT distance,data_through AS through FROM round_scores WHERE race=? AND player=? AND round_start=?',id,token,round.start)
 const validateScore=(round,lastDay,required=false)=>{
  const {distance}=b
  const through=b.through??null
  if(!Number.isSafeInteger(distance)||distance<0||distance>450000*(1+(Date.parse(lastDay)-Date.parse(round.start))/DAY))fail('Ungültige Distanz.')
  if((required||through!==null)&&(!valid(through)||through<round.start||through>lastDay))fail('Ungültiger Datenstand.')
  return {distance,through}
 }
 if(op==='lateScore'){
  if(!valid(b.roundStart)||b.roundStart<r.start||b.roundStart>current.start||!canSee(r,b.roundStart)||(!r.series&&b.roundStart!==r.start))fail('Diese Runde ist nicht verfügbar.',403)
  const late=racePeriod(r,b.roundStart)
  if(late.start!==b.roundStart)fail('Ungültiger Rundenbeginn.')
  if(!lateRoundOpen(late.end,date,now))fail('Die Nachfrist ist nicht offen.',409)
  const {distance,through}=validateScore(late,late.end,true)
  // Late distances can change a distance rank but never add/remove a finish.
  if(late.start===r.start){
   await q(`UPDATE players SET distance=?,data_through=?,updated=?
    WHERE race=? AND player=? AND (data_through IS NULL OR data_through<=?)
    AND (distance<>? OR data_through IS NOT ?)`,distance,through,now,id,token,through,distance,through).run()
  }else{
   await q(`INSERT INTO round_scores(race,round_start,player,distance,finish,updated,data_through) VALUES(?,?,?,?,NULL,?,?)
    ON CONFLICT(race,round_start,player) DO UPDATE SET distance=excluded.distance,data_through=excluded.data_through,updated=excluded.updated
    WHERE (round_scores.data_through IS NULL OR round_scores.data_through<=excluded.data_through)
    AND (round_scores.distance<>excluded.distance OR round_scores.data_through IS NOT excluded.data_through)`,id,late.start,token,distance,now,through).run()
  }
  return {ok:true}
 }
 const {start,end}=period,initial=start===r.start
 if(op==='score'&&start<=date&&date<=end&&(b.roundStart===start||initial&&b.roundStart==null)){
  const {distance,through}=validateScore(period,date)
  if(initial){
   await q(`UPDATE players SET distance=?,finish=CASE WHEN ?>=? THEN COALESCE(finish,?) ELSE NULL END,updated=?,data_through=COALESCE(?,data_through)
    WHERE race=? AND player=? AND (data_through IS NULL OR data_through<=?)
    AND (distance<>? OR (? IS NOT NULL AND data_through IS NOT ?))`,distance,distance,r.target,now,now,through,id,token,through,distance,through,through).run()
  }else{
   await q(`INSERT INTO round_scores(race,round_start,player,distance,finish,updated,data_through) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(race,round_start,player) DO UPDATE SET distance=excluded.distance,
    finish=CASE WHEN excluded.finish IS NULL THEN NULL ELSE COALESCE(round_scores.finish,excluded.finish) END,
    updated=excluded.updated,data_through=COALESCE(excluded.data_through,round_scores.data_through)
    WHERE (round_scores.data_through IS NULL OR round_scores.data_through<=excluded.data_through)
    AND (round_scores.distance<>excluded.distance OR (excluded.data_through IS NOT NULL AND round_scores.data_through IS NOT excluded.data_through))`,
    id,start,token,distance,distance>=r.target?now:null,now,through).run()
  }
 }
 const order=' ORDER BY unreported ASC,finish IS NULL ASC,finish ASC,CASE WHEN finish IS NOT NULL THEN nickname END ASC,distance DESC,updated ASC,nickname ASC'
 const players=initial
  ?await all(`SELECT nickname,distance,finish,updated,data_through AS through,player=? AS me,
    data_through IS NULL AND distance=0 AND finish IS NULL AS unreported FROM players
    WHERE race=? AND (joined_round IS NULL OR joined_round=?)`+order,token,id,start)
  :await all(`SELECT * FROM (SELECT p.nickname,COALESCE(s.distance,0) AS distance,s.finish AS finish,
    COALESCE(s.updated,p.updated) AS updated,s.data_through AS through,p.player=? AS me,s.updated IS NULL AS unreported
    FROM players p LEFT JOIN round_scores s ON p.race=s.race AND p.player=s.player AND s.round_start=?
    WHERE p.race=? AND (p.continuing_from<=? OR p.joined_round=?))`+order,token,start,id,start,start)
 const graceRounds=[]
 if(op==='score'||op==='status'){
  let candidate=current
  // At most two completed local days normally; include one extra for a
  // 23-hour DST day and check each deadline using the actual server clock.
  for(let i=0;i<4;i++){
   if(canSee(r,candidate.start)&&lateRoundOpen(candidate.end,date,now)){
    const mine=await ownScore(candidate)
    graceRounds.push({...candidate,distance:mine?.distance??null,through:mine?.through??null})
   }
   if(!r.series||candidate.start===r.start)break
   candidate=racePeriod(r,shift(candidate.start,-1))
  }
 }
 let previous=null,next=null
 if(!initial){
  const before=racePeriod(r,shift(start,-1)).start
  if(canSee(r,before))previous=before
  else if((r.joinedRound||r.start)<start)previous=r.joinedRound||r.start
 }
 if(op==='history'){
  const after=shift(end,1)
  next=canSee(r,after)?after:r.continuingFrom
 }
 return {...describe(r,period),owner,invite:owner?r.invite:null,players,pending,previous,next,graceRounds,
  graceUntil:lateRoundOpen(end,date,now)?graceDeadline(end):null}
}

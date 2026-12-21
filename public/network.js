import {merge} from './core.js'
export function random(){
 return [...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('')
}
export function b64(buf){let s='';for(let i=0;i<buf.length;i+=16000)s+=String.fromCharCode(...buf.slice(i,i+16000));return btoa(s).replaceAll('/','_').replaceAll('+','-').replaceAll('=','')}
export const bytes=s=>Uint8Array.from(atob(s.replaceAll('_','/').replaceAll('-','+')),c=>c.charCodeAt(0))
const key=(h)=>crypto.subtle.importKey('raw',Uint8Array.from(h.match(/../g),s=>parseInt(s,16)),{name:'AES-GCM'},false,['encrypt','decrypt'])
export async function seal(secret,value){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(secret),new TextEncoder().encode(JSON.stringify(value)))
 return b64(new Uint8Array([...iv,...new Uint8Array(data)]))
}
export async function openBox(secret,box){
 const b=bytes(box),buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},await key(secret),b.slice(12))
 return JSON.parse(new TextDecoder().decode(buf))
}
export async function api(op,args){
 let r
 try{r=await fetch('/api/race',{method:'POST',headers:{'Content-Type':'application/json','X-Fortschritt':'1'},body:JSON.stringify({op,...args}),cache:'no-store',signal:AbortSignal.timeout(18000)})}catch{throw Error('Keine Verbindung. Bitte versuche es noch einmal.')}
 const res=await r.json().catch(()=>({error:'Server momentan nicht erreichbar.'}))
 if(!r.ok||res.error)throw Object.assign(Error(res.error||'Server nicht erreichbar.'),{status:r.status})
 return res
}
export async function exchange(dev,get,put){
 for(let attempt=0;attempt<4;attempt++){
  const r=await api('sync',{token:dev.token})
  const remote=await openBox(dev.secret,r.payload)
  const merged=merge(remote,get())
  if(JSON.stringify(merged)!==JSON.stringify(remote)){
   const res=await api('push',{token:dev.token,version:r.version,payload:await seal(dev.secret,merged)})
   if(!res.ok)continue
  }
  put(merge(get(),merged))
  return r.devices
 }
 throw Error('Beide Geräte haben gleichzeitig gespeichert. Bitte erneut abgleichen.')
}


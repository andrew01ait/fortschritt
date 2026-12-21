export const SIDELOAD_CONNECT='at.fortschritt.connect'
export const PLAY_CONNECT='at.andrew.fortschritt.connect.play'
export const connectChannel=value=>value==='play'?'play':'sideload'
export function connectIntent(channel,secret,history,params,origin){
 const pkg=connectChannel(channel)==='play'?PLAY_CONNECT:SIDELOAD_CONNECT
 const fallback=encodeURIComponent(origin+'/#helper')
 return 'intent://read/'+secret+'?history='+history+params+'#Intent;scheme=fortschritt-hc;package='+pkg+';S.browser_fallback_url='+fallback+';end'
}

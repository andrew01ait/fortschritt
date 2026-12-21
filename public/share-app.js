export const APP_SHARE_URL='https://fortschritt.endruuu.chatgpt.site/'
export async function shareApp(browser=navigator){
 if(typeof browser.share!=='function')return 'fallback'
 try{
  await browser.share({title:'fort.schritt',url:APP_SHARE_URL})
  return 'shared'
 }catch(error){
  return error?.name==='AbortError'?'cancelled':'fallback'
 }
}

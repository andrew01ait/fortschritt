import {env} from "cloudflare:workers";
import {execute} from "./service.js";
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req: Request) {
  if(req.headers.get('x-fortschritt')!=='1'||!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site')return response({error:'Ungültige Anfrage.'},403);
  if(!env.DB)return response({error:'Die Datenbank ist noch nicht verfügbar.'},503);
  try {
    if(Number(req.headers.get('content-length'))>1400000)return response({error:'Datei zu groß.'},413)
    const raw=await req.text();
    if(raw.length>1400000)return response({error:'Datei zu groß.'},413)
    const data=JSON.parse(raw);
    return response(await execute(env.DB,data))
  } catch(e:unknown) {
    const err=e as {status:number,message:string}
    if(err.status)return response({error:err.message},err.status)
    if(/unique constraint/i.test(err.message))return response({error:'Dieser Name ist bereits vergeben.'},409)
    return response({error:'Die Anfrage konnte nicht verarbeitet werden. Bitte erneut versuchen.'},500)
  }
}

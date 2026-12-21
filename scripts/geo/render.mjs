import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tile} from '../../public/tiles.js'
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas')
const out='public/data/',places={}
const path=process.argv[2]||out
for(const file of readdirSync(path).filter(s=>s.endsWith('.bin'))){
 const k=file.slice(0,-4),buf=gunzipSync(readFileSync(path+file))
 for(const night of [true,false]){
  const {canvas,labels}=tile(buf,Number(k.split('_')[0]),night,()=>createCanvas(768,768))
  places[k]=labels.map(({x,y,name,k,rank,cap})=>[Math.round(x*4096),Math.round(y*4096),name,k,rank,cap])
  writeFileSync(out+k+(night?'n':'d')+'.webp',canvas.toBuffer('image/webp',90))
 }
 console.log(k)
}
writeFileSync(out+'labels.json',JSON.stringify(places))

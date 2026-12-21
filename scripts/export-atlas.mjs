// Derive a small locator map from the same Natural Earth geometry used by the app.
import {readFile,writeFile} from 'node:fs/promises'
const polys=JSON.parse(await readFile(new URL('../public/data/world.json',import.meta.url)))
const paths=[]
for(const poly of polys){
 let prev=null
 const coords=[]
 for(const [x,y] of poly){
  const point=[Math.round((180+x)*2),Math.round((90-y)*2)]
  if(!prev||Math.hypot(point[0]-prev[0],point[1]-prev[1])>=2){
   prev=point
   coords.push(point.join(' '))
  }
 }
 if(coords.length>=3)paths.push('M'+coords.join('L')+'Z')
}
await writeFile(new URL('../public/postcards/atlas.svg',import.meta.url),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360"><path id="land" d="'+paths.join('')+'"/></svg>\n')

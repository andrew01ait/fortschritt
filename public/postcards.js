import {cityList} from './places.js'
import {dist} from './core.js'
import {landmarks,scene} from './sights.js'

const originals=new Map(cityList.map(([name,lat,lon])=>[name,[lat,lon]]))
const paintings=new Map([['Dubai','dubai'],['Delhi','delhi']])
export function pictureFor(goal){
 const location=originals.get(goal.name)
 // A search result can have the same name as a landmark in another country.
 if(location&&(!goal.special||dist(goal.p,location)<10)){
  if(paintings.has(goal.name))return paintings.get(goal.name)
  if(Object.hasOwn(landmarks,goal.name))return 'scene'
 }
 return 'atlas'
}

function locator([lat,lon]){
 const x=+(148-(lon+180)*2).toFixed(3)
 const y=+(89-(90-lat)*2).toFixed(3)
 const land=[-720,0,720].map(dx=>`<use href="/postcards/atlas.svg#land" x="${x+dx}" y="${y}"/>`).join('')
 return `<svg class="art-frame geo-art" viewBox="0 0 240 160">
   <g fill="currentColor">${land}</g>
   <g stroke="currentColor" fill="none" opacity=".34" stroke-width=".7">
   <path d="M0 29H240M0 59H240M0 89H240M0 119H240M0 149H240M28 0V160M58 0V160M88 0V160M118 0V160M148 0V160M178 0V160M208 0V160"/>
   </g>
   <ellipse cx="148" cy="89" rx="15" ry="4" fill="#133250" opacity=".24"/>
   <path d="M148 89C142 81 129 69 129 56a19 19 0 0 1 38 0c0 13-13 25-19 33Z" fill="#ff6126" stroke="#fff" stroke-width="2.8"/>
   <circle cx="148" cy="56" r="7" fill="#fff"/>
   <rect x="76" y="115" width="147" height="23" rx="11.5" fill="#082d40" opacity=".86"/>
   <text x="149" y="130" fill="#fff" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="700" font-size="12">${Math.abs(lat).toFixed(2)}° ${lat<0?'S':'N'} · ${Math.abs(lon).toFixed(2)}° ${lon<0?'W':'O'}</text>
 </svg>`
}
export function postcard(goal){
 const type=pictureFor(goal)
 let artwork
 if(type==='atlas')artwork=locator(goal.p)
 else if(type==='scene')artwork=scene(goal.name)
 else artwork=['day','night'].map(time=>`<img class="art-frame art-${time}" alt="" src="/postcards/${type}-${time}.webp" width="660" height="441" draggable="false">`).join('')
 return `<div class="postcard art-${type}" aria-hidden="true">${artwork}</div>`
}

import {dist,EARTH,rad} from './core.js'

export const MAX_AIR_RADIUS=Math.PI*EARTH
export const useWorldCircle=(mode,unit,distance)=>mode==='circle'&&unit===3&&distance>=3500

// Azimuthal equidistant: distance from home is proportional to a point's
// screen radius. Coordinates are deliberately independent of the date line.
export function fromHome(home,place){
 const a=home[0]*rad,b=place[0]*rad,dl=(place[1]-home[1])*rad
 const east=Math.sin(dl)*Math.cos(b)
 const north=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(dl)
 const direction=Math.atan2(east,north),r=dist(home,place)
 return [Math.sin(direction)*r,-Math.cos(direction)*r]
}

export function worldCircleFrame(width,height,offset,mobile,distance,controlOffset=0){
 const left=mobile?0:Math.min(width,offset+30)
 const right=width-(mobile?0:40)
 const top=(mobile?60:72)+controlOffset
 const bottom=height-(mobile?offset+23:66)
 const radius=Math.min((right-left)/2-12,(bottom-top)/2-4)
 if(radius<14)return null
 return {x:(left+right)/2,y:(top+bottom)/2,radius,scale:radius/Math.min(distance,MAX_AIR_RADIUS),left,right,top,bottom}
}

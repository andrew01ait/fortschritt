import {dist} from './core.js'
const cities=[
 ['Stephansdom',48.20847,16.37251],['Rathaus',48.21099,16.35719],['Belvedere',48.19158,16.38097],['Riesenrad',48.21672,16.39596],['Donauinsel',48.22814,16.41017],['Schönbrunn',48.18452,16.31221],['Donauturm',48.24017,16.41008],['Schloss Wilhelminenberg',48.21944,16.28587],['Kahlenberg',48.27643,16.33355],['Hermesvilla',48.17241,16.24457],['Lobau',48.1819,16.5127],['Stift Klosterneuburg',48.3064,16.3253],['Burg Kreuzenstein',48.3797,16.3087],
 ['Mödling',48.0861,16.2851],['Schwechat',48.142,16.476],['Stockerau',48.383,16.211],['Baden',48.008,16.234],['Tulln',48.332,16.053],['Schloss Hof',48.217,16.94],['Eisenstadt',47.846,16.528],['Wiener Neustadt',47.814,16.245],['Neusiedl am See',47.95,16.84],['Bratislava',48.1435,17.108,'SK'],['St. Pölten',48.205,15.625],['Krems',48.41,15.602],['Sopron',47.685,16.591,'HU'],['Mikulov',48.805,16.638,'CZ'],['Melk',48.227,15.332],['Znojmo',48.856,16.05,'CZ'],['Mariazell',47.773,15.316],['Győr',47.6875,17.65,'HU'],['Brünn',49.195,16.607,'CZ'],['Graz',47.0707,15.4395],['Linz',48.3069,14.2866],['Trenčín',48.894,18.044,'SK'],['Maribor',46.555,15.646,'SI'],['Budapest',47.4979,19.04,'HU'],['Hallstatt',47.562,13.649],['Salzburg',47.798,13.047],['Prag',50.0755,14.4378,'CZ'],['Zagreb',45.815,15.982,'HR'],['Klagenfurt',46.625,14.307],['Ljubljana',46.0569,14.5058,'SI'],['Krakau',50.065,19.945,'PL'],['München',48.137,11.576,'DE'],['Triest',45.65,13.77,'IT'],['Venedig',45.441,12.316,'IT'],['Innsbruck',47.27,11.394],['Belgrad',44.813,20.46,'RS'],['Berlin',52.52,13.405,'DE'],['Warschau',52.23,21.01,'PL'],['Zürich',47.376,8.542,'CH'],['Mailand',45.464,9.19,'IT'],['Hamburg',53.55,9.99,'DE'],['Rom',41.902,12.496,'IT'],['Sofia',42.697,23.321,'BG'],['Kopenhagen',55.676,12.57,'DK'],['Amsterdam',52.37,4.90,'NL'],['Paris',48.857,2.352,'FR'],['Burgas',42.504,27.46,'BG'],['London',51.507,-.128,'GB'],['Stockholm',59.329,18.069,'SE'],['Athen',37.984,23.728,'GR'],['Istanbul',41.008,28.978,'TR'],['Barcelona',41.385,2.173,'ES'],['Helsinki',60.17,24.94,'FI'],['Dublin',53.35,-6.26,'IE'],['Madrid',40.416,-3.703,'ES'],['Lissabon',38.722,-9.139,'PT'],['Kairo',30.044,31.236,'EG'],['Tiflis',41.716,44.78,'GE'],['Reykjavík',64.146,-21.942,'IS'],['Marrakesch',31.63,-7.98,'MA'],['Teheran',35.6892,51.389,'IR'],['Amman',31.9539,35.91,'JO'],['Dubai',25.2048,55.27,'AE'],['Delhi',28.61,77.21,'IN'],['New York',40.7128,-74.006,'US'],['Nairobi',-1.29,36.82,'KE'],['Peking',39.9,116.4,'CN'],['Seoul',37.567,126.978,'KR'],['Tokio',35.676,139.65,'JP'],['Kapstadt',-33.925,18.424,'ZA'],['Los Angeles',34.05,-118.24,'US'],['Rio de Janeiro',-22.906,-43.17,'BR'],['Singapur',1.29,103.85,'SG'],['Sydney',-33.869,151.209,'AU'],['Auckland',-36.85,174.76,'NZ']
]
const region=new Intl.DisplayNames('de',{type:'region'})
export function targets(home,more=[]){
 const values=[...cities,...more].map(([name,y,x,cc],i)=>({name,p:[y,x],country:i<13?'Wien & Umgebung':cc?region.of(cc):'Österreich',d:dist(home,[y,x]),special:i>=cities.length}))
 return values.filter(p=>p.d>.07).sort((a,b)=>a.d-b.d)
}
export const cityList=cities
export function skyline(night){
 const count=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const walls=night?['#263952','#324660','#354d66','#456079']:['#ffa870','#efbc7c','#fce2ac','#f9d59d']
 const trees=night?['#173e42','#136454','#134737','#288167']:['#52a75b','#9ac954','#207962','#68b748']
 const block=(x,y,w,i)=>`<g><rect x="${x}" y="${y}" width="${w}" height="60" fill="${walls[i%4]}"/><path d="M${x-1} ${y}l3 -4h${w-4}l3 4" fill="${night?'#192740':'#ce6844'}"/>${count(Math.floor(w/5),a=>count(4,b=>`<rect x="${x+2+5*a}" y="${y+b*6+3}" width="2.3" height="3.3" rx=".4" fill="${night?((i+b*3+a)%4>1?'#ffda78':'#12293e'):'#947361'}"/>`))}</g>`
 const tree=(x,y,r,i)=>`<g><rect x="${x-1}" y="${y}" width="1.8" height="18" fill="#795332"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*1.35}" fill="${trees[i%4]}"/><path d="M${x} ${y-r}v${r*2.35}l${r*.52} -5" fill="none" stroke="#154d3b" opacity=".27"/></g>`
 return `<svg aria-hidden="true" class="sky" viewBox="0 0 360 150" preserveAspectRatio="xMaxYMax slice"><defs>
 <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${night?'#10213b':'#c6ebf7'}"/><stop offset="1" stop-color="${night?'#515778':'#fff3cb'}"/></linearGradient>
 <linearGradient id="mist"><stop stop-color="${night?'#152b3e':'#f3fbfa'}"/><stop offset=".33" stop-color="${night?'#152b3e':'#effafa'}" stop-opacity=".93"/><stop offset=".69" stop-color="${night?'#152b3e':'#f6fcf9'}" stop-opacity="0"/></linearGradient>
 </defs><rect width="360" height="150" fill="url(#sky)"/>
 ${night?count(24,i=>`<circle cx="${157+i*69%200}" cy="${7+(i*i*17)%64}" r="${i%2?.9:.5}" fill="#fbe8b0"/>`):'<path d="M148 42h58q-3-7-12-6c-4-10-19-9-24 0q-14-2-22 6m150-18h46q-5-5-11-4q-12-11-23 0q-8 0-12 4" fill="#fff" opacity=".8"/>'}
 <circle cx="266" cy="40" r="20" fill="${night?'#fff5c3':'#ffce69'}"/>
 ${night?'<circle cx="274" cy="34" r="17" fill="#253752"/>':'<g stroke="#456675" stroke-width="1.4" fill="none"><path d="M216 30q4-1 6 3q2-4 6-4m-18 10q3-1 5 2q2-4 5-3m11-17q3-1 4 2q2-3 5-3"/></g>'}
 <path d="M0 113Q60 76 138 94T274 80Q342 60 372 76V150H0" fill="${night?'#233852':'#9bc7be'}"/>
 <path d="M0 140Q105 76 172 99T316 88L360 80v80H0" fill="${night?'#20444d':'#75b09c'}"/>
 <g transform="translate(304 74)"><g fill="none" stroke="${night?'#feaf6c':'#b3503f'}"><circle r="35" stroke-width="1.5"/><circle r="31"/><path d="M-17 42 0 0 17 42" stroke-width="3"/><circle r="5" stroke-width="3"/>${count(14,i=>`<path d="M0 0L0 -35" stroke-width=".8" transform="rotate(${i*360/14})"/>`)}</g>
 ${count(14,i=>`<g transform="rotate(${i*360/14}) translate(0 -35) rotate(${-i*360/14})"><rect x="-4" y="-3" width="8" height="6" rx="1" fill="#d94230"/><rect x="-3" y="-2" width="6" height="2" fill="${night?'#fff5a2':'#fee1a0'}"/></g>`)}</g>
 ${count(11,i=>block(123+i*23,101-(i*29%18),23,i))}
 <g fill="${night?'#23324a':'#cd8d54'}"><path d="M214 111V71l4-16 2 7 6-46 6 46 2-7 4 16v40Z"/><path d="M193 108V85l4-8 5-23 4 23 5 9v22M235 109V82l18-21 18 21v27" /><path d="M219 64l7-48 7 48-7-6M231 84l22-25 21 25Z" fill="${night?'#234a59':'#39877c'}"/><path d="M242 82l11-12 11 12m-18 0 7-7 7 7" fill="none" stroke="#f8cb67" stroke-width="2.5"/><path d="M226 16V9m-3 4h6" stroke="#956044"/><path d="M221 75v-7l2-4 2 4v7m2 0v-7l2-4 2 4v7" fill="${night?'#ffe87e':'#705347'}"/></g>
 ${count(9,i=>block(148+i*25,110-(i*13%13),25,i+1))}
 <path d="M0 133Q94 111 164 120T360 110V150H0" fill="${trees[2]}"/>
 ${count(23,i=>tree(113+i*11,117-(i*17%12),5+(i*5%6),i))}
 <path d="M0 131Q101 106 209 128T360 126V150H0" fill="${trees[1]}"/>
 <path d="M0 144Q86 111 200 138T360 133V150H0" fill="${night?'#174f4e':'#37a571'}"/>
 <path d="M0 150Q112 119 229 144T360 144V150H0" fill="${trees[2]}"/>
 ${count(4,i=>`<g transform="translate(${180+42*i} ${121+i%2*4})"><path d="M0 9v-13" stroke="${night?'#e7b662':'#3b5551'}"/><circle cy="-4" r="2" fill="#ffe998"/>${night?'<circle cy="-4" r="6" fill="#ffd675" opacity=".25"/>':''}</g>`)}
 <rect width="360" height="150" fill="url(#mist)"/></svg>`
}

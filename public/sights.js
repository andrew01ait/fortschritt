// Small, reusable landscape and architecture elements for the destination cards.
// Artwork lives in a 240 × 160 frame. The site palette supplies the local time of day.
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const paint=c=>c.startsWith('#')||c==='none'?c:'var(--'+c+')'
const path=(d,c='wall')=>`<path fill="${paint(c)}" d="${d}"/>`
const line=(d,c='inkstone',w=1.6)=>`<path d="${d}" fill="none" stroke="${paint(c)}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${w}"/>`
const box=(x,y,w,h,c='wall',r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint(c)}"/>`
const dot=(x,y,r,c='gleam')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(c)}"/>`
const group=(x,y,scale,body)=>`<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`
const site=(x,scale,body,y=126)=>group(x,y,scale,body)
const windows=(x,y,n,m,dx=7,dy=9,w=3,h=5)=>times(n,i=>times(m,j=>box(x+i*dx,y+j*dy,w,h,(i*2+j)%5?'glass':'inkstone',.7)))
const arch=(x,y,w,h,c='inkstone')=>path(`M${x} ${y}v-${h-w/2}a${w/2} ${w/2} 0 0 1 ${w} 0V${y}Z`,c)
const facade=(w,h,rows=3,c='wall',roof='tile')=>{
 const n=Math.max(2,Math.floor(w/8))
 return box(-w/2,-h,w,h,c)+box(w/2-5,-h,5,h,'shade')+
  path(`M${-w/2-3} -${h}l8 -9h${w-10}l8 9Z`,roof)+
  windows(-w/2+w/n/2-1,-h+4,n,rows,w/n,(h-5)/rows,2.7,Math.min(5,(h-6)/rows*.63))
}
const tower=(x,h,style='spire',w=18,c='wall',roof='slate')=>{
 let cap=''
 if(style==='spire')cap=path(`M${-w*.68} 0 0 -${w*1.95} ${w*.68} 0Z`,roof)+path(`M0 -${w*1.95}L${w*.68} 0H0Z`,'inkstone')
 else if(style==='bulb')cap=group(0,0,w/20,path('M-8 0C-22-17 0-13 0-33 0-13 22-17 8 0Z',roof)+line('M0-31V-38M-3-35H3','inkstone',1.3)+dot(0,-29,2,'gleam'))
 else if(style==='turret')cap=path(`M${-w*.76} 0L0 -${w*.83} ${w*.76} 0Z`,roof)
 else if(style==='dome')cap=dot(0,0,w*.58,roof)+line(`M0 0V-${w*.91}`,roof)+dot(0,-w*.91,1.8)
 else cap=times(4,i=>box(-w/2+i*w*.28,-4,w*.16,5,c))
 return group(x,0,1,group(0,-h,1,cap)+box(-w/2,-h,w,h,c)+box(w*.24,-h,w*.26,h,'shade')+box(-w*.6,-h,w*1.2,2,'trim')+
  arch(-w*.18,-h+14,w*.36,10,'glass')+box(-w/2,-h+17,w,2,'trim')+windows(-2,-h+22,1,Math.max(0,Math.floor((h-23)/10)),7,10,3.8,5))
}
const clock=(x,y,r)=>dot(x,y,r+1.6,'inkstone')+dot(x,y,r,'gleam')+line(`M${x} ${y-r*.68}v${r*.68}l${r*.56} ${r*.26}`,'inkstone',1.4)
const dome=(x,y,w,c='slate')=>group(x,y,w/48,
 line('M0-26V-43','inkstone',2)+dot(0,-40,2.3)+box(-4,-35,8,7,'trim')+
 path('M-24 0Q-24-21-3-29H3Q24-21 24 0Z',c)+line('M-12 0Q-12-19-2-29M12 0Q12-19 2-29M0-28V0','trim',1.1)+box(-26,0,52,3,'trim'))
const portico=(x,y,w,c='trim')=>group(x,y,w/68,box(-33,-26,66,26,'shade')+times(7,i=>box(-31+i*9.8,-25,4,25,c))+box(-35,-29,70,4,c)+path('M-36-30 0-43 36-30Z',c)+path('M-23-32 0-40 23-32Z','shade')+box(-36,-3,72,3,c))
const palace=(style='dome',c='wall',roof='slate')=>facade(133,32,3,c,roof)+tower(-60,45,style,17,c,roof)+tower(60,45,style,17,c,roof)+facade(52,47,3,c,roof)+portico(0,0,50)+clock(0,-37,5)
const church=(cap='bulb',c='wall',roof='slate')=>facade(74,38,2,c,roof)+path('M-25-38 0-64 25-38Z',c)+dot(0,-43,6,'glass')+arch(-7,0,14,24)+tower(-29,60,cap,17,c,roof)+tower(29,60,cap,17,c,roof)
const castle=(roof='tile',high=60)=>facade(110,36,2,'trim',roof)+tower(-49,39,'turret',21,'wall',roof)+tower(46,45,'turret',19,'wall',roof)+tower(14,high,'turret',26,'trim',roof)+arch(-18,0,18,24)
const clockTower=(cap='turret',h=62,w=24,roof='tile')=>tower(0,h,cap,w,'wall',roof)+clock(0,-h+13,Math.min(9,w*.34))+arch(-5,0,10,18)
const houses=(n=7,h=25,step=21)=>times(n,i=>group((i-(n-1)/2)*step,0,1,facade(step,h+i*13%16,3,['wall','trim','terra'][i%3],i%3?'tile':'slate')))
const bridge=(x,y,scale=1)=>group(x,y,scale,
 path('M-90-21H91V2H78C74-17 53-17 49 2H38C34-17 12-17 8 2H-6C-10-17-32-17-36 2H-47C-51-17-73-17-77 2H-90Z','stone')+box(-91,-23,183,3,'trim'))
const city=(n=9,h=33)=>times(n,i=>{
 const high=h+(i*79%41),x=(i-n/2)*15
 return box(x,-high,17,high,'steel')+box(x+11,-high,6,high,'inkstone')+windows(x+2,4-high,2,Math.floor(high/7),5,7,2.4,3.3)
})
const pine=(x,y,s)=>group(x,y,s,path('M-4 0H4V-12H20L9-30H16L6-46H11L0-69-11-46H-6L-16-30H-9L-20-12H-4Z','pine')+path('M0-69V-12H20L9-30H16L6-46H11Z','leaf'))
const trees=(n,x,y,step,s)=>times(n,i=>group(x+step*i,y,s*(.7+(i*7%5)*.11),box(-1,-18,2,18,'inkstone')+dot(0,-21,11,'pine')+dot(-4,-25,8,'leaf')+dot(3,-30,6,'bush')))
const sail=(x,y,s)=>group(x,y,s,path('M0-39V-7H-22ZM3-30 17-7H3Z','trim')+path('M-24-5H22L15 0H-16Z','tile')+line('M1 0V-42','inkstone',1))
const ridge=path('M0 113L43 78 59 82 96 53 119 74 144 66 179 36 198 61 222 48 247 73V131H0Z','range')+
 path('M63 80 96 53 119 74 99 65 96 71 91 64ZM149 64 179 36 198 61 184 51 178 59 171 51ZM200 60 222 48 238 67 220 56Z','snow')
const hill=path('M0 133V106Q33 78 75 94T161 90Q213 61 240 80V136Z','hill')
const park=path('M0 160V114Q46 106 86 119T240 115V160Z','pine')+path('M0 123Q75 141 240 125V160H0Z','leaf')+path('M70 160Q164 143 149 126 197 141 114 160Z','trail')+trees(6,5,148,15,1.3)+trees(4,208,151,14,1.18)
const sea=box(0,125,240,35,'sea')+box(0,125,240,2,'glint')+
 times(29,i=>box((i*37)%233,129+(i*13)%31,3+i%12,1.2,i%5?'ripple':'glint',.5))+
 `<g class="art-night" opacity=".66">${times(18,i=>box(100+i*17%111,127+i*5%18,5,1.8,'#ffb95e',.6))}</g>`
const sunset=`<g class="art-day">${dot(50,34,17,'#ffbb58')}${path('M4 54Q8 46 21 47C24 39 36 40 39 48Q57 46 60 54ZM142 41Q146 35 160 36C166 25 181 28 184 36Q196 35 201 41Z','#fff7db')}${line('M80 27q4-1 7 3q2-4 7-5M98 17q4-1 6 2q2-4 6-4','steel',1.7)}</g>
 <g class="art-night">${times(29,i=>dot(i*67%240,5+i*53%77,i%3?.62:1,'#ffebc1'))}${dot(48,33,23,'#fff2c117')}${path('M53 15a18 18 0 1 0 11 28 16 16 0 0 1-11-28','#ffe4a0')}</g>`

const wheel=(r=43)=>line('M-29 5 0-48 29 5M0-48V-92','terra',3)+
 group(0,-49,1,`<circle r="${r}" fill="none" stroke="var(--terra)" stroke-width="2.6"/>`+
 times(16,i=>`<g transform="rotate(${i*22.5})">${line('M0 0V-'+r,'terra',.9)}<g transform="translate(0 -${r}) rotate(${-i*22.5})">${box(-6,-4,12,8,'tile',1)}${box(-5,-3,10,3,'gleam')}</g></g>`)+dot(0,0,5,'inkstone'))
const needle=(style='round')=>path('M-6 0-2-102H2L6 0Z','trim')+line('M0 -63V-111','inkstone',2)+
 (style==='round'?dot(0,-69,13,'steel')+path('M-12-71Q0-60 12-71Q0-85-12-71','trim')+box(-12,-66,24,3,'gleam'):box(-15,-74,30,11,'steel',5)+box(-18,-67,36,3,'gleam',1.5)+box(-12,-80,24,6,'inkstone'))+dot(0,-110,1.9,'tile')
const abbey=facade(143,27,2)+dome(0,-48,42)+group(0,-6,.8,church('bulb','wall','tile'))
const lakeside=sail(74,145,.77)+sail(178,132,.42)
const terraced=path('M0 107Q59 88 146 99T240 97V142H0Z','pine')+
 path('M0 131Q126 84 247 113V144H0Z','leaf')+times(7,i=>line(`M${i*37} 136L${i*24+65} 108`,'bush',3))
const classic=(x,y,w,h)=>box(x,y,w,h,'trim')+times(5,i=>box(x+3+i*(w-5)/5,y+5,3,h-10,'shade'))
const riverfront=houses(8,21,19)
const palm=(x,y,s)=>group(x,y,s,line('M-4 0Q4-22 0-47','inkstone',4)+path('M0-44Q-27-48-25-24Q-17-40-1-42Q-10-33-4-24L1-41L20-24Q21-39 4-44Q14-50 26-44Q17-59 2-48Q1-65-9-67L-2-49Q-16-64-30-49Q-15-52 0-44Z','pine'))
const mountainTown=site(145,.94,riverfront)
const layout=(kind,body,front='',x=146,size=1)=>({kind,draw:()=>site(x,size,body),front})
const water=(body,front='',x=146,size=1)=>layout('river',body,front,x,size)
const garden=(body,x=146,size=1)=>layout('garden',body,'',x,size)
const hills=(body,x=146,size=1)=>layout('hills',body,'',x,size)
const siteGroup=(kind,draw,front='')=>({kind,draw,front})

// Viennese sights, the Danube and nearby towns.
export const landmarks={
 'Stephansdom':garden(facade(93,39,2,'trim')+path('M-66-38-38-75H29L61-38Z','slate')+
 times(8,i=>line(`M${-48+i*11}-48l7-10 7 10`,'gleam',2.4))+tower(25,70,'spire',21,'trim')+tower(-48,43,'spire',12)),
 'Rathaus':garden(facade(138,37,2,'trim')+times(4,i=>tower([-65,-35,35,65][i],48,'spire',12,'trim'))+clockTower('spire',70,20,'slate')),
 'Belvedere':garden(palace('dome','trim')+dome(0,-45,35)+dome(-35,-31,17)+dome(35,-31,17)),
 'Riesenrad':garden(wheel()+trees(3,30,2,14,1.2)),
 'Donauinsel':water(group(19,0,.79,city(8,31))+group(-33,0,.91,needle('deck'))+bridge(0,1,.95),sail(145,151,1.1)),
 'Schönbrunn':garden(facade(165,43,3,'wall','slate')+facade(71,57,4,'wall','slate')+portico(0,0,58)+clock(0,-48,6)+times(4,i=>dot(-27+18*i,-69,2))),
 'Donauturm':water(group(23,0,.58,city(7,22))+needle('deck'),trees(6,68,130,17,.5)),
 'Schloss Wilhelminenberg':hills(facade(117,43,3,'terra','slate')+tower(-50,52,'dome',22,'trim')+tower(50,52,'dome',22,'trim')+portico(0,0,34)),
 'Kahlenberg':siteGroup('hills',()=>site(146,.63,facade(63,35)+clockTower('bulb',56,20,'slate'),101)+site(195,.69,needle('deck'),102)+terraced),
 'Hermesvilla':garden(facade(90,47,3,'terra')+tower(-36,54,'turret',24,'wall','tile')+tower(26,41,'turret',20,'trim','slate')+portico(0,0,31)),
 'Lobau':siteGroup('river',()=>trees(14,32,127,16,1.84),trees(4,202,155,15,2)+line('M112 140v-17q-14-14 3-17l10 4M112 123l-24 2q4 12 24 6','trim',3)+times(8,i=>line(`M${i*6+43} 160l-5 -${15+(i*19)%27}`,'leaf',3))),
 'Stift Klosterneuburg':hills(abbey+group(47,1,.93,tower(4,65,'spire',16,'trim')+tower(24,60,'spire',15,'trim'))),
 'Burg Kreuzenstein':hills(castle('tile',75)+tower(-27,57,'flat',18,'stone')),
 'Mödling':hills(facade(80,34)+clockTower('turret',56,23,'slate')+tower(48,38,'flat',22,'stone')),
 'Schwechat':garden(box(-4,-56,8,56,'stone')+box(-13,-61,26,10,'steel',3)+box(-16,-65,32,4,'trim')+box(-5,-72,10,7,'inkstone')+box(-68,-16,140,16,'steel')+box(-68,-9,140,4,'gleam')+path('M-65-76l31-13-27-11 7-3 37 8 30-10q14-3 9 4l-36 17-11 24-7 1 4-21-26 8-11 4-9-4Z','trim')),
 'Stockerau':garden(houses(5)+clockTower('bulb',71,20,'slate')),
 'Baden':hills(facade(119,31,2,'trim','slate')+dome(0,-40,53)+portico(0,0,76)+trees(2,50,5,16,1.5)),
 'Tulln':water(riverfront+tower(9,53,'bulb',20)+bridge(0,1,.75),trees(3,203,159,15,.9)),
 'Schloss Hof':garden(palace('turret','wall','slate')+trees(5,-44,7,23,.59)),
 'Eisenstadt':garden(palace('bulb','wall','slate')+times(5,i=>dot(i*9-18,-58,2))),
 'Wiener Neustadt':garden(facade(86,43,3,'trim')+tower(-39,59,'flat',21,'stone')+tower(38,59,'flat',21,'stone')+arch(-8,0,16,24)),
 'Neusiedl am See':water(trees(8,-72,4,21,.51)+box(32,-12,28,12,'terra')+path('M26-12 46-26 66-12Z','wall'),lakeside+times(10,i=>line(`M${192+i*6} 160l-4 -${14+(i*11)%23}`,'pine',3))),
 'Bratislava':water(facade(95,49,3,'trim','tile')+times(4,i=>tower([-49,-33,33,49][i],i===0?66:55,'turret',12,'trim','tile'))+trees(7,-91,3,22,.58),sail(88,144,.68)),
 'St. Pölten':garden(houses(6,30,24)+tower(14,62,'bulb',23,'trim','tile')+clock(14,-48,7)),
 'Krems':water(group(0,-14,1,riverfront+tower(10,55,'bulb',18))+group(0,0,.8,facade(113,28)),sail(100,146,.92)),
 'Sopron':garden(houses(6)+clockTower('bulb',69,23,'slate')+box(-15,-48,30,4,'trim')),
 'Mikulov':siteGroup('hills',()=>site(145,.75,castle('tile',54),103)+terraced),
 'Melk':water(abbey+box(-75,-5,150,9,'stone'),sail(156,139,.61)),
 'Znojmo':hills(houses(7)+tower(-38,62,'spire',13)+group(30,0,.72,church('spire','trim'))),
 'Mariazell':layout('alpine',church('bulb','trim','tile')+tower(0,65,'spire',21,'stone','tile')),
 'Győr':water(palace('spire','trim','tile')+clockTower('bulb',74,19,'slate')),
 'Brünn':hills(houses(7)+church('spire','stone','slate')),
 'Graz':siteGroup('hills',()=>site(152,1,box(-19,-56,38,56,'trim')+box(-26,-55,52,10,'terra')+path('M-28-55 0-88 28-55Z','tile')+line('M0-90V-97','inkstone')+clock(0,-32,11),115)+trees(9,59,135,17,.91)),
 'Linz':water(houses(6)+tower(16,54,'spire',21,'stone')+box(-70,-26,59,26,'steel')+windows(-66,-20,7,2,7,10,5,7),bridge(148,143,1)),
 'Trenčín':hills(castle('tile',63)+tower(9,75,'turret',29,'wall','tile')),
 'Maribor':water(riverfront+tower(30,56,'spire',16,'trim')+bridge(0,3,.8),group(138,16,1,trees(5,20,115,21,.55))),


 // Europe
 'Budapest':water(facade(168,25,2,'trim')+times(7,i=>tower(-75+i*25,33+(i%2)*11,'spire',9,'trim'))+facade(56,60,4,'trim')+dome(0,-59,51,'tile'),sail(76,144,.68)),
 'Hallstatt':siteGroup('lake',()=>site(128,.79,houses(9,24,21)+tower(14,64,'spire',16,'trim'))+pine(207,134,1.22)+pine(229,135,1.56),sail(97,145,.61)),
 'Salzburg':siteGroup('alpine',()=>hill+site(153,.74,castle('slate',49),75)+site(139,.86,houses(8,21)+dome(-35,-29,30)+tower(-9,33,'bulb',13))),
 'Prag':water(houses(8)+church('spire','stone','slate')+bridge(0,0,1.18),sail(98,145,.5)),
 'Zagreb':garden(houses(9)+church('spire','trim','slate')+tower(24,62,'spire',19,'trim')),
 'Klagenfurt':layout('alpine',houses(7,28)+clockTower('bulb',55,17,'slate')+trees(3,27,6,14,1)),
 'Ljubljana':siteGroup('river',()=>hill+site(173,.6,castle('slate',52),76)+site(139,.78,houses(8,26)+church('bulb','terra','slate'))+bridge(146,129,1)),
 'Krakau':garden(houses(8,32)+tower(14,74,'spire',18,'terra')+tower(-10,59,'bulb',23,'terra')),
 'München':garden(houses(8,22)+facade(65,49,3,'terra')+tower(-18,77,'dome',22,'terra')+tower(13,77,'dome',22,'terra')),
 'Triest':water(facade(95,32,2,'trim')+tower(32,53,'flat',23,'trim')+tower(-39,38,'flat',15,'trim')+arch(-1,0,15,20),lakeside),
 'Venedig':water(group(-28,0,.78,abbey)+tower(48,75,'spire',19,'terra')+box(37,-75,22,17,'trim')+windows(40,-72,3,1,6,6,3,11),
  path('M76 141Q104 150 140 140Q139 152 92 151Z','inkstone')+line('M90 146 99 131M91 133 81 152','inkstone',2)+dot(99,129,3,'inkstone')),
 'Innsbruck':layout('alpine',houses(7)+facade(34,54,4,'trim')+box(-14,-18,28,18,'terra')+path('M-20-19-11-34H11L20-19Z','#ffb42c')+windows(-11,-15,4,1,6,6,4,9)),
 'Belgrad':water(facade(155,24,2,'stone')+tower(-41,48,'flat',25,'stone')+tower(37,52,'flat',26,'stone')+clockTower('turret',69,14,'slate'),trees(4,176,132,18,.66)),
 'Berlin':garden(group(36,0,1,needle())+group(-15,0,1.23,portico(0,0,83)+box(-44,-43,88,7,'trim')+box(-11,-49,22,6,'stone')+times(4,i=>dot(-9+i*6,-52,3,'slate')))),
 'Warschau':garden(city(10,24)+box(-28,-46,56,46,'stone')+box(-16,-63,32,61,'trim')+windows(-13,-58,5,6,6,8,2,6)+group(0,-52,.68,clockTower('spire',49,24,'slate'))),
 'Zürich':siteGroup('lake',()=>mountainTown+site(159,.85,church('dome','trim'))+bridge(125,132,.83),sail(80,151,.76)),
 'Mailand':garden(box(-57,-37,114,37,'trim')+path('M-57-37-22-52 0-66 22-52 57-37Z','trim')+
  times(9,i=>tower(i*13-52,34+(4-Math.abs(4-i))*8,'spire',7,'trim','stone'))+tower(0,71,'spire',14,'trim','stone')+dot(0,-98,2.4)+arch(-7,0,14,24)),
 'Hamburg':water(box(-56,-39,112,39,'terra')+windows(-50,-32,14,3,7,10)+path('M-56-93Q-26-41-2-75Q22-50 56-89V-39H-56Z','steel')+
  times(10,i=>line(`M${-52+i*11}-55l2 13`,'trim'))+line('M-56-93Q-26-41-2-75Q22-50 56-89','trim',3),lakeside),
 'Rom':garden(path('M-66 0V-71Q-45-84 3-81L17-50Q52-49 64-37V0Z','terra')+
  times(3,j=>times(j===2?5:12,i=>arch(i*10.4-61,-4-j*22,7,16,'inkstone')))+line('M-66-22Q0-25 64-19M-66-45L56-40M-66-66L9-65','trim',3)),
 'Sofia':garden(facade(108,24,1,'trim')+dome(-33,-21,48)+dome(33,-21,48)+facade(57,53,3,'trim')+dome(0,-53,51,'gold')+tower(-51,50,'dome',17,'trim','gold')),
 'Kopenhagen':water(times(7,i=>group(-65+i*20,0,1,facade(20,33+(i%3)*6,4,['terra','wall','steel'][i%3])+path('M-10-37 0-56 10-37Z',['terra','wall','steel'][i%3]))),sail(106,147,1.59)+sail(151,144,.91)),
 'Amsterdam':water(times(7,i=>group(-76+i*23,0,1,facade(21,51+i*13%9,4,['terra','stone','wall'][i%3],'slate')+path('M-11-55V-62H-6V-67H-4V-70H4V-67H6V-62H11V-55Z',i%2?'stone':'terra')+dot(0,-62,2,'glass'))),bridge(144,144,1.08)),
 'Paris':garden(path('M-40 0Q-10-29-2-104H2Q10-29 40 0H25Q0-40-25 0ZM-14-36H14L0-72Z','inkstone')+
  line('M-32-14H32M-21-38H21M-7-91H7','inkstone',4)+line('M0-94V-115M-13-41 6-59-5-67 3-78M13-41-6-59 5-67-3-78','inkstone',2)+line('M-29-14H29M-18-38H18','gleam',1.3)+dot(0,-111,1.7)),
 'Burgas':water(group(-27,2,.81,trees(7,-68,0,19,1.56))+line('M-42-21H54V-42H71V-14H-42M10-21V0M68-21V0M-25-20V0','trim',4),sail(97,147,.95)),
 'London':water(group(-35,3,.8,wheel())+facade(104,26,2)+tower(-7,39,'flat',12)+group(35,0,1,clockTower('spire',69,21,'slate')),bridge(128,144,1.29)),
 'Stockholm':water(riverfront+tower(15,54,'spire',17,'wall')+facade(36,44,3,'terra'),lakeside),
 'Athen':hills(path('M-75 0-60-29 22-31 63-17 73 0Z','stone')+portico(-4,-25,106)),
 'Istanbul':water(facade(81,35,3,'trim')+dome(0,-38,61)+dome(-33,-31,30)+dome(33,-31,30)+
  times(4,i=>tower([-60,-46,46,60][i],i%3===0?66:76,'spire',7,'trim','slate')),sail(105,143,.71)),
 'Barcelona':garden(facade(91,37,2,'terra')+times(6,i=>group(i*15-38,0,1,path(`M-7-35Q-5-${i===2||i===3?148:115} 0-${i===2||i===3?104:80}Q5-100 7-35Z`,'stone')+windows(-2,-72,1,5,5,8,4,5)+dot(0,i===2||i===3?-107:-82,3,'gleam')))+arch(-12,0,24,35)),
 'Helsinki':water(facade(96,34,2,'trim')+facade(48,54,3,'trim')+dome(0,-56,42)+tower(-40,44,'dome',13,'trim')+tower(40,44,'dome',13,'trim')+portico(0,0,70),lakeside),
 'Dublin':water(facade(133,26,2,'stone','slate')+dome(-24,-33,34)+group(23,1,1,line('M-35-1Q-9-24 0-72L19-9M-34-4H62','trim',4)+times(5,i=>line(`M0-68L${i*11+11}-4`,'trim',1.3))),sail(82,147,.53)),
 'Madrid':garden(palace('dome','trim')+tower(0,65,'spire',14,'trim')+clock(0,-52,6)+trees(3,-12,7,16,.47)),
 'Lissabon':water(facade(100,24,1,'trim','stone')+tower(22,57,'flat',40,'trim')+tower(-43,30,'turret',13,'trim','stone')+tower(43,30,'turret',13,'trim','stone')+times(5,i=>arch(-32+i*15,-3,9,13)),sail(80,148,1.01)),
 'Kairo':layout('sand',path('M-94 0-47-57 9 0Z','terra')+path('M-51 0 11-87 83 0Z','wall')+path('M11-87 83 0H34Z','terra')+path('M-47-57-13-21-28 0Z','shade'),palm(206,147,1.2)),
 'Tiflis':siteGroup('river',()=>hill+site(181,.61,castle('stone',42),85)+site(118,.78,houses(6)+tower(22,55,'turret',28,'trim','gold'))+
  line('M38 129Q116 92 206 130','slate',8)+line('M38 129Q116 92 206 130','trim',2)),
 'Reykjavík':siteGroup('lake',()=>site(121,.74,houses(8,24))+site(151,1,times(17,i=>box(-43+i*5,-88+Math.abs(i-8)*9,4.3,88-Math.abs(i-8)*9,'trim'))+tower(0,86,'turret',13,'trim','stone')+clock(0,-75,5)+arch(-6,0,12,19))),
 'Marrakesch':layout('sand',facade(116,26,2,'terra')+box(-15,-79,30,79,'terra')+windows(-10,-68,3,4,7,13,5,9)+box(-18,-79,36,6,'trim')+tower(0,91,'turret',12,'wall','slate')+dot(0,-106,3)+arch(-7,0,14,30),palm(193,147,1.19)+palm(83,137,.94)),
 'Teheran':layout('alpine',path('M-59 0Q-30-39-29-76H29Q32-37 59 0H21Q0-75-21 0Z','trim')+line('M-44-3Q-10-46-17-72M44-3Q10-46 17-72','stone',2)+box(-20,-75,40,9,'steel')),
 'Amman':layout('sand',group(-38,1,.6,houses(9,42))+path('M-41 0-24-21H67L91 0Z','stone')+classic(0,-83,9,62)+classic(26,-83,9,62)+box(-6,-86,46,8,'trim')+box(47,-48,9,27,'trim'),palm(214,157,.79)),


 // Dubai and Delhi use their illustrated day/night pairs instead.
 'New York':water(city(11,28)+box(-13,-78,26,78,'stone')+box(-8,-90,16,19,'stone')+box(-4,-99,8,19,'trim')+line('M0-94V-114','inkstone',3)+windows(-9,-70,4,8,5,8,2,5),
  site(98,.86,box(-14,-18,28,18,'stone')+path('M-12-18-8-56-21-84-17-87-3-63 7-64 17-44 10-42 14-18Z','slate')+dot(0,-68,7,'slate')+path('M-7-68-15-80-4-75 0-85 4-75 14-80 6-68Z','slate')+dot(-20,-88,5,'gleam'),150)),
 'Nairobi':layout('plain',city(8,21)+box(6,-72,23,72,'stone',4)+times(14,i=>box(6,-67+i*4.5,23,1.8,'glass'))+box(1,-75,33,6,'inkstone',3)+dot(17,-80,4,'gold'),line('M86 147l2-31-16-9M88 122l16-18','inkstone',5)+box(45,99,66,14,'pine',10)+box(60,94,58,14,'pine',12)),
 'Peking':garden(times(3,i=>group(0,-i*23,1-i*.15,box(-47,-27,94,27,'tile')+windows(-41,-22,9,1,10,26,4,15)+path('M-70-34Q-52-16-10-47H10Q52-16 70-34Q48-18-70-34Z','steel')+line('M-70-34Q0-17 70-34','gleam',2)))+dot(0,-81,5,'gold')),
 'Seoul':siteGroup('hills',()=>site(175,.78,needle('deck'),97)+site(139,1,box(-42,-32,84,32,'stone')+arch(-10,0,20,25)+times(2,i=>group(0,-i*22-32,1-i*.22,
 box(-39,-17,78,17,'tile')+windows(-32,-13,7,1,10,15,4,8)+path('M-59-26Q-37-23-23-38H23Q37-23 59-26Q0-11-59-26Z','slate')+line('M-58-26Q0-13 58-26','trim',2))))),
 'Tokio':siteGroup('lake',()=>site(151,.72,city(12,21))+site(150,1,path('M-35 0Q-8-39-2-92H2Q8-39 35 0H19Q0-36-19 0Z','tile')+line('M-28-15H28M-14-42H14M-6-68H6','trim',5)+line('M0-89V-112M-10-32 10-42-5-61 5-70','tile',3)+box(-17,-46,34,8,'tile')+box(-15,-45,30,4,'gleam'))),
 'Kapstadt':water(path('M-101-17-77-40-58-46-32-82 39-82 54-53 68-70 99-26V0H-101Z','range')+
  path('M-61-38-31-79 39-79 17-71 8-53-4-57-14-49-22-70-28-60Z','stone')+group(0,0,.92,houses(8,12,24)),lakeside),
 'Los Angeles':siteGroup('plain',()=>hill+site(153,1,city(9,27)),palm(87,149,1.37)+palm(59,157,1.95)+palm(220,154,1.95)),
 'Rio de Janeiro':water(path('M-93 0Q-75-59-62-58Q-45-59-34-19L-5-43 18-51 63-15 93-20V0Z','hill')+
  group(7,-45,1,path('M-11 0-6-39-36-48-36-54-4-50H4L37-54V-48L6-39 11 0Z','trim')+dot(0,-56,6,'trim')+path('M6-39 11 0H1L3-42Z','stone')),sail(102,146,.78)+palm(214,154,1)),
 'Singapur':water(group(-32,0,.64,wheel())+times(3,i=>path(`M${i*30-17} 0l6-63h19l4 63Z`,'steel')+windows(i*30-9,-58,3,7,5,8,2,5))+
  path('M-25-66Q27-77 87-71L76-61Q28-66-14-56Z','trim')+line('M-20-66Q35-75 82-71','leaf',4),sail(172,146,.78)),
 'Sydney':water(line('M-110-7Q-62-119 29-8M-95-7Q-63-99 17-8M-112-6H84','inkstone',4)+
 times(3,i=>group(i*27-25,0,1.1-i*.15,path('M0 0Q-9-56-48-64Q-8-70 25 0Z','trim')+path('M0 0Q-4-38 39-47L18 0Z','stone')+path('M0 0Q1-24 23-39L10 0Z','trim')))+box(-59,-6,128,6,'terra'),sail(97,151,.8)),
 'Auckland':water(city(9,18)+group(13,0,1.03,needle('deck'))+box(-7,-65,40,4,'trim'),lakeside)
}
export function scene(name){
 const {kind,draw,front}=landmarks[name]
 const shore=kind==='river'||kind==='lake'
 const backdrop=kind==='alpine'||kind==='lake'?ridge:kind==='sand'?path('M0 119Q69 67 114 99L240 69V154H0Z','stone'):kind==='hills'?hill:''
 const ground=shore?sea:kind==='sand'?path('M0 132Q54 111 139 125T240 112V160H0Z','trail')+path('M76 160Q128 132 240 143V160Z','terra'):park
 return `<svg class="art-frame landscape" viewBox="0 0 240 160" preserveAspectRatio="xMaxYMid meet">${sunset}${backdrop}${draw()}${ground}${front}</svg>`
}

import type Phaser from 'phaser'
import {box,canvas} from './pixel'
import {canWalk} from './keeper'
import {type MapId} from './map-definitions'
import {Item,type Tile} from './world'
import {propPose} from './terrain'

const neighbors=[
  {name:'Pip',x:96,y:147,coat:'#3c7970',trim:'#b8e478',hat:'#f3bc53',line:'I tend the garden. Try planting flowers near the paths.'},
  {name:'Fern',x:345,y:154,coat:'#963f55',trim:'#ffc091',hat:'#de7155',line:'Save a memory before the weather turns!'}
]
type Neighbor=typeof neighbors[number]

// Original 14 × 18 pixel sprites. The feet stay on the same baseline.
function villager(person:Neighbor,step:number){
  const c=canvas(14,18)
  const ink:Record<string,string>={k:'#352333',h:person.hat,b:'#744039',w:'#fff0b4',f:'#ffc391',t:person.trim,c:person.coat}
  const rows=['.....kkkk.....','...kkwhhhkk...','..kwhhhhhhhk..','..kcccccccck..',
    'kkwhhhhhhhhhkk','.kkkkkkkkkkkk.','..kbbffbffbk..','..kbfkffkfbk..','..kbfkffkfbk..',
    '...kffffffk...','....kttttk....','...kctttcck...','..kfkcwwckfk..','..kkcccccckk..','...kttttttk...','....kkkkkk....']
  rows.forEach((row,y)=>[...row].forEach((key,x)=>{
    if(ink[key]) box(c,ink[key],x,y+(step===0?0:-1),1,1)
  }))
  for(const side of [-1,1]){
    box(c,ink.k,5+side*2,15,3,side===step?2:3)
    box(c,ink.b,6+side*2,16,2,1)
  }
  return c.canvas
}

export class VillageLife {
  private people: {person:Neighbor;actor:Phaser.GameObjects.Image;shadow:Phaser.GameObjects.Image}[]
  private shelterUntil=0
  private greeting?:{person:Neighbor;until:number}
  constructor(scene:Phaser.Scene){
    this.people=neighbors.map(person=>{
      for(const pose of [-1,0,1]) scene.textures.addCanvas(person.name+pose,villager(person,pose))
      const actor=scene.add.image(person.x,person.y,person.name+'0').setOrigin(.5,1)
      const shadow=scene.add.image(person.x,person.y,'keeper-shadow').setScale(.8)
      return {actor,person,shadow}
    })
  }
  shelter(now:number){this.shelterUntil=now+2400;this.greeting=undefined}
  reset(){this.shelterUntil=0;this.greeting=undefined}
  greet(x:number,y:number,now:number){
    const found=this.people.find(({actor})=>actor.visible&&Math.abs(x-actor.x)<8&&y>actor.y-19&&y<=actor.y+2)
    if(!found) return
    this.greeting={person:found.person,until:now+2300}
    return {x:found.actor.x,y:found.actor.y,text:found.person.name+' · '+found.person.line}
  }
  paint(g:Phaser.GameObjects.Graphics,tiles:readonly Tile[],map:MapId,t:number,now:number,
    keeper:{x:number;y:number},night:number,hidden:boolean,motion:boolean){
    const away=hidden||now<this.shelterUntil||night>.32
    for(const [i,{actor,person,shadow}] of this.people.entries()){
      const phase=t*.52+i*2
      const waving=this.greeting?.person===person&&this.greeting.until>now
      const x=waving?actor.x:person.x+Math.round(9*Math.max(-1,Math.min(1,1.4*Math.sin(phase))))
      const y=person.y
      const visible=!away&&canWalk(tiles,x,y,map)&&Math.hypot(x-keeper.x,y-keeper.y)>8
      actor.setVisible(visible)
      shadow.setVisible(visible)
      if(!visible) continue
      const walking=motion&&!waving&&Math.abs(Math.sin(phase))<.71
      const step=walking?[0,1,0,-1][Math.floor(t*6)%4]:0
      actor.setTexture(person.name+step).setPosition(x,y).setDepth(y).setFlipX(Math.cos(phase)<0)
      shadow.setPosition(x,y).setDepth(y-.1)
      if(waving){
        const top=y-24+(motion?Math.round(Math.sin(now*.007)):0)
        g.fillStyle(0x60243c).fillRect(x-3,top,7,3).fillRect(x-1,top+3,3,2)
        g.fillStyle(0xff6980).fillRect(x-2,top-1,2,3).fillRect(x+1,top-1,2,3).fillRect(x-1,top+1,3,2).fillRect(x,top+3,1,1)
      }
    }
    if(hidden||!motion||now<this.shelterUntil) return
    // Pollinators follow actual plant locations and lift away from the Keeper.
    let count=0
    for(const tile of tiles){
      if(tile.item!==Item.Flowers&&tile.item!==Item.Garden) continue
      if(++count>8) break
      const p=propPose(tile,map),a=t*1.7+tile.id*5
      const lift=Math.max(0,20-Math.hypot(p.x-keeper.x,p.y-keeper.y))
      const x=Math.round(p.x+Math.sin(a)*8),y=Math.round(p.y-9+Math.cos(a*1.6)*4-lift*.6)
      if(night>.1){
        g.fillStyle(0xffed75,.22).fillCircle(x,y,3).fillStyle(0xfffba6,.7+.3*Math.sin(a*3)).fillRect(x,y,1,1)
      } else {
        const wing=Math.sin(a*8)>0?2:1
        g.fillStyle(0x562d40).fillRect(x,y,1,3)
        g.fillStyle(tile.id%2?0xffa23e:0xffaaba).fillRect(x-wing,y,wing,2).fillRect(x+1,y,wing,2)
        g.fillStyle(0xfff4bc).fillRect(x-wing,y-1,1,1).fillRect(x+wing,y-1,1,1)
      }
    }
    for(const [cx,cy] of [[274,163],[110,218],[382,45]]){
      const a=t*.75+cx,x=Math.round(cx+12*Math.sin(a)),y=Math.round(cy+4*Math.cos(a))
      const side=Math.cos(a)>0?-1:1
      g.fillStyle(0x063f50,.52).fillEllipse(x,y,7,3).fillRect(x+side*4,y-1,1,3)
      g.fillStyle(0x77dfcb,.58).fillRect(x-1,y-1,3,1)
      const wave=(t*.42+cy*.3)%1
      g.lineStyle(1,0xddfff7,.65*(1-wave)).strokeEllipse(cx,cy,2+wave*16,1+wave*7)
    }
    if(night>.1) return
    for(let i=0;i<3;i++){
      const x=Math.round(t*18%560-60-i*12),y=Math.round(37+Math.sin(t*.8+i)*3+i*5)
      const h=Math.sin(t*6+i)>0?2:0
      g.fillStyle(0x384b62,.62).fillRect(x-2,y+1,5,1)
      g.fillStyle(0xfff7ce).fillRect(x-1,y,3,1).fillRect(x-3,y-1,2,1).fillRect(x+2,y-1,2,1)
        .fillRect(x-4,y-h,1,1).fillRect(x+4,y-h,1,1)
    }
  }
}

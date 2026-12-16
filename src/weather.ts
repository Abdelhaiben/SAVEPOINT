import {landmarks} from './landmarks'
import type Phaser from 'phaser'
import { box, canvas, oval, random } from './pixel'
import { CELL_H, CELL_W, cellOrigin, center } from './terrain'

export function seasonalArt(spring: boolean) {
  const ctx=canvas(CELL_W,CELL_H)
  const rand=random(170)
  const colors=spring ? ['#528d59','#72a650','#d0d582','#f4dbb2'] : ['#a18745','#ad9743','#d7b65c','#df9d58']
  oval(ctx,colors[0]+'70',23,11,17,6)
  oval(ctx,colors[1]+'90',24,11,15,5)
  for (let i=0;i<37;i++) {
    const x=Math.round(23+(rand()-.5)*33)
    const y=Math.round(11+(rand()-.5)*11)
    if (((x-23)/17)**2+((y-11)/6)**2>1) continue
    box(ctx,colors[i%colors.length],x,y,i%3===0?2:1,1)
    if (i%9===0) box(ctx,colors[3],x,y-1,1,1)
  }
  return ctx.canvas
}

const bolt = [[346,-19],[330,11],[341,14],[314,53],[327,51],[304,77]] as const
const fork = [[332,25],[347,36],[345,46],[356,54]] as const
const drops = Array.from({length:140},(_,i) => {
  const rand=random(7281+i*301)
  return { x:rand(), y:rand(), speed: .68+rand()*.62, length:3+Math.floor(rand()*5) }
})

export function arrival(index:number,count:number){
  return 680+index*Math.min(72,840/count)
}

export class IslandWeather {
  private readonly wash: Phaser.GameObjects.Graphics
  private readonly marks: Phaser.GameObjects.Graphics
  private scars: readonly number[] = []
  private stormAt = -Infinity
  private recoveryAt = -Infinity
  private repaired:readonly number[]=[]
  private source:'copy'|'smart'='smart'

  constructor(scene: Phaser.Scene) {
    this.wash=scene.add.graphics().setDepth(261)
    this.marks=scene.add.graphics().setDepth(262)
  }

  storm(now: number, damaged: readonly number[]) {
    this.scars=damaged
    this.stormAt=now
    this.recoveryAt=-Infinity
  }

  repair(id: number) { this.scars=this.scars.filter(plot => plot!==id) }

  recover(now: number,plots:readonly number[],kind:'copy'|'smart') {
    this.repaired=plots
    this.source=kind
    this.scars=[]
    this.stormAt=-Infinity
    this.recoveryAt=now
  }

  reset() {
    this.scars=[]
    this.stormAt=-Infinity
    this.recoveryAt=-Infinity
    this.wash.clear()
    this.marks.clear()
  }

  paint(now: number, camera: Phaser.Cameras.Scene2D.Camera, motion: boolean, xray: boolean, sustained=false) {
    this.wash.clear()
    this.marks.clear()
    if (xray) return
    this.scars.forEach(id => {
      const [x,y]=center(id)
      this.marks.fillStyle(0x3f3441,.58).fillEllipse(x,y+4,26,8)
      this.marks.fillStyle(0x76515a,.7).fillRect(x-9,y+4,5,1).fillRect(x+1,y+1,5,1)
      this.marks.fillStyle(0xc79ba5,.86).fillRect(x-7,y+1,2,1).fillRect(x+8,y+4,2,1)
    })

    const elapsed=now-this.stormAt
    if (elapsed < 2050 || sustained) {
      const fade=sustained?1:Math.min(1,(2050-elapsed)/550)
      const w=camera.width/camera.zoom
      const h=camera.height/camera.zoom
      const left=camera.midPoint.x-w/2
      const top=camera.midPoint.y-h/2
      this.wash.fillStyle(0x293047,.46*(motion?fade:1)).fillRect(left-2,top-2,w+4,h+4)
      const clock=motion?elapsed:0
      this.wash.fillStyle(0xa4c4d2,.55*(motion?fade:1))
      for (const drop of drops) {
        const x=Math.floor(left+((drop.x+clock*.000052*drop.speed)%1)*w)
        const y=Math.floor(top+((drop.y+clock*.00047*drop.speed)%1)*h)
        const steps=drop.length
        for (let dy=0;dy<steps;dy++) this.wash.fillRect(x-Math.floor(dy/3),y+dy,1,1)
      }
      const glow=motion?Math.max(0,1-elapsed/680):.75
      if (glow>0) {
        this.trace(bolt,3,0x8d9cca,glow*.55)
        this.trace(bolt,1,0xe9e1ed,glow)
        this.trace(fork,1,0xc2bfdb,glow*.86)
      }
    }

    const recovery=now-this.recoveryAt
    if(motion&&recovery<2050){
      const from=landmarks[this.source]
      const color=this.source==='smart'?0x65fbff:0xffbd45
      this.repaired.forEach((id,index)=>{
        const age=recovery-arrival(index,this.repaired.length)+680
        if(age<0||age>1180) return
        const [x,y]=center(id)
        const t=Math.min(1,age/680)
        if(t<1){
          for(let i=0;i<6;i++){
            const u=Math.max(0,t-i*.024)
            const px=Math.round(from.x+(x-from.x)*u)
            const py=Math.round(from.y-14+(y-from.y+14)*u-36*Math.sin(Math.PI*u))
            this.marks.fillStyle(color,.75-i*.11).fillCircle(px,py,i?1:3)
            if(!i) this.marks.fillStyle(0xffffff).fillRect(px-1,py-1,2,2)
          }
        }else{
          const life=1-(age-680)/500
          const [left,top]=cellOrigin(id)
          this.marks.fillStyle(color,life*.3).fillRect(left,top,CELL_W,CELL_H)
          this.marks.lineStyle(1,0xfffad1,life).strokeEllipse(x,y,42-32*life,18-12*life)
          for(let i=0;i<5;i++) this.marks.fillStyle(0xfff7bd,life)
            .fillRect(x-14+i*7,Math.round(y-(1-life)*(14+i%3*6)),2,2)
        }
      })
    }
  }
  private trace(points: readonly (readonly [number,number])[], width: number, color: number, alpha: number) {
    this.wash.lineStyle(width,color,alpha).beginPath().moveTo(points[0][0],points[0][1])
    for (const [x,y] of points.slice(1)) this.wash.lineTo(x,y)
    this.wash.strokePath()
  }
}

import {box,oval,poly,random,stroke,type Point} from './pixel'
import {Item} from './world'

type Ctx=CanvasRenderingContext2D
export const firs=[
 [65,110,.76],[75,98,.55],[99,77,.75],[152,55,.68],
 [177,77,.8],[212,65,.49],[249,81,.63],[293,70,.57],[369,76,.63],
 [398,125,.84],[390,155,.54],[329,180,.48],[232,174,.65],[219,178,.43],[57,163,.52]
] as const

// Fixed scenery, also drawn beneath the editable objects in the map previews.
export function summit(c:Ctx){
  const rng=random(715)
  for(const [x,y,h] of [[120,67,43],[174,59,56],[207,55,39],[337,58,47],[362,60,32],[150,66,37]]){
    const r=Math.round(h*.83)
    const tip=y-h
    poly(c,'#375779',[[x-r,y],[x,tip],[x+r,y]])
    poly(c,'#759ac0',[[x-r,y],[x,tip+2],[x-4,y-13],[x,y]])
    poly(c,'#4a709b',[[x-8,y],[x,tip],[x+12,y-12],[x+22,y]])
    for(let i=0;i<24;i++){
      const a=rng()*.5+.46,dx=Math.round(a*r*(rng()*1.65-.8))
      box(c,dx>0?'#89acc7':'#abcadd',x+dx,tip+a*h,2+Math.floor(rng()*4),2)
    }
    poly(c,'#b3d6f0',[[x-r*.58,tip+h*.58],[x,tip],[x+r*.67,tip+h*.67],[x+9,tip+h*.46],[x+4,tip+h*.59],[x-2,tip+h*.37],[x-8,tip+h*.55],[x-10,tip+h*.43]])
    poly(c,'#fffdf1',[[x-r*.56,tip+h*.56],[x,tip],[x+5,tip+10],[x,tip+8],[x-4,tip+h*.44],[x-8,tip+h*.36]])
    oval(c,'#98bdd5',x,y,r,4)
    oval(c,'#eefaff',x-3,y-1,r-4,3)
  }
  // Ice shelves on the outer banks.
  for(const [x,y] of [[21,89],[53,189],[279,205],[402,80],[298,48],[98,39],[382,199]]){
    oval(c,'#4e95ba',x,y+3,10,4)
    oval(c,'#9cdef0',x,y+1,10,4)
    oval(c,'#f5ffff',x,y,9,3)
    box(c,'#9ee7ee',x-14,y+5,7,1)
  }
  // Beacon on the headland.
  const x=28,y=143
  oval(c,'#7da2bd',x,y,17,5)
  poly(c,'#3f4660',[[x-12,y],[x-7,y-39],[x+7,y-39],[x+12,y]])
  for(let i=0;i<5;i++){
    const w=10-i,t=y-i*7
    poly(c,i%2?'#c0483f':'#fff3d9',[[x-w,t],[x-w+1,t-7],[x+w-1,t-7],[x+w,t]])
    box(c,i%2?'#893545':'#b6afbb',x+w-3,t-7,3,7)
  }
  box(c,'#4e3850',x-3,y-9,6,9)
  box(c,'#332d45',x-10,y-38,20,4)
  box(c,'#533947',x-7,y-50,14,13)
  box(c,'#ffae42',x-5,y-48,10,9)
  box(c,'#fff8ae',x-4,y-47,6,7)
  poly(c,'#912e40',[[x-10,y-49],[x,y-59],[x+10,y-49]])
  stroke(c,'#fffde3',[[x-9,y-50],[x,y-59],[x+7,y-52]],2)
  for(const [a,b] of [[92,176],[202,167],[309,137],[346,117]]){
    box(c,'#51404b',a,b-16,2,16)
    box(c,'#714242',a-3,b-17,8,8)
    box(c,'#ffd46e',a-2,b-16,6,6)
    box(c,'#fff3a5',a-1,b-15,3,4)
    box(c,'#744039',a-2,b-10,6,1)
    box(c,'#593343',a-1,b-3,4,3)
    box(c,'#874839',a-2,b-19,6,2)
    box(c,'#f8fcff',a-4,b-18,10,2)
  }
}

export function winterSprite(c:Ctx,item:Item,variant:number){
  if(item===Item.Tree){
    const rng=random(28+variant)
    c.globalCompositeOperation='source-atop'
    box(c,variant===1?'#b7446b77':'#21478c96',0,0,66,46)
    for(const [x,y,w] of [[31,11,19],[15,20,11],[46,19,13],[26,26,10],[49,33,8]]){
      oval(c,'#96c7de',x,y,w,4)
      oval(c,'#f5ffff',x,y-2,w,4)
      for(let i=0;i<8;i++) box(c,'#e4fcff',x-w+rng()*w*2,y,2,Math.round(5*rng()))
    }
    c.globalCompositeOperation='source-over'
  }
  if(item===Item.Pine){
    for(let n=0;n<4;n++){
      const y=46-n*10,w=17-n*3
      const edge:Point[]=[[31-w,y],[27,y+1],[31,y+3],[37,y],[31+w,y]]
      stroke(c,'#719bc0',edge,4)
      stroke(c,'#e7fcff',edge.map(([x,y])=>[x,y-2] as Point),3)
      box(c,'#fffef5',32-w,y-4,5,2)
    }
    poly(c,'#efffff',[[24,14],[31,1],[36,13],[31,10]])
  }
  if(item===Item.Cottage){
    poly(c,'#8eb4d3',[[3,31],[23,10],[44,4],[26,38]])
    poly(c,'#f4ffff',[[2,30],[23,10],[42,5],[25,34],[15,31],[12,34]])
    stroke(c,'#f3fcff',[[27,36],[44,6],[70,31]],3)
    for(const x of [6,11,20,30,57,63]) box(c,'#cef0fa',x,x>40?x-36:33,2,3+x%4)
    box(c,'#684454',25,4,11,13)
    box(c,'#985e50',26,5,6,11)
    for(let i=0;i<3;i++) box(c,'#d79e7f',26+i%2*3,7+i*3,3,1)
    box(c,'#f2f8ff',23,3,15,3)
    for(const x of [12,40,55]) box(c,['#9b2836','#365d91','#18756a'][variant%3],x, x===40?35:50,13,3)
  }
}

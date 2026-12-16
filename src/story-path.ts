import { canWalk,nearbyGround } from './keeper'
import type { MapId } from './map-definitions'
import { storyMap } from './story-session'
import { WORLD_H, WORLD_W } from './terrain'
import type { Tile } from './world'

export type StoryPoint={x:number;y:number}

export function storyPath(world: readonly Tile[], start:StoryPoint, end:StoryPoint,map:MapId=storyMap,approach=false):StoryPoint[] {
  if (!approach&&!canWalk(world,end.x,end.y,map)) throw new Error('The Keeper’s destination is blocked.')
  const stride=WORLD_W
  const from=Math.round(start.y)*stride+Math.round(start.x)
  const destination=approach?nearbyGround(world,end,map,32):end
  if(!destination) return []
  const to=destination.y*stride+destination.x
  let nearest=from
  let distance=Infinity
  const visited=new Int32Array(stride*WORLD_H).fill(-1)
  // Direct player taps towards their goal first. Cinematics keep FIFO routing.
  const queue=[from]
  const buckets:number[][]=[]
  let best=Infinity
  visited[from]=from
  for (let i=0;visited[to]<0;i++) {
    const current=i===0||!approach?queue[i]:buckets[best]?.pop()
    if(current===undefined) break
    const x=current%stride,y=Math.floor(current/stride)
    if(approach) {
      const d=(x-end.x)**2+(y-end.y)**2
      if(d<distance){ nearest=current;distance=d }
    }
    for (const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]) {
      const xx=x+dx, yy=y+dy, next=yy*stride+xx
      if (xx<0||yy<0||xx>=stride||yy>=WORLD_H||visited[next]!==-1) continue
      if(!canWalk(world,xx,yy,map)){ visited[next]=-2;continue }
      visited[next]=current
      if(approach){
        const rank=Math.abs(xx-destination.x)+Math.abs(yy-destination.y)
        ;(buckets[rank]??=[]).push(next)
        best=Math.min(best,rank)
      } else queue.push(next)
    }
    while(best<buckets.length&&!buckets[best]?.length) best++
  }
  const target=visited[to]>=0?to:nearest
  if(visited[to]<0&&approach&&distance>32**2) return []
  if (visited[to]<0&&!approach) throw new Error('The Keeper has no path to this scene.')
  const route: StoryPoint[]=[]
  for (let current=target;current!==from;current=visited[current]) {
    route.push({x:current%stride,y:Math.floor(current/stride)})
  }
  route.reverse()
  if(!approach) return route
  // Cut across open ground in straight runs, keeping scripted tracks intact.
  function clearLine(anchor:StoryPoint,goal:StoryPoint){
    const dx=goal.x-anchor.x,dy=goal.y-anchor.y
    const steps=Math.ceil(Math.hypot(dx,dy)*2)
    for(let j=1;j<steps;j++){
      if(!canWalk(world,anchor.x+dx*j/steps,anchor.y+dy*j/steps,map)) return false
    }
    return true
  }
  const turns:StoryPoint[]=[]
  for(let i=0;i<route.length;){
    const anchor=turns.at(-1)??start
    let last=i
    while(last+8<route.length&&clearLine(anchor,route[last+8])) last+=8
    while(last+1<route.length&&clearLine(anchor,route[last+1])) last++
    turns.push(route[last])
    i=last+1
  }
  return turns
}

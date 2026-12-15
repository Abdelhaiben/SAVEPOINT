import { canWalk } from './keeper'
import { storyMap } from './story-session'
import { WORLD_H, WORLD_W } from './terrain'
import type { Tile } from './world'

export type StoryPoint={x:number;y:number}

export function storyPath(world: readonly Tile[], start:StoryPoint, end:StoryPoint):StoryPoint[] {
  if (!canWalk(world,end.x,end.y,storyMap)) throw new Error('The Keeper’s destination is blocked.')
  const stride=WORLD_W
  const from=Math.round(start.y)*stride+Math.round(start.x)
  const to=end.y*stride+end.x
  const visited=new Int32Array(stride*WORLD_H).fill(-1)
  const queue=[from]
  visited[from]=from
  for (let i=0;i<queue.length&&visited[to]===-1;i++) {
    const current=queue[i]
    const x=current%stride,y=Math.floor(current/stride)
    for (const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]) {
      const xx=x+dx, yy=y+dy, next=yy*stride+xx
      if (xx<0||yy<0||xx>=stride||yy>=WORLD_H||visited[next]!==-1||!canWalk(world,xx,yy,storyMap)) continue
      visited[next]=current
      queue.push(next)
    }
  }
  if (visited[to]===-1) throw new Error('The Keeper has no path to this scene.')
  const route: StoryPoint[]=[]
  for (let current=to;current!==from;current=visited[current]) {
    route.push({x:current%stride,y:Math.floor(current/stride)})
  }
  return route.reverse()
}

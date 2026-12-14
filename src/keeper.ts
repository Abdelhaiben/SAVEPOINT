import { landmarks,solidLandmark } from './landmarks'
import { cellAt,onIsland,propPose } from './terrain'
import { Ground,Item,type Tile } from './world'

export const keeperStart={x:165,y:124}
export { landmarks }

export function canWalk(tiles:readonly Tile[],x:number,y:number) {
  if (solidLandmark(x,y)) return false
  // The bridge deck spans two different storage cells, including water.
  const bridge=x>=246&&x<=292&&Math.abs(y-(124-(x-246)*.16))<=7
    &&tiles.some(tile=>tile.item===Item.Bridge)
  const cell=tiles[cellAt(x,y)]
  if (!bridge&&(!cell||cell.ground===Ground.Water||!onIsland(x,y))) return false
  return !tiles.some(tile=>{
    if (tile.item!==Item.Cottage&&tile.item!==Item.Tent&&tile.item!==Item.Ruin) return false
    const pose=propPose(tile)
    const half=tile.item===Item.Cottage?23:13
    return Math.abs(x-pose.x)<half&&y>pose.y-14&&y<pose.y+1
  })
}

export function walkStep(tiles:readonly Tile[],point:{x:number;y:number},dx:number,dy:number,delta:number) {
  const magnitude=Math.hypot(dx,dy)
  if (!magnitude) return point
  const distance=Math.min(50,Math.max(0,delta))*.048/magnitude
  const x=canWalk(tiles,point.x+dx*distance,point.y)?point.x+dx*distance:point.x
  const y=canWalk(tiles,x,point.y+dy*distance)?point.y+dy*distance:point.y
  return {x,y}
}

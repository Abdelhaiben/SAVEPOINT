import { landmarks,solidLandmark } from './landmarks'
import { cellAt,onIsland,propPose } from './terrain'
import { Ground,Item,type Tile } from './world'
import { blossom, type MapId } from './map-definitions'

export const keeperStart={x:165,y:124}
export { landmarks }

export function canWalk(tiles:readonly Tile[],x:number,y:number,map:MapId='classic') {
  if (solidLandmark(x,y)) return false
  // The bridge deck spans two different storage cells, including water.
  const deck=map==='blossom'?blossom.bridge:{left:246,right:292,y:124,slope:-.16}
  const bridge=x>=deck.left&&x<=deck.right&&Math.abs(y-(deck.y+(x-deck.left)*deck.slope))<=7
    &&tiles.some(tile=>tile.item===Item.Bridge)
  const cell=tiles[cellAt(x,y)]
  if (!bridge&&(!cell||cell.ground===Ground.Water||!onIsland(x,y,map))) return false
  if (map==='blossom'&&blossom.obstacles.some(([left,top,right,bottom])=>
    x>=left&&x<=right&&y>=top&&y<=bottom)) return false
  return !tiles.some(tile=>{
    if (tile.item!==Item.Cottage&&tile.item!==Item.Tent&&tile.item!==Item.Ruin) return false
    const pose=propPose(tile)
    const half=tile.item===Item.Cottage?23:13
    return Math.abs(x-pose.x)<half&&y>pose.y-14&&y<pose.y+1
  })
}

export function walkStep(tiles:readonly Tile[],point:{x:number;y:number},dx:number,dy:number,delta:number,map:MapId='classic') {
  const magnitude=Math.hypot(dx,dy)
  if (!magnitude) return point
  const distance=Math.min(50,Math.max(0,delta))*.048/magnitude
  const x=canWalk(tiles,point.x+dx*distance,point.y,map)?point.x+dx*distance:point.x
  const y=canWalk(tiles,x,point.y+dy*distance,map)?point.y+dy*distance:point.y
  return {x,y}
}

import { landmarks,solidLandmark } from './landmarks'
import { cellAt,onIsland,propPose } from './terrain'
import { Ground,Item,type Tile } from './world'
import { blossom, type MapId } from './map-definitions'

export const keeperStart={x:165,y:124}
export { landmarks }
// The river record ends at x=306 on both maps. Overlap the land at each end.
const classicDeck={left:238,right:311,y:120,slope:-.1}
const walkingSpeed=68 // world pixels per second

export function canWalk(tiles:readonly Tile[],x:number,y:number,map:MapId='classic') {
  if (solidLandmark(x,y)) return false
  if(map==='classic'&&x<40&&y>130&&y<144) return false
  // The bridge deck spans two different storage cells, including water.
  const deck=map==='blossom'?blossom.bridge:classicDeck
  const bridge=x>=deck.left&&x<=deck.right&&Math.abs(y-(deck.y+(x-deck.left)*deck.slope))<=7
    &&tiles.some(tile=>tile.item===Item.Bridge)
  const cell=tiles[cellAt(x,y)]
  if (!bridge&&(!cell||cell.ground===Ground.Water||!onIsland(x,y,map))) return false
  if (map==='blossom'&&blossom.obstacles.some(([left,top,right,bottom])=>
    x>=left&&x<=right&&y>=top&&y<=bottom)) return false
  return !tiles.some(tile=>{
    if (tile.item!==Item.Cottage&&tile.item!==Item.Tent&&tile.item!==Item.Ruin) return false
    const pose=propPose(tile,map)
    const half=tile.item===Item.Cottage?23:13
    return Math.abs(x-pose.x)<half&&y>pose.y-14&&y<pose.y+1
  })
}

// Construction and recovery can put a solid prop under the Keeper's feet.
export function nearbyGround(tiles:readonly Tile[],point:{x:number;y:number},map:MapId,radius:number) {
  if(canWalk(tiles,point.x,point.y,map)) return point
  for(let r=1;r<=radius;r++){
    for(let i=0;i<=r;i++){
      for(const dx of [i,-i]){
        for(const [x,y] of [[dx,r],[r,dx],[-r,dx],[dx,-r]]){
          if(x*x+y*y>radius*radius) continue
          if(canWalk(tiles,point.x+x,point.y+y,map)) return {x:point.x+x,y:point.y+y}
        }
      }
    }
  }
}

export function safeFooting(tiles:readonly Tile[],point:{x:number;y:number},map:MapId) {
  return nearbyGround(tiles,point,map,64)??{...keeperStart}
}

export function facing(dx:number,dy:number,previous:number) {
  // Keep the last axis near a diagonal so a thumb tremor doesn't flip the sprite.
  const horizontal=previous===1||previous===2
  const threshold=horizontal ? 0.82 : 1.2
  if(Math.abs(dx)>Math.abs(dy)*threshold) return dx<0?1:2
  return dy===0?previous:dy<0?3:0
}

export function walkStep(tiles:readonly Tile[],point:{x:number;y:number},dx:number,dy:number,delta:number,map:MapId='classic',run=false) {
  if ((!dx&&!dy)||delta<=0) return point
  const distance=walkingSpeed*(run?1.5:1)*Math.min(50,delta)/1000/Math.max(1,Math.hypot(dx,dy))
  const deck=map==='blossom'?blossom.bridge:classicDeck
  const x=point.x+dx*distance
  let y=point.y+dy*distance
  // Follow the angled planks when moving across the deck. Manual steering wins.
  if(Math.abs(dy)<Math.abs(dx)*.65&&x>=deck.left&&x<=deck.right&&tiles.some(tile=>tile.item===Item.Bridge)){
    const deckY=deck.y+(point.x-deck.left)*deck.slope
    const offset=point.y-deckY
    if(Math.abs(offset)<=15){
      const correction=Math.min(Math.abs(offset),Math.abs(x-point.x)*1.6)
      y=point.y+(x-point.x)*deck.slope-Math.sign(offset)*correction
    }
  }
  if(canWalk(tiles,x,y,map)) return {x,y}
  if(dx&&canWalk(tiles,x,point.y,map)) return {x,y:point.y}
  if(dy&&canWalk(tiles,point.x,y,map)) return {x:point.x,y}
  return point
}

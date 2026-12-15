import {expect,it} from 'vitest'
import {canWalk,keeperStart,walkStep} from '../src/keeper'
import {blossom,blossomSprite,isMapId,mapNames,type MapId} from '../src/map-definitions'
import {prepareWorld} from '../src/storage'
import {cellAt,center,onIsland} from '../src/terrain'
import {Ground,Item,encodeWorld,peacefulIsland} from '../src/world'

it('keeps every editable Blossom Harbor plot centered on its original logical cell',()=>{
  for (const tile of peacefulIsland()) {
    const [x,y]=center(tile.id)
    expect(cellAt(x,y)).toBe(tile.id)
    if (tile.ground!==Ground.Water) expect(onIsland(x,y,'blossom'),String(tile.id)).toBe(true)
  }
})

it('limits walking to the Harbor banks, props, and actual bridge deck',()=>{
  const world=peacefulIsland()
  expect(canWalk(world,keeperStart.x,keeperStart.y,'blossom')).toBe(true)
  expect(canWalk(world,20,178,'blossom')).toBe(false)
  expect(canWalk(world,107,108,'blossom')).toBe(false)
  expect(canWalk(world,238,73,'blossom')).toBe(false)
  const deck=blossom.bridge
  for(let x=deck.left;x<=deck.right;x++) {
    expect(canWalk(world,x,deck.y+(x-deck.left)*deck.slope,'blossom'),String(x)).toBe(true)
  }
  expect(canWalk(world.map(tile=>tile.item===Item.Bridge?{...tile,item:Item.Empty}:tile),282,118,'blossom')).toBe(false)
})

it('keeps movement and map choice outside the serialized world',async()=>{
  const world=peacefulIsland()
  const original=await prepareWorld(encodeWorld(world))
  for (const map of Object.keys(mapNames) as MapId[]) {
    expect(isMapId(map)).toBe(true)
    expect(walkStep(world,keeperStart,1,0,40,map)).not.toEqual(keeperStart)
    const after=await prepareWorld(encodeWorld(world))
    expect(after.digest).toBe(original.digest)
    expect(after.hashes).toEqual(original.hashes)
    expect(after.hashes).toHaveLength(64)
  }
  expect(isMapId('autumn')).toBe(false)
  expect(new Set([0,1,2].map(variant=>blossomSprite(Item.Cottage,variant))).size).toBe(3)
})


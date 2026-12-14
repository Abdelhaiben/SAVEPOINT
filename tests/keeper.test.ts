import { describe,expect,it } from 'vitest'
import { canWalk,keeperStart,walkStep } from '../src/keeper'
import { landmarks,visualFill } from '../src/landmarks'
import { encodeWorld,peacefulIsland } from '../src/world'

describe('Keeper and landmark presentation',()=>{
  it('moves on the cottage path without changing serialized bytes',()=>{
    const tiles=peacefulIsland()
    const original=encodeWorld(tiles)
    const position=walkStep(tiles,keeperStart,1,0,50)
    expect(position.x).toBeGreaterThan(keeperStart.x)
    expect(encodeWorld(tiles)).toEqual(original)
  })
  it('blocks the ocean, vaults, shrine and cottage while allowing the bridge deck',()=>{
    const tiles=peacefulIsland()
    expect(canWalk(tiles,15,82)).toBe(false)
    for(const landmark of Object.values(landmarks)) expect(canWalk(tiles,landmark.x,landmark.y)).toBe(false)
    expect(canWalk(tiles,141,107)).toBe(false)
    expect(canWalk(tiles,271,120)).toBe(true)
    expect(walkStep(tiles,{x:194,y:113},1,0,50)).toEqual({x:194,y:113})
  })
  it('uses actual capacity and clamps the physical fill',()=>{
    expect(visualFill(0,160)).toBe(0)
    expect(visualFill(128,160)).toBe(.8)
    expect(visualFill(72,160)).toBe(.45)
    expect(visualFill(24,Infinity)).toBeGreaterThan(0)
  })
})

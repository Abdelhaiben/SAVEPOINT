import { describe,expect,it } from 'vitest'
import { canWalk,facing,keeperStart,safeFooting,walkStep } from '../src/keeper'
import { landmarks,visualFill } from '../src/landmarks'
import { storyPath } from '../src/story-path'
import { encodeWorld,peacefulIsland } from '../src/world'

describe('Keeper and landmark presentation',()=>{
  it('crosses from bank to bank with keyboard or imperfect stick input on either island',()=>{
    const tiles=peacefulIsland()
    for(const map of ['classic','blossom'] as const) for(const drift of [0,.19,-.17]){
      let feet={x:235,y:124}
      for(const dx of [1,-1]){
        for(let frame=0;frame<25;frame++){
          feet=walkStep(tiles,feet,dx,drift,50,map)
          expect(canWalk(tiles,feet.x,feet.y,map)).toBe(true)
        }
        if(dx===1) expect(feet.x).toBeGreaterThan(312)
        else expect(feet.x).toBeLessThan(240)
      }
    }
  })
  it('walks directly on clear ground and approaches a blocked shrine without entering it',()=>{
    const tiles=peacefulIsland()
    const open={x:181,y:129}
    expect(storyPath(tiles,keeperStart,open,'blossom',true)).toEqual([open])
    const shrine=landmarks.shrine
    const path=storyPath(tiles,keeperStart,shrine,'blossom',true)
    let from=keeperStart
    for(const point of path){
      const length=Math.ceil(Math.hypot(point.x-from.x,point.y-from.y)*2)
      for(let i=1;i<=length;i++){
        expect(canWalk(tiles,from.x+(point.x-from.x)*i/length,from.y+(point.y-from.y)*i/length,'blossom')).toBe(true)
      }
      from=point
    }
    expect(Math.hypot(from.x-shrine.x,from.y-shrine.y)).toBeLessThan(10)
    expect(storyPath(tiles,keeperStart,{x:0,y:0},'blossom',true)).toEqual([])
  })
  it('steps clear of a solid building without changing the saved world',()=>{
    const tiles=peacefulIsland()
    const bytes=encodeWorld(tiles)
    expect(safeFooting(tiles,keeperStart,'classic')).toBe(keeperStart)
    const feet=safeFooting(tiles,{x:141,y:107},'classic')
    expect(canWalk(tiles,feet.x,feet.y)).toBe(true)
    expect(encodeWorld(tiles)).toEqual(bytes)
  })
  it('preserves analog speed, caps diagonal motion and slides on a blocked axis',()=>{
    const tiles=peacefulIsland()
    const half=walkStep(tiles,keeperStart,.5,0,50)
    const diagonal=walkStep(tiles,keeperStart,1,1,50)
    expect(Math.hypot(diagonal.x-keeperStart.x,diagonal.y-keeperStart.y)).toBeCloseTo(2*(half.x-keeperStart.x))
    expect(facing(.99,1,2)).toBe(2)
    expect(facing(1,.99,0)).toBe(0)
    const slide=walkStep(tiles,{x:196,y:113},1,1,50)
    expect(slide.x).toBe(196)
    expect(slide.y).toBeGreaterThan(113)
  })
  it('follows the sloped deck in both directions on a horizontal input',()=>{
    const tiles=peacefulIsland()
    let position={x:246,y:124}
    for(const dx of [1,-1]){
      for(let frame=0;frame<19;frame++){
        position=walkStep(tiles,position,dx,0,50,'blossom')
        expect(canWalk(tiles,position.x,position.y,'blossom')).toBe(true)
      }
      if(dx===1) expect(position.x).toBeGreaterThan(309)
    }
    expect(position.x).toBeCloseTo(246)
  })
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

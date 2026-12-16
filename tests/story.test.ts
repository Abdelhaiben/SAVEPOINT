import {expect,it,vi} from 'vitest'
import { StorySession } from '../src/story-session'
import {storyPath} from '../src/story-path'
import {keeperStart} from '../src/keeper'
import {encodeWorld,peacefulIsland} from '../src/world'

async function through(session: StorySession, count:number) {
  for(let index=0;index<count;index++) await session.enter(index)
}

it('uses actual vaults for the full story and keeps the baseline outside the run',async()=>{
  const normal=peacefulIsland()
  const run=new StorySession()
  await through(run,9)
  const damaged=encodeWorld(run.world)
  expect(run.storage.copy.used).toBe(128)
  expect(run.storage.smart.used).toBe(72)
  expect(run.storage.copy.points.map(point=>point.id)).toEqual(['A','B'])
  await run.enter(9)
  expect(run.previews).toMatchObject({copyId:'B',smartId:'C',copyLost:4,smartLost:0,
    copyChanged:run.changedCells,smartChanged:[]})
  expect(encodeWorld(run.previews!.copy)).toEqual(await run.storage.copy.restore('B'))
  expect(encodeWorld(run.previews!.smart)).toEqual(await run.storage.smart.restore('C'))
  expect(encodeWorld(run.world)).toEqual(damaged)
  await run.enter(10)
  await run.enter(11)
  await run.enter(12)
  expect(run.verifiedDigest).toBe(run.preStorm?.digest)
  expect(encodeWorld(run.world)).not.toEqual(damaged)
  expect(normal).toEqual(peacefulIsland())
})

it('rejects out-of-order or simultaneous operations without saving twice',async()=>{
  const run=new StorySession()
  await expect(run.enter(3)).rejects.toThrow('out of sequence')
  await through(run,3)
  const pending=run.enter(3)
  await expect(run.enter(3)).rejects.toThrow('out of sequence')
  await pending
  expect(run.attempts.map(point=>point.id)).toEqual(['A'])
})

it('keeps the damaged world when verified restore fails',async()=>{
  const run=new StorySession()
  await through(run,10)
  const damaged=encodeWorld(run.world)
  vi.spyOn(run.storage.smart,'restore').mockRejectedValueOnce(new Error('SHA-256 verification failed'))
  await expect(run.enter(10)).rejects.toThrow('SHA-256')
  expect(encodeWorld(run.world)).toEqual(damaged)
  expect(run.verifiedDigest).toBeUndefined()
})

it('routes the Keeper between the authored marks around the village and across the deck',async()=>{
  const run=new StorySession()
  let start=keeperStart
  const destinations=[{x:173,y:128},{x:165,y:147},{x:193,y:123},{x:165,y:147},{x:238,y:123},{x:313,y:118}]
  for (const mark of destinations) {
    expect(storyPath(run.world,start,mark).at(-1)).toEqual(mark)
    start=mark
  }
  expect(()=>storyPath(run.world,start,{x:282,y:170})).toThrow('blocked')
})

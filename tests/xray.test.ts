import {expect,it} from 'vitest'
import {IslandStorage} from '../src/storage'
import {changesBetween,reclaimableHashes,recoveryStatus,smartReferences,storageStates} from '../src/xray-model'
import {encodeWorld,guidedChange,peacefulIsland,type Scenario} from '../src/world'

async function savedIslands(scenario: Scenario) {
  const storage=new IslandStorage(160)
  const original=peacefulIsland()
  const first=guidedChange(original,scenario,1)
  const second=guidedChange(first,scenario,2)
  const a=await storage.save('A',encodeWorld(original))
  const b=await storage.save('B',encodeWorld(first))
  const c=await storage.save('C',encodeWorld(second))
  return {storage,a,b,c}
}

it.each([['peaceful',4,60],['chaos',40,24]] as const)
('counts all three %s pairs from the 64 real hashes',async(scenario,changed,unchanged)=>{
  const {a,b,c}=await savedIslands(scenario)
  for (const [before,after] of [[a,b],[b,c],[a,c]]) {
    const states=changesBetween(before.smart.hashes,after.smart.hashes)
    expect(states.filter(state=>state==='new')).toHaveLength(changed)
    expect(states.filter(state=>state==='pending')).toHaveLength(unchanged)
  }
})

it('distinguishes historical allocation, independent copies and unavailable recovery points',async()=>{
  const {storage,a,b,c}=await savedIslands('peaceful')
  expect(storageStates(storage,'smart',a,a.smart.hashes)).toEqual(Array(64).fill('new'))
  expect(storageStates(storage,'copy',b,b.copy.hashes)).toEqual(Array(64).fill('new'))
  expect(storageStates(storage,'copy',c,c.copy.hashes)).toEqual(Array(64).fill('unavailable'))
  const smart=storageStates(storage,'smart',c,c.smart.hashes)
  expect(smart.filter(state=>state==='new')).toHaveLength(4)
  expect(smart.filter(state=>state==='reused')).toHaveLength(60)
  expect(recoveryStatus(storage,'copy',c)).toBe('Rejected')
  expect(recoveryStatus(storage,'smart',c)).toBe('Ready to restore')
  storage.copy.delete('B')
  expect(recoveryStatus(storage,'copy',b)).toBe('Deleted')
  expect(recoveryStatus(storage,'smart',b)).toBe('Ready to restore')
})

it('previews only physical blocks whose last reference would be removed',async()=>{
  const {storage,b,c}=await savedIslands('peaceful')
  const preview=reclaimableHashes(storage,c)
  expect(storage.smart.used).toBe(72)
  expect(preview.size).toBe(4)
  for (const hash of c.smart.hashes) {
    expect(smartReferences(storage.smart.points,hash)).toEqual(preview.has(hash)?['C']:['A','B','C'])
  }
  expect(storage.smart.delete('C')).toBe(preview.size)
  expect(storage.smart.used).toBe(68)
  expect(recoveryStatus(storage,'smart',c)).toBe('Deleted')
  expect(storageStates(storage,'smart',c,c.smart.hashes)).toEqual(Array(64).fill('unavailable'))
  expect(storageStates(storage,'smart',b,b.smart.hashes).filter(state=>state==='reused')).toHaveLength(60)
  expect(reclaimableHashes(storage,c).size).toBe(0)
})


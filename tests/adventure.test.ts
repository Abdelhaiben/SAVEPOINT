import { describe,expect,it } from 'vitest'
import { IslandStorage,historyFootprint,matchedHistory,prepareWorld,sha256 } from '../src/storage'
import { validateSession,type Session } from '../src/persistence'
import { saveTips } from '../src/guardian'
import { encodeWorld,guidedChange,peacefulIsland,stormDamage,type Scenario } from '../src/world'

function worlds(scenario:Scenario) {
  const a=peacefulIsland(),b=guidedChange(a,scenario,1),c=guidedChange(b,scenario,2)
  return [a,b,c]
}
async function expedition(scenario:Scenario,capacity:number,strategy:'copy'|'smart'|'comparison') {
  const storage=new IslandStorage(capacity,strategy)
  const tiles=worlds(scenario)
  const bytes=tiles.map(encodeWorld)
  const attempts=[]
  for (let i=0;i<bytes.length;i++) attempts.push(await storage.save('ABC'[i],bytes[i]))
  return {storage,attempts,bytes,tiles}
}

describe('storage expeditions',()=>{
  it('uses identical input and storm damage while recovery coverage changes with strategy',async()=>{
    const copy=await expedition('peaceful',160,'copy'),smart=await expedition('peaceful',160,'smart')
    expect(copy.attempts.map(entry=>entry.digest)).toEqual(smart.attempts.map(entry=>entry.digest))
    expect(copy.attempts.map(entry=>entry.copy.used)).toEqual([64,128,128])
    expect(copy.attempts[2].copy).toMatchObject({accepted:false,needed:64,freeBefore:32})
    expect(smart.attempts.map(entry=>entry.smart.used)).toEqual([64,68,72])
    expect(smart.attempts[2].smart).toMatchObject({accepted:true,needed:4,reused:60})
    expect(copy.storage.smart.points).toEqual([])
    expect(smart.storage.copy.points).toEqual([])
    await expect(copy.storage.smart.restore('C')).rejects.toThrow('unavailable')
    await expect(smart.storage.retry(smart.attempts[2],'copy',smart.bytes[2])).rejects.toThrow('inactive')
    expect(encodeWorld(stormDamage(copy.tiles[2]))).toEqual(encodeWorld(stormDamage(smart.tiles[2])))
    const c=await prepareWorld(copy.bytes[2])
    const b=await prepareWorld(await copy.storage.copy.restore('B'))
    expect(b.hashes.filter((hash,index)=>hash!==c.hashes[index])).toHaveLength(4)
    expect(await smart.storage.smart.restore('C')).toEqual(smart.bytes[2])
  })

  it('keeps rejected demand separate from comparison and honors Chaos budget pressure',async()=>{
    const light=await expedition('peaceful',160,'comparison')
    expect(historyFootprint(light.attempts.map(event=>event.smart))).toEqual({copy:192,smart:72,savings:.625})
    expect(matchedHistory(light.storage.copy.points,light.storage.smart.points).ids).toEqual(['A','B'])
    expect(light.storage.copy.delete('A')).toBe(64)
    expect(light.storage.smart.delete('A')).toBe(4)
    await light.storage.retry(light.attempts[2],'copy',light.bytes[2])
    expect(matchedHistory(light.storage.copy.points,light.storage.smart.points))
      .toEqual({ids:['B','C'],copy:128,smart:68,savings:.46875})
    const wide=await expedition('chaos',192,'comparison')
    expect(wide.attempts.map(event=>[event.copy.used,event.smart.used])).toEqual([[64,64],[128,104],[192,144]])
    expect(matchedHistory(wide.storage.copy.points,wide.storage.smart.points).savings).toBe(.25)
    const tight=await expedition('chaos',128,'smart')
    expect(tight.attempts[2].smart).toMatchObject({accepted:false,used:104,needed:40,freeBefore:24})
  })

  it('validates strategy, experience and protected single-vault data on reload',async()=>{
    const {storage,attempts,bytes}=await expedition('peaceful',160,'smart')
    const session:Session={strategy:'smart',experience:'sandbox',world:bytes[2],scenario:'peaceful',capacity:160,
      vaults:storage.archive(),attempts,settings:{sound:false,motion:false},
      progress:{round:2,storm:false,damaged:false,scars:[],freeBuild:false,recovery:null}}
    const envelope={version:2,revision:'expedition',digest:await sha256(session.world),session}
    const loaded=await validateSession(envelope)
    expect(loaded.session.experience).toBe('sandbox')
    expect(loaded.storage.strategy).toBe('smart')
    expect(loaded.storage.copy.used).toBe(0)
    expect(await loaded.storage.smart.restore('C')).toEqual(bytes[2])
    await expect(validateSession({...envelope,session:{...session,strategy:'comparison'}})).rejects.toThrow('history')
  })

  it('narrates only active vault receipts and never counts rejected demand as occupied',async()=>{
    const full=await expedition('peaceful',160,'copy')
    expect(saveTips(full.attempts[2],'copy')).toBe('Copy Vault has 32 blocks free. Memory C needs 64.')
    const paired=await expedition('peaceful',160,'comparison')
    expect(saveTips(paired.attempts[2],'comparison')).toContain('Smart Vault stored 4 blocks and reused 60.')
  })
})

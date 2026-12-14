import { describe,expect,it } from 'vitest'
import { validateSession,type Session } from '../src/persistence'
import { IslandStorage,sha256 } from '../src/storage'
import { encodeWorld,peacefulChange,peacefulIsland } from '../src/world'

async function fixture() {
  const start=peacefulIsland()
  const bytesA=encodeWorld(start)
  const bytesB=encodeWorld(peacefulChange(start,1))
  const storage=new IslandStorage(160)
  const attempts=[await storage.save('A',bytesA),await storage.save('B',bytesB)]
  storage.copy.delete('A')
  const session: Session={world:bytesB,capacity:160,scenario:'peaceful',vaults:storage.archive(),attempts,
    settings:{sound:true,motion:false},progress:{round:1,storm:false,damaged:false,scars:[],freeBuild:false,recovery:null}}
  return {version:1,revision:'test',digest:await sha256(bytesB),session}
}

describe('versioned local saves',()=>{
  it('restores independent vault contents and rebuilds shared references',async()=>{
    const record=await fixture()
    const {storage,tiles,session}=await validateSession(structuredClone(record))
    expect(storage.copy.points.map(point=>point.id)).toEqual(['B'])
    expect(storage.smart.points.map(point=>point.id)).toEqual(['A','B'])
    expect(storage.smart.used).toBe(68)
    expect(storage.smart.physicalBlocks.filter(block=>block.references===2)).toHaveLength(60)
    expect(await storage.copy.restore('B')).toEqual(record.session.world)
    expect(encodeWorld(tiles)).toEqual(record.session.world)
    expect(session.settings).toEqual({sound:true,motion:false})
  })

  it('rejects unsupported versions and corruption in the working payload',async()=>{
    const record=await fixture()
    await expect(validateSession({...record,version:3})).rejects.toThrow('version')
    record.session.world[6]^=1
    await expect(validateSession(record)).rejects.toThrow('integrity')
  })

  it('rejects extra or corrupted Smart blocks and inconsistent copy history',async()=>{
    const record=await fixture()
    const corrupted=structuredClone(record)
    corrupted.session.vaults.smart.blocks[0].bytes[4]^=1
    await expect(validateSession(corrupted)).rejects.toThrow('Invalid Smart Vault block')
    const orphan=new Uint8Array(16).fill(231)
    const extra=structuredClone(record)
    extra.session.vaults.smart.blocks.push({bytes:orphan,hash:await sha256(orphan)})
    await expect(validateSession(extra)).rejects.toThrow('Unreferenced')
    record.session.vaults.copy[0].point={...record.session.vaults.copy[0].point,digest:'0'.repeat(64)}
    await expect(validateSession(record)).rejects.toThrow('history disagree')
  })
})

import { describe, expect, it } from 'vitest'
import { CopyVault, IslandStorage, SmartVault, historyFootprint, matchedHistory, prepareWorld, sha256 } from '../src/storage'
import { CELL_H, CELL_W, cellAt, cellOrigin } from '../src/terrain'
import { BLOCK_BYTES, decodeWorld, encodeWorld, guidedChange, peacefulChange, peacefulIsland, stormDamage } from '../src/world'

const island = peacefulIsland()
const first = peacefulChange(island,1)
const second = peacefulChange(first,2)
const worlds = [island,first,second].map(encodeWorld)
const ids = ['A','B','C']
async function fixtures(capacity: number) {
  const storage = new IslandStorage(capacity)
  const events=[]
  for (const [i,bytes] of worlds.entries()) events.push(await storage.save(ids[i],bytes))
  return { storage,events }
}

describe('binary island', () => {
  it('round-trips deterministic fixed-width records and changes four blocks per round', async () => {
    for (const [i,world] of [island,first,second].entries()) {
      expect(worlds[i].length).toBe(64*BLOCK_BYTES)
      expect(decodeWorld(worlds[i])).toEqual(world)
      expect(await sha256(encodeWorld(world))).toBe(await sha256(worlds[i]))
    }
    expect(first.filter((tile,i)=>tile!==island[i])).toHaveLength(4)
    expect(second.filter((tile,i)=>tile!==first[i])).toHaveLength(4)
    const corrupt=worlds[0].slice()
    corrupt[2]=255
    expect(()=>decodeWorld(corrupt)).toThrow('Invalid tile record.')
  })

  it('maps each full spatial cell to its same-index 16-byte block', async () => {
    const {blocks}=await prepareWorld(worlds[0])
    expect(blocks).toHaveLength(island.length)
    for (const tile of island) {
      const [left,top]=cellOrigin(tile.id)
      expect(cellAt(left,top)).toBe(tile.id)
      expect(cellAt(left+CELL_W-.01,top+CELL_H-.01)).toBe(tile.id)
      const block=blocks[tile.id]
      expect(block.byteLength).toBe(16)
      expect(new DataView(block.buffer,block.byteOffset,block.byteLength).getUint16(0,true)).toBe(tile.id)
      expect([...block.slice(2,5)]).toEqual([tile.ground,tile.item,tile.variant])
      expect(block).toEqual(worlds[0].slice(tile.id*BLOCK_BYTES,(tile.id+1)*BLOCK_BYTES))
    }
    const [left,top]=cellOrigin(island.length-1)
    expect(cellAt(left+CELL_W,top)).toBe(-1)
    expect(cellAt(left,top+CELL_H)).toBe(-1)
  })
})

describe('vaults', () => {
  it('runs Chaos deterministically with forty different records in each guided round', async()=>{
    const autumn=guidedChange(island,'chaos',1)
    const spring=guidedChange(autumn,'chaos',2)
    const payloads=[worlds[0],encodeWorld(autumn),encodeWorld(spring)]
    expect(encodeWorld(guidedChange(island,'chaos',1))).toEqual(payloads[1])
    expect(encodeWorld(guidedChange(guidedChange(island,'chaos',1),'chaos',2))).toEqual(payloads[2])
    const storage=new IslandStorage(Infinity)
    const events=[]
    for (const [index,payload] of payloads.entries()) events.push(await storage.save(ids[index],payload))
    expect(events.map(event=>event.copy.used)).toEqual([64,128,192])
    expect(events.map(event=>event.smart.used)).toEqual([64,104,144])
    expect(events.map(event=>event.smart.needed)).toEqual([64,40,40])
    expect(matchedHistory(storage.copy.points,storage.smart.points)).toEqual({
      ids,copy:192,smart:144,savings:.25,
    })
    expect(storage.smart.delete('A')).toBe(40)
    expect(storage.smart.used).toBe(104)
    for (const [index,id] of ids.entries()) {
      expect(await storage.copy.restore(id)).toEqual(payloads[index])
      if (id!=='A') expect(await storage.smart.restore(id)).toEqual(payloads[index])
    }
  })

  it('retries only the failed vault with the originally requested bytes after reclamation',async()=>{
    const {storage,events}=await fixtures(160)
    const rejected=events[2]
    expect((await storage.retry(rejected,'copy',worlds[2])).copy.accepted).toBe(false)
    expect(storage.copy.delete('A')).toBe(64)
    await expect(storage.retry(rejected,'copy',worlds[1])).rejects.toThrow('working island changed')
    expect(storage.copy.used).toBe(64)
    expect(storage.smart.used).toBe(72)
    const result=await storage.retry(rejected,'copy',worlds[2])
    expect(result.smart).toBe(rejected.smart)
    expect(result.copy).toMatchObject({accepted:true,used:128,needed:64})
    await expect(storage.retry(result,'copy',worlds[2])).rejects.toThrow('already saved')
    expect(await storage.copy.restore('C')).toEqual(worlds[2])
    expect(await storage.smart.restore('C')).toEqual(worlds[2])
  })

  it('keeps modeled demand separate from matched actual saves and storm damage',async()=>{
    const {storage,events}=await fixtures(160)
    expect(matchedHistory(storage.copy.points,storage.smart.points)).toEqual({
      ids:['A','B'],copy:128,smart:68,savings:.46875,
    })
    expect(historyFootprint(events.map(event=>event.smart))).toEqual({copy:192,smart:72,savings:.625})
    const damaged=encodeWorld(stormDamage(second))
    expect(await sha256(damaged)).not.toBe(events[2].digest)
    expect(await sha256(await storage.smart.restore('C'))).toBe(events[2].digest)
    expect(storage.smart.delete('A')).toBe(4)
    expect(matchedHistory(storage.copy.points,storage.smart.points)).toEqual({
      ids:['B'],copy:64,smart:64,savings:0,
    })
    expect(matchedHistory(storage.copy.points,[{...storage.smart.points[0],digest:'different'}]).savings).toBeNull()
  })

  it('stores real Peaceful payload sizes with unlimited capacity', async () => {
    const {storage,events}=await fixtures(Infinity)
    expect(events.map(event=>event.copy.used)).toEqual([64,128,192])
    expect(events.map(event=>event.smart.used)).toEqual([64,68,72])
    expect(events.map(event=>event.smart.reused)).toEqual([0,60,60])
    for (const [i,id] of ids.entries()) {
      expect(await storage.copy.restore(id)).toEqual(worlds[i])
      expect(await storage.smart.restore(id)).toEqual(worlds[i])
    }
  })

  it('rejects only Copy C at default capacity and leaves no rejected blocks', async () => {
    const {storage,events}=await fixtures(160)
    expect(events[2].copy).toMatchObject({accepted:false,freeBefore:32,needed:64,used:128})
    expect(events[2].smart).toMatchObject({accepted:true,needed:4,used:72})
    expect(storage.copy.points.map(point=>point.id)).toEqual(['A','B'])
    expect(storage.smart.points.map(point=>point.id)).toEqual(ids)
    const tight=new SmartVault(64)
    await tight.save('A',worlds[0])
    const before=tight.physicalBlocks
    expect(await tight.save('B', worlds[1])).toMatchObject({accepted:false,needed:4,used:64})
    expect(tight.points.map(point=>point.id)).toEqual(['A'])
    expect(tight.physicalBlocks).toEqual(before)
  })

  it('reuses identical and reverted versions even when they are older than the previous save', async()=>{
    const smart=new SmartVault(68)
    await smart.save('A',worlds[0])
    await smart.save('B',worlds[1])
    expect(await smart.save('Revert',worlds[0])).toMatchObject({accepted:true,needed:0,reused:64,used:68})
    expect(await smart.save('No-op',worlds[0])).toMatchObject({accepted:true,needed:0,reused:64,used:68})
    expect(await smart.restore('Revert')).toEqual(worlds[0])
  })

  it.each(['A','B','C'])('collects only unreferenced blocks when %s is removed',async removed=>{
    const {storage}=await fixtures(Infinity)
    expect(storage.smart.delete(removed)).toBe(4)
    expect(storage.smart.used).toBe(68)
    expect(storage.copy.used).toBe(192)
    const remaining=storage.smart.points
    for (const block of storage.smart.physicalBlocks) {
      expect(block.references).toBe(remaining.filter(point=>point.hashes.includes(block.hash)).length)
    }
    for (const point of remaining) {
      expect(await storage.smart.restore(point.id)).toEqual(worlds[ids.indexOf(point.id)])
    }
    expect(storage.copy.delete(removed)).toBe(64)
    expect(await storage.smart.restore(remaining[0].id)).toEqual(worlds[ids.indexOf(remaining[0].id)])
    for (const point of remaining) storage.smart.delete(point.id)
    expect(storage.smart.physicalBlocks).toHaveLength(0)
    expect(storage.smart.points).toHaveLength(0)
  })

  it('preserves byte ownership at the input and restore boundaries',async()=>{
    const storage=new IslandStorage(160)
    const input=worlds[0].slice()
    const save=storage.save('A',input)
    input.fill(0)
    await save
    for (const vault of [storage.copy,storage.smart]) {
      const restored=await vault.restore('A')
      restored.fill(0)
      expect(await vault.restore('A')).toEqual(worlds[0])
    }
  })

  it('detects tampered copies and content-addressed payloads',async()=>{
    const copy=new CopyVault(160)
    const smart=new SmartVault(160)
    await copy.save('A',worlds[0])
    await smart.save('A',worlds[0])
    const corruptCopy=(copy as unknown as {copies:Map<string,Uint8Array>}).copies.get('A')!
    const blockHash=smart.points[0].hashes[0]
    const corruptBlock=(smart as unknown as {blocks:Map<string,{bytes:Uint8Array}>}).blocks.get(blockHash)!.bytes
    corruptCopy[3]^=1
    corruptBlock[3]^=1
    await expect(copy.restore('A')).rejects.toThrow('integrity')
    await expect(smart.restore('A')).rejects.toThrow('integrity')
  })

  it('rejects overlapping dual-vault saves',async()=>{
    const storage=new IslandStorage(160)
    const firstSave=storage.save('A',worlds[0])
    await expect(storage.save('B',worlds[1])).rejects.toThrow('current save')
    await firstSave
    expect(storage.copy.points.map(point=>point.id)).toEqual(['A'])
    expect(storage.smart.points.map(point=>point.id)).toEqual(['A'])
  })
})

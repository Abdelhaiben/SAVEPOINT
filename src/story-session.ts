import { IslandStorage, prepareWorld } from './storage'
import { decodeWorld, encodeWorld, guidedChange, peacefulIsland, stormDamage, type Tile } from './world'
import { smartReferences } from './xray-model'
import story from './story-data.json'

export { story }
export const storyMap = 'blossom'

function verify(value: unknown, detail: string): asserts value {
  if (!value) throw new Error(detail)
}
const differences=(a: readonly string[], b: readonly string[])=>a.filter((hash,i)=>hash!==b[i]).length

export class StorySession {
  readonly storage=new IslandStorage(story.capacityPerVault)
  readonly attempts: Awaited<ReturnType<IslandStorage['save']>>[]=[]
  world: Tile[]=peacefulIsland()
  scars: number[]=[]
  preStorm?: Awaited<ReturnType<typeof prepareWorld>>
  previews?: {
    copy: Tile[]; smart: Tile[]; copyLost: number; smartLost: number
    copyId: string; smartId: string; copyChanged: number[]; smartChanged: number[]
  }
  changedCells: number[]=[]
  verifiedDigest?: string
  private next=0
  private running=false

  async enter(index: number) {
    verify(index===this.next&&!this.running,'This scene is out of sequence.')
    this.running=true
    try {
      await this.action(index)
      this.next++
    } finally { this.running=false }
  }

  private async action(index: number) {
    const {copy,smart}=this.storage
    if (index<=2) {
      verify(!this.attempts.length&&!copy.used&&!smart.used
        && encodeWorld(this.world).every((byte,i)=>byte===initialBytes[i]),'The opening island is no longer fresh.')
    } else if (index===3||index===5||index===7) {
      const id=index===3?'A':index===5?'B':'C'
      const receipt=await this.storage.save(id,encodeWorld(this.world))
      this.attempts.push(receipt)
      const {copy:c,smart:s}=receipt
      if (id==='A') verify(c.accepted&&s.accepted&&copy.used===64&&smart.used===64,'Memory A did not fit in both vaults.')
      if (id==='B') {
        verify(c.accepted&&s.accepted&&c.needed===64&&s.needed===4&&s.reused===60
          &&copy.used===128&&smart.used===68,'Memory B did not produce the expected receipts.')
        await Promise.all([copy.restore(id),smart.restore(id)])
      }
      if (id==='C') verify(!c.accepted&&c.needed===64&&c.freeBefore===32&&s.accepted&&s.needed===4&&s.reused===60
        &&copy.used===128&&smart.used===72,'Memory C did not produce the expected receipts.')
    } else if (index===4||index===6) {
      const round=index===4?1:2
      const baseline=this.attempts[round-1]
      this.world=guidedChange(this.world,'peaceful',round)
      const edited=await prepareWorld(encodeWorld(this.world))
      this.changedCells=edited.hashes.flatMap((hash,i)=>hash===baseline.smart.hashes[i]?[]:[i])
      verify(this.attempts.length===round&&differences(edited.hashes,baseline.smart.hashes)===4,'The guided edit did not change four blocks.')
    } else if (index===8) {
      this.preStorm=await prepareWorld(encodeWorld(this.world))
      const copiesBefore=[...copy.points,...smart.points].map(point=>point.digest)
      const damaged=stormDamage(this.world)
      this.scars=damaged.filter((tile,i)=>tile!==this.world[i]).map(tile=>tile.id)
      this.world=damaged
      verify(this.scars.length&&[...copy.points,...smart.points].every((point,i)=>point.digest===copiesBefore[i]),
        'Storm damage or vault integrity could not be confirmed.')
    } else if (index===9) {
      const before=this.preStorm
      const copyPoint=copy.points.at(-1), smartPoint=smart.points.at(-1)
      verify(before&&copyPoint?.id==='B'&&smartPoint?.id==='C','The expected recovery points are unavailable.')
      const [b,c]=await Promise.all([copy.restore(copyPoint.id),smart.restore(smartPoint.id)])
      const [copyData,smartData]=await Promise.all([prepareWorld(b),prepareWorld(c)])
      const changed=(hashes:readonly string[])=>before.hashes.flatMap((hash,id)=>hash===hashes[id]?[]:[id])
      const copyChanged=changed(copyData.hashes), smartChanged=changed(smartData.hashes)
      const copyLost=copyChanged.length, smartLost=smartChanged.length
      verify(copyLost===4&&smartLost===0&&smartData.digest===before.digest,'The recovery previews did not match the expected changes.')
      this.previews={copy:decodeWorld(b),smart:decodeWorld(c),copyLost,smartLost,
        copyId:copyPoint.id,smartId:smartPoint.id,copyChanged,smartChanged}
    } else if (index===10) {
      const bytes=await smart.restore('C')
      const verified=await prepareWorld(bytes)
      verify(this.preStorm?.digest===verified.digest&&smart.points.map(p=>p.id).join('')==='ABC','The restoration did not match the pre-storm island.')
      this.world=decodeWorld(bytes)
      this.scars=[]
      this.verifiedDigest=verified.digest
    } else if (index===11) {
      verify(this.reference&&this.attempts[2].smart.reused===60,'The saved references are unavailable.')
    } else {
      verify(index===12&&this.verifiedDigest,'The story cannot end before recovery succeeds.')
    }
  }

  get reference() {
    const receipt=this.attempts[2]?.smart
    const point=this.storage.smart.points.find(entry=>entry.id==='C')
    const index=receipt?.presentBefore.findIndex(Boolean)??-1
    if (!point||index<0) return
    return {index, memories:smartReferences(this.storage.smart.points,point.hashes[index])}
  }
}

const initialBytes=encodeWorld(peacefulIsland())

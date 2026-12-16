import {it,expect} from 'vitest'
import {changedPlots,fragments} from '../src/memory-light'
import {IslandStorage} from '../src/storage'
import {encodeWorld,peacefulIsland,peacefulChange,stormDamage,DEMO_PLOTS,decodeWorld} from '../src/world'
it('sends one light per allocation and keeps references in place',async()=>{
  const vaults=new IslandStorage(160)
  const a=peacefulIsland(),b=peacefulChange(a,1),c=peacefulChange(b,2)
  const first=await vaults.save('A',encodeWorld(a))
  expect(fragments(first.smart)).toHaveLength(64)
  const second=await vaults.save('B',encodeWorld(b))
  expect(fragments(second.smart).filter(f=>!f.reused).map(f=>f.id)).toEqual(DEMO_PLOTS)
  expect(fragments(second.copy).filter(f=>!f.reused)).toHaveLength(64)
  const third=await vaults.save('C',encodeWorld(c))
  expect(fragments(third.copy)).toHaveLength(0)
  expect(fragments(third.smart).filter(f=>f.reused)).toHaveLength(60)
  const recovered=decodeWorld(await vaults.smart.restore('C'))
  expect(changedPlots(c,recovered)).toEqual([])
  expect(changedPlots(stormDamage(c),recovered)).toEqual(c.filter((t,i)=>t.item!==stormDamage(c)[i].item).map(t=>t.id))
})

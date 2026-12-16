import {BLOCK_BYTES,encodeWorld,type Tile} from './world'
import type {SaveResult} from './storage'

// Use exactly the same record boundaries as the vaults, including variant changes.
export function changedPlots(before:readonly Tile[],after:readonly Tile[]){
  const a=encodeWorld(before),b=encodeWorld(after)
  return after.flatMap(({id})=>{
    const start=id*BLOCK_BYTES
    for(let n=start;n<start+BLOCK_BYTES;n++) if(a[n]!==b[n]) return [id]
    return []
  })
}

export function fragments(receipt:SaveResult){
  if(receipt.inactive||!receipt.accepted) return []
  return receipt.hashes.map((_,id)=>({id,reused:receipt.presentBefore[id]}))
}

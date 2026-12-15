import type { Attempt, IslandStorage, Manifest, VaultKind } from './storage'

export type CellState='new'|'reused'|'unavailable'|'pending'|'shared'|'single'

export function retained(points:readonly Manifest[], attempt:Attempt|undefined) {
  return attempt && points.find(point=>point.id===attempt.id&&point.digest===attempt.digest)
}

export function storageStates(storage:IslandStorage,kind:VaultKind,attempt:Attempt|undefined,hashes:readonly string[]): CellState[] {
  if (!attempt) return hashes.map((hash,id)=>kind==='smart'&&storage.smart.references(hash)>0
    ? 'reused' : kind==='copy'&&storage.copy.points.some(point=>point.hashes[id]===hash)?'single':'unavailable')
  const point=retained(storage[kind].points,attempt)
  return hashes.map((_,id)=>!point?'unavailable':kind==='smart'&&attempt.smart.presentBefore[id]?'reused':'new')
}

export function changesBetween(before:readonly string[]|undefined,after:readonly string[]):CellState[] {
  return after.map((hash,id)=>before&&before[id]!==hash?'new':'pending')
}

export function smartReferences(points:readonly Manifest[],hash:string) {
  return points.filter(point=>point.hashes.includes(hash)).map(point=>point.id)
}

export function reclaimableHashes(storage:IslandStorage, attempt:Attempt|undefined) {
  const point=retained(storage.smart.points,attempt)
  return new Set(point?.hashes.filter(hash=>smartReferences(storage.smart.points,hash).length===1))
}

export function recoveryStatus(storage:IslandStorage,kind:VaultKind,attempt:Attempt) {
  if (retained(storage[kind].points,attempt)) return 'Ready to restore'
  return attempt[kind].accepted?'Deleted':'Rejected'
}

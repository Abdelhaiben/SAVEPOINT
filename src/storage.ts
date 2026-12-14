import { BLOCK_BYTES, TILE_COUNT, WORLD_BYTES, decodeWorld } from './world'

export type Manifest = Readonly<{ id: string; digest: string; hashes: readonly string[] }>
export type VaultKind = 'copy' | 'smart'
export type Strategy = VaultKind | 'comparison'
export type Experience = 'adventure' | 'sandbox'
export type Attempt = Readonly<{ id: string; digest: string; copy: SaveResult; smart: SaveResult }>
export type SaveResult = Readonly<{
  inactive?: true
  id: string; accepted: boolean; needed: number; freeBefore: number; used: number; reused: number
  hashes: readonly string[]; presentBefore: readonly boolean[]
}>
export const vaultKinds = ['copy','smart'] as const
export const strategyNames = {copy:'Full Backup',smart:'Incremental Snapshot',comparison:'Comparison'} as const

export async function sha256(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function prepareWorld(input: Uint8Array) {
  if (input.byteLength !== WORLD_BYTES) throw new Error('Invalid world payload size.')
  const bytes = new Uint8Array(input)
  const blocks = Array.from({ length: bytes.length / BLOCK_BYTES }, (_, i) =>
    bytes.slice(i * BLOCK_BYTES, (i + 1) * BLOCK_BYTES))
  const [digest, hashes] = await Promise.all([sha256(bytes), Promise.all(blocks.map(sha256))])
  return { bytes, digest, hashes, blocks }
}

type Prepared = Awaited<ReturnType<typeof prepareWorld>>
type PhysicalBlock = { bytes: Uint8Array; references: number }
export type VaultArchive = {
  copy: { point: Manifest; bytes: Uint8Array }[]
  smart: { points: Manifest[]; blocks: { hash: string; bytes: Uint8Array }[] }
}

abstract class Vault {
  protected readonly manifests = new Map<string, Manifest>()
  constructor(readonly capacity: number) {
    if ((!Number.isSafeInteger(capacity) && capacity !== Infinity) || capacity < 0) {
      throw new Error('Invalid vault capacity.')
    }
  }
  abstract get used(): number
  get free() { return this.capacity - this.used }
  get points(): readonly Manifest[] { return [...this.manifests.values()] }

  async save(id: string, input: Uint8Array) { return this.commit(id, await prepareWorld(input)) }
  abstract commit(id: string, prepared: Prepared): SaveResult
  abstract delete(id: string): number

  protected checkId(id: string) {
    if (this.manifests.has(id)) throw new Error('This recovery point already exists.')
  }
  protected record(id: string, { digest, hashes }: Prepared) {
    this.manifests.set(id, Object.freeze({ id, digest, hashes: Object.freeze([...hashes]) }))
  }
  protected result(id: string, hashes: readonly string[], needed: number,
    freeBefore: number, presentBefore: boolean[]): SaveResult {
    return Object.freeze({ id, accepted: needed <= freeBefore, needed, freeBefore, used: this.used,
      reused: presentBefore.filter(Boolean).length, hashes: Object.freeze([...hashes]),
      presentBefore: Object.freeze(presentBefore) })
  }
  protected async verify(id: string, bytes: Uint8Array) {
    if (await sha256(bytes) !== this.manifests.get(id)?.digest) throw new Error('Snapshot integrity check failed.')
    return bytes
  }
  abstract restore(id: string): Promise<Uint8Array>
}

export class CopyVault extends Vault {
  private readonly copies = new Map<string, Uint8Array>()
  get used() {
    return Array.from(this.copies.values()).reduce((sum, copy) => sum + copy.length / BLOCK_BYTES, 0)
  }

  commit(id: string, prepared: Prepared) {
    this.checkId(id)
    const needed = prepared.blocks.length
    const free = this.free
    if (needed <= free) {
      this.copies.set(id, prepared.bytes.slice())
      this.record(id, prepared)
    }
    return this.result(id, prepared.hashes, needed, free, prepared.hashes.map(() => false))
  }
  delete(id: string) {
    const copy = this.copies.get(id)
    this.copies.delete(id)
    this.manifests.delete(id)
    return (copy?.length ?? 0) / BLOCK_BYTES
  }
  async restore(id: string) {
    const copy = this.copies.get(id)
    if (!copy) throw new Error('Recovery point unavailable.')
    return this.verify(id, copy.slice())
  }

  archive(): VaultArchive['copy'] {
    return this.points.map(point=>({point,bytes:this.copies.get(point.id)!.slice()}))
  }
}

export class SmartVault extends Vault {
  private readonly blocks = new Map<string, PhysicalBlock>()
  get used() { return this.blocks.size }
  references(hash: string) { return this.blocks.get(hash)?.references ?? 0 }
  get physicalBlocks() {
    return Array.from(this.blocks, ([hash, block]) => ({ hash, references: block.references }))
  }

  commit(id: string, prepared: Prepared) {
    this.checkId(id)
    const { hashes, blocks } = prepared
    const present = hashes.map(hash => this.blocks.has(hash))
    const incoming = new Map<string, PhysicalBlock>()
    hashes.forEach((hash, index) => {
      if (!present[index] && !incoming.has(hash)) incoming.set(hash, { bytes: blocks[index].slice(), references: 0 })
    })
    const free = this.free
    if (incoming.size <= free) {
      for (const [hash, block] of incoming) this.blocks.set(hash, block)
      for (const hash of hashes) this.blocks.get(hash)!.references++
      this.record(id, prepared)
    }
    return this.result(id, hashes, incoming.size, free, present)
  }
  delete(id: string) {
    const manifest = this.manifests.get(id)
    if (!manifest) return 0
    const before = this.used
    this.manifests.delete(id)
    for (const hash of manifest.hashes) {
      const block = this.blocks.get(hash)!
      if (--block.references === 0) this.blocks.delete(hash)
    }
    return before - this.used
  }
  async restore(id: string) {
    const manifest = this.manifests.get(id)
    if (!manifest) throw new Error('Recovery point unavailable.')
    const bytes = new Uint8Array(manifest.hashes.length * BLOCK_BYTES)
    manifest.hashes.forEach((hash, index) => {
      const block = this.blocks.get(hash)
      if (!block) throw new Error('A snapshot block is missing.')
      bytes.set(block.bytes, index * BLOCK_BYTES)
    })
    return this.verify(id, bytes)
  }

  archive(): VaultArchive['smart'] {
    return {points:[...this.points],blocks:Array.from(this.blocks,([hash,block])=>({hash,bytes:block.bytes.slice()}))}
  }
}

export class IslandStorage {
  readonly copy: CopyVault
  readonly smart: SmartVault
  private inFlight = false
  constructor(capacity: number, readonly strategy: Strategy='comparison') {
    this.copy = new CopyVault(capacity)
    this.smart = new SmartVault(capacity)
  }
  active(kind: VaultKind) { return this.strategy==='comparison'||this.strategy===kind }
  get activeKinds() { return vaultKinds.filter(kind=>this.active(kind)) }

  archive(): VaultArchive { return {copy:this.copy.archive(),smart:this.smart.archive()} }

  static async fromArchive(capacity: number, archive: VaultArchive, strategy: Strategy='comparison') {
    const storage=new IslandStorage(capacity,strategy)
    if ((!storage.active('copy')&&archive.copy.length)
      ||(!storage.active('smart')&&(archive.smart.points.length||archive.smart.blocks.length))) {
      throw new Error('The inactive vault contains data.')
    }
    const agree=(point: Manifest, data: Prepared) => point.digest===data.digest
      && point.hashes.length===TILE_COUNT && point.hashes.every((hash,index)=>hash===data.hashes[index])
    for (const {point,bytes} of archive.copy) {
      decodeWorld(bytes)
      const data=await prepareWorld(bytes)
      if (!agree(point,data) || !storage.copy.commit(point.id,data).accepted) throw new Error('Invalid Copy Vault archive.')
    }
    const blocks=new Map<string,Uint8Array>()
    for (const {hash,bytes} of archive.smart.blocks) {
      if (blocks.has(hash)||bytes.length!==BLOCK_BYTES||await sha256(bytes)!==hash) {
        throw new Error('Invalid Smart Vault block.')
      }
      blocks.set(hash,bytes)
    }
    for (const point of archive.smart.points) {
      const bytes=new Uint8Array(WORLD_BYTES)
      if (point.hashes.length!==TILE_COUNT) throw new Error('Invalid Smart Vault manifest.')
      point.hashes.forEach((hash,index)=>{
        const block=blocks.get(hash)
        if (!block) throw new Error('Smart Vault block missing.')
        bytes.set(block,index*BLOCK_BYTES)
      })
      decodeWorld(bytes)
      const data=await prepareWorld(bytes)
      if (!agree(point,data)||!storage.smart.commit(point.id,data).accepted) throw new Error('Invalid Smart Vault archive.')
    }
    if (storage.smart.used!==blocks.size) throw new Error('Unreferenced Smart Vault blocks.')
    return storage
  }

  async save(id: string, bytes: Uint8Array): Promise<Attempt> {
    if ([...this.copy.points, ...this.smart.points].some(point => point.id === id)) {
      throw new Error('This recovery point already exists.')
    }
    return this.withPrepared(bytes, prepared => {
      // The inactive receipt carries only attempt hashes for history and no storage outcome.
      const receipt=(kind:VaultKind):SaveResult=>this.active(kind)?this[kind].commit(id,prepared):
        Object.freeze({id,inactive:true,accepted:false,needed:0,freeBefore:0,used:0,reused:0,
          hashes:Object.freeze([...prepared.hashes]),presentBefore:Object.freeze(prepared.hashes.map(()=>false))})
      return Object.freeze({id,digest:prepared.digest,copy:receipt('copy'),smart:receipt('smart')})
    })
  }

  async retry(attempt: Attempt, kind: VaultKind, bytes: Uint8Array): Promise<Attempt> {
    if (!this.active(kind)||attempt[kind].inactive) throw new Error('That vault is inactive.')
    if (attempt[kind].accepted) throw new Error('This vault already saved the memory.')
    return this.withPrepared(bytes, prepared => {
      if (prepared.digest !== attempt.digest) {
        throw new Error('The working island changed. Save World creates a new memory.')
      }
      return Object.freeze({ ...attempt, [kind]: this[kind].commit(attempt.id, prepared) })
    })
  }

  private async withPrepared<T>(bytes: Uint8Array, commit: (prepared: Prepared) => T): Promise<T> {
    if (this.inFlight) throw new Error('Wait for the current save.')
    this.inFlight = true
    try {
      return commit(await prepareWorld(bytes))
    } finally {
      this.inFlight = false
    }
  }
}

export function historyFootprint(points: readonly Pick<Manifest,'hashes'>[]) {
  const hashes = points.flatMap(point => point.hashes)
  const copy = hashes.length
  const smart = new Set(hashes).size
  return { copy, smart, savings: copy ? (copy-smart)/copy : null }
}

export function matchedHistory(copy: readonly Manifest[], smart: readonly Manifest[]) {
  const smartDigests = new Map(smart.map(point => [point.id,point.digest]))
  const matched = copy.filter(point => smartDigests.get(point.id) === point.digest)
  return { ids: matched.map(point => point.id), ...historyFootprint(matched) }
}

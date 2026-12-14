import { IslandStorage, sha256, type Attempt, type Manifest, type VaultArchive } from './storage'
import { BLOCK_BYTES, TILE_COUNT, capacities, decodeWorld, type Scenario } from './world'
import type { Recovery } from './vault-ui'

export const SESSION_DB = 'savepoint'
const RECORD_VERSION = 1

export type Session = {
  world: Uint8Array
  scenario: Scenario
  capacity: number
  vaults: VaultArchive
  attempts: Attempt[]
  settings: {sound: boolean; motion: boolean}
  progress: {round: 0|1|2; storm: boolean; damaged: boolean; scars: number[];
    freeBuild: boolean; recovery: Recovery|null}
}

type Envelope = {version: 1; revision: string; digest: string; session: Session}
type Data = Record<string,unknown>
const object=(value: unknown): value is Data => typeof value==='object' && value!==null
const hash=(value: unknown): value is string => typeof value==='string' && /^[0-9a-f]{64}$/.test(value)
const integer=(value: unknown): value is number => typeof value==='number' && Number.isSafeInteger(value) && value>=0
const manifest=(p: unknown): p is Manifest => object(p) && typeof p.id==='string' && hash(p.digest)
  && Array.isArray(p.hashes) && p.hashes.length===TILE_COUNT && p.hashes.every(hash)
const flag=(v: unknown): v is boolean => typeof v==='boolean'
const sameHashes=(a: readonly string[], b: readonly string[]) => a.every((value,index)=>value===b[index])

function receipt(value: unknown,id: string,capacity: number): boolean {
  if (!object(value)||value.id!==id||!flag(value.accepted)||!integer(value.needed)||value.needed>TILE_COUNT
    || !(integer(value.freeBefore)||value.freeBefore===Infinity)||!integer(value.used)
    || !(value.used<=capacity)||!(value.freeBefore<=capacity)||value.accepted!==(value.needed<=value.freeBefore)
    || !Array.isArray(value.hashes)||value.hashes.length!==TILE_COUNT||!value.hashes.every(hash)
    || !Array.isArray(value.presentBefore)||value.presentBefore.length!==TILE_COUNT||!value.presentBefore.every(flag)) return false
  const reused=value.presentBefore.filter(Boolean).length
  return value.reused===reused && value.needed===TILE_COUNT-reused
}

export async function validateSession(raw: unknown) {
  if (!object(raw)||raw.version!==RECORD_VERSION||typeof raw.revision!=='string'||!hash(raw.digest)||!object(raw.session)) {
    throw new Error('Unrecognized saved session version.')
  }
  const s=raw.session
  if (!(s.world instanceof Uint8Array)||!capacities.includes(s.capacity as typeof capacities[number])
    || (s.scenario!=='peaceful'&&s.scenario!=='chaos') || !Array.isArray(s.attempts)
    || !object(s.settings)||!flag(s.settings.sound)||!flag(s.settings.motion)||!object(s.progress)
    || !object(s.vaults)||!Array.isArray(s.vaults.copy)||!object(s.vaults.smart)
    || !Array.isArray(s.vaults.smart.points)||!Array.isArray(s.vaults.smart.blocks)) throw new Error('Invalid saved session.')
  const session=s as Session
  const {attempts,capacity,progress,vaults}=session
  const {round,storm,damaged,scars,freeBuild,recovery}=progress
  if (![0,1,2].includes(round)||!flag(storm)||!flag(damaged)||!flag(freeBuild)||!Array.isArray(scars)
    || !scars.every(id=>integer(id)&&id<TILE_COUNT)||new Set(scars).size!==scars.length
    || (!damaged&&scars.length>0)||(damaged&&!storm)||(storm&&attempts.length<3)
    || round>attempts.length || (recovery!==null&&(!object(recovery)||!hash(recovery.digest)
      || (recovery.vault!=='copy'&&recovery.vault!=='smart')||typeof recovery.id!=='string'))) {
    throw new Error('Invalid mission progress.')
  }
  const records=new Map<string,Attempt>()
  attempts.forEach((attempt,index)=>{
    const id=index<26?String.fromCharCode(65+index):String(index+1)
    if (!object(attempt)||attempt.id!==id||!hash(attempt.digest)
      || !receipt(attempt.copy,id,capacity)||!receipt(attempt.smart,id,capacity)
      || attempt.copy.reused!==0||!sameHashes(attempt.copy.hashes,attempt.smart.hashes)) throw new Error('Invalid save history.')
    records.set(id,attempt)
  })
  if (recovery && (records.get(recovery.id)?.digest!==recovery.digest
    || !records.get(recovery.id)?.[recovery.vault].accepted || damaged)) throw new Error('Invalid recovery record.')
  for (const entry of vaults.copy) {
    if (!object(entry)||!manifest(entry.point)||!(entry.bytes instanceof Uint8Array)) throw new Error('Invalid copy record.')
  }
  for (const block of vaults.smart.blocks) {
    if (!object(block)||!hash(block.hash)||!(block.bytes instanceof Uint8Array)
      || block.bytes.length!==BLOCK_BYTES) throw new Error('Invalid physical block.')
  }
  if (!vaults.smart.points.every(manifest)) throw new Error('Invalid Smart Vault manifest.')
  for (const kind of ['copy','smart'] as const) {
    const points=kind==='copy'?vaults.copy.map(entry=>entry.point):vaults.smart.points
    for (const point of points) {
      const attempt=records.get(point.id)
      if (!attempt?.[kind].accepted||point.digest!==attempt.digest||!sameHashes(point.hashes,attempt[kind].hashes)) {
        throw new Error('Archive and save history disagree.')
      }
    }
  }
  const tiles=decodeWorld(session.world)
  if (await sha256(session.world)!==raw.digest) throw new Error('Working island integrity check failed.')
  const storage=await IslandStorage.fromArchive(capacity,vaults)
  return {session,tiles,storage}
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open(SESSION_DB,1)
    request.onupgradeneeded=()=>request.result.createObjectStore('sessions')
    request.onerror=()=>reject(request.error)
    request.onblocked=()=>reject(new Error('Save database is blocked.'))
    request.onsuccess=()=>resolve(request.result)
  })
}

const token=(value: unknown) => object(value)&&typeof value.revision==='string'?value.revision:null

export class SessionStore {
  private database?: IDBDatabase
  private revision: string|null=null
  private exists=false

  async read(): Promise<unknown> {
    this.database=await openDatabase()
    this.database.onversionchange=()=>this.database?.close()
    const request=this.database.transaction('sessions').objectStore('sessions').get('current')
    return new Promise((resolve,reject)=>{
      request.onerror=()=>reject(request.error)
      request.onsuccess=()=>{
        this.exists=request.result!==undefined
        this.revision=token(request.result)
        resolve(request.result)
      }
    })
  }

  async write(session: Session) {
    if (!this.database) throw new Error('Save database unavailable.')
    const envelope: Envelope={version:RECORD_VERSION,revision:crypto.randomUUID(),digest:await sha256(session.world),session}
    const transaction=this.database.transaction('sessions','readwrite')
    const store=transaction.objectStore('sessions')
    return new Promise<void>((resolve,reject)=>{
      let conflict=false
      transaction.oncomplete=()=>{this.revision=envelope.revision;this.exists=true;resolve()}
      transaction.onabort=()=>reject(conflict?new Error('A different tab saved this island. Reload to keep its changes.'):transaction.error)
      const read=store.get('current')
      read.onsuccess=()=>{
        if ((read.result!==undefined)!==this.exists||token(read.result)!==this.revision) {
          conflict=true
          transaction.abort()
        } else store.put(envelope,'current')
      }
    })
  }
}

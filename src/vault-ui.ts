import { historyFootprint, matchedHistory, type Attempt, type IslandStorage, type SaveResult,
  type VaultKind } from './storage'
import { BLOCK_BYTES } from './world'

export const vaultNames = { copy:'Copy Vault', smart:'Smart Vault' } as const

export function vaultCard(kind: VaultKind, storage: IslandStorage, selected: Attempt | undefined,
  latest: Attempt | undefined, canRetry: boolean, busy: boolean, reclaimed: number | undefined) {
  const name=vaultNames[kind]
  const {used,capacity,free,points}=storage[kind]
  const physical=storage.smart.physicalBlocks
  const match=points.find(point => point.id===selected?.id)
  const result=(selected??latest)?.[kind]
  const resultStillRetained=points.some(point => point.id===result?.id)
  const retained=points.map(point=>`<button type="button" data-memory="${point.id}" data-vault="${kind}"
    aria-label="Select ${point.id} in ${name}" aria-pressed="${point.id===selected?.id}"
    title="SHA-256 ${point.digest}">${point.id}</button>`).join('')
  const parts=kind==='copy'
    ? points.map((point,index)=>({size:point.hashes.length,label:'Memory '+point.id,style:index%2?'alternate':''}))
    : [ {size:physical.filter(block=>block.references>1).length,label:'Shared blocks',style:'shared'},
      {size:physical.filter(block=>block.references===1).length,label:'Singly referenced blocks',style:'single'} ]
  const bounded=Number.isFinite(capacity)
  const scale=bounded?capacity:Math.max(used,1)
  const bands=parts.filter(part=>part.size>0).map(part=>`<i class="${part.style}" style="width:${100*part.size/scale}%"
    title="${part.label} · ${part.size} blocks"></i>`).join('')
  const actions=match ? `<div class="vault-actions">
    <button type="button" data-action="restore" data-vault="${kind}" data-id="${match.id}"
      aria-label="Restore ${match.id} from ${name}" ${busy?'disabled':''}>Restore ${match.id}</button>
    <button type="button" data-action="delete" data-vault="${kind}" data-id="${match.id}"
      aria-label="Delete ${match.id} from ${name}" ${busy?'disabled':''}>Delete ${match.id}</button>
    </div>` : selected && !selected[kind].accepted ? `<div class="vault-actions">
    <button type="button" data-action="retry" data-vault="${kind}" data-id="${selected.id}"
      aria-label="Retry ${selected.id} in ${name}" ${busy||!canRetry?'disabled':''}>Retry ${selected.id}</button>
    ${canRetry?'':'<span>Retry requires the original working island.</span>'}</div>` : ''
  return `<section class="vault ${kind}" aria-label="${name}">
    <div class="vault-head"><h3>${name}</h3><b>${used} / ${bounded?capacity:'∞'}</b></div>
    <div class="meter vault-bands" role="img" aria-label="${name}: ${used} blocks used, ${bounded?free+' free':'unlimited capacity'}">${bands}</div>
    <div class="vault-meta"><span>${bounded?free+' free · ':''}${used*BLOCK_BYTES} B</span>
      <span class="points" aria-label="Retained snapshots">${retained||'No saves yet'}</span></div>
    ${outcome(result,resultStillRetained)}${actions}
    ${reclaimed===undefined?'':`<p class="reclaimed">Last reclaimed · ${reclaimed} ${reclaimed===1?'block':'blocks'}</p>`}
  </section>`
}

function outcome(result: SaveResult | undefined, retained: boolean) {
  if (!result) return ''
  const message=result.accepted
    ? retained ? 'Saved '+result.id+' · '+result.needed+' stored' : 'Memory '+result.id+' deleted'
    : result.id+' unavailable · '+result.needed+' needed, '+result.freeBefore+' free at save'
  return `<p class="outcome ${result.accepted&&retained?'accepted':'denied'}">${message}</p>`
}

const percent = new Intl.NumberFormat('en',{style:'percent',maximumFractionDigits:1})
function comparisonLine(copy: number, smart: number, savings: number | null) {
  if (savings===null) return '<p>Save the same memory in both vaults to compare retained payloads.</p>'
  return `<div class="result-figures"><div><span>Copy Vault</span><b>${copy} blocks</b></div>
    <div><span>Smart Vault</span><b>${smart} blocks</b></div></div>
    <p class="result-savings">${percent.format(savings)} less storage in Smart Vault</p>`
}

export type Recovery = { id:string; vault:VaultKind; digest:string; lostPlots?:number }

export function resultsMarkup(storage: IslandStorage, attempts: readonly Attempt[], recovered: Recovery | null) {
  const matched=matchedHistory(storage.copy.points,storage.smart.points)
  const requested=attempts.slice(0,3)
  const model=historyFootprint(requested.map(attempt=>attempt.smart))
  const list=(points: readonly {id:string}[])=>points.map(point=>point.id).join(', ')||'none'
  return `${storage.strategy==='comparison'? `<section class="report-section" aria-labelledby="matched-heading"><h3 id="matched-heading">Matched retained memories</h3>
    <p>${matched.ids.length?'Compared: '+matched.ids.join(', '):'No shared recovery points.'}</p>
    ${comparisonLine(matched.copy,matched.smart,matched.savings)}</section>`:''}
    <section class="report-section"><h3>Current recovery coverage</h3>
      <p>${storage.activeKinds.map(kind=>vaultNames[kind]+' · '+list(storage[kind].points)).join('<br>')}</p>
      ${recovered?`<p class="verified">Memory ${recovered.id} restored from ${vaultNames[recovered.vault]} · SHA-256 verified</p>
      <code>${recovered.digest.slice(0,16)}…</code>
      ${recovered.lostPlots===undefined?'':`<p>${recovered.lostPlots} plots differ from the island before the storm.</p>`}`:'<p>Restore a memory to verify recovery.</p>'}</section>
    ${requested.length===3&&storage.strategy==='comparison'?`<details class="report-section"><summary>Modeled A–C without capacity limits</summary>
      ${comparisonLine(model.copy,model.smart,model.savings)}</details>`:''}
    <p class="footnote">Payload only · ${BLOCK_BYTES} bytes per block. Smart Vault models content-addressed snapshots.</p>`
}

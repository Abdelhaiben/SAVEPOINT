import Phaser from 'phaser'
import '@fontsource/pixelify-sans/700.css'
import './style.css'
import { icon, sprite } from './art'
import { Island, type CellState } from './island'
import { IslandStorage, prepareWorld, type Attempt, type VaultKind } from './storage'
import { resultsMarkup, vaultCard, vaultNames, type Recovery } from './vault-ui'
import { SessionStore, validateSession, type Session } from './persistence'
import { SnapshotTimeline } from './timeline'
import { IslandAudio } from './audio'
import {
  BLOCK_BYTES, DEFAULT_CAPACITY, Ground, Item, SIDE, TILE_COUNT, capacities,
  decodeWorld, editTile, encodeWorld, guidedChange, peacefulIsland, scenarioNames, stormDamage,
  type Scenario, type Tool,
} from './world'

function get<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const tools: { name: Tool; label: string; item?: Item }[] = [
  {name:'select',label:'Select'}, {name:'tree',label:'Tree',item:Item.Tree},
  {name:'cottage',label:'Cottage',item:Item.Cottage}, {name:'fence',label:'Fence',item:Item.Fence},
  {name:'flowers',label:'Flowers',item:Item.Flowers}, {name:'path',label:'Path',item:Item.Path},
  {name:'erase',label:'Erase'},
]
const icons = Object.fromEntries(['select','erase','save','sun','xray','pause'].map(key=>[key,icon(key)]))
const picture = (url: string) => '<img alt="" draggable="false" src="' + url + '">'
const artIcon = (item: Item) => {
  const from = sprite(item,0)
  const iconCanvas=document.createElement('canvas')
  iconCanvas.width=32
  iconCanvas.height=32
  const ctx=iconCanvas.getContext('2d')!
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(from,0,item===Item.Path||item===Item.Fence||item===Item.Flowers?39:0,
    from.width,item===Item.Path||item===Item.Fence||item===Item.Flowers?29:from.height,0,
    item===Item.Path||item===Item.Fence||item===Item.Flowers?6:0,32,
    item===Item.Path||item===Item.Fence||item===Item.Flowers?22:32)
  return iconCanvas.toDataURL()
}
get('hud').innerHTML = `
  <header class="hud-top">
    <div class="brand wood">${picture(icons.save)}<h1>SAVEPOINT</h1></div>
    <div class="hud-actions">
      <div class="day parchment">${picture(icons.sun)}<div><b id="day">Day 01</b><span id="scenario-name">Peaceful Island</span></div></div>
      <button class="wood utility" id="xray" type="button" aria-pressed="false" aria-controls="drawer">
        ${picture(icons.xray)}<span>X-Ray</span>
      </button>
      <button class="wood utility" id="save" type="button" aria-label="Save World">${picture(icons.save)}<span>Save World</span></button>
      <button class="wood utility" id="pause" type="button" aria-label="Pause and settings" title="Pause and settings">${picture(icons.pause)}</button>
    </div>
  </header>
  <section class="objective parchment" id="objective" aria-label="Current objective">
    <p id="goal"></p><div class="objective-actions"><button id="guide" type="button"></button>
      <button id="storm" type="button" hidden>Call the storm</button>
      <button id="find-recovery" type="button" hidden>Find a recovery point</button>
      <button id="show-results" type="button" hidden>Read results</button></div>
  </section>
  <div class="toast" id="toast" role="status" hidden></div>
  <p id="local-warning" class="local-warning parchment" hidden role="alert"></p>
  <div class="toolbelt parchment" id="toolbelt" role="group" aria-label="Building tools">
    ${tools.map(({name,label,item}, index) => `<button type="button" data-tool="${name}"
      aria-keyshortcuts="${index+1}" aria-pressed="false" title="${label} (${index+1})">
      ${picture(item === undefined ? icons[name] : artIcon(item))}
      <span>${label}</span></button>`).join('')}
  </div>
  <aside class="drawer" id="drawer" aria-labelledby="xray-title" hidden>
    <div class="drawer-heading">
      <div class="drawer-emblem">${picture(icons.xray)}</div>
      <div><h2 id="xray-title">Storage X-Ray</h2><p id="xray-scenario">Peaceful Island • block view</p></div>
      <button type="button" id="drawer-toggle" aria-controls="drawer-content" aria-expanded="true"
        aria-label="Collapse storage drawer">−</button>
    </div>
    <div id="drawer-content">
    <div id="snapshot-timeline" aria-label="Snapshot timeline"></div>
    <div class="timeline-line">
      <label for="history">Block map</label>
      <select id="history"></select>
    </div>
    <div class="timeline-line">
      <label for="block-view">Show blocks</label><select id="block-view">
        <option value="history">At time of save</option><option value="live">Live Smart Vault</option>
      </select>
    </div>
    <div class="legend" id="history-key" aria-label="Block key">
      <span class="new">▲ New</span><span class="reused">= Reused</span><span class="unavailable">× Unavailable</span>
    </div>
    <div class="legend" id="live-key" aria-label="Live block key" hidden>
      <span class="reused">≡ Shared</span><span class="single">• Single reference</span><span class="unavailable">× Absent</span>
    </div>
    <p class="explain" id="comparison"></p>
    <div class="inspection">
      <label for="cell">Inspect block</label>
      <select id="cell"><option value="">Choose a cell</option>${Array.from({length:TILE_COUNT},(_,i)=>
        '<option value="'+i+'">'+String(i+1).padStart(2,'0')+'</option>').join('')}</select>
      <p id="inspect" aria-live="polite">Select a numbered cell on the island.</p>
    </div>
    <div id="vaults"></div>
    <div id="memory-ledger" aria-label="Memory flow"></div>
    <details id="physical"><summary>Smart Vault blocks</summary>
      <div class="physical-key"><span>Solid · 1 reference</span><span>Striped · shared</span></div>
      <div id="physical-blocks"></div></details>
    <p class="footnote">One block = ${BLOCK_BYTES} payload bytes. Capacity excludes metadata and the working island. Ocean and scenery between plots are decorative.</p>
    </div>
  </aside>
  <dialog class="game-dialog parchment" id="menu-dialog" aria-labelledby="menu-title">
    <h2 id="menu-title">SAVEPOINT</h2>
    <p id="paused-scenario"></p>
    <p id="local-status" aria-live="polite">Opening local save…</p>
    <details class="menu-help"><summary>How to play</summary><p>Place buildings and plants, then Save World. Open X-Ray to manage memories in each vault. Call the storm when you are ready to try a recovery.</p></details>
    <div class="settings">
      <label for="scenario-choice">Island</label><select id="scenario-choice">
        <option value="peaceful">Peaceful Island</option><option value="chaos">Island of Chaos</option>
      </select>
      <label for="capacity-choice">Capacity per vault</label><select id="capacity-choice">${capacities.map(capacity=>
        '<option value="'+capacity+'">'+(capacity===Infinity?'Unlimited':capacity+' blocks')+'</option>').join('')}</select>
      <label><input id="sound-choice" type="checkbox"> Sound effects</label>
      <label><input id="motion-choice" type="checkbox"> Reduce motion</label>
    </div>
    <div class="dialog-actions">
      <button class="wood" id="resume" type="button" autofocus>Resume</button>
      <button class="plain-action" id="menu-results" type="button">Read results</button>
      <button class="plain-action" id="reset" type="button">Reset scenario</button>
    </div>
  </dialog>
  <dialog class="game-dialog parchment" id="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-message">
    <h2 id="confirm-title"></h2><p id="confirm-message"></p>
    <div class="dialog-actions"><button type="button" class="plain-action" id="cancel-action" autofocus>Cancel</button>
      <button type="button" class="wood" id="confirm-action"></button></div>
  </dialog>
  <dialog class="game-dialog parchment report" id="results-dialog" aria-labelledby="report-title">
    <h2 id="report-title">Island logbook</h2><p id="report-scenario"></p>
    <div id="report-data"></div>
    <div class="dialog-actions">
      <button type="button" class="wood" id="free-build" autofocus>Free build</button>
      <button type="button" class="plain-action" id="replay">Replay island</button>
      <button type="button" class="plain-action" id="next-island"></button>
    </div>
  </dialog>
  <div id="effects" aria-hidden="true"></div>
`

let world = peacefulIsland()
let storage = new IslandStorage(DEFAULT_CAPACITY)
let scenario: Scenario = 'peaceful'
let reclaimed: Partial<Record<VaultKind,number>> = {}
let stormCalled = false
let damaged = false
let scars: number[] = []
let recovery: Recovery | null = null
let freeBuild = false
let tool: Tool = 'select'
let xray = false
let busy = false
let appliedRound: 0 | 1 | 2 = 0
let chosenCell: number | null = null
let selectedVersion = 'working'
const timeline=new SnapshotTimeline(get('snapshot-timeline'),id=>{selectedVersion=id;updateXray()})
let workingHashes: readonly string[] = []
let workingDigest = ''
let workingCurrent = false
let revision = 0
let toastTimer = 0
let hashError = false
const attempts: Attempt[] = []

const island = new Island(usePlot)
island.setWorld(world)
new Phaser.Game({
  type: Phaser.AUTO, parent: 'island', pixelArt: true, roundPixels: true,
  backgroundColor: '#1b7884', banner: false, autoFocus: false,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  input: { keyboard: false, activePointers: 1 },
  scene: island,
})

const notify = (message: string) => {
  const toast=get('toast')
  toast.textContent=message
  toast.hidden=false
  clearTimeout(toastTimer)
  toastTimer=window.setTimeout(()=>{toast.hidden=true},4100)
}

function chooseTool(next: Tool) {
  tool=next
  island.setTool(next)
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-tool]')) {
    button.setAttribute('aria-pressed',String(button.dataset.tool===tool))
  }
}

function usePlot(id: number) {
  if (busy || document.querySelector('dialog[open]')) return
  if (xray) {
    inspectCell(id)
    return
  }
  if (tool==='select') {
    const tile=world[id]
    const label=Item[tile.item]
    notify(tile.item === Item.Empty ? (tile.ground===Ground.Water ? 'Open water' : 'Open meadow') : label)
    return
  }
  const next=editTile(world[id],tool)
  if (next===world[id]) { notify('Choose a plot on land.'); return }
  world=world.map(tile=>tile.id===id?next:tile)
  scars=scars.filter(plot=>plot!==id)
  island.repairPlot(id)
  changedWorld()
  queueSessionWrite()
  const {x,y}=island.tileScreenPosition(id)
  sparkle(x,y)
}

function changedWorld() {
  island.setWorld(world)
  selectedVersion='working'
  workingCurrent=false
  workingDigest=''
  hashError=false
  revision++
  if (xray) void loadWorkingHashes()
}

async function loadWorkingHashes() {
  const version=revision
  updateXray()
  try {
    const {hashes,digest}=await prepareWorld(encodeWorld(world))
    if (version!==revision) return
    workingHashes=hashes
    workingDigest=digest
    workingCurrent=true
  } catch {
    if (version!==revision) return
    hashError=true
  }
  if (xray) updateXray()
}

function updateObjective() {
  const count=attempts.length
  get('day').textContent='Day '+String(1+Math.min(count,2)+Number(stormCalled)).padStart(2,'0')
  get('scenario-name').textContent=scenarioNames[scenario]
  get('xray-scenario').textContent=scenarioNames[scenario]+' • block view'
  const goal=get('goal')
  const guide=get<HTMLButtonElement>('guide')
  const storm=get<HTMLButtonElement>('storm')
  guide.hidden=freeBuild||count===0||count>=3||appliedRound===count
  guide.disabled=busy
  storm.hidden=stormCalled||count<3
  storm.disabled=busy||(!storage.copy.points.length&&!storage.smart.points.length)
  get('find-recovery').hidden=!damaged
  get('show-results').hidden=!(stormCalled&&recovery)
  if (damaged) goal.textContent='The storm damaged the island. Restore a memory from either vault.'
  else if (freeBuild) goal.textContent='Free build · shape the island at your own pace.'
  else if (stormCalled&&recovery) goal.textContent='Island restored · SHA-256 verified.'
  else if (!count) goal.textContent='Save the island’s first memory.'
  else if (count===1) {
    goal.textContent=appliedRound===1?'Your changes are ready. Save B.':'Change the island, then save B.'
    guide.textContent=scenario==='peaceful'?'Plant the garden':'Bring in autumn'
  } else if (count===2) {
    goal.textContent=appliedRound===2?'Your changes are ready. Save C.':'Change the island again, then save C.'
    guide.textContent=scenario==='peaceful'?'Prepare the festival':'Bring in spring'
  } else {
    const pending=attempts.some(entry => !entry.copy.accepted || !entry.smart.accepted)
    goal.textContent=pending?'A vault ran out of room. Visit X-Ray to free space, or call the storm.'
      :'Your memories are ready. Call the storm when you’re ready to recover.'
  }
}

get('guide').addEventListener('click',()=>{
  const round=attempts.length
  if (busy || (round!==1&&round!==2) || appliedRound===round) return
  const previous=world
  world=guidedChange(world,scenario,round)
  appliedRound=round
  changedWorld()
  queueSessionWrite()
  updateObjective()
  const edited=world.filter(tile=>tile!==previous[tile.id])
  for (const tile of edited.filter((_,index)=>index%Math.ceil(edited.length/8)===0)) {
    const {x,y}=island.tileScreenPosition(tile.id)
    sparkle(x,y)
  }
})

function attemptName(index: number) {
  return index<26 ? String.fromCharCode(65+index) : String(index+1)
}

get('save').addEventListener('click',()=>void save())
async function save() {
  if (busy) return
  setBusy(true)
  const id=attemptName(attempts.length)
  try {
    const event=await storage.save(id,encodeWorld(world))
    attempts.push(event)
    queueSessionWrite()
    workingHashes=event.smart.hashes
    workingDigest=event.digest
    workingCurrent=true
    hashError=false
    selectedVersion=id
    updateXray()
    const accepted=[event.copy,event.smart].filter(result=>result.accepted).length
    notify(accepted===2?'Memory '+id+' saved to both vaults.'
      : accepted===1?'Memory '+id+' saved to '+(event.smart.accepted?'Smart Vault. Copy Vault is full.':'Copy Vault. Smart Vault is full.')
        :'Memory '+id+' needs more room in both vaults.')
    sendCrystals(event)
    playCue(accepted?'save':'blocked')
  } catch {
    notify('The memory could not be saved. Try again.')
  } finally {
    setBusy(false)
  }
}

function setBusy(pending: boolean) {
  busy=pending
  get<HTMLButtonElement>('save').disabled=pending
  get<HTMLButtonElement>('pause').disabled=pending
  updateObjective()
  updateXray()
}

function updateXray() {
  if (!xray) return
  const history=get<HTMLSelectElement>('history')
  if (history.options.length!==attempts.length+1) {
    history.innerHTML='<option value="working">Working island</option>'+attempts.map(entry=>
      '<option value="'+entry.id+'">Memory '+entry.id+'</option>').join('')
  }
  history.value=selectedVersion
  const index=attempts.findIndex(entry=>entry.id===selectedVersion)
  const chosen=attempts[index]
  const latest=attempts.at(-1)
  const result=chosen?.smart
  const previous=chosen?attempts[index-1]:latest
  const hashes=result?.hashes ?? (workingCurrent ? workingHashes : [])
  const refs=hashes.map(hash=>storage.smart.references(hash))
  const reused=result?.presentBefore ?? refs.map(ref=>ref>0)
  const live=get<HTMLSelectElement>('block-view').value==='live'
  const states: CellState[]=hashes.map((_,id)=>live
    ? refs[id]>1?'shared':refs[id]===1?'single':'unavailable'
    : result&&!result.accepted&&!reused[id]?'unavailable':reused[id]?'reused':'new')
  island.setOverlay({ states, selected:chosenCell })
  timeline.paint(attempts,storage,selectedVersion)
  get('history-key').hidden=live
  get('live-key').hidden=!live
  const comparison=get('comparison')
  if (!hashes.length) comparison.textContent=hashError?'Block hashes are unavailable.':'Reading island blocks…'
  else if (live) comparison.textContent=refs.filter(ref=>ref>1).length+' shared · '
    +refs.filter(ref=>ref===1).length+' single reference · '+refs.filter(ref=>ref===0).length+' absent.'
  else {
    const changed=hashes.filter((hash,id)=>hash!==previous?.smart.hashes[id]).length
    const shared=hashes.filter((_,id)=>reused[id]).length
    const basis=chosen?'when '+chosen.id+' reached Smart Vault':'currently in Smart Vault'
    const delta=previous?changed+(changed===1?' differs from ':' differ from ')+previous.id+'.'
      :hashes.length+' blocks in this memory.'
    comparison.textContent=shared+' reused '+basis+'. '+delta
  }
  paintInspection(hashes,states)
  const canRetry=workingCurrent && workingDigest===chosen?.digest
  get('vaults').innerHTML = vaultCard('copy',storage,chosen,latest,canRetry,busy,reclaimed.copy)
    +vaultCard('smart',storage,chosen,latest,canRetry,busy,reclaimed.smart)
  paintMemoryLedger(chosen??latest)
  get('physical-blocks').innerHTML=storage.smart.physicalBlocks.map(({hash,references})=>
    '<i class="'+(references>1?'shared':'')+'" title="'+hash.slice(0,12)+' · '+references+' references"></i>').join('') || 'No blocks stored.'
}

function inspectCell(id: number | null) {
  chosenCell=id
  updateXray()
}

function paintInspection(hashes: readonly string[], states: readonly CellState[]) {
  const id=chosenCell
  const select=get<HTMLSelectElement>('cell')
  const inspect=get('inspect')
  if (id===null) {
    select.value=''
    inspect.textContent='Select a numbered cell on the island.'
    return
  }
  select.value=String(id)
  const offset=id*BLOCK_BYTES
  const location='Column '+(id%SIDE+1)+', row '+(Math.floor(id/SIDE)+1)
  const hash=hashes[id]
  const references=hash ? storage.smart.references(hash) : 0
  inspect.textContent=location+' · bytes '+offset+'–'+(offset+BLOCK_BYTES-1)
    + (hash ? ' · '+states[id]+' · '+references+' Smart Vault '+(references===1?'reference':'references')
        +' · SHA-256 '+hash.slice(0,12)+'…'
      : hashError ? ' · Block hash unavailable.' : ' · Reading block hash…')
}

function toggleXray(force = !xray) {
  xray=force
  get('drawer').hidden=!xray
  get('toolbelt').hidden=xray
  get('objective').hidden=xray
  get('app').classList.toggle('xray',xray)
  get('xray').setAttribute('aria-pressed',String(xray))
  if (xray) {
    updateXray()
    if (!workingCurrent) void loadWorkingHashes()
  } else island.setOverlay(null)
}

get('xray').addEventListener('click',()=>toggleXray())
get('drawer-toggle').addEventListener('click',()=>collapseDrawer(!get('drawer-content').hidden))
function collapseDrawer(collapsed: boolean) {
  const control=get('drawer-toggle')
  get('drawer-content').hidden=collapsed
  get('drawer').classList.toggle('collapsed',collapsed)
  control.setAttribute('aria-expanded',String(!collapsed))
  control.setAttribute('aria-label',collapsed?'Expand storage drawer':'Collapse storage drawer')
  control.textContent=collapsed?'+':'−'
}
get('history').addEventListener('change',event=>{
  selectedVersion=(event.target as HTMLSelectElement).value
  updateXray()
})
get('block-view').addEventListener('change',updateXray)
get('cell').addEventListener('change',event=>{
  const value=(event.target as HTMLSelectElement).value
  inspectCell(value===''?null:Number(value))
})
get('toolbelt').addEventListener('click',event=>{
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-tool]')
  if (button) chooseTool(button.dataset.tool as Tool)
})
window.addEventListener('keydown',event=>{
  if (document.querySelector('dialog[open]')) return
  if (event.key==='Escape'&&xray) { toggleXray(false); get('xray').focus() }
  if (event.target instanceof HTMLSelectElement || event.repeat) return
  const choice=tools[Number(event.key)-1]
  if (choice && !xray) chooseTool(choice.name)
  if (event.key.toLowerCase()==='x' && !event.ctrlKey && !event.metaKey && !get<HTMLButtonElement>('xray').disabled) toggleXray()
})

const motion=matchMedia('(prefers-reduced-motion: reduce)')
const reduceMotion=get<HTMLInputElement>('motion-choice')
const reduced=()=>motion.matches||reduceMotion.checked
const syncMotion=()=>island.setMotion(!reduced())
reduceMotion.addEventListener('change',()=>{syncMotion();queueSessionWrite()})
motion.addEventListener('change',syncMotion)
function sparkle(x: number, y: number) {
  if (reduced()) return
  for (let i=0;i<6;i++) {
    const angle=i*Math.PI/3
    const particle=document.createElement('i')
    particle.className='spark'
    particle.style.left=x+'px'
    particle.style.top=y+'px'
    get('effects').append(particle)
    const animation=particle.animate([{transform:'translate(0,0)',opacity:1},
      {transform:'translate('+Math.cos(angle)*25+'px,'+Math.sin(angle)*17+'px)',opacity:0}],{duration:340})
    void animation.finished.then(()=>particle.remove())
  }
}

function sendCrystals(attempt: Attempt, only?: VaultKind) {
  if (reduced()) return
  for (const [kind,result] of [['copy',attempt.copy],['smart',attempt.smart]] as const) {
    if ((only&&kind!==only)||!result.accepted||!result.needed) continue
    const anchor=xray?document.querySelector('.vault.'+kind+' .vault-head'):null
    const vault=anchor?.getBoundingClientRect()
    const drawer=get('drawer').getBoundingClientRect()
    const visible=vault&&vault.top>=drawer.top&&vault.bottom<=drawer.bottom
    const target=visible?vault:get('save').getBoundingClientRect()
    const sources=result.hashes.map((_,id)=>id).filter(id=>!result.presentBefore[id])
    const batchSize=Math.ceil(sources.length/8)
    sources.filter((_,i)=>i%batchSize===0).forEach((id,i)=>{
      const particle=document.createElement('i')
      particle.className='crystal '+kind
      const count=Math.min(batchSize,sources.length-i*batchSize)
      particle.dataset.count=count>1?'×'+count:''
      const {x,y}=island.tileScreenPosition(id)
      particle.style.left=x+'px'
      particle.style.top=y+'px'
      get('effects').append(particle)
      const lane=kind==='copy'?.25:.75
      const dx=target.left+target.width*lane-x,dy=target.top+target.height*.5-y
      const fly=particle.animate([{transform:'translate(0,0) rotate(45deg)',opacity:0},
        {transform:'translate('+dx*.13+'px,'+(dy*.2-22)+'px) rotate(45deg)',opacity:1,offset:.25},
        {transform:'translate('+dx+'px,'+dy+'px) rotate(45deg)',opacity:.15}],
      {duration:590,delay:i*38,fill:'backwards',easing:'ease-in-out'})
      void fly.finished.then(()=>particle.remove())
    })
  }
}

function paintMemoryLedger(attempt: Attempt | undefined) {
  const ledger=get('memory-ledger')
  ledger.hidden=!attempt
  if (!attempt) return
  const rows=(['copy','smart'] as const).map(kind=>{
    const result=attempt[kind]
    const state=result.accepted ? result.needed+' stored' : 'Blocked · '+result.needed+' needed'
    const reused=kind==='smart'&&result.reused?' · '+result.reused+' reused':''
    return '<p class="'+kind+'"><i aria-hidden="true"></i><b>'+vaultNames[kind]+'</b> '+state+reused+'</p>'
  })
  ledger.innerHTML='<h3>Memory '+attempt.id+' flow</h3>'+rows.join('')
}

const menu=get<HTMLDialogElement>('menu-dialog')
const confirmDialog=get<HTMLDialogElement>('confirm-dialog')
const report=get<HTMLDialogElement>('results-dialog')
let onConfirm: (()=>void) | undefined

function confirmAction(title: string, detail: string, label: string, action: ()=>void) {
  get('confirm-title').textContent=title
  get('confirm-message').textContent=detail
  get('confirm-action').textContent=label
  onConfirm=action
  confirmDialog.showModal()
}

get('cancel-action').addEventListener('click',()=>confirmDialog.close())
get('confirm-action').addEventListener('click',()=>{
  const action=onConfirm
  onConfirm=undefined
  confirmDialog.close()
  action?.()
})

get('vaults').addEventListener('click',event=>{
  if (busy) return
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-vault]')
  if (!button) return
  const kind=button.dataset.vault as VaultKind
  const { memory, action, id }=button.dataset
  if (memory) {
    selectedVersion=memory
    updateXray()
    get('vaults').querySelector<HTMLElement>(`[data-memory="${memory}"][data-vault="${kind}"]`)?.focus({preventScroll:true})
  } else if (id&&action==='delete') {
    confirmAction('Delete memory '+id+'?', 'This removes the in-game backup from '+vaultNames[kind]
      +'. Other recovery points keep any blocks they still need.', 'Delete memory', ()=>deleteMemory(kind,id))
  } else if (id&&action==='retry') void retryMemory(kind,id)
  else if (id&&action==='restore') void restoreMemory(kind,id)
})

function deleteMemory(kind: VaultKind, id: string) {
  if (!storage[kind].points.some(point=>point.id===id)) return
  const anchor=document.querySelector('.vault.'+kind+' .vault-bands')?.getBoundingClientRect()
  const freed=storage[kind].delete(id)
  reclaimed[kind]=freed
  queueSessionWrite()
  updateObjective()
  updateXray()
  notify('Memory '+id+' deleted from '+vaultNames[kind]+'. Reclaimed '+freed+' '+(freed===1?'block.':'blocks.'))
  if (anchor&&freed) {
    scatterFreed(kind,freed,anchor)
    playCue('delete')
  }
  get('history').focus({preventScroll:true})
}

async function retryMemory(kind: VaultKind, id: string) {
  const index=attempts.findIndex(entry=>entry.id===id)
  const attempt=attempts[index]
  if (busy||!attempt||attempt[kind].accepted) return
  setBusy(true)
  try {
    const next=await storage.retry(attempt,kind,encodeWorld(world))
    attempts[index]=next
    queueSessionWrite()
    const result=next[kind]
    notify(result.accepted ? 'Memory '+id+' saved to '+vaultNames[kind]+' on retry.'
      : vaultNames[kind]+' still needs '+result.needed+' blocks and has '+result.freeBefore+' free.')
    if (result.accepted) {
      sendCrystals(next,kind)
      playCue('save')
    } else playCue('blocked')
  } catch (error) {
    notify(error instanceof Error ? error.message : 'Retry could not finish.')
  } finally {
    setBusy(false)
    get('history').focus({preventScroll:true})
  }
}

async function restoreMemory(kind: VaultKind, id: string) {
  const point=storage[kind].points.find(point=>point.id===id)
  if (busy||!point) return
  setBusy(true)
  try {
    const restored=decodeWorld(await storage[kind].restore(id))
    toggleXray(false)
    world=restored
    changedWorld()
    workingHashes=point.hashes
    workingDigest=point.digest
    workingCurrent=true
    damaged=false
    scars=[]
    recovery={id,vault:kind,digest:point.digest}
    queueSessionWrite()
    get('effects').replaceChildren()
    island.showRecovery()
    playCue('recover')
    notify('Memory '+id+' restored from '+vaultNames[kind]+' · SHA-256 verified.')
    get('xray').focus()
  } catch (error) {
    notify('Recovery failed. '+(error instanceof Error ? error.message : 'Could not read the memory.'))
  } finally {
    setBusy(false)
  }
}

get('storm').addEventListener('click',()=>{
  if (busy||stormCalled) return
  const next=stormDamage(world)
  const plots=next.filter(tile=>tile.item!==world[tile.id].item||tile.variant!==world[tile.id].variant)
    .map(tile=>tile.id)
  world=next
  stormCalled=true
  damaged=true
  scars=plots
  recovery=null
  changedWorld()
  queueSessionWrite()
  get('effects').replaceChildren()
  island.showStorm(plots)
  updateObjective()
  playCue('storm')
  notify('The storm struck '+plots.length+' plots. Your backups are safe.')
  get('find-recovery').focus()
})

get('find-recovery').addEventListener('click',()=>{
  const kind=storage.smart.points.length?'smart':'copy'
  const point=storage[kind].points.at(-1)
  if (point) selectedVersion=point.id
  collapseDrawer(false)
  toggleXray(true)
  get('history').focus({preventScroll:true})
  if (matchMedia('(max-width: 590px)').matches) {
    const drawer=get('drawer')
    const vault=drawer.querySelector('.vault.'+kind)
    if (vault) drawer.scrollTop+=vault.getBoundingClientRect().top-drawer.getBoundingClientRect().top-10
  }
})

get('pause').addEventListener('click',()=>{
  get('paused-scenario').textContent=scenarioNames[scenario]+' · Paused'
  get<HTMLSelectElement>('scenario-choice').value=scenario
  get<HTMLSelectElement>('capacity-choice').value=String(storage.copy.capacity)
  menu.showModal()
})
get('resume').addEventListener('click',()=>menu.close())

function openReport() {
  if (menu.open) menu.close()
  get('report-scenario').textContent=scenarioNames[scenario]
  get('report-data').innerHTML=resultsMarkup(storage,attempts,recovery)
  get('next-island').textContent='Try '+scenarioNames[scenario==='peaceful'?'chaos':'peaceful']
  report.showModal()
}

get('show-results').addEventListener('click',openReport)
get('menu-results').addEventListener('click',openReport)
get('free-build').addEventListener('click',()=>{
  freeBuild=true
  queueSessionWrite()
  report.close()
  toggleXray(false)
  updateObjective()
  get('save').focus()
})

function requestReset(next: Scenario, capacity: number) {
  if (menu.open) menu.close()
  if (report.open) report.close()
  confirmAction('Start '+scenarioNames[next]+'?', 'Resetting replaces the working island and clears all memories in both vaults.',
    'Start island', ()=>resetScenario(next,capacity))
}

get('reset').addEventListener('click',()=>requestReset(get<HTMLSelectElement>('scenario-choice').value as Scenario,
  Number(get<HTMLSelectElement>('capacity-choice').value)))
get('replay').addEventListener('click',()=>requestReset(scenario,storage.copy.capacity))
get('next-island').addEventListener('click',()=>requestReset(scenario==='peaceful'?'chaos':'peaceful',storage.copy.capacity))

function resetScenario(next: Scenario, capacity: number) {
  scenario=next
  document.title='SAVEPOINT · '+scenarioNames[next]
  storage=new IslandStorage(capacity)
  attempts.length=0
  reclaimed={}
  stormCalled=false
  damaged=false
  scars=[]
  recovery=null
  freeBuild=false
  appliedRound=0
  chosenCell=null
  get<HTMLSelectElement>('block-view').value='history'
  world=peacefulIsland()
  toggleXray(false)
  collapseDrawer(false)
  island.resetWeather()
  get('effects').replaceChildren()
  chooseTool('select')
  changedWorld()
  updateObjective()
  if (protectedSession) {
    protectedSession=false
    get('local-warning').hidden=true
  }
  queueSessionWrite()
  notify(scenarioNames[scenario]+' is ready.')
  get('save').focus()
}

function scatterFreed(kind: VaultKind, count: number, meter: DOMRect) {
  if (reduced()) return
  const batches=Math.min(9,count)
  for (let i=0;i<batches;i++) {
    const crystal=document.createElement('i')
    crystal.className='crystal '+kind
    crystal.style.left=(meter.left+(i+1)*meter.width/(batches+1))+'px'
    crystal.style.top=meter.top+'px'
    get('effects').append(crystal)
    const fade=crystal.animate([{transform:'rotate(45deg)',opacity:1},
      {transform:'translateY(20px) rotate(75deg) scale(.2)',opacity:0}],{duration:400,delay:i*24,fill:'backwards'})
    void fade.finished.then(()=>crystal.remove())
  }
}

const audio=new IslandAudio()
const soundChoice=get<HTMLInputElement>('sound-choice')
soundChoice.addEventListener('change',()=>{
  queueSessionWrite()
  audio.setEnabled(soundChoice.checked)
  if (soundChoice.checked) void audio.unlock()
})
window.addEventListener('pointerdown',()=>{if (soundChoice.checked) void audio.unlock()})
window.addEventListener('keydown',()=>{if (soundChoice.checked) void audio.unlock()})
const playCue=(cue: Parameters<IslandAudio['play']>[0])=>audio.play(cue)

chooseTool('select')
const sessionStore=new SessionStore()
let protectedSession=false
let writing=false
let pending=false

function captureSession(): Session {
  return {
    world:encodeWorld(world),scenario,capacity:storage.copy.capacity,vaults:storage.archive(),
    attempts:[...attempts],settings:{sound:soundChoice.checked,motion:reduceMotion.checked},
    progress:{round:appliedRound,storm:stormCalled,damaged,scars:[...scars],freeBuild,recovery},
  }
}

function localState(state: string, message: string) {
  const status=get('local-status')
  status.dataset.state=state
  status.textContent=message
}

function localError(message: string) {
  localState('error',message)
  get('local-warning').textContent=message
  get('local-warning').hidden=false
}

function queueSessionWrite() {
  if (protectedSession) return
  pending=true
  localState('writing','Saving to this browser…')
  if (!writing) void flushSession()
}

async function flushSession() {
  writing=true
  try {
    while (pending) {
      pending=false
      await sessionStore.write(captureSession())
    }
    localState('saved','Saved in this browser.')
    get('local-warning').hidden=true
  } catch (error) {
    pending=false
    protectedSession=true
    const message=error instanceof Error&&error.message.startsWith('A different tab')
      ? error.message : 'Browser storage could not save this session. Changes are temporary.'
    localError(message)
  } finally { writing=false }
}

async function resumeSession() {
  setBusy(true)
  get<HTMLButtonElement>('xray').disabled=true
  try {
    const record=await sessionStore.read()
    if (record!==undefined) {
      const loaded=await validateSession(record)
      const saved=loaded.session
      world=loaded.tiles
      storage=loaded.storage
      attempts.push(...saved.attempts)
      scenario=saved.scenario
      document.title='SAVEPOINT · '+scenarioNames[scenario]
      soundChoice.checked=saved.settings.sound
      audio.setEnabled(soundChoice.checked)
      reduceMotion.checked=saved.settings.motion
      syncMotion()
      appliedRound=saved.progress.round
      stormCalled=saved.progress.storm
      damaged=saved.progress.damaged
      scars=saved.progress.scars
      freeBuild=saved.progress.freeBuild
      recovery=saved.progress.recovery
      island.restoreScars(scars)
      changedWorld()
      localState('saved','Saved in this browser.')
    } else localState('ready','Local saving is ready.')
  } catch {
    protectedSession=true
    localError('The local session could not be loaded. Play temporarily or reset the scenario to start a new save.')
  } finally {
    get<HTMLButtonElement>('xray').disabled=false
    setBusy(false)
  }
}
void resumeSession()


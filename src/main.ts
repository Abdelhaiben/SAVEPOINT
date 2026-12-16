import {fragments} from './memory-light'
import Phaser from 'phaser'
import '@fontsource/pixelify-sans/700.css'
import './style.css'
import './xray-clarity.css'
import './title-screen.css'
import './storybook.css'
import './story.css'
import './play.css'
import { bindMovePad } from './move-pad'
import { StoryDirector } from './story-director'
import { storyMap, type StorySession } from './story-session'
import { storyMarkup } from './story-ui'
import { showStoryScene, storyBeat, storySeason } from './story-presentation'
import { cloud, ocean } from './terrain'
import { hudVine, icon, sprite } from './art'
import { Island, type CellState } from './island'
import { IslandStorage, matchedHistory, prepareWorld, strategyNames, type Attempt, type VaultKind, type Strategy, type Experience } from './storage'
import { resultsMarkup, vaultCard, vaultNames, type Recovery } from './vault-ui'
import { SessionStore, validateSession, type Session, type CapacityEvent } from './persistence'
import { SnapshotTimeline } from './timeline'
import { IslandAudio } from './audio'
import { landmarks, vaultArt } from './landmarks'
import { blossomSprite, defaultMap, mapNames, type MapId } from './map-definitions'
import { Guardian, defaultGuardian, saveTips, type GuardianSettings } from './guardian'
import { changesBetween, reclaimableHashes, recoveryStatus, retained, smartReferences, storageStates } from './xray-model'
import {
  BLOCK_BYTES, DEFAULT_CAPACITY, Ground, Item, SIDE, TILE_COUNT, capacities,
  decodeWorld, editTile, encodeWorld, guidedChange, peacefulIsland, scenarioNames, stormDamage,
  type Scenario, type Tile, type Tool,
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
const icons = Object.fromEntries(['select','erase','save','sun','xray','pause','gem','hammer','book','gear'].map(key=>[key,icon(key)]))
get('app').style.setProperty('--hud-vine','url('+hudVine()+')')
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
    <div class="brand wood">${picture(icons.gem)}<h1>SAVEPOINT</h1></div>
    <div class="hud-actions">
      <div class="day parchment">${picture(icons.sun)}<div><b id="day">Day 01</b><span id="map-name">Blossom Harbor</span><span id="scenario-name" hidden>Peaceful Island</span></div></div>
      <button class="wood utility" id="xray" type="button" aria-pressed="false" aria-controls="drawer">
        ${picture(icons.xray)}<span>X-Ray</span>
      </button>
      <button class="wood utility" id="save" type="button" aria-label="Save World">${picture(icons.save)}<span>Save World</span></button>
      <button class="wood utility" id="pause" type="button" aria-label="Pause and settings" title="Pause and settings">${picture(icons.pause)}</button>
    </div>
  </header>
  <div class="clock wood" id="clock" role="group" aria-label="Day speed">
    <time id="island-time" title="Island time · Dawn starts at 08:00">08:00</time>
    <button type="button" data-speed="0" aria-label="Pause day">Ⅱ</button>
    <button type="button" data-speed="1" aria-pressed="true">1×</button>
    <button type="button" data-speed="2">2×</button>
    <button type="button" data-speed="4">4×</button>
    <button type="button" id="next-day">Next Day</button>
  </div>
  <section class="observatory parchment" id="observatory" aria-label="Storage Observatory">
    <div class="observatory-title"><h2>Storage Observatory</h2>
      <button type="button" id="open-comparison">Compare</button><button type="button" id="open-flow" aria-controls="shrine-flow" aria-expanded="false">Memory Flow</button><button type="button" id="collapse-observatory" aria-controls="observatory-body" aria-expanded="true" aria-label="Collapse Observatory">−</button></div>
    <div id="observatory-body"><div id="strategy-label"></div><div id="observatory-meters"></div>
    <div id="shrine-flow" hidden></div></div>
  </section>
  <section class="objective parchment" id="objective" aria-label="Current objective">
    <strong id="quest"></strong>
    <p id="goal"></p><div class="objective-actions"><button id="adventure-menu" type="button">Adventure menu</button><button id="guide" type="button"></button>
      <button id="storm" type="button" hidden>Call the storm</button>
      <button id="find-recovery" type="button" hidden>Find a recovery point</button>
      <button id="show-results" type="button" hidden>Read results</button></div>
  </section>
  <div class="toast" id="toast" role="status" hidden></div>
  <p id="local-warning" class="local-warning parchment" hidden role="alert"></p>
  <div id="walk-controls">
    <div id="move-pad" aria-label="Drag to walk" role="group"><i></i></div>
    <button id="follow" type="button" aria-pressed="false" class="wood" title="Follow Keeper (F)">Follow Keeper</button>
  </div>
  <div id="edit-controls">
    <button id="undo-edit" type="button" class="wood" disabled>Undo</button>
    <button id="done-edit" type="button" class="wood">Done</button>
  </div>
  <div class="toolbelt parchment" id="toolbelt" role="group" aria-label="Building tools">
    ${tools.map(({name,label,item}, index) => `<button type="button" data-tool="${name}"
      aria-keyshortcuts="${index+1}" aria-pressed="false" title="${label} (${index+1})">
      ${picture(item === undefined ? icons[name] : artIcon(item))}
      <span>${label}</span></button>`).join('')}
  </div>
  <section id="xray-map-header" hidden aria-label="X-Ray map controls">
    <div class="xray-map-bar wood">
      <div class="xray-map-title"><h2>Storage X-Ray</h2><strong id="xray-map-context"></strong></div>
      <div class="xray-modes" role="group" aria-label="X-Ray view">
        <button type="button" data-view="changes">Change</button>
        <button type="button" data-view="history" aria-pressed="true">Storage</button>
        <button type="button" data-view="live">Recovery</button>
      </div>
      <div id="xray-counts" aria-label="Map legend"></div>
    </div>
    <p class="parchment" id="xray-explanation" aria-live="polite"></p>
  </section>
  <aside class="drawer" id="drawer" aria-labelledby="xray-title" hidden>
    <div class="drawer-heading">
      <div class="drawer-emblem">${picture(icons.xray)}</div>
      <div><h2 id="xray-title">Block Inspector</h2><p id="xray-scenario">Peaceful Island • block view</p></div>
      <button type="button" id="drawer-toggle" aria-controls="drawer-content" aria-expanded="true"
        aria-label="Collapse storage drawer">−</button>
    </div>
    <nav class="xray-nav" aria-label="Storage X-Ray sections">
      <button type="button" data-section="xray-block" aria-pressed="true">Block</button>
      <button type="button" data-section="xray-history" aria-pressed="false">Snapshots</button>
      <button type="button" data-section="vaults" aria-pressed="false">Vaults</button>
    </nav>
    <div id="drawer-content">
    <div id="xray-block">
    <div id="restore-options" hidden></div>
    <div id="recovery-coverage" hidden></div>
    <div class="inspection">
      <label for="cell">Inspect block</label>
      <select id="cell"><option value="">Choose a cell</option>${Array.from({length:TILE_COUNT},(_,i)=>
        '<option value="'+i+'">'+String(i+1).padStart(2,'0')+'</option>').join('')}</select>
      <p id="inspect" aria-live="polite">Select a numbered cell on the island.</p>
      <div id="inspect-extra" aria-live="polite"></div>
    </div>
    <div class="timeline-line">
      <label for="history">Block map</label>
      <select id="history"></select>
    </div>
    <div class="timeline-line" id="xray-vault-row"><label for="xray-vault">Vault</label>
      <select id="xray-vault"><option value="smart">Smart Vault</option><option value="copy">Copy Vault</option></select>
    </div>
    <div class="timeline-line">
      <label for="block-view">Show blocks</label><select id="block-view">
        <option value="history">Storage View</option><option value="live">Recovery &amp; References</option>
        <option value="changes">Memory Differences</option>
      </select>
    </div>
    <p class="explain" id="comparison"></p>
    <label id="compare-baseline-row" hidden>Compare with <select id="compare-baseline" aria-label="Compare with"></select></label>
    <label id="changed-only-row" hidden><input type="checkbox" id="changed-only"> Changed only</label>
    <label id="reclaim-row" hidden><input type="checkbox" id="preview-reclaim"> Mark blocks deletion would free</label>
    <details class="xray-help"><summary>How to read the colors</summary>
      <p>Amber marks new storage or changed plots. Cyan marks reused or shared blocks. Pink marks unavailable blocks. Each Copy memory has its own full set of blocks.</p>
    </details>
    </div>
    <details id="xray-history" open><summary>Snapshot timeline</summary>
      <div id="snapshot-timeline" aria-label="Snapshot timeline"></div>
    </details>
    <div id="vaults"></div>
    <div id="memory-ledger" aria-label="Memory flow"></div>
    <details id="physical"><summary>Smart Vault blocks</summary>
      <div class="physical-key"><span>Solid · 1 reference</span><span>Striped · shared</span></div>
      <div id="physical-blocks"></div></details>
    <p class="footnote">One block = ${BLOCK_BYTES} payload bytes. Capacity excludes metadata and the working island. Smart Vault is an educational content-addressed storage model.</p>
    </div>
  </aside>
  <div id="demo-tray" class="parchment" hidden aria-label="Classroom demo">
    <span id="demo-progress"></span> <b id="demo-state" aria-live="polite"></b><div>
    <button type="button" id="demo-pause">Pause demo</button><button type="button" id="demo-step">Step</button>
    <select id="demo-speed" aria-label="Demo speed"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select>
    <button type="button" id="demo-stop">Stop demo</button></div>
  </div>
  <aside id="guardian" class="parchment" aria-label="Guardian of Memories" hidden>
    <div class="guardian-portrait">${picture(icons.gem)}</div>
    <div><h2>Guardian of Memories</h2><p id="guardian-caption" aria-live="polite"></p>
      <div class="guardian-actions"><button type="button" id="guardian-repeat">Repeat tip</button>
      <button type="button" id="guardian-skip">Skip tip</button></div></div>
  </aside>
  <dialog id="title-screen" aria-labelledby="title-logo">
    <div class="title-landscape" aria-hidden="true">
      <div class="title-clouds"></div>
      <img id="title-island" alt="">
      <img class="title-keeper" alt="" src="${import.meta.env.BASE_URL}art/characters/menu-keeper.png">
    </div>
    <div class="title-content">
      <header class="title-brand">
        ${picture(icons.gem)}
        <h1 id="title-logo" class="wood">SAVEPOINT</h1>
        <p class="parchment">The Island Backup Adventure</p>
      </header>
      <nav class="title-actions" aria-label="Main menu">
        <button type="button" class="parchment title-primary" id="title-story" autofocus>${picture(import.meta.env.BASE_URL+'art/journal/icon-story.png')}Story Mode</button>
        <button type="button" class="parchment" data-title-mode="adventure">${picture(icons.gem)}Play Adventure</button>
        <button type="button" class="parchment" data-title-mode="sandbox">${picture(import.meta.env.BASE_URL+'art/journal/icon-hammer.png')}Play Sandbox</button>
        <button type="button" class="parchment" data-title-mode="demo">${picture(import.meta.env.BASE_URL+'art/journal/icon-classroom.png')}Classroom Demo</button>
        <button type="button" class="parchment" id="title-settings">${picture(import.meta.env.BASE_URL+'art/journal/icon-settings.png')}Settings</button>
        <button type="button" class="title-continue" id="title-continue" hidden>Continue saved island</button>
      </nav>
    </div>
  </dialog>
  <dialog class="game-dialog parchment journey" id="journey-dialog" aria-labelledby="journey-title">
    <h2 id="journey-title">The Storage Adventure</h2>
    <p class="journey-note"></p>
    <fieldset class="map-picker"><legend>Choose an environment</legend>
      ${Object.entries(mapNames).map(([id,name])=>`<label>
        <input type="radio" name="journey-map" value="${id}">
        <img data-map-preview="${id}" alt="" draggable="false"><b>${name}</b>
      </label>`).join('')}
    </fieldset>
    <fieldset id="journey-strategies" class="strategy-grid"><legend>Choose your backup strategy</legend>
      ${(['copy','smart','comparison'] as const).map(kind=>`<label class="${kind}">
        <input type="radio" name="journey-strategy" value="${kind}">${picture(kind==='comparison'?icons.gem:vaultArt(kind==='smart').toDataURL())}
        <b>${strategyNames[kind]}</b><small>${kind==='copy'?'Copy every block each time.':kind==='smart'?'Reuse blocks you already saved.':'Try both on the same island.'}</small></label>`).join('')}
    </fieldset>
    <details id="journey-extra"><summary id="journey-options-title"></summary><div class="journey-options">
      <label>Workload <select id="journey-island"><option value="peaceful">Peaceful Island</option><option value="chaos">Island of Chaos</option></select></label>
      <label>Capacity <select id="journey-capacity">${capacities.map(capacity=>'<option value="'+capacity+'">'+(capacity===Infinity?'Unlimited':capacity+' blocks')+'</option>').join('')}</select></label>
    </div></details>
    <footer class="start-strip">
      <strong id="journey-current" aria-live="polite"></strong>
      <div class="dialog-actions">
        <button class="wood" id="begin-adventure" type="button" aria-label="Adventure">Start Adventure</button>
        <button class="wood" id="begin-sandbox" type="button" aria-label="Sandbox">Start Sandbox</button>
      </div>
      <div class="other-options">
        <button id="journey-continue" type="button">Keep playing</button>
        <button id="run-demo" type="button">Run guided demo</button>
        <button id="journey-back" type="button" hidden>Back to main menu</button>
      </div>
    </footer>  </dialog>
  <dialog class="game-dialog parchment" id="menu-dialog" aria-labelledby="menu-title">
    <h2 id="menu-title">SAVEPOINT</h2>
    <p id="paused-scenario"></p>
    <p id="local-status" aria-live="polite">Opening local save…</p>
    <details class="menu-help"><summary>How to play</summary><p>Choose Select to walk. Tap a destination, use WASD or arrow keys, or drag the thumbstick. Hold Shift to run. F toggles the camera. Tap a neighbor to chat or press E beside a landmark. Select the shrine or a vault to inspect it. Choose a tool and release over a plot to build. Drag paths, fences or flowers with the mouse. Place again for another style. Undo with Ctrl+Z and press Escape to finish. Save World keeps a memory. Open X-Ray to manage memories in each vault. Call the storm when you are ready to try a recovery.</p></details>
    <div class="settings">
      <label for="scenario-choice">Island</label><select id="scenario-choice">
        <option value="peaceful">Peaceful Island</option><option value="chaos">Island of Chaos</option>
      </select>
      <label for="capacity-choice">Capacity per vault</label><select id="capacity-choice">${capacities.map(capacity=>
        '<option value="'+capacity+'">'+(capacity===Infinity?'Unlimited':capacity+' blocks')+'</option>').join('')}</select>
      <label><input id="sound-choice" type="checkbox"> Sound effects</label>
      <label><input id="motion-choice" type="checkbox"> Reduce motion</label>
      <label><input id="guardian-enabled" type="checkbox"> Guardian tips</label>
      <label><input id="guardian-subtitles" type="checkbox" checked> Tip subtitles</label>
      <label><input id="guardian-voice" type="checkbox"> Read tips aloud</label>
    </div>
    <button id="guardian-last" class="plain-action" type="button">Repeat last tip</button>
    <div class="dialog-actions">
      <button class="wood" id="resume" type="button" autofocus>Resume</button>
      <button class="plain-action" id="menu-results" type="button">Read results</button>
      <button class="plain-action" id="reset" type="button">Reset scenario</button>
      <button class="plain-action" id="open-title" type="button">Main menu</button>
    </div>
  </dialog>
  <dialog class="game-dialog parchment" id="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-message">
    <h2 id="confirm-title"></h2><p id="confirm-message"></p>
    <div class="dialog-actions"><button type="button" class="plain-action" id="cancel-action" autofocus>Cancel</button>
      <button type="button" class="wood" id="confirm-action"></button></div>
  </dialog>
  <dialog class="game-dialog parchment report" id="results-dialog" aria-labelledby="report-title">
    <button id="report-close" type="button" aria-label="Close logbook">×</button><h2 id="report-title">Island logbook</h2><p id="report-scenario"></p>
    <div id="report-data"></div>
    <div class="dialog-actions">
      <button type="button" class="wood" id="free-build" autofocus>Free build</button>
      <button type="button" class="plain-action" id="replay">Replay island</button>
      <button type="button" class="plain-action" id="next-island"></button>
    </div>
  </dialog>
  <div id="effects" aria-hidden="true"></div>
  ${storyMarkup}
`

let world = peacefulIsland()
let visualDay=0
let storage = new IslandStorage(DEFAULT_CAPACITY)
let scenario: Scenario = 'peaceful'
let map: MapId=defaultMap
let experience: Experience='adventure'
let preStorm: readonly string[]|undefined
let capacityHistory: CapacityEvent[]=[]
const demo={active:false,paused:true,running:false,index:0,timer:0,generation:0}
const guardian=new Guardian(get('guardian'),get('guardian-caption'))
let guardianSettings:GuardianSettings={...defaultGuardian}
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
const timeline=new SnapshotTimeline(get('snapshot-timeline'),id=>{selectedVersion=id;updateXray()},
  tiles=>island.mapThumbnail(map,tiles,true))
let workingHashes: readonly string[] = []
let workingDigest = ''
let workingCurrent = false
let revision = 0
let toastTimer = 0
let hashError = false
const attempts: Attempt[] = []
let storyDirector: StoryDirector|undefined
let restoreNormalIsland: (()=>void)|undefined

const island = new Island(usePlot)
island.setWorld(world)
const game=new Phaser.Game({
  type: Phaser.AUTO, parent: 'island', pixelArt: true, roundPixels: true,
  backgroundColor: '#1b7884', banner: false, autoFocus: false,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  input: { keyboard: false, activePointers: 1 },
  scene: island,
})

game.events.on('visual-day',(day:number)=>{visualDay=day;paintDay()})
game.events.on('island-time',(minute:number)=>{
  const time=get('island-time')
  time.textContent=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
  time.classList.toggle('after-dark',minute>=18*60||minute<6*60)
})
// Follow the actual meter panel, including changes in strategy, wrapping and Memory Flow.
const dockController=()=>{
  const panel=get('observatory').getBoundingClientRect()
  const bottom=panel.width&&panel.right>innerWidth-100?innerHeight-panel.top+10:110
  get('app').style.setProperty('--pad-bottom',bottom+'px')
}
new ResizeObserver(dockController).observe(get('observatory'))
window.addEventListener('resize',dockController)

const notify = (message: string) => {
  const toast=get('toast')
  toast.textContent=message
  toast.hidden=false
  clearTimeout(toastTimer)
  toastTimer=window.setTimeout(()=>{toast.hidden=true},4100)
}

const resetPad=bindMovePad(get('move-pad'),(x,y)=>island.steer(x,y))
function follow(enabled:boolean){
  get('follow').setAttribute('aria-pressed',String(enabled))
  get('follow').textContent=enabled?'Whole island':'Follow Keeper'
  island.followKeeper(enabled)
}
get('follow').onclick=()=>follow(get('follow').getAttribute('aria-pressed')!=='true')
get('done-edit').onclick=()=>chooseTool('select')

const edits:{tiles:Tile[];scars:number[]}[]=[]
let startStroke=true
game.events.on('brush-start',()=>{ startStroke=true })
const undo=get<HTMLButtonElement>('undo-edit')
undo.onclick=()=>{
  if(busy||demo.active||storyDirector||xray||tool==='select') return
  const previous=edits.pop()
  if(!previous) return
  world=previous.tiles
  scars=previous.scars
  island.restoreScars(scars)
  changedWorld(true)
  queueSessionWrite()
  playCue('erase')
}

function chooseTool(next: Tool) {
  resetPad()
  island.clearKeys()
  follow(false)
  get('app').classList.toggle('building',next!=='select')
  tool=next
  island.setTool(next)
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-tool]')) {
    button.setAttribute('aria-pressed',String(button.dataset.tool===tool))
  }
}

function usePlot(id:number,px:number,py:number) {
  if (busy || storyDirector || document.querySelector('dialog[open]')) return
  if (xray) {
    inspectCell(id)
    return
  }
  if (demo.active) return
  if (tool==='select') {
    const neighbor=island.greet(px,py)
    if(neighbor){
      island.walkTo(neighbor.x+10,neighbor.y+3)
      notify(neighbor.text)
      playCue('chime')
      return
    }
    for(const kind of ['shrine','copy','smart'] as const){
      const p=landmarks[kind]
      if(Math.abs(px-p.x)>(kind==='shrine'?11:18)||py<p.y-35||py>p.y+3) continue
      island.walkTo(p.x,p.y+6)
      playCue('chime')
      if(kind==='shrine') {
        notify('Save Shrine · Use Save World to capture this island.')
        sparkle(...screenPoint(p.x,p.y-16))
      } else {
        const vault=storage[kind]
        notify(vaultNames[kind]+' · '+(storage.active(kind)?
          vault.used+' blocks stored · '+(vault.points.map(point=>point.id).join(', ')||'No memories yet'):'Inactive on this island'))
        sparkle(...screenPoint(p.x,p.y-22))
      }
      return
    }
    const tile=world[id]
    if(!tile) return
    if(!island.walkTo(px,py)&&tile.ground===Ground.Water) notify('Look for a bridge to cross the water.')
    if(tile.item===Item.Flowers||tile.item===Item.Tree||tile.item===Item.Garden){
      sparkle(...screenPoint(px,py))
      playCue('plant')
    }
    return
  }
  const next=editTile(world[id],tool)
  if(next===world[id]||tool==='erase'&&world[id].item===Item.Empty){
    playCue('blocked')
    notify(next===world[id]?'Choose a plot on land.':'This plot is already clear.')
    return
  }
  if(startStroke){
    edits.push({tiles:world,scars})
    if(edits.length>32) edits.shift()
    startStroke=false
  }
  playCue(tool==='erase'?'erase':tool==='flowers'||tool==='tree'?'plant':'build')
  island.gesture()
  world=world.map(tile=>tile.id===id?next:tile)
  scars=scars.filter(plot=>plot!==id)
  island.repairPlot(id)
  changedWorld(true)
  queueSessionWrite()
  const {x,y}=island.tileScreenPosition(id)
  sparkle(x,y)
}

function screenPoint(x:number,y:number):[number,number] {
  const point=island.worldScreenPosition(x,y)
  return [point.x,point.y]
}

function changedWorld(manual=false) {
  if(!manual) edits.length=0
  undo.disabled=!edits.length
  island.setWorld(world)
  selectedVersion='working'
  workingCurrent=false
  workingDigest=''
  hashError=false
  revision++
  void loadWorkingHashes()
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
    stopDemo('Demo stopped. The island could not be verified.')
  }
  paintObservatory()
  if (xray) updateXray()
}

function updateObjective() {
  const count=attempts.length
  paintDay()
  paintObservatory()
  get('scenario-name').textContent=scenarioNames[scenario]
  get('map-name').textContent=mapNames[map]
  get('xray-scenario').textContent=mapNames[map]+' · '+scenarioNames[scenario]
  const goal=get('goal')
  const guide=get<HTMLButtonElement>('guide')
  const storm=get<HTMLButtonElement>('storm')
  const sandbox=experience==='sandbox'||freeBuild
  const quest=get('quest')
  const mission=scenario==='peaceful'?'Save the festival':'Save the spring'
  const restored=stormCalled&&recovery&&!damaged
  quest.textContent=sandbox?'Sandbox · Free build':restored?
    (recovery?.lostPlots===0?'Perfect rescue': 'Recovery complete'):
    mission+' · '+(damaged?'5/5':Math.min(count+1,4)+'/5')
  quest.classList.toggle('won',Boolean(restored&&!sandbox))
  guide.hidden=sandbox||count===0||count>=3||appliedRound===count
  guide.disabled=busy||demo.active
  storm.hidden=sandbox?damaged:stormCalled||count<3
  storm.disabled=busy||demo.active
  get('find-recovery').hidden=!damaged
  get('show-results').hidden=!(stormCalled&&recovery)
  if (damaged) goal.textContent=storage.activeKinds.some(kind=>latestRetained(kind))
    ? 'The storm damaged the island. Restore a memory from an active vault.'
    : 'The storm damaged the island. No retained memory can restore it.'
  else if (freeBuild) goal.textContent='Free build · shape the island at your own pace.'
  else if (experience==='sandbox') goal.textContent='Build freely. Test a storm whenever you like.'
  else if (stormCalled&&recovery) goal.textContent='Island restored · SHA-256 verified.'+
    (recovery.lostPlots===undefined?'':recovery.lostPlots===0?' Every plot matches!':' '+recovery.lostPlots+' plots differ.')
  else if (!count) goal.textContent='Save Memory A. Keep the village safe through the storm.'
  else if (count===1) {
    goal.textContent=appliedRound===1?'Your changes are ready. Save B.':'Change the island, then save B.'
    guide.textContent=scenario==='peaceful'?'Plant the garden':'Bring in autumn'
  } else if (count===2) {
    goal.textContent=appliedRound===2?'Your changes are ready. Save C.':'Change the island again, then save C.'
    guide.textContent=scenario==='peaceful'?'Prepare the festival':'Bring in spring'
  } else {
    const pending=storage.activeKinds.some(kind=>!attempts.at(-1)?.[kind].accepted)
    goal.textContent=pending?'A vault ran out of room. Visit X-Ray to free space, or call the storm.'
      :'Your memories are ready. Call the storm when you’re ready to recover.'
  }
}

get('guide').addEventListener('click',()=>guideRound())
function guideRound(fromDemo=false) {
  const round=attempts.length
  if (busy || (demo.active&&!fromDemo) || (round!==1&&round!==2) || appliedRound===round) return
  const previous=world
  world=guidedChange(world,scenario,round)
  appliedRound=round
  changedWorld()
  const differences=world.filter((tile,index)=>tile!==previous[index]).length
  guardian.cue('edit-'+round,differences+' plots were prepared. Save the island to protect this version.')
  queueSessionWrite()
  updateObjective()
  const edited=world.filter(tile=>tile!==previous[tile.id])
  for (const tile of edited.filter((_,index)=>index%Math.ceil(edited.length/8)===0)) {
    const {x,y}=island.tileScreenPosition(tile.id)
    sparkle(x,y)
  }
}

function attemptName(index: number) {
  return index<26 ? String.fromCharCode(65+index) : String(index+1)
}

get('save').addEventListener('click',()=>void save())
async function save(fromDemo=false) {
  if (busy || (demo.active&&!fromDemo)) return false
  setBusy(true)
  const id=attemptName(attempts.length)
  try {
    const event=await storage.save(id,encodeWorld(world))
    attempts.push(event)
    rememberCapacity('save',id)
    queueSessionWrite()
    workingHashes=event.smart.hashes
    workingDigest=event.digest
    workingCurrent=true
    hashError=false
    selectedVersion=id
    updateXray()
    const accepted=[event.copy,event.smart].filter(result=>result.accepted).length
    if (storage.strategy!=='comparison') {
      const kind=storage.strategy
      const receipt=event[kind]
      notify(receipt.accepted?'Memory '+id+' saved to '+vaultNames[kind]+'.':
        'Memory '+id+' rejected by '+vaultNames[kind]+' · '+receipt.needed+' needed, '+receipt.freeBefore+' free.')
    } else notify(accepted===2?'Memory '+id+' saved to both vaults.'
      : accepted===1?'Memory '+id+' saved to '+(event.smart.accepted?'Smart Vault. Copy Vault is full.':'Copy Vault. Smart Vault is full.')
        :'Memory '+id+' needs more room in both vaults.')
    sendCrystals(event)
    guardian.cue(id==='A'?'baseline':accepted<storage.activeKinds.length?'pressure':'save-'+id,saveTips(event,storage.strategy))
    playCue(accepted?'save':'blocked')
    return true
  } catch {
    notify('The memory could not be saved. Try again.')
    return false
  } finally {
    setBusy(false)
  }
}

function setBusy(pending: boolean) {
  busy=pending
  get('title-screen').querySelectorAll<HTMLButtonElement>('button').forEach(button=>button.disabled=pending)
  get<HTMLButtonElement>('save').disabled=pending||demo.active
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
  const lens=xrayVault()
  const result=chosen?.[lens]
  const previous=chosen?attempts[index-1]:latest
  const hashes=result?.hashes ?? (workingCurrent ? workingHashes : [])
  const refs=hashes.map((hash,id)=>lens==='smart'?storage.smart.references(hash):storage.copy.points.filter(point=>point.hashes[id]===hash).length)
  const reused=result?.presentBefore ?? refs.map(ref=>ref>0)
  const view=get<HTMLSelectElement>('block-view').value
  const live=view==='live'
  const changes=view==='changes'
  const baseline=get<HTMLSelectElement>('compare-baseline')
  if (baseline.options.length!==attempts.length+1) {
    const value=baseline.value
    baseline.innerHTML='<option value="">Previous attempt</option>'+attempts.map(entry=>
      '<option value="'+entry.id+'">Memory '+entry.id+'</option>').join('')
    if ([...baseline.options].some(option=>option.value===value)) baseline.value=value
  }
  const against=attempts.find(entry=>entry.id===baseline.value)??previous
  const reclaimable=live&&lens==='smart'?reclaimableHashes(storage,chosen):new Set<string>()
  const preview=get<HTMLInputElement>('preview-reclaim').checked
  const states: CellState[]=changes ? changesBetween(against?.[lens].hashes,hashes) : live
    ? hashes.map((hash,id)=>preview&&reclaimable.has(hash)?'new'
      : lens==='copy'&&chosen&&!retained(storage.copy.points,chosen)?'unavailable'
      : refs[id]>1&&lens==='smart'?'shared':refs[id]>0?'single':'unavailable')
    : storageStates(storage,lens,chosen,hashes)
  const ready=hashes.length>0&&(!changes||Boolean(against))
  island.setOverlay({ states:ready?states:[], selected:chosenCell,
    changedOnly:changes&&ready&&get<HTMLInputElement>('changed-only').checked })
  if (island.artReady) timeline.paint(attempts,storage,selectedVersion)
  get('compare-baseline-row').hidden=!changes
  get('changed-only-row').hidden=!changes
  get('reclaim-row').hidden=!live||lens!=='smart'||!retained(storage.smart.points,chosen)
  get('xray-vault-row').hidden=storage.activeKinds.length<2
  paintXrayGuide(view,lens,chosen,against,states,ready)
  paintRestoreOptions(damaged&&xray)
  const comparison=get('comparison')
  if (!hashes.length) comparison.textContent=hashError?'Block hashes are unavailable.':'Reading island blocks…'
  else if (changes) comparison.textContent=against
    ? hashes.filter((hash,index)=>hash!==against[lens].hashes[index]).length+' plots differ from '+against.id+'. Changed plots have a triangle.'
    : 'Choose a recorded memory as the comparison baseline.'
  else if (live&&lens==='copy') comparison.textContent=refs.filter(ref=>ref>0).length+' plots present in retained copies · '
    +refs.filter(ref=>ref===0).length+' absent.'
  else if (live) comparison.textContent=refs.filter(ref=>ref>1).length+' shared · '
    +refs.filter(ref=>ref===1).length+' single reference · '+refs.filter(ref=>ref===0).length+' absent.'
  else {
    const changed=hashes.filter((hash,id)=>hash!==previous?.smart.hashes[id]).length
    const shared=hashes.filter((_,id)=>reused[id]).length
    const basis=chosen?'when '+chosen.id+' reached Smart Vault':'currently in Smart Vault'
    const delta=previous?changed+(changed===1?' differs from ':' differ from ')+previous.id+'.'
      :hashes.length+' blocks in this memory.'
    comparison.textContent=lens==='copy'?(result?(result.accepted?result.needed+' copied. ':result.needed+' needed · '+result.freeBefore+' free. '):'A full save copies every block. ')+delta:shared+' reused '+basis+'. '+delta
  }
  // The compact diagnostic retains the working-world comparison with existing hashes.
  const diagnostic=!chosen&&!live&&!changes?hashes.map((_,id)=>reused[id]?'reused':'new'):states
  paintInspection(hashes,diagnostic)
  paintBlockDetail(view,lens,chosen,against,hashes,states,reclaimable)
  const canRetry=workingCurrent && workingDigest===chosen?.digest
  get('vaults').innerHTML=storage.activeKinds.map(kind=>vaultCard(kind,storage,chosen,latest,canRetry,busy||demo.active,reclaimed[kind])).join('')
  get('physical').hidden=!storage.active('smart')
  paintMemoryLedger(chosen??latest)
  get('physical-blocks').innerHTML=storage.smart.physicalBlocks.map(({hash,references})=>
    '<i class="'+(references>1?'shared':'')+'" title="'+hash.slice(0,12)+' · '+references+' references"></i>').join('') || 'No blocks stored.'
}

function inspectCell(id: number | null) {
  chosenCell=id
  updateXray()
  showBlockSection()
}

function showBlockSection() {
  const drawer=get('drawer')
  drawer.scrollTop=0
  drawer.querySelectorAll<HTMLButtonElement>('.xray-nav button').forEach(button=>
    button.setAttribute('aria-pressed',String(button.dataset.section==='xray-block')))
}

function xrayVault(): VaultKind {
  return storage.activeKinds.length===1 ? storage.activeKinds[0]
    : get<HTMLSelectElement>('xray-vault').value==='copy'?'copy':'smart'
}

function memoryName(attempt: Attempt | undefined) {
  return attempt?'Memory '+attempt.id:'Working island'
}

function paintXrayGuide(view: string, lens: VaultKind, chosen: Attempt | undefined,
  against: Attempt | undefined, states: readonly CellState[], ready: boolean) {
  const count=(state:CellState)=>states.filter(value=>value===state).length
  const coverage=get('recovery-coverage')
  const label=memoryName(chosen)
  get('xray-map-context').textContent=label+' · '+vaultNames[lens]
  document.querySelectorAll<HTMLButtonElement>('.xray-modes button').forEach(button=>
    button.setAttribute('aria-pressed',String(button.dataset.view===view)))
  const legend = view==='changes' ? [['new','Changed'],['pending','Unchanged']] as const
    : view==='live' ? [['shared','Shared'],['single',lens==='copy'?'Copied':'One memory'],['unavailable','Unavailable'],['new','Would free']] as const
    : lens==='copy' ? [['new','Copied'],['single','Matches'],['unavailable','Unavailable']] as const
    : [['new','New'],['reused','Reused'],['unavailable','Unavailable']] as const
  get('xray-counts').innerHTML=legend.filter(([state])=>!(view==='live'&&((state==='new'&&!count('new'))
    ||(state==='shared'&&lens==='copy')))
    &&!(view==='history'&&lens==='copy'&&chosen&&state==='single')).map(([state,title])=>
    '<span class="xray-count '+state+'"><i aria-hidden="true"></i>'+title+' <b>'+(ready?count(state):'–')+'</b></span>').join('')
  coverage.hidden=view!=='live'
  if (view==='live') coverage.innerHTML=storage.activeKinds.map(kind=>
    '<section><b>'+vaultNames[kind]+'</b><div class="recovery-memories">'+(attempts.map(entry=>{
      const status=recoveryStatus(storage,kind,entry)
      return '<span class="'+(status==='Ready to restore'?'ready':'missing')+'"><b>'+entry.id+'</b> '+status+'</span>'
    }).join('')||'<span>No memories saved</span>')+'</div></section>').join('')
  let explanation: string
  if (view==='changes') explanation=against&&ready
    ? label+' changed '+count('new')+' '+(count('new')===1?'block':'blocks')+' compared with Memory '+against.id+'.'
    : 'Choose a memory and a baseline to see which blocks changed.'
  else if (view==='live') {
    const status=chosen&&recoveryStatus(storage,lens,chosen)
    explanation=status==='Rejected'?vaultNames[lens]+' cannot restore '+label+' because it ran out of space.'
      : status==='Deleted'?label+' was deleted from '+vaultNames[lens]+'.'
      : status==='Ready to restore'?vaultNames[lens]+' can restore '+label+'.'
      : 'See which saved memories each vault can restore.'
  } else if (!ready) explanation='Reading block hashes…'
  else if (!chosen) explanation='Choose a saved memory to see what '+vaultNames[lens]+' kept.'
  else if (count('unavailable')===states.length) explanation=label+' is unavailable in '+vaultNames[lens]+'.'
  else if (lens==='copy') explanation='Copy Vault stored all '+count('new')+' blocks in its own complete copy.'
  else explanation='Smart Vault stored '+count('new')+' new blocks and reused '+count('reused')+' existing ones.'
  get('xray-explanation').textContent=explanation
}

async function verifiedTile(attempt: Attempt, lens: VaultKind, id: number) {
  const kind=[lens,...storage.activeKinds].find(candidate=>retained(storage[candidate].points,attempt))
  if (!kind) return
  try { return decodeWorld(await storage[kind].restore(attempt.id))[id] }
  catch { return undefined }
}

function paintBlockDetail(view: string, lens: VaultKind, chosen: Attempt | undefined,
  against: Attempt | undefined, hashes: readonly string[], states: readonly CellState[], reclaimable: ReadonlySet<string>) {
  const extra=get('inspect-extra')
  extra.replaceChildren()
  if (chosenCell===null||!hashes[chosenCell]) return
  const id: number=chosenCell
  const hash=hashes[id]
  const memories=lens==='smart'?smartReferences(storage.smart.points,hash)
    : storage.copy.points.filter(point=>point.hashes[id]===hash).map(point=>point.id)
  const statesLabel={new:lens==='copy'?'Copied':'Newly stored',reused:'Reused',unavailable:'Unavailable',
    pending:'Unchanged',shared:'Shared',single:'Retained'}
  const status=view==='changes'?(against?(states[id]==='new'?'Changed':'Unchanged'):'Select a baseline')
    : view==='live'&&states[id]==='new'?'Would be reclaimed':statesLabel[states[id]]
  extra.innerHTML='<p class="block-title"><b>Block '+String(id+1).padStart(2,'0')+'</b><span>'+status+'</span></p>'
    +'<details class="bytes"><summary>Block coordinates &amp; SHA-256</summary><dl class="block-data"><div><dt>Row / column</dt><dd>'+(Math.floor(id/SIDE)+1)+' / '+(id%SIDE+1)
    +'</dd></div><div><dt>Byte range</dt><dd>'+(id*BLOCK_BYTES)+'–'+((id+1)*BLOCK_BYTES-1)
    +'</dd></div><div><dt>SHA-256 prefix</dt><dd><code>'+hash.slice(0,12)+'</code></dd></div></dl></details>'
    +'<p class="block-refs"><b>'+(lens==='smart'?'Live references':'Matching independent copies')+' · '+memories.length+'</b><br>'
    +(memories.length?memories.map(memory=>'Memory '+memory).join(', '):'None retained')+'</p>'
  if (view==='live'&&lens==='smart'&&chosen&&retained(storage.smart.points,chosen)) {
    const allocation=chosen.smart.presentBefore[id]?'Reused when saved.':'Newly allocated when saved.'
    extra.querySelector('.block-refs')!.append(document.createElement('br'),allocation+' '
      +(reclaimable.has(hash)?'Deleting this memory frees this block.':'Other memories keep this block stored.'))
  }
  if (view!=='changes'||!against||states[id]!=='new') return
  const pair=document.createElement('div')
  pair.className='block-pair'
  extra.append(pair)
  function addCard(title: string, version: Attempt | undefined, digest: string, baseline = false) {
    const card=document.createElement('section')
    card.className=baseline?'before':'after'
    card.innerHTML='<b>'+title+'</b><small>'+memoryName(version)+'</small><div class="block-preview">Reading block…</div><code>'+digest.slice(0,12)+'…</code>'
    pair.append(card)
    const tile=version?verifiedTile(version,lens,id):Promise.resolve(world[id])
    void tile.then((value: Tile|undefined)=>{
      if (!card.isConnected) return
      const preview=card.querySelector('.block-preview')!
      preview.textContent=value?Ground[value.ground]+' · '+(value.item===Item.Empty?'Empty':Item[value.item])+' · variant '+value.variant
        :'Only the hash is retained'
      if (value&&value.item!==Item.Empty) {
        const image=new Image()
        image.alt=''
        const name=map==='blossom'?blossomSprite(value.item,value.variant):undefined
        image.src=name?import.meta.env.BASE_URL+'art/blossom/'+name+'.png':sprite(value.item,value.variant).toDataURL()
        preview.prepend(image)
      }
      if (value) preview.classList.add('ground-'+Ground[value.ground].toLowerCase())
    })
  }
  addCard('Before',against,against[lens].hashes[id],true)
  addCard('After',chosen,hash)
}

function paintInspection(hashes: readonly string[], states: readonly CellState[]) {
  const id=chosenCell
  const select=get<HTMLSelectElement>('cell')
  const inspect=get('inspect')
  if (id===null) {
    select.value=''
    inspect.textContent='Select a numbered cell on the island.'
    inspect.classList.remove('has-details')
    inspect.removeAttribute('aria-hidden')
    return
  }
  select.value=String(id)
  const offset=id*BLOCK_BYTES
  const location='Column '+(id%SIDE+1)+', row '+(Math.floor(id/SIDE)+1)
  const hash=hashes[id]
  const lens=xrayVault()
  const references=hash ? lens==='smart'?storage.smart.references(hash):storage.copy.points.filter(point=>point.hashes[id]===hash).length : 0
  inspect.textContent=location+' · bytes '+offset+'–'+(offset+BLOCK_BYTES-1)
    + (hash ? ' · '+states[id]+' · '+references+' '+vaultNames[lens]+' '+(references===1?'reference':'references')
        +' · SHA-256 '+hash.slice(0,12)+'…'
      : hashError ? ' · Block hash unavailable.' : ' · Reading block hash…')
  inspect.textContent+=' · Block '+String(id+1).padStart(2,'0')
  inspect.classList.toggle('has-details',Boolean(hash))
  inspect.setAttribute('aria-hidden',String(Boolean(hash)))
}

function toggleXray(force = !xray) {
  resetPad()
  follow(false)
  xray=force
  island.setInspection(xray)
  get('observatory').hidden=xray
  get('clock').hidden=xray
  get('drawer').hidden=!xray
  get('xray-map-header').hidden=!xray
  get('toolbelt').hidden=xray
  get('objective').hidden=xray
  get('app').classList.toggle('xray',xray)
  get('xray').setAttribute('aria-pressed',String(xray))
  if (xray) {
    updateXray()
    guardian.cue('first-xray','Pick a plot to read its 16-byte block. Save history records what happened then. Live references show what is still stored.')
    if (!workingCurrent) void loadWorkingHashes()
  } else { island.setOverlay(null);paintRestoreOptions(false) }
}

get('xray').addEventListener('click',()=>toggleXray())
get('drawer-toggle').addEventListener('click',()=>collapseDrawer(!get('drawer-content').hidden))
function collapseDrawer(collapsed: boolean) {
  const control=get('drawer-toggle')
  get('drawer-content').hidden=collapsed
  get('drawer').querySelector<HTMLElement>('.xray-nav')!.hidden=collapsed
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
get('compare-baseline').addEventListener('change',updateXray)
get('xray-vault').addEventListener('change',updateXray)
get('changed-only').addEventListener('change',updateXray)
get('preview-reclaim').addEventListener('change',updateXray)
document.querySelectorAll<HTMLButtonElement>('.xray-modes button').forEach(button=>
  button.addEventListener('click',()=>{
    get<HTMLSelectElement>('block-view').value=button.dataset.view!
    updateXray()
    showBlockSection()
  }))
get('cell').addEventListener('change',event=>{
  const value=(event.target as HTMLSelectElement).value
  inspectCell(value===''?null:Number(value))
})
get('toolbelt').addEventListener('click',event=>{
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-tool]')
  if(button){chooseTool(button.dataset.tool as Tool);playCue('pick')}
})
window.addEventListener('keydown',event=>{
  if (storyDirector || document.querySelector('dialog[open]')) return
  if (event.key==='Escape'&&xray) { toggleXray(false); get('xray').focus() }
  if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return
  const key=event.key.toLowerCase()
  if (!xray&&!demo.active&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&/^(shift|w|a|s|d|arrow(up|down|left|right))$/.test(key)) {
    if(key!=='shift') event.preventDefault()
    island.setKey(key,true)
  }
  if (event.repeat) return
  if(!xray&&!demo.active){
    if(key==='e'&&tool==='select'&&!event.ctrlKey&&!event.metaKey&&!event.altKey) island.interact()
    if(key==='escape') chooseTool('select')
    if(key==='f'&&tool==='select'&&!event.ctrlKey&&!event.metaKey) get('follow').click()
    if(key==='z'&&(event.ctrlKey||event.metaKey)&&tool!=='select'){event.preventDefault();undo.click()}
  }
  const choice=tools[Number(event.key)-1]
  if (choice && !xray) chooseTool(choice.name)
  if (event.key.toLowerCase()==='x' && !event.ctrlKey && !event.metaKey && !get<HTMLButtonElement>('xray').disabled) toggleXray()
})

window.addEventListener('keyup',event=>island.setKey(event.key.toLowerCase(),false))
window.addEventListener('blur',()=>island.clearKeys())

const motion=matchMedia('(prefers-reduced-motion: reduce)')
const reduceMotion=get<HTMLInputElement>('motion-choice')
const reduced=()=>motion.matches||reduceMotion.checked
const syncMotion=()=>{
  get('app').classList.toggle('reduced',reduced())
  island.setMotion(!reduced())
}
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

function sendCrystals(attempt: Attempt, only?: VaultKind, source=storage) {
  if (reduced()) return
  if(!storyDirector&&!xray&&get('follow').getAttribute('aria-pressed')==='true') follow(false)
  const effects=get('effects')
  effects.querySelectorAll('.memory-bit,.flow-tag').forEach(node=>node.remove())
  const shrine=island.worldScreenPosition(landmarks.shrine.x,landmarks.shrine.y-20)
  const scale=Math.min(1,innerWidth/900)
  for (const kind of source.activeKinds) {
    if(only&&kind!==only) continue
    const result=attempt[kind],p=landmarks[kind]
    const target=island.worldScreenPosition(p.x,p.y-12)
    if(result.accepted) island.gesture()
    const tag=document.createElement('span')
    tag.className='flow-tag '+(result.accepted?kind:'blocked')
    tag.textContent=result.accepted?result.needed+' new'+(result.reused?' · '+result.reused+' reused':''):'No room'
    tag.style.left=target.x+'px'
    tag.style.top=(target.y-(kind==='smart'?91:53)*scale)+'px'
    effects.append(tag)
    void tag.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.78},{opacity:0}],
      {duration:1930}).finished.then(()=>tag.remove())
    let incoming=0
    for(const {id,reused} of fragments(result)){
      const particle=document.createElement('i')
      particle.className='memory-bit '+kind+(reused?' linked':' crystal')
      particle.dataset.block=String(id+1)
      const x=target.x+(id%8-3.5)*5*scale
      const y=target.y+(Math.floor(id/8)-3.5)*4*scale
      const start=reused?{x,y}:shrine
      particle.style.left=start.x+'px'
      particle.style.top=start.y+'px'
      effects.append(particle)
      // Existing blocks light up in place. Only allocations travel from the shrine.
      const dx=x-start.x,dy=y-start.y
      const path=(t:number)=>{
        const arch=((kind==='copy'?54:20)+(id%5-2)*6)*scale*Math.sin(Math.PI*t)
        return 'translate('+dx*t+'px,'+(dy*t-arch)+'px) rotate(45deg)'
      }
      const animation=reused?particle.animate([
        {opacity:0},{opacity:1,offset:.22},{opacity:.7,offset:.84},{opacity:0}
      ],{duration:1200,delay:id*6,fill:'backwards'}):particle.animate(
        [0,.2,.4,.6,.8,1].map(t=>({transform:path(t),opacity:t===0||t===1?0:1})),
        {duration:830,delay:incoming++*Math.min(94,850/result.needed),fill:'backwards'})
      void animation.finished.then(()=>particle.remove())
    }
  }
}
function paintDay() {
  get('day').textContent='Day '+String(1+visualDay).padStart(2,'0')
}

function paintObservatory() {
  if(storyDirector) return
  const latest=attempts.at(-1)
  island.setVaultUsage(storage.copy.used,storage.smart.used,storage.copy.capacity)
  island.setInactiveVault(storage.strategy==='comparison'?null:storage.strategy==='copy'?'smart':'copy')
  get('strategy-label').textContent=(experience==='sandbox'?'Sandbox':'Adventure')+' · '+strategyNames[storage.strategy]
  get('open-comparison').hidden=storage.strategy!=='comparison'
  get('observatory-meters').innerHTML=storage.activeKinds.map(kind=>{
    const vault=storage[kind]
    const finite=Number.isFinite(vault.capacity)
    const last=latestRetained(kind)
    const result=latest?.[kind]
    const changed=last&&workingCurrent?workingHashes.filter((hash,index)=>hash!==last.hashes[index]).length:null
    const value=vault.used+' / '+(finite?vault.capacity:'∞')
    const path=result?result.accepted?result.needed+' new · '+result.reused+' reused':
      'Blocked · '+result.needed+' needed':'Awaiting a save'
    return `<section class="observatory-meter ${kind}" aria-label="${vaultNames[kind]} usage">
      <div><b>${vaultNames[kind]}</b><strong>${value} blocks</strong></div>
      <progress value="${vault.used}" max="${finite?vault.capacity:Math.max(64,vault.used)}" aria-label="${vaultNames[kind]} live used blocks"></progress>
      <small>${finite?vault.free+' free':'Unlimited'} · ${vault.points.map(point=>point.id).join(', ')||'No memories'}</small>
      <small>${path}</small><small>${last?'Latest safe: '+last.id+(changed===null?'':' · '+changed+' unsaved'):'No recovery point'}</small></section>`
  }).join('')
  get('shrine-flow').innerHTML=latest?storage.activeKinds.map(kind=>{
    const result=latest[kind]
    return '<p class="'+kind+'"><b>Save Shrine → '+vaultNames[kind]+'</b><span>'
      +(result.accepted?result.needed+' stored · '+result.reused+' reused':'Blocked · '+result.freeBefore+' free')+'</span></p>'
  }).join(''):'<p>Save the island to send memories from the shrine.</p>'
}

get('drawer').addEventListener('click',event=>{
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-section]')
  if (!button?.dataset.section) return
  const anchor=get(button.dataset.section)
  const drawer=get('drawer')
  if (anchor instanceof HTMLDetailsElement) anchor.open=true
  const tabs=drawer.querySelector<HTMLElement>('.xray-nav')!
  drawer.scrollTop+=anchor.getBoundingClientRect().top-drawer.getBoundingClientRect().top-tabs.offsetHeight-12
  for(const nav of drawer.querySelectorAll('[data-section]')) nav.setAttribute('aria-pressed',String(nav===button))
})
get('clock').addEventListener('click',event=>{
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-speed]')
  if (!button) return
  island.setSpeed(Number(button.dataset.speed))
  if(button.dataset.speed==='0') guardian.skip()
  for(const control of get('clock').querySelectorAll('[data-speed]')) control.setAttribute('aria-pressed',String(control===button))
})
get('next-day').addEventListener('click',()=>island.nextDay())
get('open-flow').addEventListener('click',()=>{
  const flow=get('shrine-flow')
  flow.hidden=!flow.hidden
  get('open-flow').setAttribute('aria-expanded',String(!flow.hidden))
  const latest=attempts.at(-1)
  if (!flow.hidden&&latest) sendCrystals(latest)
})

function paintMemoryLedger(attempt: Attempt | undefined) {
  const ledger=get('memory-ledger')
  ledger.hidden=!attempt
  if (!attempt) return
  const rows=storage.activeKinds.map(kind=>{
    const result=attempt[kind]
    const state=result.accepted ? result.needed+' stored' : 'Blocked · '+result.needed+' needed'
    const reused=kind==='smart'&&result.reused?' · '+result.reused+' reused':''
    return '<p class="'+kind+'"><i aria-hidden="true"></i><b>'+vaultNames[kind]+'</b> '+state+reused+'</p>'
  })
  ledger.innerHTML='<h3>Memory '+attempt.id+' flow</h3>'+rows.join('')
}

for(const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('toggle',()=>island.pauseScene(Boolean(document.querySelector('dialog[open]'))))
}
const menu=get<HTMLDialogElement>('menu-dialog')
const confirmDialog=get<HTMLDialogElement>('confirm-dialog')
const report=get<HTMLDialogElement>('results-dialog')
const journey=get<HTMLDialogElement>('journey-dialog')
const titleScreen=get<HTMLDialogElement>('title-screen')
type TitleMode=Experience|'demo'

function enterIsland() {
  titleScreen.close()
  history.replaceState(null,'','#play')
}

get('title-continue').addEventListener('click',()=>{
  enterIsland()
  get('save').focus()
})
get('title-settings').addEventListener('click',openSettings)
get('open-title').addEventListener('click',()=>{
  menu.close()
  if (restoreNormalIsland) {leaveStory();return}
  stopDemo()
  toggleXray(false)
  get('title-continue').hidden=false
  get('title-continue').textContent='Continue island'
  history.replaceState(null,'',location.pathname+location.search)
  titleScreen.showModal()
})
titleScreen.addEventListener('cancel',event=>event.preventDefault())
titleScreen.style.setProperty('--title-ocean','url('+ocean().toDataURL()+')')
titleScreen.style.setProperty('--title-cloud','url('+cloud().toDataURL()+')')
titleScreen.querySelector<HTMLImageElement>('.title-keeper')!.addEventListener('error',event=>{
  (event.currentTarget as HTMLImageElement).hidden=true
})
let onConfirm: (()=>void) | undefined

function latestRetained(kind:VaultKind) {
  const points=storage[kind].points
  for (let index=attempts.length-1;index>=0;index--) {
    const point=points.find(entry=>entry.id===attempts[index].id&&entry.digest===attempts[index].digest)
    if(point) return point
  }
  return undefined
}

function rememberCapacity(kind:CapacityEvent['kind'],id:string) {
  capacityHistory.push({kind,id,copy:storage.copy.used,smart:storage.smart.used})
}

function previewJourney(){
  const environment=journey.querySelector<HTMLInputElement>('input[name="journey-map"]:checked')!.value as MapId
  const kind=journey.querySelector<HTMLInputElement>('input[name="journey-strategy"]:checked')!.value as Strategy
  const workload=get<HTMLSelectElement>('journey-island')
  const capacity=get<HTMLSelectElement>('journey-capacity')
  get('journey-options-title').textContent=workload.selectedOptions[0].text+' · '+capacity.selectedOptions[0].text+'   (Edit)'
  get('journey-current').textContent=mapNames[environment]+'  ·  '+strategyNames[kind]
}
journey.addEventListener('change',previewJourney)
function openJourney(mode?:TitleMode) {
  if (busy) return
  if(demo.active){
    clearTimeout(demo.timer)
    demo.paused=true
    paintDemo()
  }
  journey.classList.toggle('from-title',Boolean(mode))
  get('journey-title').textContent=mode==='demo'?'Classroom Demo':mode==='sandbox'?'Sandbox Setup':
    mode==='adventure'?'Adventure Setup':'New island'
  get('begin-adventure').hidden=Boolean(mode&&mode!=='adventure')
  get('begin-sandbox').hidden=Boolean(mode&&mode!=='sandbox')
  get('run-demo').hidden=Boolean(mode&&mode!=='demo')
  get('journey-strategies').hidden=mode==='demo'
  get('journey-continue').hidden=Boolean(mode)
  get('journey-continue').textContent=demo.active?'Back to demo':'Keep playing'
  get<HTMLDetailsElement>('journey-extra').open=false
  get('journey-back').hidden=!mode
  journey.querySelector<HTMLElement>('.journey-note')!.textContent=mode==='sandbox'?
    'Build at your own pace. Save, call storms and experiment with recovery in any order.':
    mode==='adventure'?'Grow the village across three saves. Weather the storm and restore every plot for a perfect rescue.':
    mode==='demo'?'The guided demo attempts three saves, then pauses for your recovery decision.':
    'Pick your island and backup style. Start a mission or build freely in Sandbox.'

  get<HTMLSelectElement>('journey-island').value=scenario
  get<HTMLSelectElement>('journey-capacity').value=String(storage.copy.capacity)
  journey.querySelector<HTMLInputElement>('input[name="journey-strategy"][value="'+(mode==='demo'?'comparison':storage.strategy)+'"]')!.checked=true
  journey.querySelector<HTMLInputElement>('input[name="journey-map"][value="'+map+'"]')!.checked=true
  previewJourney()
  paintMapPreviews()
  journey.showModal()
}
get('adventure-menu').addEventListener('click',()=>openJourney())
titleScreen.querySelectorAll<HTMLButtonElement>('[data-title-mode]').forEach(button=>{
  button.addEventListener('click',()=>openJourney(button.dataset.titleMode as TitleMode))
})
get('journey-back').addEventListener('click',()=>journey.close())
function paintMapPreviews() {
  for (const image of journey.querySelectorAll<HTMLImageElement>('img[data-map-preview]')) {
    if (image.hasAttribute('src')) continue
    const preview=island.mapThumbnail(image.dataset.mapPreview as MapId)
    if (preview) image.src=preview
  }
}
game.events.on('map-previews-ready',()=>{
  const preview=island.mapThumbnail(defaultMap,undefined,false,true)
  if (preview) get<HTMLImageElement>('title-island').src=preview
  get<HTMLButtonElement>('story-begin').disabled=false
  if (journey.open) paintMapPreviews()
  if (xray) updateXray()
})
get('journey-continue').addEventListener('click',()=>journey.close())

function startJourney(mode:Experience, guided=false) {
  const next=get<HTMLSelectElement>('journey-island').value as Scenario
  const capacity=Number(get<HTMLSelectElement>('journey-capacity').value)
  const strategy=guided?'comparison':journey.querySelector<HTMLInputElement>('input[name="journey-strategy"]:checked')!.value as Strategy
  const environment=journey.querySelector<HTMLInputElement>('input[name="journey-map"]:checked')!.value as MapId

  requestReset(next,capacity,strategy,mode,guided?()=>{
    demo.active=true
    demo.index=0
    demo.paused=true
    get('demo-tray').hidden=false
    paintDemo()
  }:undefined,environment)
}
get('begin-adventure').addEventListener('click',()=>startJourney('adventure'))
get('begin-sandbox').addEventListener('click',()=>startJourney('sandbox'))
get('run-demo').addEventListener('click',()=>startJourney('adventure',true))

const demoSteps=['Save memory A','Apply the first island edit','Save memory B','Apply the second island edit','Attempt memory C']
function paintDemo(message?:string) {
  get('demo-progress').textContent=demo.active?'Classroom · '+Math.min(demo.index+1,demoSteps.length)+' / '+demoSteps.length:'Classroom'
  get('demo-state').textContent=message??(demo.active?(demoSteps[demo.index]??'Finishing save…'):'Demo stopped.')
  get('demo-pause').textContent=demo.paused?'Play demo':'Pause demo'
  get<HTMLButtonElement>('demo-pause').disabled=!demo.active
  get<HTMLButtonElement>('demo-step').disabled=!demo.active||!demo.paused||demo.running
  setBusy(busy)
}
function stopDemo(message?:string) {
  if (!demo.active) return
  clearTimeout(demo.timer)
  demo.active=false
  demo.paused=true
  demo.generation++
  guardian.skip()
  paintDemo(message)
}
function scheduleDemo() {
  clearTimeout(demo.timer)
  if (!demo.active||demo.paused||demo.running) return
  const speed=Number(get<HTMLSelectElement>('demo-speed').value)
  demo.timer=window.setTimeout(()=>void stepDemo(),2800/speed)
}
async function stepDemo() {
  if (!demo.active||demo.running||busy||document.hidden) return
  demo.running=true
  const generation=demo.generation
  paintDemo()
  let success=true
  if (demo.index%2===0) success=await save(true)
  else guideRound(true)
  demo.running=false
  if (!demo.active||generation!==demo.generation) return
  if (!success) {stopDemo('Demo stopped because the save could not be verified.');return}
  demo.index++
  if (demo.index===demoSteps.length) {
    stopDemo('Demo paused at the festival. Choose what to keep, then call the storm.')
    return
  }
  paintDemo()
  scheduleDemo()
}
get('demo-pause').addEventListener('click',()=>{
  if (!demo.active) return
  demo.paused=!demo.paused
  if(demo.paused) guardian.skip()
  paintDemo()
  scheduleDemo()
})
get('demo-step').addEventListener('click',()=>{if(demo.paused)void stepDemo()})
get('demo-stop').addEventListener('click',()=>{stopDemo();get('demo-tray').hidden=true})
get('demo-speed').addEventListener('change',scheduleDemo)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {guardian.skip();stopDemo('Demo stopped when the tab was hidden.')}
})

get('collapse-observatory').addEventListener('click',()=>{
  const body=get('observatory-body')
  body.hidden=!body.hidden
  const button=get('collapse-observatory')
  button.setAttribute('aria-expanded',String(!body.hidden))
  button.setAttribute('aria-label',body.hidden?'Expand Observatory':'Collapse Observatory')
  button.textContent=body.hidden?'+':'−'
})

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
  if (!storage.active(kind)||!storage[kind].points.some(point=>point.id===id)) return
  const p=landmarks[kind]
  const anchor=island.worldScreenPosition(p.x,p.y-12)
  const freed=storage[kind].delete(id)
  reclaimed[kind]=freed
  rememberCapacity('delete',id)
  queueSessionWrite()
  updateObjective()
  updateXray()
  notify('Memory '+id+' deleted from '+vaultNames[kind]+'. Reclaimed '+freed+' '+(freed===1?'block.':'blocks.'))
  guardian.cue('delete-'+kind+'-'+id,freed+' blocks were freed. Any blocks still referenced by another memory stay.')
  if (anchor&&freed) {
    scatterFreed(kind,freed,anchor)
    playCue('delete')
  }
  get('history').focus({preventScroll:true})
}

async function retryMemory(kind: VaultKind, id: string) {
  const index=attempts.findIndex(entry=>entry.id===id)
  const attempt=attempts[index]
  if (busy||demo.active||!storage.active(kind)||!attempt||attempt[kind].accepted) return
  setBusy(true)
  try {
    const next=await storage.retry(attempt,kind,encodeWorld(world))
    attempts[index]=next
    rememberCapacity('retry',id)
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
  if (busy||demo.active||!storage.active(kind)||!point) return
  setBusy(true)
  try {
    const restored=decodeWorld(await storage[kind].restore(id))
    toggleXray(false)
    chooseTool('select')
    world=restored
    changedWorld()
    workingHashes=point.hashes
    workingDigest=point.digest
    workingCurrent=true
    const baseline=damaged?preStorm:undefined
    const lostPlots=baseline?point.hashes.filter((hash,index)=>hash!==baseline[index]).length:undefined
    damaged=false
    scars=[]
    recovery={id,vault:kind,digest:point.digest,lostPlots}
    queueSessionWrite()
    get('effects').replaceChildren()
    island.showRecovery(kind)
    playCue('recover')
    notify('Memory '+id+' restored from '+vaultNames[kind]+' · SHA-256 verified.')
    guardian.cue('restore-'+kind+'-'+id,'Memory '+id+' was verified and restored.'
      +(lostPlots===undefined?'':' '+lostPlots+' plots differ from the island before the storm.'))
    get('xray').focus()
  } catch (error) {
    stopDemo('Demo stopped because recovery failed.')
    notify('Recovery failed. '+(error instanceof Error ? error.message : 'Could not read the memory.'))
  } finally {
    setBusy(false)
  }
}

get('storm').addEventListener('click',async()=>{
  if (busy||demo.active||(experience==='adventure'&&!freeBuild&&stormCalled)||damaged) return
  setBusy(true)
  try { preStorm=(await prepareWorld(encodeWorld(world))).hashes }
  catch { notify('The island could not be verified before the storm.');return }
  finally { setBusy(false) }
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
  guardian.cue('storm','The storm changed '+plots.length+' plots. You can recover whichever memories your vault still holds.')
  get('find-recovery').focus()
})

// Previews use the same digest-checked read as restoration, without publishing a world.
function paintRestoreOptions(show:boolean) {
  const options=get('restore-options')
  const key=show?storage.activeKinds.map(kind=>kind+':'+latestRetained(kind)?.digest+':'+latestRetained(kind)?.id).join('|'):''
  if(key===options.dataset.key) return
  options.dataset.key=key
  options.hidden=!show
  options.replaceChildren()
  if(!show) return
  for(const kind of storage.activeKinds) {
    const point=latestRetained(kind)
    const card=document.createElement('section')
    card.className=kind
    options.append(card)
    card.textContent=vaultNames[kind]+(point?' · Checking…':' · No memories')
    if(!point) continue
    const version=point.id
    const baseline=preStorm
    void storage[kind].restore(version).then(bytes=>{
      if(!card.isConnected) return
      const image=new Image()
      image.src=island.mapThumbnail(map,decodeWorld(bytes),true)??''
      image.alt='Verified preview of memory '+version
      const lost=baseline?point.hashes.filter((hash,i)=>hash!==baseline[i]).length:undefined
      card.textContent=vaultNames[kind]+' · '+version
      card.append(image,lost===undefined?'Verified preview':lost+' plots differ')
      const restore=document.createElement('button')
      restore.textContent='Restore '+version
      restore.setAttribute('aria-label','Recover latest '+vaultNames[kind]+' memory '+version)
      restore.onclick=()=>void restoreMemory(kind,version)
      card.append(restore)
    }).catch(()=>{card.textContent=vaultNames[kind]+' · Preview failed'})
  }
}

get('find-recovery').addEventListener('click',()=>{
  // The storm notice has served its purpose. Leave the preview actions clear.
  get('toast').hidden=true
  const kind=storage.active('smart')&&storage.smart.points.length?'smart':storage.activeKinds[0]
  const point=latestRetained(kind)
  if (point) selectedVersion=point.id
  collapseDrawer(false)
  get<HTMLSelectElement>('xray-vault').value=kind
  toggleXray(true)
  get('drawer').scrollTop=0
  get('history').focus({preventScroll:true})
})

get('pause').addEventListener('click',openSettings)
function openSettings() {
  guardian.skip()
  if(demo.active) {
    clearTimeout(demo.timer)
    demo.paused=true
    paintDemo()
  }
  get('paused-scenario').textContent=scenarioNames[scenario]+' · Paused'
  menu.classList.toggle('title-settings',titleScreen.open)
  get('resume').textContent=titleScreen.open?'Back to main menu':'Resume'
  get<HTMLSelectElement>('scenario-choice').value=scenario
  get<HTMLSelectElement>('capacity-choice').value=String(storage.copy.capacity)
  menu.showModal()
}
get('resume').addEventListener('click',()=>menu.close())

get('report-close').addEventListener('click',()=>report.close())
function openReport() {
  if (menu.open) menu.close()
  get('report-scenario').textContent=scenarioNames[scenario]
  get('report-data').innerHTML=resultsMarkup(storage,attempts,recovery)
  get('next-island').textContent='Try '+scenarioNames[scenario==='peaceful'?'chaos':'peaceful']
  report.showModal()
}

get('open-comparison').addEventListener('click',()=>{
  openReport()
  const last=attempts.at(-1)
  const summary=storage.activeKinds.map(kind=>{
    const vault=storage[kind], receipt=last?.[kind]
    const limit=Number.isFinite(vault.capacity)?vault.capacity:'∞'
    const fillMax=Number.isFinite(vault.capacity)?vault.capacity:Math.max(vault.used,1)
    const outcome=receipt?receipt.accepted?receipt.needed+' stored · '+receipt.reused+' reused':
      'Rejected · '+receipt.needed+' needed, '+receipt.freeBefore+' free':'No save attempts yet'
    return `<section class="${kind} ${receipt&&!receipt.accepted?'rejected':''}">
      ${picture(vaultArt(kind==='smart').toDataURL())}<div><h3>${strategyNames[kind]}</h3>
      <p>${vaultNames[kind]} · <strong>${vault.used} / ${limit} blocks</strong> · ${limit==='∞'?'unlimited':vault.free+' free'}</p>
      <progress aria-label="${vaultNames[kind]} storage used" value="${vault.used}" max="${fillMax}"></progress>
      <p>${outcome}</p><p>Latest recovery · ${latestRetained(kind)?.id??'none'}</p>
      <div class="recovery-memories">${attempts.map(entry=>{
        const status=recoveryStatus(storage,kind,entry)
        return '<span class="'+(status==='Ready to restore'?'ready':'missing')+'"><b>'+entry.id+'</b> '+status+'</span>'
      }).join('')||'No retained memories'}</div></div></section>`
  }).join('')
  const retainedBy=last?storage.activeKinds.filter(kind=>retained(storage[kind].points,last)):[]
  const takeaway=!last?'Save a memory to compare recovery points.':
    (retainedBy.length?retainedBy.map(kind=>vaultNames[kind]).join(' and ')+' can restore ' :'No active vault holds ')+'Memory '+last.id+'.'
  const history=capacityHistory.slice(-10).map(event=>`<li>${event.kind} ${event.id} · Copy ${event.copy} · Smart ${event.smart}</li>`).join('')
  get('report-data').insertAdjacentHTML('afterbegin',`<h3>${last?'Save '+last.id+' · identical island data':'Vault comparison'}</h3>
    <p class="takeaway">${takeaway}</p><div class="comparison-board">${summary}</div><details class="report-section"><summary>Capacity history</summary>
    <ol>${history||'<li>No storage events yet.</li>'}</ol></details>`)
  if (scenario==='chaos'&&guardianSettings.enabled) {
    const current=storage
    const matched=matchedHistory(current.copy.points,current.smart.points)
    if(matched.ids.length) report.addEventListener('close',()=>{
      if(storage===current) guardian.cue('chaos-comparison','For memories '+matched.ids.join(', ')
        +', Copy used '+matched.copy+' blocks and Smart used '+matched.smart+'.')
    },{once:true})
  }
})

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

function requestReset(next: Scenario, capacity: number, strategy=storage.strategy, mode=experience, after?:()=>void, environment=map) {
  if (menu.open) menu.close()
  if (report.open) report.close()
  const playMode=after?'Classroom Demo':mode==='adventure'?'Adventure':'Sandbox'
  const choices=mapNames[environment]+' · '+strategyNames[strategy]+' · '+scenarioNames[next]+' · '+(Number.isFinite(capacity)?capacity+' blocks':'Unlimited')
  confirmAction('Start '+playMode+'?', choices+'. Starting over replaces this island and clears both vaults.',
    'Start island', ()=>{
      if (journey.open) journey.close()
      if (titleScreen.open) enterIsland()
      resetScenario(next,capacity,strategy,mode,environment)
      after?.()
    })
}

get('reset').addEventListener('click',()=>requestReset(get<HTMLSelectElement>('scenario-choice').value as Scenario,
  Number(get<HTMLSelectElement>('capacity-choice').value)))
get('replay').addEventListener('click',()=>requestReset(scenario,storage.copy.capacity))
get('next-island').addEventListener('click',()=>requestReset(scenario==='peaceful'?'chaos':'peaceful',storage.copy.capacity))

function resetScenario(next: Scenario, capacity: number, strategy:Strategy, mode:Experience, environment:MapId) {
  stopDemo()
  get('demo-tray').hidden=true
  guardian.reset()
  scenario=next
  map=environment
  experience=mode
  if (mode==='sandbox') configureGuardian({...guardianSettings,enabled:false})
  capacityHistory=[]
  preStorm=undefined
  document.title='SAVEPOINT · '+mapNames[map]
  storage=new IslandStorage(capacity,strategy)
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
  island.setMap(map)
  island.resetWeather()
  island.resetKeeper()
  visualDay=0
  get('effects').replaceChildren()
  chooseTool('select')
  changedWorld()
  updateObjective()
  if (protectedSession&&!restoreNormalIsland) {
    protectedSession=false
    get('local-warning').hidden=true
  }
  queueSessionWrite()
  notify(scenarioNames[scenario]+' is ready.')
  get('save').focus()
}

function scatterFreed(kind: VaultKind, count: number, origin: {x:number;y:number}) {
  if (reduced()) return
  const batches=count
  for (let i=0;i<batches;i++) {
    const crystal=document.createElement('i')
    crystal.className='crystal '+kind
    crystal.style.left=(origin.x-14+(i%8)*4)+'px'
    crystal.style.top=origin.y+'px'
    crystal.classList.add('memory-bit')

    get('effects').append(crystal)
    const fade=crystal.animate([{transform:'rotate(45deg)',opacity:1},
      {transform:'translateY(20px) rotate(75deg) scale(.2)',opacity:0}],{duration:400,delay:i*13,fill:'backwards'})
    void fade.finished.then(()=>crystal.remove())
  }
}

const audio=new IslandAudio()
game.events.on('footstep',(item:Item)=>audio.play(item===Item.Bridge||item===Item.Dock?'plank':'step'))
const soundChoice=get<HTMLInputElement>('sound-choice')
soundChoice.addEventListener('change',()=>{
  queueSessionWrite()
  audio.setEnabled(soundChoice.checked)
  if (soundChoice.checked) void audio.unlock()
})
window.addEventListener('pointerdown',()=>{if (soundChoice.checked&&!storyDirector) void audio.unlock()})
window.addEventListener('keydown',()=>{if (soundChoice.checked&&!storyDirector) void audio.unlock()})
const playCue=(cue: Parameters<IslandAudio['play']>[0])=>audio.play(cue)

function configureGuardian(settings:GuardianSettings) {
  guardianSettings=settings
  guardian.configure(settings)
  get<HTMLInputElement>('guardian-enabled').checked=settings.enabled
  get<HTMLInputElement>('guardian-subtitles').checked=settings.subtitles
  get<HTMLInputElement>('guardian-voice').checked=settings.voice
}
for (const control of ['enabled','subtitles','voice'] as const) {
  get<HTMLInputElement>('guardian-'+control).addEventListener('change',event=>{
    const checked=(event.target as HTMLInputElement).checked
    if (control==='voice'&&checked) guardian.unlockVoice()
    configureGuardian({...guardianSettings,[control]:checked})
    queueSessionWrite()
  })
}
window.addEventListener('pointerdown',()=>guardian.unlockVoice())
window.addEventListener('keydown',()=>guardian.unlockVoice())
get('guardian-skip').addEventListener('click',()=>guardian.skip())
get('guardian-repeat').addEventListener('click',()=>guardian.repeat())
get('guardian-last').addEventListener('click',()=>{menu.close();guardian.repeat()})

chooseTool('select')
const sessionStore=new SessionStore()
let protectedSession=false
let writing=false
let pending=false

function captureSession(): Session {
  return {
    world:encodeWorld(world),scenario,strategy:storage.strategy,experience,capacityHistory:[...capacityHistory],capacity:storage.copy.capacity,vaults:storage.archive(),
    attempts:[...attempts],settings:{sound:soundChoice.checked,motion:reduceMotion.checked,guardian:guardianSettings,map},
    progress:{round:appliedRound,storm:stormCalled,damaged,scars:[...scars],freeBuild,recovery,preStorm},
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
  if (protectedSession||restoreNormalIsland) return
  pending=true
  localState('writing','Saving to this browser…')
  if (!writing) void flushSession()
}

async function flushSession() {
  writing=true
  try {
    while (pending&&!restoreNormalIsland) {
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
      map=saved.settings.map??'classic'
      island.setMap(map)
      experience=saved.experience
      configureGuardian(saved.settings.guardian??{...defaultGuardian})
      preStorm=saved.progress.preStorm
      capacityHistory=saved.capacityHistory??[]
      document.title='SAVEPOINT · '+mapNames[map]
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
      get('title-continue').hidden=false
    } else localState('ready','Local saving is ready.')
  } catch {
    protectedSession=true
    localError('The local session could not be loaded. Play temporarily or reset the scenario to start a new save.')
  } finally {
    get<HTMLButtonElement>('xray').disabled=false
    setBusy(false)
  }
}

const storyIntro=get<HTMLDialogElement>('story-intro')
const storyReview=get<HTMLDialogElement>('story-review')
const storyPanel=get('story-panel')
const storyCaption=get('story-caption')

get('title-story').addEventListener('click',()=>{
  get<HTMLButtonElement>('story-begin').disabled=!island.artReady
  storyIntro.showModal()
})
get('story-intro-back').addEventListener('click',()=>storyIntro.close())
get('story-review-open').addEventListener('click',()=>storyReview.showModal())
get('story-review-back').addEventListener('click',()=>storyReview.close())
const draftPlayers=[...storyReview.querySelectorAll('audio')]
for (const player of draftPlayers) player.addEventListener('play',()=>{
  draftPlayers.filter(entry=>entry!==player).forEach(entry=>entry.pause())
})
storyReview.addEventListener('close',()=>draftPlayers.forEach(player=>player.pause()))

function preserveIslandBeforeStory() {
  const saved=captureSession()
  const normalStorage=storage
  const previousReclaimed=reclaimed
  const previousTool=tool
  restoreNormalIsland=()=>{
    storage=normalStorage
    world=decodeWorld(saved.world)
    attempts.splice(0,attempts.length,...saved.attempts)
    map=saved.settings.map??'classic'
    scenario=saved.scenario
    experience=saved.experience??'adventure'
    capacityHistory=saved.capacityHistory??[]
    reclaimed=previousReclaimed
    const progress=saved.progress
    preStorm=progress.preStorm
    appliedRound=progress.round
    stormCalled=progress.storm
    damaged=progress.damaged
    scars=[...progress.scars]
    recovery=progress.recovery
    freeBuild=progress.freeBuild
    island.setMap(map)
    island.restoreScars(scars)
    chooseTool(previousTool)
    configureGuardian(saved.settings.guardian??{...defaultGuardian})
    audio.setEnabled(soundChoice.checked)
    changedWorld()
    updateObjective()
  }
  guardian.configure({...guardianSettings,enabled:false})
  guardian.skip()
  audio.setEnabled(false)
}

function clearCinematic() {
  storyDirector?.stop()
  storyDirector=undefined
  island.setOverlay(null)
  island.clearStoryDirection()
  island.resetWeather()
  get('effects').replaceChildren()
  get('app').classList.remove('cinematic')
  storyPanel.hidden=true
  get('story-explore-exit').hidden=true
}

function leaveStory() {
  if(busy) return
  clearCinematic()
  restoreNormalIsland?.()
  restoreNormalIsland=undefined
  if(pending&&!writing) void flushSession()
  toggleXray(false)
  history.replaceState(null,'',location.pathname+location.search)
  if(!titleScreen.open) titleScreen.showModal()
}

const measureStory=new ResizeObserver(()=>{
  if(storyPanel.hidden) return
  const bottom=(element:Element)=>element.getBoundingClientRect().bottom
  island.storyFrame={
    top:Math.max(bottom(storyPanel.querySelector('header')!),bottom(get('story-evidence')))+6,
    bottom:innerHeight-get('story-controls').getBoundingClientRect().top+6,
  }
})
for(const el of storyPanel.querySelectorAll('header,#story-evidence,#story-controls')) measureStory.observe(el)

function playStory() {
  if (busy||!island.artReady) return
  if (!restoreNormalIsland) preserveIslandBeforeStory()
  clearCinematic()
  storyIntro.close()
  if(titleScreen.open) enterIsland()
  toggleXray(false)
  island.setMap(storyMap)
  island.resetKeeper()
  get('app').classList.add('cinematic')
  storyPanel.hidden=false
  storyPanel.dataset.paused='false'
  storyPanel.querySelector('details')!.open=false
  get('story-evidence').hidden=true
  get('story-finale').hidden=true
  get('story-pause').title=get('story-pause').textContent='Pause'
  storyCaption.textContent=''
  get('story-chapter').textContent=''
  let accent:{at:number;cue:string}|undefined
  const director=new StoryDirector({
    scene(index,scene,session) {
      storyPanel.dataset.scene=scene.id
      const season=storySeason(index)
      storyPanel.dataset.season=season
      get('story-chapter').textContent=(index+1)+' / 13 · '+scene.title+' · '+(season==='winter'?'Winter':'Spring')
      get('effects').replaceChildren()
      storyCaption.replaceChildren()
      let offset=0
      for(const phrase of scene.subtitle.match(/[^.!?]+[.!?]+\s*/g)??[scene.subtitle]){
        const span=document.createElement('span')
        offset+=phrase.length
        span.dataset.end=String(offset/scene.subtitle.length)
        span.textContent=phrase
        storyCaption.append(span)
      }
      storyCaption.hidden=!get<HTMLInputElement>('story-subtitles').checked
      showStoryScene(island,index,session,get('story-evidence'))
      if(reduced()) island.finishStoryWalk()
      const opening:Record<number,string>={2:'shrine-awakens',3:'save-success',5:'memory-transfer',
        7:'vault-full',8:'storm-wind',10:'time-rewind'}
      if(opening[index]) director.audio.cue(opening[index])
      accent=index===7?{at:.66,cue:'save-success'}:index===8?{at:.22,cue:'thunder'}:
        index===10?{at:.14,cue:'restore-success'}:undefined
    },
    beat(index,t,session) {
      storyBeat(island,index,t,session)
      if(accent&&t>=accent.at){
        director.audio.cue(accent.cue)
        accent=undefined
      }
      let current=true
      for(const line of storyCaption.querySelectorAll('span')) {
        const speaking=current&&t<=Number(line.dataset.end)
        line.classList.toggle('current',speaking)
        if(speaking) current=false
      }
    },
    moving:()=>island.storyWalking,
    skipMotion:()=>island.finishStoryWalk(),
    pause(value) {
      storyPanel.dataset.paused=String(value)
      get('story-pause').title=value?'Resume':'Pause'
      island.pauseScene(value)
      for (const animation of get('effects').getAnimations({subtree:true})) {
        if(value) animation.pause()
        else animation.play()
      }
    },
    phase(value,message) {
      if(value==='captions'||value==='hold'){
        const scene=storyPanel.dataset.scene
        if(scene?.startsWith('05-')||scene?.startsWith('07-')){
          island.stageVillage(director.session.changedCells,scene.startsWith('07-'),1)
        }
      }
      storyPanel.dataset.phase=value
      get('story-status').textContent=message??(value==='complete'?'The village remembers.':'')
      if(value==='captions') storyCaption.hidden=false
      if(value==='voice') {
        const latest=director.session.attempts.at(-1)
        if(latest&&['04-first-memory','06-two-vaults','08-no-room'].includes(storyPanel.dataset.scene??'')) {
          sendCrystals(latest,undefined,director.session.storage)
        }
      }
      const finished=value==='complete'||value==='error'
      get('story-finale').hidden=value!=='complete'
      for (const id of ['story-pause','story-next']) get<HTMLButtonElement>(id).disabled=finished
      for (const id of ['story-repeat','story-skip']) {
        get<HTMLButtonElement>(id).disabled=!(value==='voice'||value==='captions'||value==='hold')
      }
      get('story-skip').textContent=value==='captions'?'Continue in captions':'Skip dialogue'
      get('story-skip').title=get('story-skip').textContent!
      if(value==='complete') {
        island.frameStory({x:212,y:112},424,210)
        director.audio.cue('lesson-complete')
      }
    },
  })
  storyDirector=director
  configureStorySound()
  director.start()
  get('story-pause').focus()
}

function exploreStory(chaos=false) {
  const session=storyDirector?.session
  if (!session?.verifiedDigest) return
  clearCinematic()
  if (chaos) resetScenario('chaos',160,'comparison','adventure',storyMap)
  else {
    storage=session.storage
    world=session.world
    attempts.splice(0,attempts.length,...session.attempts)
    scenario='peaceful'
    map=storyMap
    experience='sandbox'
    capacityHistory=[]
    appliedRound=2
    damaged=false
    stormCalled=true
    scars=[]
    freeBuild=true
    preStorm=session.preStorm?.hashes
    reclaimed={}
    recovery={id:'C',vault:'smart',digest:session.verifiedDigest,lostPlots:0}
    chooseTool('select')
    changedWorld()
    updateObjective()
  }
  get('story-explore-exit').hidden=false
}

function configureStorySound() {
  if(!storyDirector) return
  storyDirector.audio.muted=get<HTMLInputElement>('story-mute').checked
  for(const input of storyPanel.querySelectorAll<HTMLInputElement>('[data-story-volume]')) {
    const channel=input.dataset.storyVolume as keyof typeof storyDirector.audio.volumes
    storyDirector.audio.volumes[channel]=Number(input.value)
  }
  storyCaption.hidden=!get<HTMLInputElement>('story-subtitles').checked&&storyPanel.dataset.phase!=='captions'
}

for(const id of ['story-begin','story-restart','story-replay']) get(id).addEventListener('click',playStory)
for(const id of ['story-exit','story-explore-exit']) get(id).addEventListener('click',leaveStory)
get('story-pause').addEventListener('click',()=>{get('story-pause').textContent=storyDirector?.togglePause()?'Resume':'Pause'})
get('story-next').addEventListener('click',()=>storyDirector?.skip())
get('story-repeat').addEventListener('click',()=>storyDirector?.repeat())
get('story-skip').addEventListener('click',()=>storyDirector?.skipDialogue())
get('story-explore').addEventListener('click',()=>exploreStory())
get('story-chaos').addEventListener('click',()=>exploreStory(true))
get('story-mute').addEventListener('input',configureStorySound)
get('story-subtitles').addEventListener('input',configureStorySound)
storyPanel.querySelectorAll('[data-story-volume]').forEach(input=>input.addEventListener('input',configureStorySound))
if (location.hash!=='#play') titleScreen.showModal()
void resumeSession()

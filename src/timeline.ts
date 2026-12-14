import { sprite } from './art'
import { canvas } from './pixel'
import { center, propPose, terrain, WORLD_W, WORLD_H } from './terrain'
import { decodeWorld, Ground, Item, type Tile } from './world'
import type { Attempt, IslandStorage, VaultKind } from './storage'

let base: HTMLCanvasElement | undefined
function thumbnail(tiles: readonly Tile[]) {
  const ctx=canvas(112,64)
  ctx.fillStyle='#246777'
  ctx.fillRect(0,0,112,64)
  ctx.imageSmoothingEnabled=false
  ctx.translate(3,3)
  ctx.scale(.25,.25)
  ctx.drawImage(base??=terrain(),0,0,WORLD_W,WORLD_H)
  for (const tile of tiles) {
    if (tile.ground!==Ground.Autumn&&tile.ground!==Ground.Spring) continue
    const [x,y]=center(tile.id)
    ctx.fillStyle=tile.ground===Ground.Autumn?'#d0a34580':'#a0d27380'
    ctx.fillRect(x-13,y-4,26,9)
  }
  const visible=tiles.filter(tile=>tile.item!==Item.Empty).map(tile=>({tile,pose:propPose(tile)}))
  visible.sort((a,b)=>a.pose.y-b.pose.y)
  for (const {tile,pose} of visible) {
    const art=sprite(tile.item,tile.variant)
    const w=art.width*pose.scale,h=art.height*pose.scale
    ctx.drawImage(art,pose.x-w*.5,pose.y-h*.9,w,h)
  }
  return ctx.canvas.toDataURL()
}

const kinds=['copy','smart'] as const

export class SnapshotTimeline {
  private signature=''
  private archive?: IslandStorage
  private selected=''
  private readonly cards=new Map<string,HTMLButtonElement>()
  private readonly previews=new Map<string,Promise<string>>()

  constructor(private readonly strip: HTMLElement, select: (id:string)=>void) {
    strip.addEventListener('click',event=>{
      const button=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-snapshot]')
      if (button?.dataset.snapshot) select(button.dataset.snapshot)
    })
  }

  paint(attempts: readonly Attempt[], storage: IslandStorage, selected: string) {
    const retained=kinds.map(kind=>new Set(storage[kind].points.map(point=>point.id)))
    const signature=attempts.map(attempt=>kinds.map((kind,index)=>retained[index].has(attempt.id)?'retained':
      attempt[kind].accepted?'deleted':'rejected').join('/')).join(',')
    if (this.archive!==storage||this.signature!==signature) {
      if (this.archive!==storage) this.previews.clear()
      this.archive=storage
      this.signature=signature
      this.cards.clear()
      this.strip.replaceChildren()
      if (!attempts.length) {
        const empty=document.createElement('p')
        empty.textContent='Saved memories appear here.'
        this.strip.append(empty)
      }
      for (const attempt of attempts) {
        const {id}=attempt
        const button=document.createElement('button')
        button.type='button'
        button.dataset.snapshot=id
        const title=document.createElement('b')
        title.textContent='Memory '+id
        button.append(title)
        const preview=document.createElement('div')
        preview.className='snapshot-preview'
        preview.textContent='◇'
        button.append(preview)
        const label=document.createElement('span')
        label.className='snapshot-status'
        label.textContent=storage.activeKinds.map(kind=>(kind==='copy'?'Copy':'Smart')+' '
          +(storage[kind].points.some(point=>point.id===id)?'retained':attempt[kind].accepted?'deleted':'rejected')).join(' · ')
        button.append(label)
        this.cards.set(id,button)
        this.strip.append(button)
      }
    }
    for (const [id,button] of this.cards) button.setAttribute('aria-pressed',String(id===selected))
    if (this.selected!==selected) {
      this.selected=selected
      const card=this.cards.get(selected)?.getBoundingClientRect()
      const strip=this.strip.getBoundingClientRect()
      if (card&&card.right>strip.right) this.strip.scrollLeft+=card.right-strip.right
      else if (card&&card.left<strip.left) this.strip.scrollLeft+=card.left-strip.left
    }
    const candidates=new Set([...attempts.slice(-6).map(entry=>entry.id),selected])
    for (const id of candidates) {
      const kind: VaultKind | undefined=retained[1].has(id)?'smart':retained[0].has(id)?'copy':undefined
      const preview=this.cards.get(id)?.querySelector<HTMLElement>('.snapshot-preview')
      if (!kind||!preview||preview.dataset.loading) continue
      preview.dataset.loading='true'
      const point=storage[kind].points.find(entry=>entry.id===id)!
      let image=this.previews.get(point.digest)
      if (!image) {
        image=storage[kind].restore(id).then(bytes=>thumbnail(decodeWorld(bytes)))
        this.previews.set(point.digest,image)
        if (this.previews.size>12) this.previews.delete(this.previews.keys().next().value!)
      }
      void image.then(url=>{
        if (!preview.isConnected) return
        const img=document.createElement('img')
        img.alt=''
        img.width=112
        img.height=64
        img.src=url
        preview.replaceChildren(img)
      },()=>{
        if (this.previews.get(point.digest)===image) this.previews.delete(point.digest)
        preview.textContent='Preview unavailable'
      })
    }
  }
}

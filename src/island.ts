import Phaser from 'phaser'
import { keeperSheet } from './keeper-art'
import { sprite } from './art'
import { canvas, oval, random } from './pixel'
import { CELL_H, CELL_W, cellAt, cellOrigin, center, cloud, GRID_LEFT, GRID_TOP, ocean, propPose, terrain, WORLD_H, WORLD_W } from './terrain'
import { editTile, Ground, Item, peacefulIsland, SIDE, TILE_COUNT, type Tile, type Tool } from './world'
import { IslandWeather, seasonalArt } from './weather'
import { keeperStart,walkStep } from './keeper'
import { storyPath, type StoryPoint } from './story-path'
import { landmarks,vaultArt,shrineArt,visualFill,vaultBanner } from './landmarks'
import type { CellState } from './xray-model'
import { blossom, blossomSprite, defaultMap, type MapId } from './map-definitions'

export type { CellState } from './xray-model'
export type Overlay = { states: readonly CellState[]; selected: number | null; changedOnly?: boolean }

const colors = {
  new: [0xffae23,0xffdc81,.49], reused: [0x39c8e8,0xa3edff,.33],
  unavailable: [0xe87091,0xffbacd,.43], pending: [0x24485f,0x92bdbe,.24],
  shared: [0x39c8e8,0xa3edff,.37], single: [0x7ac99e,0xc6ffda,.29],
} as const

export class Island extends Phaser.Scene {
  private sea!: Phaser.GameObjects.TileSprite
  private terrainLayer!: Phaser.GameObjects.Image
  private seasonal!: Phaser.GameObjects.Group
  private dressing!: Phaser.GameObjects.Group
  private shrine!: Phaser.GameObjects.Image
  private swaying: { image: Phaser.GameObjects.Image; x: number }[]=[]
  private autumnLeaves=false
  private map: MapId=defaultMap
  private weather!: IslandWeather
  private savedScars: readonly number[] = []
  private keeper!: Phaser.GameObjects.Sprite
  private keeperPosition={...keeperStart}
  private direction=0
  private storyRoute: StoryPoint[]=[]
  private storyCamera?: {focus:StoryPoint|'actor'; span:number; height:number; face:number}
  storyFrame={top:60,bottom:170}
  private storyCut=false
  private storyMark?: {point:StoryPoint;color:number}
  private effectsTime=0
  private storyStorm=false
  private vaultGfx?: Phaser.GameObjects.Graphics[]
  private vaultDecor: Record<'copy'|'smart',{setAlpha(value:number):unknown}[]>={copy:[],smart:[]}
  private inactiveVault: 'copy'|'smart'|null=null
  private usage=[0,0,160]
  private sky?: Phaser.GameObjects.Graphics
  private clock=0
  private speed=1
  private day=0
  private paused=false
  private held=new Set<string>()
  private mobileXray=false
  private props = new Map<number, Phaser.GameObjects.Image>()
  private ghost!: Phaser.GameObjects.Image
  private fadedProp?: Phaser.GameObjects.Image
  private cells!: Phaser.GameObjects.Graphics
  private hover!: Phaser.GameObjects.Graphics
  private shimmer!: Phaser.GameObjects.Graphics
  private labels: Phaser.GameObjects.Text[] = []
  private laidOut = false
  private tiles: readonly Tile[] = []
  private overlay: Overlay | null = null
  private tool: Tool = 'select'
  private pointerTile = -1
  private place: (id: number) => void
  private motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  private sparks: { x: number; y: number; phase: number }[] = []

  constructor(place: (id: number) => void) {
    super('Island')
    this.place = place
  }

  preload() {
    this.load.spritesheet('tiny-town', import.meta.env.BASE_URL + 'art/tiny-town.png', { frameWidth: 16, frameHeight: 16 })
    const assets=new Set(['save-shrine',...blossom.scenery.map(([name])=>name)])
    for (const item of Object.values(Item)) {
      if (typeof item!=='number') continue
      for (let variant=0;variant<3;variant++) {
        const name=blossomSprite(item,variant)
        if (name) assets.add(name)
      }
    }
    for (const name of assets) this.load.image('harbor-'+name,import.meta.env.BASE_URL+'art/blossom/'+name+'.png')
  }

  create() {
    this.textures.addCanvas('ocean', ocean())
    this.textures.addCanvas('island-classic', terrain('classic'))
    this.textures.addCanvas('island-blossom', terrain('blossom'))
    const shadow = canvas(36,15)
    oval(shadow,'#113e4a20',17,9,17,5)
    oval(shadow,'#113e4a1c',16,7,14,5)
    this.textures.addCanvas('cloud-shadow',shadow.canvas)
    this.sea = this.add.tileSprite(0,0,800,650,'ocean').setScrollFactor(0).setDepth(-20)
    this.terrainLayer = this.add.image(0,0,'island-'+this.map).setOrigin(0).setDepth(-10)
    this.textures.addCanvas('season-autumn',seasonalArt(false))
    this.textures.addCanvas('season-spring',seasonalArt(true))
    this.seasonal=this.add.group()
    this.dressing=this.add.group()
    this.weather=new IslandWeather(this)
    this.weather.storm(-Infinity,this.savedScars)
    this.textures.addCanvas('cloud', cloud())
    this.add.image(-18,226,'cloud').setOrigin(0).setDepth(230).setAlpha(.85)
    this.add.image(385,216,'cloud').setOrigin(0).setFlipX(true).setDepth(230).setAlpha(.8)
    this.add.image(-27,38,'cloud').setOrigin(0).setScale(.75).setDepth(230).setAlpha(.7)
    this.add.image(37,58,'cloud-shadow').setScale(2.8).setAlpha(.5).setDepth(-9)
    this.add.image(392,205,'cloud-shadow').setScale(2.2).setAlpha(.45).setDepth(-9)
    this.shimmer = this.add.graphics().setDepth(220)
    this.ghost = this.add.image(0,0,this.texture(Item.Tree,0)).setDepth(279).setVisible(false)
    this.cells = this.add.graphics().setDepth(280)
    this.hover = this.add.graphics().setDepth(281)
    this.labels = Array.from({ length: TILE_COUNT }, (_, id) => {
      const [left,top]=cellOrigin(id)
      return this.add.text(left+3,top+2,String(id+1).padStart(2,'0'),{
        fontFamily:'monospace',fontStyle:'bold',fontSize:'22px',color:'#fff5db',backgroundColor:'#152b37',
        padding:{left:5,right:5,top:1,bottom:1},
      }).setScale(1/3).setAlpha(.85).setDepth(282).setVisible(false)
    })
    const rand = random(7294)
    this.sparks = Array.from({length: 22}, () => ({
      x: 45 + rand()*342, y: 58 + rand()*126, phase: rand()*Math.PI*2,
    }))
    this.scatterProps()
    this.textures.addCanvas('copy-landmark',vaultArt(false))
    this.textures.addCanvas('smart-landmark',vaultArt(true))
    this.textures.addCanvas('shrine-landmark',shrineArt())
    this.textures.addCanvas('copy-banner',vaultBanner(false))
    this.textures.addCanvas('smart-banner',vaultBanner(true))
    for (const [kind,p] of Object.entries(landmarks)) {
      const key=kind==='shrine'&&this.map==='blossom'?'harbor-save-shrine':kind+'-landmark'
      const building=this.add.image(p.x,p.y,key).setOrigin(.5,.92).setDepth(p.y)
      if (kind==='shrine') this.shrine=building
      if (kind==='copy'||kind==='smart') this.vaultDecor[kind].push(building)
    }
    for (const kind of ['copy','smart'] as const) {
      const p=landmarks[kind]
      const smart=kind==='smart'
      const banner=this.add.image(p.x+(smart?20:-23),p.y-4,kind+'-banner').setOrigin(.5,1).setDepth(p.y-1)
      const sign=this.add.graphics().setDepth(p.y+1)
      sign.fillStyle(smart?0x264e57:0x5b382b,1).fillRect(p.x-18,p.y+1,36,8)
      sign.fillStyle(smart?0xb9e4d2:0xf7d498,1).fillRect(p.x-17,p.y+2,34,5)
      const label=this.add.text(p.x,p.y+4.5,smart?'Smart Vault':'Copy Vault',{
        fontFamily:'system-ui',fontSize:'16px',fontStyle:'bold',color:smart?'#204a50':'#5b3428',
      }).setOrigin(.5).setScale(.3).setDepth(p.y+2)
      this.vaultDecor[kind].push(banner,sign,label)
    }
    this.vaultGfx=[landmarks.copy,landmarks.smart].map(p=>this.add.graphics().setDepth(p.y+.1))
    this.paintVaults()
    const actor=this.textures.addCanvas('keeper',keeperSheet())!
    for(let frame=0;frame<16;frame++) actor.add(String(frame),0,frame%4*16,Math.floor(frame/4)*24,16,24)
    this.keeper=this.add.sprite(keeperStart.x,keeperStart.y,'keeper',0).setOrigin(.5,22/24).setDepth(keeperStart.y)
    for(let row=0;row<4;row++) this.anims.create({key:'keeper-walk-'+row,
      frames:[1,2,3,2].map(frame=>({key:'keeper',frame:row*4+frame})),frameRate:8,repeat:-1})
    this.sky=this.add.graphics().setDepth(244)
    this.laidOut = true
    this.layout()
    this.drawTiles()
    this.paintOverlay()
    this.game.events.emit('map-previews-ready')
    this.scale.on('resize', this.layout, this)
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.point(pointer))
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.point(pointer))
    this.input.on('gameout', () => this.setPointerTile(-1))
    this.input.on('pointerupoutside', () => this.setPointerTile(-1))
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      this.point(pointer)
      if (this.pointerTile >= 0) this.place(this.pointerTile)
      if (pointer.wasTouch) this.setPointerTile(-1)
    })
    const clearPointer = () => this.setPointerTile(-1)
    this.game.canvas.addEventListener('pointerleave', clearPointer)
    this.game.canvas.addEventListener('pointercancel', clearPointer)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.canvas.removeEventListener('pointerleave', clearPointer)
      this.game.canvas.removeEventListener('pointercancel', clearPointer)
    })
  }

  private point(pointer: Phaser.Input.Pointer) {
    const {x,y}=this.cameras.main.getWorldPoint(pointer.x,pointer.y)
    this.setPointerTile(cellAt(x,y))
  }

  private setPointerTile(id: number) {
    if (id === this.pointerTile) return
    this.pointerTile=id
    this.paintHover()
  }

  private layout() {
    const {width,height}=this.scale.gameSize
    this.storyCut=true
    const fit = Math.min(width/(WORLD_W-2),(height-20)/(WORLD_H-13))
    const zoom = fit >= 1 ? Math.floor(fit) : Math.max(.25,fit)
    // Reserve the two-line legend above the first row on short portrait displays.
    const shift=this.mobileXray&&width<=590?Math.min(110,height*.13,height/2-282)/zoom:0
    let scale=zoom
    const camera=this.cameras.main
    if (this.mobileXray&&width>=880&&height>=530) {
      const mapWidth=width-390
      const mapHeight=height-226
      const mapX=20+mapWidth/2
      const mapY=188+mapHeight/2
      scale=Math.min(mapWidth/(SIDE*CELL_W+24),mapHeight/(SIDE*CELL_H+32))
      camera.setZoom(scale).centerOn(
        GRID_LEFT+SIDE*CELL_W/2+(width/2-mapX)/scale,
        GRID_TOP+SIDE*CELL_H/2+(height/2-mapY)/scale)
    } else camera.setZoom(scale).centerOn(WORLD_W/2,WORLD_H/2+1+shift)
    this.labels.forEach(label=>label.setScale(width<=590?.48:1/3))
    this.sea.setPosition(width/2,height/2)
    this.sea.setSize(Math.ceil(width/scale)+4,Math.ceil(height/scale)+4)
  }

  setWorld(tiles: readonly Tile[]) {
    this.tiles=tiles
    if (this.laidOut) this.drawTiles()
  }

  setMap(map: MapId) {
    if (map===this.map) return
    this.map=map
    if (!this.laidOut) return
    this.terrainLayer.setTexture('island-'+map)
    this.shrine.setTexture(map==='blossom'?'harbor-save-shrine':'shrine-landmark')
    this.scatterProps()
    this.drawTiles()
    this.paintOverlay()
  }

  get artReady() { return this.laidOut }

  mapThumbnail(map: MapId, tiles: readonly Tile[]=peacefulIsland(), compact=false, transparent=false) {
    if (!this.laidOut) return
    const ctx=canvas(WORLD_W,WORLD_H)
    ctx.imageSmoothingEnabled=false
    const art=(key:string)=>this.textures.get(key).getSourceImage() as HTMLImageElement|HTMLCanvasElement
    if (!transparent) ctx.drawImage(art('ocean'),0,0,WORLD_W,WORLD_H)
    ctx.drawImage(art('island-'+map),0,0)
    const objects: {key:string;x:number;y:number;scale:number;anchor:number}[]=[]
    for (const tile of tiles) {
      if (tile.ground===Ground.Autumn||tile.ground===Ground.Spring) {
        const [x,y]=cellOrigin(tile.id)
        const texture=tile.ground===Ground.Spring?'season-spring':'season-autumn'
        ctx.drawImage(art(texture),x,y)
      }
      if (tile.item===Item.Empty) continue
      const pose=propPose(tile,map)
      const name=map==='blossom'?blossomSprite(tile.item,tile.variant):undefined
      objects.push({key:name?'harbor-'+name:this.originalTexture(tile.item,tile.variant),
        x:pose.x,y:pose.y,scale:pose.scale,anchor:name?1:.9})
    }
    if (map==='blossom') for (const [name,x,y,scale=1] of blossom.scenery) {
      objects.push({key:'harbor-'+name,x,y,scale,anchor:1})
    }
    for (const [kind,{x,y}] of Object.entries(landmarks)) {
      objects.push({key:kind==='shrine'&&map==='blossom'?'harbor-save-shrine':kind+'-landmark',x,y,scale:1,anchor:.92})
    }
    for (const {key,x,y,scale,anchor} of objects.sort((a,b)=>a.y-b.y)) {
      const texture=art(key)
      const width=Math.round(texture.width*scale),height=Math.round(texture.height*scale)
      ctx.drawImage(texture,Math.round(x-width/2),Math.round(y-height*anchor),width,height)
    }
    if (!compact) return ctx.canvas.toDataURL()
    const thumbnail=canvas(112,64)
    thumbnail.imageSmoothingEnabled=false
    thumbnail.drawImage(ctx.canvas,0,0,112,64)
    return thumbnail.canvas.toDataURL()
  }

  setOverlay(overlay: Overlay | null) {
    this.overlay=overlay
    if (this.laidOut) { this.paintOverlay(); this.paintHover() }
  }

  setInspection(active:boolean) {
    this.mobileXray=active
    this.held.clear()
    if (this.laidOut) this.layout()
  }
  setKey(key:string,down:boolean) {
    if (down) this.held.add(key)
    else this.held.delete(key)
  }
  clearKeys() { this.held.clear() }
  pauseScene(paused:boolean) { this.paused=paused;this.clearKeys() }
  setSpeed(speed:number) { this.speed=speed }
  nextDay() { this.clock=(Math.floor(this.clock/48000)+1)*48000 }
  setVaultUsage(copy:number,smart:number,capacity:number) {
    this.usage=[copy,smart,capacity]
    this.paintVaults()
  }
  setInactiveVault(kind:'copy'|'smart'|null) {
    this.inactiveVault=kind
    this.paintVaults()
  }
  resetKeeper() {
    this.keeperPosition={...keeperStart}
    this.clock=0
    this.day=0
    this.direction=0
    delete this.game.canvas.dataset.visualDay
  }
  frameStory(focus:StoryPoint|'actor',span:number,height:number,face=0) {
    this.storyCamera={focus,span,height,face}
  }
  directStory(focus: StoryPoint, span:number, destination?: StoryPoint, mark?:number) {
    this.frameStory(focus,span,span*.52)
    this.storyRoute=destination?storyPath(this.tiles,this.keeperPosition,destination):[]
    this.storyMark=mark===undefined?undefined:{point:focus,color:mark}
    this.clearKeys()
    if (this.laidOut&&!this.motion) this.layout()
  }
  finishStoryWalk() {
    const destination=this.storyRoute.at(-1)
    if (destination) this.keeperPosition={...destination}
    this.storyRoute=[]
  }
  get storyInspecting() { return Boolean(this.overlay) }
  get storyWalking() { return this.storyRoute.length>0 }
  clearStoryDirection() {
    this.storyCamera=undefined
    this.storyMark=undefined
    this.storyRoute=[]
    this.storyStorm=false
    this.pauseScene(false)
    if(this.laidOut) this.layout()
  }
  setStoryStorm(value:boolean) { this.storyStorm=value }
  private paintVaults() {
    for (const kind of ['copy','smart'] as const) {
      for (const object of this.vaultDecor[kind]) object.setAlpha(this.inactiveVault===kind?.32:1)
    }
    this.vaultGfx?.forEach((g,index)=>{
      const p=index?landmarks.smart:landmarks.copy
      const levels=Math.ceil(visualFill(this.usage[index],this.usage[2])*7)
      g.clear()
      for(let j=0;j<levels;j++) {
        const x=p.x+[-7,0,7,-4,4,0,7][j], y=p.y-8-Math.floor(j/3)*5
        g.fillStyle(index?0x258ba7:0xbb713c,1).fillRect(x-2,y-5,5,6)
        g.fillStyle(index?0x7be8ec:0xffc962,1).fillTriangle(x-2,y-5,x,y-8,x+3,y-5)
        g.fillRect(x,y-5,2,4)
      }
    })
  }

  setTool(tool: Tool) {
    this.tool=tool
    if (this.laidOut) this.paintHover()
  }

  setMotion(enabled: boolean) { this.motion=enabled }
  showStorm(damaged: readonly number[]) { this.weather?.storm(this.effectsTime,damaged) }
  restoreScars(scars: readonly number[]) {
    this.savedScars=scars
    this.weather?.storm(-Infinity,scars)
  }
  repairPlot(id: number) { this.weather?.repair(id) }
  showRecovery() { this.weather?.recover(this.effectsTime) }
  resetWeather() { this.weather?.reset() }

  static decorationKey(item: Item, variant: number) { return 'prop-' + item + '-' + variant }

  private originalTexture(item: Item, variant: number) {
    const key=Island.decorationKey(item,variant)
    if (!this.textures.exists(key)) this.textures.addCanvas(key,sprite(item,variant))
    return key
  }

  private texture(item: Item, variant: number) {
    const name=this.map==='blossom'?blossomSprite(item,variant):undefined
    return name?'harbor-'+name:this.originalTexture(item,variant)
  }

  private scatterProps() {
    this.dressing.clear(true,true)
    this.swaying=[]
    if (this.map==='blossom') {
      for (const [name,x,y,scale=1,sway] of blossom.scenery) {
        const image=this.add.image(x,y,'harbor-'+name).setOrigin(.5,1).setScale(scale).setDepth(y-1)
        this.dressing.add(image)
        if (sway) this.swaying.push({image,x})
      }
      return
    }
    // Stage dressing sits between the editable plots and outside the payload.
    const props: [number,number,Item,number,number][] = [
      [58,104,Item.Pine,0,.68],[89,76,Item.Tree,0,.75],[107,59,Item.Pine,0,.71],
      [153,52,Item.Pine,0,.61],[181,77,Item.Tree,0,.94],[207,61,Item.Pine,0,.62],
      [250,58,Item.Pine,0,.55],[286,67,Item.Pine,0,.62],[316,70,Item.Tree,0,.77],
      [390,96,Item.Pine,0,.76],[397,121,Item.Tree,2,.59],[328,123,Item.Beacon,0,.72],
      [61,154,Item.Fence,0,.72],[106,164,Item.Fence,0,1],[128,164,Item.Fence,0,.66],
      [176,188,Item.Rock,0,.85],[239,181,Item.Flowers,2,.72],[350,176,Item.Flowers,0,.72],
      [71,111,Item.Flowers,1,.63],[216,148,Item.Flowers,0,.68],[303,143,Item.Flowers,1,.72],
      [350,105,Item.Flowers,1,.61],[387,151,Item.Flowers,0,.58],[206,202,Item.Rock,0,.63],
    ]
    props.forEach(([x,y,item,variant,scale]) => this.dressing.add(this.add.image(x,y,this.texture(item,variant))
      .setOrigin(.5,.9).setScale(scale).setDepth(y-1)))
    const small: [number,number,number][]=[
      [59,138,29],[81,139,29],[124,113,130],[173,112,130],[354,165,83],
      [394,142,130],[324,157,29],
    ]
    small.forEach(([x,y,frame]) => this.dressing.add(this.add.image(x,y,'tiny-town',frame).setOrigin(.5,.88).setScale(.75).setDepth(y)))
  }

  private drawTiles() {
    this.fadedProp=undefined
    for (const image of this.props.values()) image.destroy()
    this.props.clear()
    this.seasonal.clear(true,true)
    this.autumnLeaves=this.tiles.filter(tile=>tile.ground===Ground.Autumn).length>20
    for (const tile of this.tiles) {
      if (tile.ground===Ground.Autumn || tile.ground===Ground.Spring) {
        const [left,top]=cellOrigin(tile.id)
        const texture=tile.ground===Ground.Spring?'season-spring':'season-autumn'
        this.seasonal.add(this.add.image(left,top,texture).setOrigin(0).setDepth(-8)
          .setFlipX(tile.id%2===0))
      }
      if (tile.item === Item.Empty) continue
      const image=this.add.image(0,0,this.texture(tile.item,tile.variant))
      this.poseProp(image,tile).setDepth(image.y)
      this.props.set(tile.id,image)
    }
    this.paintHover()
  }

  private poseProp(image: Phaser.GameObjects.Image, tile: Tile) {
    const {x,y,scale}=propPose(tile,this.map)
    const key=this.texture(tile.item,tile.variant)
    const managed=key.startsWith('harbor-')
    return image.setTexture(key).setPosition(x,y).setOrigin(.5,managed?1:.9).setScale(scale)
  }

  private paintOverlay() {
    this.cells.clear()
    this.terrainLayer.setTint(this.overlay ? 0xbdcfd2 : 0xffffff)
    this.labels.forEach((label,id) => {
      const active=this.overlay?.selected===id
      label.setVisible(Boolean(this.overlay&&(!this.overlay.changedOnly||this.overlay.states[id]==='new'||active)))
        .setBackgroundColor(active?'#503213':'#152b37').setAlpha(active?1:.94)
    })
    if (!this.overlay) return
    for (let id=0;id<TILE_COUNT;id++) {
      const [left,top]=cellOrigin(id)
      const right=left+CELL_W
      const state=this.overlay.states[id] ?? 'pending'
      const [fill,line,alpha]=colors[state]
      this.cells.fillStyle(fill,alpha).fillRect(left,top,CELL_W,CELL_H)
      if (state==='new') {
        this.outline(this.cells,left,top,line,1,.48)
        this.cells.fillStyle(line,1).fillTriangle(right-6,top+4,right-3,top+8,right-9,top+8)
      } else if (state==='reused'||state==='shared') {
        this.cells.fillStyle(line,.82).fillRect(right-8,top+4,4,1).fillRect(right-8,top+6,4,1)
        if (state==='shared') this.cells.fillRect(right-8,top+8,4,1)
      } else if (state==='single') {
        this.cells.fillStyle(line,.93).fillRect(right-7,top+5,3,3)
      } else if (state==='unavailable') {
        this.cells.lineStyle(1,line,.96).lineBetween(right-8,top+4,right-4,top+8)
          .lineBetween(right-4,top+4,right-8,top+8)
      }
    }
    this.cells.fillStyle(0xbce4ed,this.scale.width<=590?.57:.59)
    for (let index=0;index<=SIDE;index++) {
      this.cells.fillRect(GRID_LEFT+index*CELL_W,GRID_TOP,1,SIDE*CELL_H+1)
      this.cells.fillRect(GRID_LEFT,GRID_TOP+index*CELL_H,SIDE*CELL_W+1,1)
    }
    if (this.overlay.selected !== null) {
      const [left,top]=cellOrigin(this.overlay.selected)
      this.cells.fillStyle(0xffd47c,.13).fillRect(left,top,CELL_W,CELL_H)
      this.outline(this.cells,left,top,0x69401e,4,1)
      this.outline(this.cells,left,top,0xffb842,3,1)
      this.outline(this.cells,left,top,0xfff5ce,1,1)
    }
  }

  private outline(graphics: Phaser.GameObjects.Graphics, left: number, top: number, color: number, weight: number, alpha: number) {
    graphics.fillStyle(color,alpha)
      .fillRect(left,top,CELL_W,weight).fillRect(left,top+CELL_H-weight,CELL_W,weight)
      .fillRect(left,top+weight,weight,CELL_H-2*weight)
      .fillRect(left+CELL_W-weight,top+weight,weight,CELL_H-2*weight)
  }

  private paintHover() {
    this.hover.clear()
    this.ghost.setVisible(false)
    this.fadedProp?.setAlpha(1)
    this.fadedProp=undefined
    const tile=this.tiles[this.pointerTile]
    if (!tile) return
    const [left,top]=cellOrigin(tile.id)
    if (this.overlay) {
      if (this.overlay.selected !== tile.id) {
        this.hover.fillStyle(0xe1fbff,.13).fillRect(left,top,CELL_W,CELL_H)
        this.outline(this.hover,left,top,0xe1fbff,1,1)
      }
      return
    }
    if (this.tool === 'select') {
      this.outline(this.hover,left,top,0xffedba,1,.88)
      return
    }

    const next=editTile(tile,this.tool)
    const valid=next !== tile
    const color=valid ? 0xdaf9b0 : 0xffa199
    this.hover.fillStyle(valid ? 0xb3e889 : 0xec675f,.19).fillRect(left,top,CELL_W,CELL_H)
    this.outline(this.hover,left,top,color,1,1)

    if (valid) {
      this.fadedProp=this.props.get(tile.id)
      this.fadedProp?.setAlpha(.38)
      if (next.item !== Item.Empty) this.poseProp(this.ghost,next).clearTint().setAlpha(.61).setVisible(true)
    }

    const markX=left+CELL_W-7
    const markY=top+CELL_H-6
    this.hover.fillStyle(valid ? 0x304b37 : 0x592f32,.95).fillRect(markX-1,markY-1,6,5)
    this.hover.lineStyle(1,color,1)
    if (valid) {
      this.hover.beginPath().moveTo(markX,markY+1).lineTo(markX+1,markY+2)
        .lineTo(markX+4,markY-1).strokePath()
    } else {
      this.hover.lineBetween(markX,markY-1,markX+4,markY+3)
        .lineBetween(markX+4,markY-1,markX,markY+3)
    }
  }

  tileScreenPosition(id: number) {
    const [x,y] = center(id)
    return this.worldScreenPosition(x,y)
  }

  worldScreenPosition(x:number,y:number) {
    const camera = this.cameras.main
    return { x:(x-camera.midPoint.x)*camera.zoom+camera.width/2,
      y:(y-camera.midPoint.y)*camera.zoom+camera.height/2 }
  }

  update(time: number,delta:number) {
    if (!this.laidOut) return
    const active=!this.paused&&!this.overlay
    if (active&&this.motion) this.clock+=Math.min(delta,50)*(this.storyCamera?1:this.speed)
    const cycle=this.clock%48000/48000
    const newDay=Math.floor(this.clock/48000)
    const canvas=this.game.canvas
    if (newDay!==this.day||!canvas.dataset.visualDay) {
      this.day=newDay
      canvas.dataset.visualDay=String(newDay+1)
      this.game.events.emit('visual-day',newDay)
    }
    const night=this.storyCamera?0:Math.max(0,-Math.cos(cycle*Math.PI*2))*.39
    this.sky?.clear()
    const camera=this.cameras.main
    if(night&&!this.overlay) {
      const w=camera.width/camera.zoom,h=camera.height/camera.zoom
      this.sky?.fillStyle(0x202049,night).fillRect(camera.midPoint.x-w/2,camera.midPoint.y-h/2,w,h)
    }
    const any=(...keys:string[])=>keys.some(key=>this.held.has(key))
    const dx=Number(any('d','arrowright'))-Number(any('a','arrowleft'))
    const dy=Number(any('s','arrowdown'))-Number(any('w','arrowup'))
    const previous=this.keeperPosition
    if (active&&this.storyCamera&&this.storyRoute.length) {
      let budget=Math.min(delta,50)*.048
      while (budget>0&&this.storyRoute.length) {
        const next=this.storyRoute[0]
        const from=this.keeperPosition
        const x=next.x-from.x,y=next.y-from.y,distance=Math.hypot(x,y)
        if (distance) this.direction=x<-.1?1:x>.1?2:y<0?3:0
        if (distance<=budget) {
          this.keeperPosition=next
          this.storyRoute.shift()
        } else this.keeperPosition={x:from.x+x*budget/distance,y:from.y+y*budget/distance}
        budget-=distance
      }
    } else if(active&&!this.storyCamera) this.keeperPosition=walkStep(this.tiles,previous,dx,dy,delta,this.map)
    const {x,y}=this.keeperPosition
    if(active&&!this.storyCamera&&(dx||dy)) this.direction=dx<0?1:dx>0?2:dy<0?3:0
    const walking=x!==previous.x||y!==previous.y
    if(this.storyCamera&&!walking) this.direction=this.storyCamera.face
    if(walking&&this.motion) this.keeper.play('keeper-walk-'+this.direction,true)
    else this.keeper.stop().setFrame(this.direction*4)
    const breath=active&&!walking&&this.motion&&Math.floor(this.clock/520)%5===3?1:0
    this.keeper.setPosition(Math.round(x),Math.round(y)-breath).setDepth(this.storyStorm?263:this.storyCamera?219:y+.05)
    canvas.dataset.keeper=String(Math.round(x))+','+String(Math.round(y))
    if (!this.paused) this.effectsTime+=delta
    this.weather.paint(this.effectsTime,this.cameras.main,this.motion,Boolean(this.overlay),this.storyStorm)
    if (this.storyCamera) {
      const {focus,span,height}=this.storyCamera
      const target=focus==='actor'||this.storyWalking?{x,y:y-10}:focus
      const {top,bottom}=this.storyFrame
      const available=Math.max(96,camera.height-top-bottom)
      const zoom=Math.min(camera.width/span,available/height,8)
      const blend=!this.motion||this.storyCut?1:this.paused?0:1-Math.exp(-delta/290)
      this.storyCut=false
      const scale=camera.zoom+(zoom-camera.zoom)*blend
      const aimY=target.y+(bottom-top)/(2*scale)
      camera.setZoom(scale).centerOn(camera.midPoint.x+(target.x-camera.midPoint.x)*blend,
        camera.midPoint.y+(aimY-camera.midPoint.y)*blend)
      const seaWidth=Math.ceil(camera.width/scale)+8,seaHeight=Math.ceil(camera.height/scale)+8
      if(this.sea.width!==seaWidth||this.sea.height!==seaHeight) this.sea.setSize(seaWidth,seaHeight)
    }
    this.shimmer.clear()
    if (this.storyMark) {
      const {point,color}=this.storyMark
      for(let i=0;i<12;i++) {
        const age=(i/12+(this.motion?this.effectsTime/1950:0))%1
        this.shimmer.fillStyle(color,1-age).fillRect(Math.round(point.x+Math.sin(i*14+age*3)*14),Math.round(point.y-age*36),2,2)
      }
    }
    if (!this.motion || this.overlay) {
      for (const {image,x} of this.swaying) image.x=x
      return
    }
    this.sea.tilePositionX=Math.floor(this.clock/430)
    this.sea.tilePositionY=Math.floor(this.clock/780)
    const second=this.clock/1000
    this.sparks.forEach(({x,y,phase})=>{
      const light=Math.sin(second*1.05+phase)
      if (light>.38) this.shimmer.fillStyle(0xfde3a0,light*.72).fillRect(
        Math.round(x+Math.sin(second*.7+phase)*5),Math.round(y+Math.cos(second+phase)*2),1,1)
    })
    for (let i=0;i<5;i++) {
      const drift=(second*.37+i/5)%1
      const color=i%2===0?0xffefca:0xe6ecd7
      this.shimmer.fillStyle(color,(1-drift)*.54).fillCircle(Math.round((this.map==='blossom'?135:130)+drift*10),
        Math.round((this.map==='blossom'?66:47)-drift*17),Math.round(1+drift*3))
    }
    // A dust trail belongs to the actor, never to the encoded plots.
    if(walking&&!this.storyStorm) {
      for(let i=0;i<3;i++){
        const age=(second*2.6+i/3)%1
        const trail=Math.round(age*8)
        const dx=this.direction===1?trail:this.direction===2?-trail:i-1
        const dy=this.direction===0?-trail:this.direction===3?trail:0
        this.shimmer.fillStyle(0xffdb9d,(1-age)*.8).fillRect(Math.round(x+dx),Math.round(y+dy-age*3),2,1)
      }
    }
    const cascades=this.map==='blossom'?blossom.falls:[{x:229,y:68,width:12,drop:14}]
    for (const {x,y,width,drop} of cascades) for (let i=0;i<6;i++) {
      const drift=(second*1.4+i/6)%1
      this.shimmer.fillStyle(0xcefaeb,(1-drift)*.78)
        .fillRect(Math.round(x-width/2+i*width/6),y+Math.floor(drift*drop),1,2)
    }
    const waterGlints=[[218,86],[232,88],[267,148],[279,163],[258,186],[306,203],
      [47,187],[83,208],[139,222],[241,217],[381,210],[394,43],[260,94],[11,158]]
    waterGlints.forEach(([x,y],index)=>{
      const phase=(second*.8+index*.37)%1
      const brightness=Math.sin(phase*Math.PI)**4
      const offset=Math.floor(phase*8)
      this.shimmer.fillStyle(0xa3fff0,brightness*.66)
        .fillRect(x+offset,y,2+index%4,1).fillRect(x+offset+2,y+1,2,1)
    })
    const shrine=landmarks.shrine
    const aura=.35+Math.sin(second*2.4)*.14
    this.shimmer.lineStyle(1,0x7af3ed,aura).strokeEllipse(shrine.x,shrine.y-16,28,9)
    for(let index=0;index<4;index++) {
      const angle=second*1.4+index*Math.PI/2
      this.shimmer.fillStyle(0xdbfff6,.8).fillRect(Math.round(shrine.x+Math.cos(angle)*14),
        Math.round(shrine.y-16+Math.sin(angle)*4),1,1)
    }
    if (this.map==='blossom') for (const {image,x} of this.swaying) {
      image.x=x+Math.round(Math.sin(second*.7+x)*.7)
      if (image.texture.key!=='harbor-pink-blossom') continue
      for (let i=0;i<7;i++) {
        const drift=(second*.26+i/7)%1
        const px=Math.round(x-14+i*4+Math.sin(drift*5+i)*5+drift*13)
        const py=Math.round(image.y-26+drift*29)
        const hues=this.autumnLeaves?[0xdb8e3e,0xf5d277]:[0xffb1d3,0xffdfdf]
        this.shimmer.fillStyle(hues[i%2],(1-drift)*.9).fillRect(px,py,2,1)
      }
    }
    if (this.map==='blossom'&&night) for (const [name,x,y,scale=1] of blossom.scenery) {
      if (name!=='lamp'&&name!=='campfire') continue
      const lightY=y-(name==='lamp'?8:6)*scale
      this.shimmer.fillStyle(0xf8be63,night*.36).fillCircle(x,lightY,6)
      this.shimmer.fillStyle(0xffec92,night*.55).fillCircle(x,lightY,3)
    }
  }
}

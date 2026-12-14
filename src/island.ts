import Phaser from 'phaser'
import { sprite } from './art'
import { canvas, oval, random } from './pixel'
import { CELL_H, CELL_W, cellAt, cellOrigin, center, cloud, GRID_LEFT, GRID_TOP, ocean, propPose, terrain, WORLD_H, WORLD_W } from './terrain'
import { editTile, Ground, Item, SIDE, TILE_COUNT, type Tile, type Tool } from './world'
import { IslandWeather, seasonalArt } from './weather'

export type CellState = 'new' | 'reused' | 'unavailable' | 'pending' | 'shared' | 'single'
export type Overlay = { states: readonly CellState[]; selected: number | null }

const colors = {
  new: [0xf1b756,0xebb665], reused: [0x58a6cf,0x77c3dd],
  unavailable: [0xaa7e91,0xe6a9ba], pending: [0x739ca3,0x92bdbe],
  shared: [0x58a6cf,0x77c3dd], single: [0x83caa6,0xa6e7b8],
} as const

export class Island extends Phaser.Scene {
  private sea!: Phaser.GameObjects.TileSprite
  private terrainLayer!: Phaser.GameObjects.Image
  private seasonal!: Phaser.GameObjects.Group
  private weather!: IslandWeather
  private savedScars: readonly number[] = []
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
  }

  create() {
    this.textures.addCanvas('ocean', ocean())
    this.textures.addCanvas('island', terrain())
    const shadow = canvas(36,15)
    oval(shadow,'#113e4a20',17,9,17,5)
    oval(shadow,'#113e4a1c',16,7,14,5)
    this.textures.addCanvas('cloud-shadow',shadow.canvas)
    this.sea = this.add.tileSprite(0,0,800,650,'ocean').setScrollFactor(0).setDepth(-20)
    this.terrainLayer = this.add.image(0,0,'island').setOrigin(0).setDepth(-10)
    this.textures.addCanvas('season-autumn',seasonalArt(false))
    this.textures.addCanvas('season-spring',seasonalArt(true))
    this.seasonal=this.add.group()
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
        fontFamily:'monospace',fontStyle:'bold',fontSize:'19px',color:'#f8f1dd',stroke:'#193646',strokeThickness:3,
        padding:{left:1,right:1},
      }).setScale(1/3).setAlpha(.85).setDepth(282).setVisible(false)
    })
    const rand = random(7294)
    this.sparks = Array.from({length: 22}, () => ({
      x: 45 + rand()*342, y: 58 + rand()*126, phase: rand()*Math.PI*2,
    }))
    this.scatterProps()
    this.laidOut = true
    this.layout()
    this.drawTiles()
    this.paintOverlay()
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
    const fit = Math.min(width/(WORLD_W-2),(height-20)/(WORLD_H-13))
    const zoom = fit >= 1 ? Math.floor(fit) : Math.max(.25,fit)
    this.cameras.main.setZoom(zoom).centerOn(WORLD_W/2,WORLD_H/2+1)
    this.sea.setPosition(width/2,height/2)
    this.sea.setSize(Math.ceil(width/zoom)+4,Math.ceil(height/zoom)+4)
  }

  setWorld(tiles: readonly Tile[]) {
    this.tiles=tiles
    if (this.laidOut) this.drawTiles()
  }

  setOverlay(overlay: Overlay | null) {
    this.overlay=overlay
    if (this.laidOut) { this.paintOverlay(); this.paintHover() }
  }

  setTool(tool: Tool) {
    this.tool=tool
    if (this.laidOut) this.paintHover()
  }

  setMotion(enabled: boolean) { this.motion=enabled }
  showStorm(damaged: readonly number[]) { this.weather?.storm(this.time.now,damaged) }
  restoreScars(scars: readonly number[]) {
    this.savedScars=scars
    this.weather?.storm(-Infinity,scars)
  }
  repairPlot(id: number) { this.weather?.repair(id) }
  showRecovery() { this.weather?.recover(this.time.now) }
  resetWeather() { this.weather?.reset() }

  static decorationKey(item: Item, variant: number) { return 'prop-' + item + '-' + variant }

  private texture(item: Item, variant: number) {
    const key=Island.decorationKey(item,variant)
    if (!this.textures.exists(key)) this.textures.addCanvas(key,sprite(item,variant))
    return key
  }

  private scatterProps() {
    // Stage dressing sits between the editable plots and outside the payload.
    const props: [number,number,Item,number,number][] = [
      [58,104,Item.Pine,0,.68],[89,76,Item.Tree,0,.75],[107,59,Item.Pine,0,.71],
      [153,52,Item.Pine,0,.61],[181,77,Item.Tree,0,.94],[207,61,Item.Pine,0,.62],
      [250,58,Item.Pine,0,.55],[286,67,Item.Pine,0,.62],[316,70,Item.Tree,0,.77],
      [390,96,Item.Pine,0,.76],[397,121,Item.Tree,2,.59],[327,111,Item.Beacon,0,.85],
      [61,154,Item.Fence,0,.72],[106,164,Item.Fence,0,1],[128,164,Item.Fence,0,.66],
      [176,188,Item.Rock,0,.85],[239,181,Item.Flowers,2,.72],[350,176,Item.Flowers,0,.72],
      [71,111,Item.Flowers,1,.63],[216,148,Item.Flowers,0,.68],[303,143,Item.Flowers,1,.72],
      [350,105,Item.Flowers,1,.61],[387,151,Item.Flowers,0,.58],[206,202,Item.Rock,0,.63],
    ]
    props.forEach(([x,y,item,variant,scale]) => this.add.image(x,y,this.texture(item,variant))
      .setOrigin(.5,.9).setScale(scale).setDepth(y-1))
    const small: [number,number,number][]=[
      [59,138,29],[81,139,29],[124,113,130],[173,112,130],[176,117,94],[354,165,83],
      [394,142,130],[324,157,29],
    ]
    small.forEach(([x,y,frame]) => this.add.image(x,y,'tiny-town',frame).setOrigin(.5,.88).setScale(.75).setDepth(y))
  }

  private drawTiles() {
    this.fadedProp=undefined
    for (const image of this.props.values()) image.destroy()
    this.props.clear()
    this.seasonal.clear(true,true)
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
    const {x,y,scale}=propPose(tile)
    return image.setTexture(this.texture(tile.item,tile.variant)).setPosition(x,y).setOrigin(.5,.9).setScale(scale)
  }

  private paintOverlay() {
    this.cells.clear()
    this.terrainLayer.setTint(this.overlay ? 0xd3dfe0 : 0xffffff)
    this.labels.forEach((label,id) => label.setVisible(Boolean(this.overlay))
      .setAlpha(this.overlay?.selected === id ? 1 : .85))
    if (!this.overlay) return
    for (let id=0;id<TILE_COUNT;id++) {
      const [left,top]=cellOrigin(id)
      const right=left+CELL_W
      const state=this.overlay.states[id] ?? 'pending'
      const [fill,line]=colors[state]
      this.cells.fillStyle(fill,state==='new'?.23:state==='reused'?.07:.12).fillRect(left,top,CELL_W,CELL_H)
      if (state==='new') {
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
    this.cells.fillStyle(0xa5d4db,.45)
    for (let index=0;index<=SIDE;index++) {
      this.cells.fillRect(GRID_LEFT+index*CELL_W,GRID_TOP,1,SIDE*CELL_H+1)
      this.cells.fillRect(GRID_LEFT,GRID_TOP+index*CELL_H,SIDE*CELL_W+1,1)
    }
    if (this.overlay.selected !== null) {
      const [left,top]=cellOrigin(this.overlay.selected)
      this.cells.fillStyle(0xffd98a,.15).fillRect(left,top,CELL_W,CELL_H)
      this.outline(this.cells,left,top,0xffd98a,2,1)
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
    const camera = this.cameras.main
    return { x:(x-camera.midPoint.x)*camera.zoom+camera.width/2,
      y:(y-camera.midPoint.y)*camera.zoom+camera.height/2 }
  }

  update(time: number) {
    if (!this.laidOut) return
    this.weather.paint(time,this.cameras.main,this.motion,Boolean(this.overlay))
    this.shimmer.clear()
    if (!this.motion || this.overlay) return
    this.sea.tilePositionX=Math.floor(time/430)
    this.sea.tilePositionY=Math.floor(time/780)
    const second=time/1000
    this.sparks.forEach(({x,y,phase})=>{
      const light=Math.sin(second*1.05+phase)
      if (light>.38) this.shimmer.fillStyle(0xfde3a0,light*.72).fillRect(
        Math.round(x+Math.sin(second*.7+phase)*5),Math.round(y+Math.cos(second+phase)*2),1,1)
    })
    for (let i=0;i<5;i++) {
      const drift=(second*.37+i/5)%1
      const color=i%2===0?0xffefca:0xe6ecd7
      this.shimmer.fillStyle(color,(1-drift)*.54).fillCircle(Math.round(130+drift*10),
        Math.round(47-drift*17),Math.round(1+drift*3))
    }
    for (let i=0;i<6;i++) {
      const drift=(second*1.4+i/6)%1
      this.shimmer.fillStyle(0xcefaeb,(1-drift)*.78).fillRect(224+i*2,68+Math.floor(drift*14),1,2)
    }
  }
}

import { flowers, pathStone, rock } from './art'
import { box, canvas, contains, oval, poly, random, stroke, type Point } from './pixel'
import { Item, SIDE, type Tile } from './world'
import { blossom, blossomSprite, type MapId } from './map-definitions'

export const WORLD_W = 424
export const WORLD_H = 234
export const CELL_W = 47
export const CELL_H = 21
export const GRID_LEFT = 24
export const GRID_TOP = 44
export function cellOrigin(id: number): Point {
  return [GRID_LEFT + id % SIDE * CELL_W, GRID_TOP + Math.floor(id / SIDE) * CELL_H]
}

export function center(id: number): Point {
  const [left, top] = cellOrigin(id)
  return [left + Math.floor(CELL_W / 2), top + Math.floor(CELL_H / 2)]
}

export function propPose(tile: Tile,map:MapId='classic') {
  const [x,y]=center(tile.id)
  if (map==='blossom') {
    if (tile.item===Item.Tree&&tile.id===4) return {x:x-12,y:y-7,scale:.81}
    if (tile.item===Item.Tree&&tile.id===23) return {x:x+13,y:y+9,scale:.77}
    if (tile.item===Item.Ruin&&tile.id===15) return {x:x+3,y:y+1,scale:.94}
    if (tile.item===Item.Rock&&tile.id===22) return {x:x+3,y:y+13,scale:.69}
  }
  const scenic=tile.item===Item.Bridge||tile.item===Item.Dock
  return {
    x:scenic?x-11+(map==='blossom'&&tile.item===Item.Bridge?7:0):x,
    y:tile.item===Item.Cottage?y+17:tile.item===Item.Dock?y+28:scenic?y+14:y+5,
    scale:map==='blossom'&&blossomSprite(tile.item,tile.variant)?1:tile.item===Item.Cottage?1.14:tile.item===Item.Bridge?.99:tile.item===Item.Ruin?.96:
      tile.item===Item.Tent?.92:tile.item===Item.Tree&&tile.id===17&&tile.variant===1?1.03:tile.item===Item.Tree?.75:.72,
  }
}

export function cellAt(x: number, y: number): number {
  const column = Math.floor((x - GRID_LEFT) / CELL_W)
  const row = Math.floor((y - GRID_TOP) / CELL_H)
  return column >= 0 && column < SIDE && row >= 0 && row < SIDE ? row * SIDE + column : -1
}

const west: Point[] = [
  [12,132],[17,119],[24,112],[26,101],[42,93],[56,91],[64,78],[79,72],[86,60],[101,55],
  [106,44],[123,39],[135,42],[152,32],[179,33],[192,39],[208,36],[225,40],[244,42],
  [255,50],[253,62],[241,72],[248,83],[260,89],[256,101],[245,107],[253,117],[257,132],
  [251,144],[241,150],[248,160],[260,167],[255,183],[246,190],[236,194],[230,205],
  [211,212],[184,210],[171,214],[151,208],[134,208],[117,201],[98,201],[86,194],
  [67,192],[61,183],[46,181],[36,173],[36,163],[25,158],[16,153],
]
const east: Point[] = [
  [282,52],[286,44],[301,40],[314,42],[326,40],[345,45],[354,52],[371,55],[380,67],
  [379,76],[388,83],[390,96],[404,106],[413,124],[409,138],[415,148],[409,163],
  [395,170],[394,181],[380,187],[373,199],[352,205],[332,199],[316,194],[305,183],
  [302,174],[291,169],[284,154],[288,141],[278,134],[279,121],[286,111],[276,101],
  [277,88],[285,77],[281,66],
]

export function onIsland(x:number,y:number,map:MapId='classic') {
  if (map==='blossom') return blossom.banks.some(bank=>contains(bank.edge,x,y))
  return contains(west,x,y)||contains(east,x,y)
}
const shoals: readonly Point[][] = [
  [[389,26],[396,21],[404,22],[409,28],[409,32],[402,36],[391,34]],
  [[34,189],[42,187],[48,191],[49,198],[41,203],[30,199],[29,194]],
  [[269,199],[276,195],[283,199],[287,204],[283,208],[274,209],[267,205]],
]
const meadow = ['#74993c','#86a643','#91b747','#9bb94f','#80ad45','#9cb348','#b2c455']
const sand = ['#d9ab67','#e9c181','#f9da98','#d9ad71','#efd39b','#e7bd7e']
const cliff = ['#715252','#b38155','#9a6d52','#c89668','#85716a','#544950','#c29975']

const shift = (points: readonly Point[], x: number, y: number): Point[] =>
  points.map(([a,b]) => [a+x,b+y])

function coast(ctx: CanvasRenderingContext2D, points: readonly Point[], seed: number, height: number, raised = false) {
  const rand = random(seed)
  if (raised) poly(ctx,'#354f355e',shift(points,1,height+3))
  else {
    poly(ctx, '#0b5265', shift(points, 3, height+6))
    poly(ctx, '#218e90', shift(points, -3, height+5))
    poly(ctx, '#32a5a0', shift(points, -2, height+3))
    poly(ctx, '#70ccc0', shift(points, 0, height+2))
    poly(ctx, '#b1e2ce', shift(points, 0, height+1))
  }
  poly(ctx, '#725348', shift(points, 0, height))
  const eddies=random(seed+13)

  for (let i = 0; i < points.length; i++) {
    const [a,b] = points[i]
    const [c,d] = points[(i+1)%points.length]
    if (c >= a) continue
    const steps = Math.ceil((a-c) / 8)
    for (let j = 0; j < steps; j++) {
      const t0 = j/steps, t1 = (j+1)/steps
      const x = a+(c-a)*t0, y = b+(d-b)*t0
      const xx = a+(c-a)*t1, yy = b+(d-b)*t1
      const offset = Math.floor(rand()*5)-2
      const mid = (x+xx)/2 + offset
      const crease = (y+yy)/2+height*(.48+rand()*.19)
      poly(ctx, cliff[Math.floor(rand()*cliff.length)], [
        [x,y],[xx,yy],[xx-1,yy+height*.43],[xx+offset,yy+height-1],
        [x+offset,y+height-1],[x-1,y+height*.42]])
      poly(ctx, '#d0a47b65', [[x-1,y+2],[xx,yy+2],[mid,crease],[x-2,y+height*.55]])
      poly(ctx, '#59474780', [[mid,crease],[xx,yy+height*.64],
        [xx+offset,yy+height-1],[x+offset,y+height-1]])
      box(ctx, '#58474470', xx+1, yy+height-4, 2, 2)
      if (!raised&&height>8&&eddies()>.25) {
        const edge=height+Math.round(eddies()*4)+1
        const foam: Point[]=[[x+1,y+edge],[mid,crease+height*.57],[xx-2,yy+edge]]
        stroke(ctx,'#5ce2d7aa',foam)
        box(ctx,'#d8fff0',xx-2,yy+height+1,2+Math.floor(eddies()*3),1)
        if(eddies()>.44) box(ctx,'#41d4cb',mid,crease+height*.7+3,3,1)
      }
    }
  }

  poly(ctx, '#577e3a', points)
  const inner = points.map(([x,y]) => [x, y-(y>135?2:0)] as Point)
  poly(ctx, raised?'#94ad49':'#8bae48', inner)
  const shoreline = [
    [[24,159],[47,169],[55,178],[85,186],[102,186],[123,197],[162,199],[174,208],
      [150,211],[123,212],[88,208],[55,198],[34,182]],
    [[349,195],[361,182],[377,172],[387,156],[409,151],[416,145],[422,162],[411,189],[383,208],[352,211]],
  ] as const

  for (let i = 0; i < 25500; i++) {
    const x = Math.floor(rand()*WORLD_W), y = Math.floor(rand()*WORLD_H)
    if (!contains(inner,x+.5,y+.5)) continue
    const beach = !raised && height > 8 && shoreline.some(line => contains(line,x,y))
    const palette = beach ? sand : meadow
    const band = Math.sin(x*.062+y*.037)*.65 + Math.cos(y*.14-x*.033)*.35
    const index = Math.floor((rand()*.8 + (band+1)*.1) * palette.length)
    box(ctx,palette[Math.min(palette.length-1,index)],x,y,1,1)
    if (rand() > .80 && contains(inner,x+1.5,y+.5)) box(ctx,palette[index],x+1,y,1,1)
    if (rand() > .98) box(ctx,beach?'#fff0bf':'#c4cb69',x,y,1,1)
  }
  if (!raised && height > 8) for (const line of shoreline) {
    const minX = Math.floor(Math.min(...line.map(([x])=>x)))
    const maxX = Math.ceil(Math.max(...line.map(([x])=>x)))
    const minY = Math.floor(Math.min(...line.map(([,y])=>y)))
    const maxY = Math.ceil(Math.max(...line.map(([,y])=>y)))
    for (let y=minY;y<maxY;y++) for (let x=minX;x<maxX;x++) {
      if (!contains(line,x+.5,y+.5) || !contains(inner,x+.5,y+.5)) continue
      const ridge=Math.sin(x*.23+y*.31)*.4+.5
      const color=rand()>.2 ? sand[Math.floor(ridge*4)] : sand[Math.floor(rand()*sand.length)]
      box(ctx,color,x,y,1,1)
    }
  }
  for (let i=0; i<340; i++) {
    const x=Math.floor(rand()*WORLD_W), y=Math.floor(rand()*WORLD_H)
    if (!contains(inner,x,y) || !contains(inner,x+2,y+2)) continue
    if (!raised && height > 8 && shoreline.some(line => contains(line,x,y))) continue
    box(ctx,'#668b38',x,y,1,2)
    box(ctx,'#b3c764',x+1,y-1,1,2)
    if (i%4===0) box(ctx,'#d2d178',x+2,y,1,1)
  }
  for (let i=0; i<points.length; i++) {
    const [x,y] = points[i], [xx,yy] = points[(i+1)%points.length]
    if (xx > x) continue
    for (let j=1; j<Math.abs(xx-x); j+=2+(rand() > .7 ? 1 : 0)) {
      const u = j / (x-xx)
      const a = Math.round(x-j), b = Math.round(y+(yy-y)*u)
      if (!shoreline.some(line => contains(line,a,b))) {
        box(ctx,'#6f943d',a,b-1,2,1+Math.floor(rand()*3))
        box(ctx,'#bdd264',a,b-2,1,2)
      }
      if (rand() > .35) box(ctx,raised?'#52683d':rand()>.4?'#a3e0cd':'#4abab3',a-1,b+height+2,2+Math.floor(rand()*3),1)
    }
  }
}

function trail(ctx: CanvasRenderingContext2D, points: readonly Point[], seed: number) {
  const rand = random(seed)
  for (let i = 1; i < points.length; i++) {
    const [x,y] = points[i-1], [xx,yy] = points[i]
    const count = Math.max(1, Math.ceil(Math.hypot(x-xx,y-yy) / 5))
    for (let j=0;j<count;j++) {
      const v=j/count
      const sx=x+(xx-x)*v, sy=y+(yy-y)*v
      oval(ctx,'#b5a55d',sx,sy,7,4)
      const spread = rand()>.5 ? 2 : -2
      pathStone(ctx, Math.round(sx), Math.round(sy+spread), 4+Math.floor(rand()*3))
      if (rand()>.6) box(ctx,'#cfbd80',sx-4,sy+4,2,1)
    }
  }
}

function creek(ctx: CanvasRenderingContext2D) {
  const stream: Point[] = [[218,43],[234,46],[244,56],[240,66],[228,77],[228,83],[238,91],
    [252,94],[258,101],[248,98],[234,96],[222,92],[217,83],[220,75],[230,65],[234,56],
    [225,51],[212,50]]
  poly(ctx,'#729655',stream.map(([x,y])=>[x-3,y+2]))
  poly(ctx,'#287c87',stream)
  poly(ctx,'#329da8',[[220,46],[234,48],[243,56],[236,70],[224,79],[225,88],[237,94],[248,96],
    [234,92],[221,91],[220,80],[229,67],[237,57],[231,52],[216,48]])
  stroke(ctx,'#73cbc0',[[222,47],[235,51],[238,56],[231,65]])
  poly(ctx,'#695950',[[224,63],[240,64],[240,80],[228,87],[216,82],[217,71]])
  poly(ctx,'#247e8e',[[225,65],[238,66],[237,81],[226,85],[219,81]])
  poly(ctx,'#43b3be',[[226,65],[237,66],[234,80],[225,83],[221,79]])
  stroke(ctx,'#b1e7da',[[225,66],[233,66],[237,67]],1)
  stroke(ctx,'#a1e6da',[[226,68],[225,78]])
  stroke(ctx,'#7dd8d1',[[233,68],[231,80]])
  oval(ctx,'#82d6cd',227,84,11,3)
  oval(ctx,'#c5f5dc',226,84,7,2)
  rock(ctx,217,86,7)
  rock(ctx,238,86,6)
  const cascade=random(553)
  for(let i=0;i<37;i++) {
    const x=219+Math.floor(cascade()*18), y=67+Math.floor(cascade()*15)
    if ((x<223&&y<77)||(x>234&&y>77)) continue
    box(ctx,i%5===0?'#c9fff4':i%3===0?'#23c4d3':'#68e4df',x,y,1,i%4===0?4:2)
  }
  for(let i=0;i<31;i++) {
    const x=212+cascade()*31,y=81+cascade()*8
    if (i%2===0) box(ctx,'#9ef5e9',x,y,2,1)
    else box(ctx,'#e2fff2',x,y,1,1)
  }
}

function harborTerrain(ctx: CanvasRenderingContext2D) {
  for (const {edge,height,seed} of blossom.banks) {
    poly(ctx,'#46ceb137',shift(edge,0,height+9))
    coast(ctx,edge,seed,height)
  }
  coast(ctx,[[255,203],[260,197],[269,197],[275,201],[274,207],[267,211],[258,210]],39,5)
  coast(ctx,[[399,26],[406,22],[415,24],[420,30],[414,36],[403,34]],791,5)
  for (const {edge,height,seed} of blossom.terraces) coast(ctx,edge,seed,height,true)
  blossom.trails.forEach((points,i)=>trail(ctx,points,761+i))
  oval(ctx,'#163f49',242,76,18,8)
  poly(ctx,'#167e8a',[[230,67],[243,66],[254,74],[253,82],[259,89],[267,94],[266,102],
    [254,100],[247,91],[243,86],[228,82],[222,76]])
  stroke(ctx,'#47adaa',[[226,75],[231,81],[244,83],[250,91],[255,97],[264,100]])
  stroke(ctx,'#60c0be',[[246,76],[250,79],[254,86],[260,91]])
  stroke(ctx,'#3a9ca5',[[248,78],[248,83],[256,92],[263,96]])
  for (const {x,y,width,drop} of blossom.falls) {
    const left=x-width/2,right=x+width/2,bottom=y+drop
    oval(ctx,'#0d6a7d',x,y+drop+3,width*.83,7)
    oval(ctx,'#168e9d',x+1,y+drop+3,width*.76,5)
    poly(ctx,'#176c83',[[left-1,y-1],[right+1,y+1],[right+2,bottom-3],[right+4,bottom],
      [x,bottom+3],[left-4,bottom+1],[left-2,bottom-4]])
    poly(ctx,'#2ac4d5',[[left,y],[right,y+1],[right-1,bottom-4],[right+1,bottom],
      [x,bottom+2],[left-2,bottom],[left+1,bottom-4]])
    const palette=['#83eee7','#36c4cc','#59e2e1','#b2fff0','#279cb8']
    const flecks=random(91+x)
    for (let offset=0;offset<width;offset++) {
      const start=2+Math.floor(flecks()*6)
      const length=Math.min(drop-start,4+Math.floor(flecks()*10))
      box(ctx,palette[offset%palette.length],left+offset+1,y+start,1,length)
    }
    rock(ctx,left-4,y+drop*.46,Math.max(4,width*.28))
    rock(ctx,right+4,y+drop*.64,Math.max(3,width*.24))
    stroke(ctx,'#a1f4e7',[[left-1,y+1],[x-3,y],[x+2,y+1],[right,y+1]])
    oval(ctx,'#6bd8d3',x,bottom+1,width*.62,2)
    for (let i=0;i<width*2;i++) {
      const spread=(flecks()-.5)*width*1.53
      box(ctx,i%3===0?'#edfff4':'#a3f8e9',x+spread,bottom+flecks()*5-2,1+i%3,1)
    }
  }
  const pool: readonly Point[]=[[273,135],[266,150],[274,159],[274,172],[287,180],[277,184],
    [285,193],[289,195],[282,184],[292,179],[282,170],[281,157],[272,148],[278,138]]
  poly(ctx,'#209ca353',pool)
  for (const [x,y] of [[269,149],[280,172],[286,180],[269,89],[276,110],[281,191]]) {
    oval(ctx,'#166758',x,y,4,2)
    oval(ctx,'#86be63',x-1,y-1,3,1)
    box(ctx,'#f5b5cf',x,y-3,2,2)
  }
  const detail: Point[]=[[29,125],[62,112],[79,100],[76,143],[122,124],[122,155],[111,184],[151,178],
    [165,185],[179,204],[199,164],[215,156],[222,175],[234,151],[216,51],[169,58],[293,71],
    [320,79],[363,93],[389,112],[400,127],[391,166],[337,179],[326,165],[302,150]]
  detail.forEach(([x,y],i)=>flowers(ctx,150+i*19,x,y,4+i%5,i%3))
  return ctx.canvas
}

export function terrain(map:MapId='classic') {
  const ctx = canvas(WORLD_W,WORLD_H)
  if (map==='blossom') return harborTerrain(ctx)
  poly(ctx,'#48b7ac25',shift(west,-4,15))
  poly(ctx,'#5ac9b13a',shift(east,6,15))
  shoals.forEach((points,i) => coast(ctx,points,40+i,5))
  coast(ctx,east,674,13)
  coast(ctx,west,537,13)
  trail(ctx,[[149,109],[154,119],[178,127],[195,135],[216,133],[238,126],[254,122]],21)
  trail(ctx,[[290,122],[311,124],[335,132],[357,139],[368,157],[361,174],[358,190]],47)
  trail(ctx,[[177,128],[161,145],[153,158],[165,178],[178,187]],14)
  trail(ctx,[[311,124],[320,112],[329,101],[343,87],[353,75]],36)
  trail(ctx,[[192,131],[197,122],[204,119],[216,123],[227,130]],52)
  trail(ctx,[[296,117],[303,105],[305,94],[317,100],[333,104],[348,100]],58)
  creek(ctx)
  const pads: Point[] = [[265,97],[273,101],[266,144],[273,161],[263,175],[278,182]]
  pads.forEach(([x,y],i) => {
    oval(ctx,'#185f56',x,y+1,4,2)
    oval(ctx,'#6ba152',x,y,3,2)
    box(ctx,'#b3c76b',x-2,y-1,3,1)
    if (i%2===0) {
      box(ctx,'#cb748c',x-1,y-3,3,2)
      box(ctx,'#ffd2cc',x,y-4,1,2)
    }
  })
  const rand=random(612)
  const accents: Point[] = [[49,131],[63,157],[78,120],[94,174],[121,117],[194,112],[202,151],
    [220,173],[231,147],[125,191],[172,196],[149,175],[201,71],[213,55],[238,58],[245,112],
    [310,154],[326,171],[342,186],[388,135],[397,151],[356,112],[374,83],[307,96],[323,61]]
  accents.forEach(([x,y],i) => {
    flowers(ctx,76+i,x,y,4+Math.floor(rand()*5),i%3)
    if (i%3===0) rock(ctx,x-6,y+1,4+Math.floor(rand()*3))
  })
  const gardens: Point[]=[[36,123],[56,114],[70,168],[88,156],[107,184],[130,146],[145,180],
    [171,153],[187,173],[206,157],[233,173],[238,194],[255,176],[292,158],[318,180],
    [338,183],[365,176],[388,148],[402,127],[296,94],[304,111],[335,113],[373,107],
    [181,94],[205,82],[242,44],[140,58],[91,78]]
  gardens.forEach(([x,y],i)=>{
    oval(ctx,'#789737',x,y,6,2)
    flowers(ctx,914+i*31,x,y,4+i%4,i%3)
    if(i%5===0) rock(ctx,x+5,y+2,5)
  })
  for (const [x,y] of [[116,120],[200,159],[224,107],[341,163],[395,115],[188,193],[301,147]]) {
    oval(ctx,'#6b8d40',x,y,5,2)
    box(ctx,'#775139',x-3,y-4,6,5)
    oval(ctx,'#c29152',x,y-4,4,2)
    box(ctx,'#ecd08c',x-2,y-5,2,1)
  }
  campfire(ctx,367,142)
  return ctx.canvas
}

function campfire(ctx: CanvasRenderingContext2D, x: number, y: number) {
  oval(ctx,'#536947',x,y,9,4)
  for (let i=0;i<7;i++) {
    const a=i*Math.PI*2/7
    rock(ctx,x+Math.cos(a)*7,y+Math.sin(a)*3,3)
  }
  poly(ctx,'#a64d35',[[x-5,y],[x-4,y-5],[x-1,y-4],[x+1,y-10],[x+4,y-4],[x+4,y+1]])
  poly(ctx,'#f5a04a',[[x-4,y],[x-2,y-4],[x,y-3],[x+1,y-8],[x+3,y-2],[x+2,y+1]])
  box(ctx,'#ffe497',x,y-4,2,4)
}

export function ocean() {
  const ctx = canvas(284,200)
  box(ctx,'#096174',0,0,284,200)
  const rand=random(924)
  const colors=['#157b89','#0d6a7d','#147386','#0e6e80','#228d98','#178091']
  for (let i=0;i<1700;i++) {
    const x=Math.floor(rand()*284), y=Math.floor(rand()*200)
    box(ctx,colors[Math.floor(rand()*colors.length)],x,y,2+Math.floor(rand()*13),1+Math.floor(rand()*3))
  }
  for (let i=0;i<190;i++) {
    const x=Math.floor(rand()*284), y=Math.floor(rand()*200)
    box(ctx,i%5===0?'#54c6c4':'#228e9a',x,y,2+Math.floor(rand()*9),1)
    if (i%5===0) box(ctx,'#91efe3',x+3,y+1,2,1)
  }
  return ctx.canvas
}

export function cloud() {
  const ctx=canvas(82,32)
  const shapes: [number,number,number,number][]=[
    [12,19,15,12],[25,22,13,9],[43,24,13,7],[57,26,9,5],[68,28,10,4],[76,30,6,2],
  ]
  for (const [x,y,rx,ry] of shapes) oval(ctx,'#80b8cd',x,y+2,rx,ry)
  for (const [x,y,rx,ry] of shapes) oval(ctx,'#b6d5db',x,y,rx,ry)
  for (const [x,y,rx,ry] of shapes) oval(ctx,'#f0e9d6',x-2,y-3,rx-1,ry-1)
  return ctx.canvas
}

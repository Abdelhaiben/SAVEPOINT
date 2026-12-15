import { Item } from './world'
import { box, canvas, oval, poly, random, stroke, type Point } from './pixel'

const ink = '#31362a'
const bark = '#69442d'

function canopy(ctx: CanvasRenderingContext2D, seed: number, variant: number) {
  const colors = [
    ['#194337', '#28653b', '#4a8f39', '#73a940', '#a2c849', '#d7de6c'],
    ['#70384f', '#a7486c', '#ca6791', '#ea8aa9', '#ffc0cc', '#ffe4d9'],
    ['#365341', '#497345', '#6a9945', '#93af49', '#c3c157', '#e1d178'],
  ][variant]
  const rand = random(seed)
  const clusters = [[30, 17, 16], [18, 23, 12], [44, 22, 11], [26, 27, 14],
    [46, 30, 12], [14, 32, 10], [34, 34, 17], [24, 15, 10], [37, 20, 10],
    [13, 23, 7], [46, 24, 9], [29, 24, 11], [22, 31, 9], [36, 30, 10]]
  clusters.forEach(([x, y, radius]) => oval(ctx, colors[0], x, y + 2, radius + 1, radius * .76 + 1))
  clusters.forEach(([x, y, radius], i) => {
    oval(ctx, colors[1], x, y + 1, radius, radius * .75)
    oval(ctx, colors[i > 6 ? 3 : 2], x - 1, y - 2, radius - 1, radius * .66)
    oval(ctx, colors[i > 6 ? 4 : 3], x - 3, y - 4, radius * .56, radius * .42)
    for (let j = 0; j < radius * 2; j++) {
      const angle = rand() * Math.PI * 2
      const distance = Math.sqrt(rand()) * (radius - 1)
      const xx = x + Math.cos(angle) * distance
      const yy = y - 2 + Math.sin(angle) * distance * .65
      box(ctx, colors[yy < y - 3 ? 4 + Number(rand() > .86) : 2 + Number(rand() > .33)], xx, yy, rand() > .6 ? 2 : 1, 1)
      if(j%9===0&&yy<y-2) {
        box(ctx,colors[4],xx-1,yy,3,1)
        box(ctx,colors[5],xx,yy-1,2,1)
      }
    }
  })
}

function tree(ctx: CanvasRenderingContext2D, variant: number) {
  oval(ctx, '#264b325e', 32, 58, 21, 6)
  poly(ctx, '#473527', [[14,59],[23,53],[26,43],[25,35],[23,25],[30,26],[33,38],
    [43,31],[45,38],[37,47],[38,54],[46,60],[36,59],[31,56],[25,60]])
  poly(ctx, bark, [[19,57],[26,51],[29,40],[27,31],[32,33],[33,42],[41,35],[42,39],[35,47],[35,53],[40,57],[32,54],[26,57]])
  stroke(ctx, '#a1693e', [[25,55],[30,49],[31,40],[30,34]], 2)
  box(ctx, '#543825', 33, 46, 2, 7)
  canopy(ctx, 427 + variant * 13, variant)
}

function pine(ctx: CanvasRenderingContext2D, variant: number) {
  oval(ctx, '#2149376a', 32, 58, 16, 5)
  poly(ctx, '#4b3c30', [[23,58],[28,53],[28,29],[34,29],[36,54],[40,59],[30,57]])
  box(ctx, '#8e6240', 29, 45, 3, 12)
  for (let layer = 0; layer < 4; layer++) {
    const y = 48 - layer * 10
    const r = 22 - layer * 4
    poly(ctx, '#193e35', [[31,y-24],[36,y-12],[42,y-6],[31+r,y+2],[28+r,y+5],[38,y+4],
      [31,y+7],[23,y+4],[34-r,y+5],[31-r,y+1],[24,y-9]])
    poly(ctx, variant === 2 ? '#49864b' : '#246351', [[30,y-20],[33,y-12],[38,y-7],[28+r,y+2],[37,y],
      [30,y+4],[22,y+2],[34-r,y+2],[25,y-9]])
    poly(ctx, '#3b8060', [[30,y-18],[31,y-7],[36,y-1],[29,y+1],[26,y],[35-r,y+1],[27,y-8]])
    stroke(ctx, '#629563', [[29,y-11],[26,y-4],[22,y-2]])
  }
}

function windowArt(ctx: CanvasRenderingContext2D, x: number, y: number) {
  box(ctx, '#674132', x-1, y-1, 9, 11)
  box(ctx, '#372b2b', x, y, 7, 9)
  box(ctx, '#ee9b4e', x+1, y+1, 5, 6)
  box(ctx, '#ffe0a1', x+1, y+1, 2, 5)
  box(ctx, '#6b462f', x+3, y+1, 1, 7)
  box(ctx, '#6b462f', x+1, y+4, 5, 1)
  box(ctx, '#b17849', x-1, y+8, 9, 2)
}

function cottage(ctx: CanvasRenderingContext2D, variant: number) {
  const swatch = [
    ['#6a322d','#a74d34','#c96842','#e88c51','#924431'],
    ['#354f63','#4b738a','#6b97a4','#8db3af','#405b69'],
    ['#643f43','#965f69','#b67a80','#d69799','#805055'],
  ][variant]
  oval(ctx, '#264e3773', 39, 59, 32, 7)
  poly(ctx, '#483b34', [[5,33],[26,22],[68,32],[68,55],[47,64],[6,53]])
  poly(ctx, '#ae8d6e', [[8,34],[29,39],[45,39],[46,60],[8,51]])
  poly(ctx, '#edcca1', [[29,26],[45,10],[65,35],[65,54],[47,61],[29,55]])
  poly(ctx, '#fff0c2', [[32,30],[45,16],[62,35],[62,51],[49,57],[34,54]])
  stroke(ctx, '#825334', [[28,38],[28,55],[46,60],[64,53],[64,34]], 2)
  stroke(ctx, '#ac7144', [[30,37],[45,40],[64,34]], 2)
  stroke(ctx, '#79563c', [[8,37],[8,51],[25,55]], 2)
  stroke(ctx, '#d1aa83', [[10,48],[25,51],[27,53]], 1)
  poly(ctx, swatch[0], [[1,33],[22,10],[44,3],[72,30],[72,37],[67,39],[44,13],[31,42],[25,43],[1,37]])
  poly(ctx, swatch[1], [[2,32],[23,11],[44,4],[25,38]])
  poly(ctx, swatch[2], [[4,31],[23,12],[40,7],[24,34]])
  poly(ctx, swatch[2], [[44,4],[71,30],[71,34],[66,34],[44,11],[30,39],[26,39]])
  stroke(ctx, swatch[3], [[4,32],[25,37],[44,7],[68,32]], 2)
  for (let row=0; row<4; row++) {
    const x=6+row*5, y=29-row*5
    stroke(ctx, swatch[4], [[x,y],[x+20-row*2,y+4]], 1)
    for (let i=0; i<3; i++) stroke(ctx, swatch[4], [[x+5+i*5,y],[x+7+i*5,y-4]])
  }
  for (const [x,y] of [[7,31],[12,26],[17,22],[22,17],[14,34],[19,30],[24,25],[29,20],[34,14]]) {
    box(ctx,swatch[3],x,y,3,1)
    box(ctx,swatch[4],x+3,y+1,1,2)
  }
  poly(ctx, '#674d42', [[24,6],[36,3],[39,5],[38,18],[32,22],[25,18]])
  poly(ctx, '#bca08a', [[26,7],[33,9],[33,19],[26,17]])
  poly(ctx, '#f1d7b3', [[23,5],[35,1],[40,4],[40,7],[33,11],[23,8]])
  poly(ctx, '#5a433a', [[27,5],[35,3],[37,4],[33,7]])
  windowArt(ctx, 15, 40)
  windowArt(ctx, 43, 25)
  windowArt(ctx, 57, 40)
  poly(ctx, '#664333', [[37,57],[37,46],[40,42],[45,41],[50,44],[52,58],[47,61]])
  poly(ctx, '#a87043', [[39,56],[39,47],[42,44],[46,44],[48,47],[49,58],[46,59]])
  stroke(ctx, '#cd9060', [[41,47],[41,56]])
  box(ctx, '#f3bf5c', 46, 51, 2, 2)
  poly(ctx, '#93856b', [[36,58],[46,61],[52,58],[55,60],[47,64],[35,61]])
  box(ctx, '#613e2d', 55, 48, 1, 6)
  box(ctx, '#ffd991', 54, 49, 2, 3)
  for(const [x,y] of [[10,50],[21,53],[23,49],[29,54],[33,55],[58,53],[62,52]]) {
    box(ctx,'#815e4d',x,y,3,1)
    box(ctx,'#d8b693',x,y-1,2,1)
  }
  for (const [x,y] of [[7,52],[11,54],[17,55],[28,57],[58,57],[64,55]]) {
    oval(ctx, '#345331', x, y, 3, 2)
    box(ctx, '#83a845', x-2, y-2, 3, 2)
  }
}

export function hudVine() {
  const ctx=canvas(34,22)
  stroke(ctx,'#4d6632',[[1,20],[5,10],[14,6],[23,3],[32,7]],2)
  for(const [x,y,direction] of [[5,12,-1],[8,8,1],[14,6,-1],[19,5,1],[24,4,-1],[29,6,1]]) {
    poly(ctx,'#314935',[[x-2,y],[x+direction*4,y-4],[x+direction*6,y-3],[x+direction*4,y+1],[x,y+2]])
    poly(ctx,'#92ad46',[[x,y],[x+direction*4,y-3],[x+direction*5,y-3],[x+direction*3,y+1]])
    box(ctx,'#c9d260',x+direction*3,y-2,2,1)
  }
  for(const [x,y] of [[7,12],[19,6],[29,8]]) {
    box(ctx,'#bb6a86',x-2,y,5,2)
    box(ctx,'#eb9fa9',x,y-2,2,6)
    box(ctx,'#ffe198',x,y,2,2)
  }
  return ctx.canvas.toDataURL()
}

export function flowers(ctx: CanvasRenderingContext2D, seed: number, x: number, y: number, size: number, variant = 0) {
  const rand = random(seed)
  const shades = [['#fff1c4','#e6a650','#fff7df'],['#ffb4bc','#d77a91','#f8d3e2'],['#d6c3f7','#9f83d0','#f5dcff']][variant]
  for (let i = 0; i < size; i++) {
    const xx = Math.round(x + (rand()-.5) * size * 2)
    const yy = Math.round(y + (rand()-.5) * size * .68)
    box(ctx, '#3d692f', xx, yy-3, 1, 4)
    box(ctx, '#add06a', xx-1, yy-1, 2, 1)
    box(ctx, shades[i%3], xx-1, yy-4, 3, 1)
    box(ctx, shades[(i+2)%3], xx, yy-5, 1, 3)
  }
}

export function rock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const p = (u: number, v: number): Point => [x + u * size / 12, y + v * size / 12]
  poly(ctx, '#565344', [p(-7,0),p(-5,-6),p(-1,-9),p(5,-8),p(8,-2),p(6,2),p(-2,3)])
  poly(ctx, '#979383', [p(-6,-1),p(-4,-6),p(-1,-8),p(4,-7),p(6,-4),p(2,-2),p(-2,-1)])
  poly(ctx, '#c1b9a0', [p(-4,-5),p(-1,-8),p(3,-7),p(2,-5),p(-2,-3)])
  poly(ctx, '#757364', [p(-5,0),p(-1,-2),p(5,-3),p(5,1),p(-2,2)])
}

function fence(ctx: CanvasRenderingContext2D, x: number, y: number, span = 30) {
  stroke(ctx, '#53392c', [[x,y-9],[x+span,y-6]], 3)
  stroke(ctx, '#d89553', [[x,y-9],[x+span,y-6]], 1)
  stroke(ctx, '#62422d', [[x,y-5],[x+span,y-2]], 2)
  for (let i = 0; i <= 3; i++) {
    const xx = x + Math.floor(i*span/3)
    box(ctx, '#62422d', xx-1, y-13+i, 4, 14)
    box(ctx, '#d69a56', xx, y-13+i, 2, 11)
    box(ctx, '#f5c587', xx, y-14+i, 2, 2)
  }
}

function bridge(ctx: CanvasRenderingContext2D, dock: boolean) {
  const width = dock ? 43 : 59
  poly(ctx, '#513d31', [[0,37],[24,24],[width,32],[width,43],[31,60],[4,49]])
  poly(ctx, '#b47749', [[0,36],[24,22],[width,30],[31,52],[4,46]])
  poly(ctx, '#d79455', [[3,36],[24,24],[width-1,30],[31,48],[5,44]])
  for (let i = 0; i < 7; i++) stroke(ctx, '#845033', [[3+i*4,36-i*2],[5+i*6,46-i*2]])
  if (!dock) {
    stroke(ctx, '#603c2a', [[2,32],[24,16],[width-1,23]], 3)
    stroke(ctx, '#e4ab64', [[2,32],[24,16],[width-1,23]])
  }
  for (const [x,y] of [[2,34],[23,22],[width-2,31],[30,51],[9,45]]) {
    box(ctx, '#4d392b', x-1, y-8, 5, dock ? 19 : 15)
    box(ctx, '#a4683e', x, y-8, 3, dock ? 17 : 13)
    box(ctx, '#e2aa69', x, y-9, 3, 3)
  }
}

function tent(ctx: CanvasRenderingContext2D) {
  oval(ctx, '#2e533a88', 33, 57, 27, 5)
  poly(ctx, '#684737', [[5,55],[22,25],[51,22],[61,48],[43,59],[23,59]])
  poly(ctx, '#e8c492', [[7,54],[23,26],[45,57],[23,58]])
  poly(ctx, '#fff0c1', [[24,26],[50,22],[59,46],[44,56]])
  poly(ctx, '#9b6745', [[16,54],[25,33],[37,55],[24,58]])
  poly(ctx, '#554037', [[21,56],[25,38],[32,55]])
  stroke(ctx, '#a77d57', [[28,26],[44,53],[59,46]])
  stroke(ctx, '#c79a68', [[9,54],[23,25],[40,59]], 2)
  stroke(ctx, '#6b563b', [[23,27],[19,22],[17,23]], 1)
  stroke(ctx, '#6b563b', [[55,34],[63,52],[65,53]], 1)
  box(ctx, '#d78a48', 24, 51, 5, 3)
}

function ruin(ctx: CanvasRenderingContext2D) {
  oval(ctx, '#2f553788', 34, 57, 23, 5)
  const arch: Point[] = [[14,57],[14,35],[18,27],[26,20],[39,19],[48,25],[53,33],[54,55],
    [44,57],[44,35],[40,29],[34,28],[28,30],[24,36],[24,56]]
  poly(ctx, '#616257', arch)
  poly(ctx, '#b5b39a', arch.map(([x,y]) => [x-3,y-2]))
  poly(ctx, '#ded6b5', [[12,34],[16,26],[24,19],[36,18],[44,21],[47,26],[37,23],[27,25],[19,30]])
  for (const [x,y] of [[11,39],[11,47],[42,37],[42,47],[16,25],[26,18],[39,19]]) {
    box(ctx, '#777666', x, y, 8, 1)
    box(ctx, '#779549', x+2, y+2, 5, 2)
  }
  rock(ctx, 18, 56, 7)
  rock(ctx, 50, 55, 7)
}

function garden(ctx: CanvasRenderingContext2D, variant: number) {
  poly(ctx, '#573c2c', [[6,45],[32,38],[57,48],[34,63],[6,56]])
  poly(ctx, '#a16c43', [[8,46],[32,40],[54,48],[34,61],[7,54]])
  for (let i=0; i<3; i++) stroke(ctx, '#785032', [[12+i*7,47-i*2],[32+i*6,56-i*3]], 2)
  for (let i=0; i<12; i++) {
    const x = 14 + (i%4)*8 + Math.floor(i/4)*3
    const y = 46 + Math.floor(i/4)*4 - (i%4)
    oval(ctx, '#3e6836', x, y, 3, 2)
    box(ctx, '#83ae4d', x-1, y-3, 2, 3)
    box(ctx, variant === 1 ? '#f5c85f' : '#df8c45', x, y, 2, 2)
  }
}

export function pathStone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, variant = 0) {
  const points: Point[] = [[x-w,y],[x-w+3,y-3],[x+w-2,y-4],[x+w,y-2],[x+w-1,y+1],[x-2,y+3],[x-w+1,y+2]]
  poly(ctx, '#a08757', points.map(([a,b]) => [a,b+1]))
  poly(ctx, ['#d5bd7e','#e5d3a3','#adaba5'][variant], points)
  box(ctx, '#f2dd9b', x-w+3, y-2, w-1, 1)
}

export function sprite(item: Item, variant: number) {
  const ctx = canvas(item === Item.Cottage ? 76 : 66, 68)
  switch (item) {
    case Item.Tree: tree(ctx, variant); break
    case Item.Pine: pine(ctx, variant); break
    case Item.Cottage: cottage(ctx, variant); break
    case Item.Fence: fence(ctx, 16, 54); break
    case Item.Flowers:
      oval(ctx, '#4d783e', 32, 56, 15, 4)
      flowers(ctx, 170, 33, 55, 15, variant)
      break
    case Item.Path:
      for (let i=0; i<5; i++) pathStone(ctx, 18 + i*6, 62 - i*4, 5, variant)
      break
    case Item.Rock:
      rock(ctx, 32, 54, 14)
      rock(ctx, 23, 57, 7)
      rock(ctx, 41, 57, 8)
      break
    case Item.Bridge:
    case Item.Dock: bridge(ctx, item === Item.Dock); break
    case Item.Tent: tent(ctx); break
    case Item.Ruin: ruin(ctx); break
    case Item.Garden: garden(ctx, variant); break
    case Item.Beacon:
      rock(ctx, 33, 56, 15)
      oval(ctx, '#56bfd0', 34, 48, 3, 4)
      box(ctx, '#c3ffff', 34, 47, 1, 3)
      break
  }
  return ctx.canvas
}

export function icon(name: string) {
  const ctx = canvas(16,16)
  const pale = '#fff0cc'
  const dark = '#3e2c27'
  if (name === 'gem') {
    poly(ctx,'#214052',[[8,0],[14,5],[15,10],[8,16],[1,11],[2,5]])
    poly(ctx,'#20a5d0',[[8,1],[13,6],[14,10],[8,14],[3,10],[3,6]])
    poly(ctx,'#8cf4f3',[[8,1],[8,7],[4,10],[3,6]])
    poly(ctx,'#277aa8',[[8,8],[13,6],[14,10],[8,14]])
    stroke(ctx,'#cfffee',[[8,3],[9,7],[6,9]])
  } else if (name === 'save') {
    poly(ctx, dark, [[1,1],[12,1],[15,4],[15,15],[1,15]])
    poly(ctx, pale, [[2,2],[11,2],[14,5],[14,14],[2,14]])
    box(ctx, '#93694b', 4,2,7,5)
    box(ctx, pale, 8,2,2,4)
    box(ctx, '#bb916d', 4,9,8,5)
    box(ctx, '#fff8e2', 5,10,6,3)
    box(ctx, '#d4ba91', 6,11,4,1)
  } else if (name === 'sun') {
    for (const [x,y] of [[7,0],[7,13],[1,7],[13,7],[3,3],[11,3],[3,11],[11,11]]) box(ctx,'#b57336',x,y,2,2)
    oval(ctx,'#b57336',7.5,7.5,5,5)
    oval(ctx,'#f5bc55',7.5,7.5,4,4)
    oval(ctx,'#ffe29a',6.5,6.5,2,2)
  } else if (name === 'xray') {
    poly(ctx, '#243845', [[1,4],[8,0],[15,4],[15,12],[8,16],[1,12]])
    for (let i=2; i>=0; i--) poly(ctx, ['#e1d3ff','#a8a4d7','#7d91bb'][i], [[2,4+i*4],[8,1+i*4],[14,4+i*4],[8,7+i*4]])
  } else if (name === 'pause') {
    box(ctx,dark,2,1,5,14)
    box(ctx,dark,9,1,5,14)
    box(ctx,pale,3,2,3,11)
    box(ctx,pale,10,2,3,11)
  } else if (name === 'hammer') {
    stroke(ctx,dark,[[2,14],[11,5]],5)
    stroke(ctx,'#bd7a37',[[2,14],[11,5]],2)
    poly(ctx,dark,[[4,3],[8,0],[16,7],[12,11]])
    poly(ctx,'#b9c8cb',[[5,3],[8,1],[14,7],[12,9]])
  } else if (name === 'book') {
    poly(ctx,dark,[[0,2],[5,1],[8,3],[11,1],[16,2],[16,14],[11,13],[8,15],[5,13],[0,14]])
    poly(ctx,pale,[[1,3],[5,2],[7,4],[7,13],[5,11],[1,12]])
    poly(ctx,'#dfb980',[[9,4],[11,2],[15,3],[15,12],[11,11],[9,13]])
  } else if (name === 'gear') {
    for (const [x,y] of [[6,0],[6,12],[0,6],[12,6],[2,2],[10,2],[2,10],[10,10]]) box(ctx,dark,x,y,4,4)
    oval(ctx,dark,8,8,7,7)
    oval(ctx,'#a9c0bd',8,8,5,5)
    oval(ctx,dark,8,8,2,2)
  } else if (name === 'erase') {
    poly(ctx,dark,[[0,10],[10,1],[15,5],[15,8],[7,15],[3,14]])
    poly(ctx,'#d88160',[[1,10],[10,2],[14,5],[5,13]])
    poly(ctx,'#f2d9bb',[[1,10],[4,8],[8,11],[5,14]])
  } else {
    poly(ctx,dark,[[2,1],[14,9],[9,10],[12,14],[9,16],[6,11],[3,14]])
    poly(ctx,'#fff8de',[[3,3],[11,8],[7,9],[10,14],[9,14],[6,9],[4,11]])
  }
  return ctx.canvas.toDataURL()
}

import { box,canvas,oval,poly,stroke } from './pixel'

export const landmarks={
  copy:{x:305,y:86,half:13,back:12},
  smart:{x:347,y:91,half:13,back:12},
  shrine:{x:204,y:113,half:8,back:7},
} as const

export function solidLandmark(x:number,y:number) {
  return Object.values(landmarks).some(p=>Math.abs(x-p.x)<p.half&&y>p.y-p.back&&y<p.y+3)
}

export function vaultArt(smart:boolean) {
  const c=canvas(40,44)
  const stone=smart?'#718896':'#966c50', lit=smart?'#bdc5b8':'#dfb980'
  oval(c,'#283d30a0',20,39,20,5)
  poly(c,'#342e32',[[1,38],[1,18],[8,10],[20,2],[33,10],[39,19],[39,39],[20,43]])
  poly(c,stone,[[3,37],[3,18],[11,11],[20,5],[32,12],[37,19],[37,38],[20,41]])
  poly(c,lit,[[4,17],[11,10],[20,4],[29,9],[36,16],[33,17],[20,9],[8,18]])
  poly(c,smart?'#203d4b':'#442c2b',[[9,35],[9,22],[12,17],[20,12],[28,17],[31,22],[31,35]])
  oval(c,smart?'#2a708787':'#954b2f99',20,30,10,5)
  for(const [x,y,w,h] of [[4,21,5,5],[31,21,5,5],[4,28,5,6],[31,28,5,6],[7,15,4,6],[28,15,5,6]]) {
    box(c,'#41383a',x-1,y-1,w+2,h+1)
    box(c,stone,x,y,w,h)
    box(c,lit,x,y,w,1)
    box(c,'#ded0ab80',x,y+1,1,h-2)
  }
  for(const [x,y,dx,dy] of [[9,12,3,4],[13,9,3,5],[25,10,-3,4],[31,14,-3,4]]) {
    stroke(c,'#584345',[[x,y],[x+dx,y+dy]])
    box(c,lit,x+1,y,2,1)
  }
  for(const [x,y] of [[4,21],[4,26],[4,32],[31,21],[31,26],[31,32],[9,12],[25,11]]) {
    box(c,lit,x,y,4,2);box(c,'#554441',x,y+2,5,1)
  }
  poly(c,'#483432',[[2,36],[19,34],[37,36],[37,39],[20,43],[2,39]])
  poly(c,'#bf935f',[[3,36],[20,35],[36,36],[20,40]])
  const hue=smart?'#61dbe7':'#f7b747'
  poly(c,'#3a3037',[[20,2],[25,7],[25,12],[20,16],[15,12],[15,7]])
  poly(c,hue,[[20,4],[24,8],[23,12],[20,14],[17,11],[17,7]])
  stroke(c,smart?'#c8fff3':'#fff0b0',[[20,5],[18,8],[19,11]])
  box(c,hue,6,28,2,3);box(c,hue,32,28,2,3)
  for(const x of [6,33]) {
    box(c,'#3b3033',x-2,24,4,6)
    box(c,hue+'6f',x-3,25,6,5)
    box(c,hue,x-1,25,2,4)
    box(c,'#fff2c0',x,26,1,2)
  }
  stroke(c,lit,[[5,37],[19,40],[33,37]])
  return c.canvas
}

export function shrineArt() {
  const c=canvas(30,37)
  oval(c,'#2f4a37a0',15,32,14,5)
  poly(c,'#555b51',[[2,29],[7,24],[23,24],[28,29],[27,34],[15,36],[3,33]])
  poly(c,'#b0af91',[[3,29],[9,24],[21,24],[27,29],[15,33]])
  poly(c,'#737c6c',[[7,26],[9,20],[21,20],[24,26],[15,30]])
  stroke(c,'#c8c6a3',[[8,25],[14,27],[22,25]])
  for(const [x,y] of [[4,30],[9,31],[14,33],[20,31],[25,29],[8,26],[22,26]]) {
    box(c,'#535b53',x,y,3,2)
    box(c,'#d2c6a2',x,y-1,3,1)
  }
  poly(c,'#284357',[[15,1],[22,9],[23,19],[16,26],[9,23],[7,13]])
  poly(c,'#219abf',[[15,3],[21,11],[21,19],[16,24],[10,21],[9,13]])
  poly(c,'#7be9ed',[[15,3],[17,12],[14,21],[10,18],[10,11]])
  poly(c,'#d6fff5',[[15,5],[15,12],[11,16],[11,11]])
  stroke(c,'#56b6d5',[[17,14],[20,12],[20,18],[16,23]])
  stroke(c,'#a0fff3',[[15,5],[17,10],[15,13],[18,16],[16,22]])
  box(c,'#d4ffff',13,12,2,2)
  box(c,'#91e7de',2,12,2,1);box(c,'#d8fff0',25,8,2,2)
  return c.canvas
}

export function vaultBanner(smart:boolean) {
  const c=canvas(15,34)
  const tint=smart?'#287f8a':'#a45935'
  const trim=smart?'#90e3d4':'#ffce6e'
  box(c,'#473127',1,1,2,31)
  box(c,'#b48350',1,1,1,31)
  box(c,'#53392b',0,3,15,3)
  box(c,'#e3b777',1,3,13,1)
  poly(c,'#353434',[[4,5],[14,5],[14,24],[9,21],[4,25]])
  poly(c,tint,[[5,6],[13,6],[13,22],[9,19],[5,23]])
  stroke(c,trim,[[6,8],[9,11],[12,8]])
  stroke(c,trim,[[6,12],[9,15],[12,12]])
  stroke(c,trim,[[6,16],[9,19],[12,16]])
  return c.canvas
}

export function visualFill(used:number,capacity:number) {
  return Math.max(0,Math.min(1,used/(Number.isFinite(capacity)?capacity:Math.max(64,used))))
}

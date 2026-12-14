import { box,canvas,oval,poly,stroke } from './pixel'

export const landmarks={
  copy:{x:316,y:88,half:13,back:12},
  smart:{x:354,y:101,half:13,back:12},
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
  return c.canvas
}

export function shrineArt() {
  const c=canvas(30,37)
  oval(c,'#2f4a37a0',15,32,14,5)
  poly(c,'#555b51',[[2,29],[7,24],[23,24],[28,29],[27,34],[15,36],[3,33]])
  poly(c,'#b0af91',[[3,29],[9,24],[21,24],[27,29],[15,33]])
  poly(c,'#737c6c',[[7,26],[9,20],[21,20],[24,26],[15,30]])
  stroke(c,'#c8c6a3',[[8,25],[14,27],[22,25]])
  poly(c,'#284357',[[15,1],[22,9],[23,19],[16,26],[9,23],[7,13]])
  poly(c,'#219abf',[[15,3],[21,11],[21,19],[16,24],[10,21],[9,13]])
  poly(c,'#7be9ed',[[15,3],[17,12],[14,21],[10,18],[10,11]])
  poly(c,'#d6fff5',[[15,5],[15,12],[11,16],[11,11]])
  stroke(c,'#56b6d5',[[17,14],[20,12],[20,18],[16,23]])
  box(c,'#91e7de',2,12,2,1);box(c,'#d8fff0',25,8,2,2)
  return c.canvas
}

export function visualFill(used:number,capacity:number) {
  return Math.max(0,Math.min(1,used/(Number.isFinite(capacity)?capacity:Math.max(64,used))))
}

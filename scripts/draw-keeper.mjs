import { mkdirSync,writeFileSync } from 'node:fs'
import { deflateSync,crc32 } from 'node:zlib'

const pixels=Buffer.alloc(96*(1+64*4))
const colors=['','#2c2527','#533535','#805339','#b1764e','#efab78','#ffd098','#f5dfb4','#ba986f','#3a5841','#709257','#55433e','#946243','#276784','#56c8d9','#cbf7ec']
for (let row=0;row<4;row++) for (let frame=0;frame<4;frame++) {
  const side=row===1||row===2, back=row===3
  const flip=row===2
  const bob=frame===2?-1:0
  function rect(x,y,w,h,c) {
    for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) {
      const at=(row*24+j)*257+1+(frame*16+(flip?15-i:i))*4
      const hex=colors[c]
      for(let k=0;k<3;k++) pixels[at+k]=parseInt(hex.slice(1+k*2,3+k*2),16)
      pixels[at+3]=255
    }
  }
  const left=frame===1?2:frame===3?0:1,right=frame===3?2:frame===1?0:1
  rect(4,17,4,4+left,1);rect(8,17,4,4+right,1)
  rect(5,17,2,2+left,11);rect(9,17,2,2+right,11)
  rect(4,19+left,3,1,12);rect(9,19+right,3,1,12)
  rect(3,10+bob,10,8,1);rect(4,10+bob,8,7,8);rect(5,11+bob,5,5,7)
  rect(3,12+bob,2,4,7);rect(11,12+bob,2,4,8)
  rect(3,15+bob,2,2,5);rect(11,15+bob,2,2,5)
  rect(4,9+bob,8,3,9);rect(5,10+bob,6,1,10)
  if(side||back) {
    const bag=side?9:5
    rect(bag,10+bob,5,8,1);rect(bag,11+bob,4,6,12)
    rect(bag+1,14+bob,3,2,3);rect(bag+2,15+bob,1,1,6)
  }
  rect(4,2+bob,8,8,1);rect(3,4+bob,10,5,1);rect(5,1+bob,6,2,2)
  rect(4,3+bob,8,6,3);rect(5,2+bob,5,2,4)
  rect(4,4+bob,3,1,4)
  if(!back) {
    rect(4,6+bob,side?6:8,3,5);rect(5,6+bob,side?4:6,2,6)
    rect(5,6+bob,1,2,1)
    if(!side) rect(10,6+bob,1,2,1)
    rect(6,9+bob,4,1,5)
    rect(4,5+bob,3,1,2);rect(10,4+bob,2,2,2)
  }
  const cx=side?12:back?8:12
  rect(cx-1,9+bob,3,4,13);rect(cx,8+bob,1,5,14);rect(cx-1,10+bob,2,2,14)
  rect(cx,9+bob,1,2,15)
}
const chunk=(type,data)=>{
  const tag=Buffer.from(type), length=Buffer.alloc(4), check=Buffer.alloc(4)
  length.writeUInt32BE(data.length);check.writeUInt32BE(crc32(Buffer.concat([tag,data])))
  return Buffer.concat([length,tag,data,check])
}
const header=Buffer.alloc(13)
header.writeUInt32BE(64);header.writeUInt32BE(96,4);header[8]=8;header[9]=6
mkdirSync('public/art/characters',{recursive:true})
writeFileSync('public/art/characters/player.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]))

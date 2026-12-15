import type { Island } from './island'
import { landmarks } from './landmarks'
import { storageStates } from './xray-model'
import { storyMap, type StorySession } from './story-session'

const garden={x:165,y:147}
const square={x:193,y:123}
const bridge={x:238,y:123}
const harbor={x:215,y:123}
const path={x:173,y:128}
const panorama={x:212,y:112}
const vaults={x:326,y:94}
const shrine={x:landmarks.shrine.x,y:landmarks.shrine.y+2}
const shots=[
  {focus:path,walk:path,zoom:1.08},
  {focus:garden,walk:garden,zoom:1.17},
  {focus:shrine,walk:square,zoom:1.27,mark:0x7af3ed},
  {focus:shrine,zoom:1.17,mark:0x7af3ed},
  {focus:garden,walk:garden,zoom:1.21,mark:0xffc86f},
  {focus:vaults,zoom:1.21},
  {focus:bridge,walk:{x:313,y:118},zoom:1.15},
  {focus:vaults,zoom:1.15,mark:0xffb850},
  {focus:panorama,zoom:1},
  {focus:panorama,zoom:1},
  {focus:harbor,zoom:1.11,mark:0x7af3ed},
  {focus:panorama,zoom:1},
  {focus:panorama,zoom:.93},
] as const

export function showStoryScene(island:Island,index:number,session:StorySession,evidence:HTMLElement) {
  const shot=shots[index]
  island.setWorld(session.world)
  island.setVaultUsage(session.storage.copy.used,session.storage.smart.used,session.storage.copy.capacity)
  island.setStoryStorm(index===8||index===9)
  island.setOverlay(null)
  island.directStory(shot.focus,shot.zoom,'walk' in shot?shot.walk:undefined,'mark' in shot?shot.mark:undefined)
  if(index===8) island.showStorm(session.scars)
  if(index===10) island.showRecovery()
  evidence.replaceChildren()
  evidence.hidden=false

  const attempt=session.attempts.at(-1)
  if ([3,5,7].includes(index)&&attempt) {
    const {copy,smart}=session.storage
    evidence.innerHTML='<strong>Memory '+attempt.id+'</strong>'
      +'<span>Copy Vault · '+copy.used+' / '+copy.capacity
      +(attempt.copy.accepted?' · '+attempt.copy.needed+' copied':' · Rejected ('+attempt.copy.needed+' needed, '+attempt.copy.freeBefore+' free)')+'</span>'
      +'<span>Smart Vault · '+smart.used+' / '+smart.capacity+' · '+attempt.smart.needed+' new, '+attempt.smart.reused+' reused</span>'
  } else if (index===8) {
    evidence.textContent=session.scars.length+' plots damaged. Stored memories are safe.'
  } else if (index===9&&session.previews) {
    const {copy,smart,copyLost,smartLost}=session.previews
    const layout=document.createElement('div')
    layout.className='story-pair'
    for (const [title,tiles,lost] of [['Copy · Memory B',copy,copyLost],['Smart · Memory C',smart,smartLost]] as const) {
      const figure=document.createElement('figure')
      const image=new Image()
      image.alt=''
      image.src=island.mapThumbnail(storyMap,tiles,true)??''
      const caption=document.createElement('figcaption')
      caption.textContent=title+' · '+lost+' plots lost'
      figure.append(image,caption)
      layout.append(figure)
    }
    evidence.append('Verified recovery previews',layout)
  } else if (index===10&&session.verifiedDigest) {
    evidence.textContent='Smart Vault restored Memory C. SHA-256 verified. All 64 blocks match the pre-storm island.'
  } else if (index===11&&attempt&&session.reference) {
    const {index:cell,memories}=session.reference
    island.setOverlay({states:storageStates(session.storage,'smart',attempt,attempt.smart.hashes),selected:cell})
    evidence.textContent='Smart C · '+attempt.smart.needed+' new, '+attempt.smart.reused+' reused. Block '+(cell+1)+' is referenced by '+memories.join(', ')+'.'
  } else evidence.hidden=true
}

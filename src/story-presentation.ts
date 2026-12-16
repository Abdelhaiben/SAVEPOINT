import type { Island } from './island'
import { landmarks } from './landmarks'
import { storageStates } from './xray-model'
import { storyMap, type StorySession } from './story-session'
import { center } from './terrain'

// The calendar is scene presentation. Vaults receive the same world records in every season.
export const storySeason=(index:number)=>index<7?'spring':index<12?'winter':'spring'

const garden={x:165,y:147}
const square={x:193,y:123}
const path={x:173,y:128}
const panorama={x:212,y:112}
const vaults={x:326,y:72}
const shrine={x:landmarks.shrine.x,y:landmarks.shrine.y+2}
const transfer={x:277,y:88}
const shots=[
  {focus:panorama,walk:path,span:400},
  {focus:garden,walk:garden,span:128},
  {focus:shrine,walk:square,span:135,mark:0x7af3ed},
  {focus:transfer,span:202},
  {focus:garden,walk:garden,span:124},
  {focus:transfer,span:202},
  {focus:{x:313,y:107},walk:{x:313,y:118},span:176},
  {focus:transfer,span:202},
  {focus:{x:313,y:108},span:110},
  {focus:shrine,walk:square,span:140,mark:0x7af3ed},
  {focus:shrine,span:158,mark:0x7af3ed},
  {focus:panorama,span:394},
  {focus:panorama,span:424},
] as const

// Fractions are relative to the active recording, so pauses and replay stay in sync.
export function storyBeat(island:Island,index:number,t:number,session:StorySession) {
  const close=(face=0)=>island.frameStory('actor',104,64,face)
  const wide=()=>island.frameStory(panorama,414,210)
  const magic=()=>island.frameStory({x:200,y:101},94,68,3)
  const gates=()=>island.frameStory(vaults,126,78,3)
  switch(index) {
    case 0: if(t>.55) island.frameStory({x:154,y:101},205,119)
      else if(t>.025) close()
      break
    case 1: if(t<.28) island.frameStory({x:146,y:105},141,104,3)
      else if(t<.72) island.frameStory({x:133,y:144},134,73,1)
      else close()
      break
    case 2: case 9: if(t<.74) magic()
      else close()
      break
    case 3: case 5: if(t>.19) gates()
      break
    case 4: case 6: {
      const [x,y]=center(session.changedCells[0])
      island.stageVillage(session.changedCells,index===6,t)
      if(t<.27) island.frameStory({x,y:y-5},134,85,3)
      else island.frameStory({x:226,y:134},322,174,3)
      break
    }
    case 7: if(t>.66) island.frameStory({x:347,y:73},88,72)
      else if(t>.15) island.frameStory({x:305,y:70},88,72)
      break
    case 8: if(t>.23) wide()
      else close()
      break
    case 10: if(t>.75) close()
      else if(t>.12) wide()
      break
    case 11: if(t>.72) { if(island.storyInspecting) island.setOverlay(null); close() }
      break
    case 12: if(t>.65) close()
      else wide()
  }
}

export function showStoryScene(island:Island,index:number,session:StorySession,evidence:HTMLElement) {
  const shot=shots[index]
  const season=storySeason(index)
  const map=season==='winter'?'classic':storyMap
  island.setMap(map)
  island.setWorld(session.world)
  if(index===4||index===6) island.stageVillage(session.changedCells,index===6,0)
  if(index===7||(index===12&&session.verifiedDigest)) island.stageVillage(session.changedCells,true,1)
  island.setVaultUsage(session.storage.copy.used,session.storage.smart.used,session.storage.copy.capacity)
  island.setStoryStorm(index===8||index===9)
  island.setOverlay(null)
  island.directStory(shot.focus,shot.span,'walk' in shot?shot.walk:undefined,'mark' in shot?shot.mark:undefined)
  if(index===8) island.showStorm(session.scars)
  if(index===10) island.showRecovery()
  evidence.replaceChildren()
  evidence.hidden=false
  delete evidence.dataset.rejected
  evidence.classList.toggle('recovery-comparison',index===9)

  const attempt=session.attempts.at(-1)
  if ([3,5,7].includes(index)&&attempt) {
    const {copy,smart}=session.storage
    evidence.dataset.rejected=String(!attempt.copy.accepted)
    evidence.innerHTML='<strong>Memory '+attempt.id+'</strong>'
      +'<span>Copy Vault · '+copy.used+' / '+copy.capacity
      +(attempt.copy.accepted?' · '+attempt.copy.needed+' copied':' · Rejected ('+attempt.copy.needed+' needed, '+attempt.copy.freeBefore+' free)')+'</span>'
      +'<span>Smart Vault · '+smart.used+' / '+smart.capacity+' · '+attempt.smart.needed+' new, '+attempt.smart.reused+' reused</span>'
  } else if (index===8) {
    evidence.textContent=session.scars.length+' plots damaged. Stored memories are safe.'
  } else if (index===9&&session.previews) {
    const {copy,smart,copyLost,smartLost,copyId,smartId,copyChanged,smartChanged}=session.previews
    const layout=document.createElement('div')
    layout.className='story-pair'
    const heading=document.createElement('strong')
    heading.textContent='What each vault can restore'
    for (const outcome of [
      {kind:'copy',title:'Full Backup',id:copyId,tiles:copy,lost:copyLost,changed:copyChanged},
      {kind:'smart',title:'Incremental Snapshot',id:smartId,tiles:smart,lost:smartLost,changed:smartChanged},
    ]){
      const {kind,title,id,tiles,lost,changed}=outcome
      const figure=document.createElement('figure')
      figure.className=kind
      const image=new Image()
      image.alt=lost?title+' recovery with differing plots outlined':title+' recovery matching the pre-storm village'
      image.src=island.mapThumbnail(map,tiles,false,false,changed)??''
      const caption=document.createElement('figcaption')
      const name=document.createElement('b')
      name.textContent=title+' · Memory '+id
      const result=document.createElement('span')
      result.textContent=lost+' plots lost'+(lost?'':' · All edits retained')
      caption.append(name,result)
      figure.append(image,caption)
      layout.append(figure)
    }
    const note=document.createElement('small')
    note.textContent='SHA-256 verified in both vaults. Outlines show differences from just before the storm.'
    evidence.append(heading,layout,note)
  } else if (index===10&&session.verifiedDigest) {
    evidence.textContent='Smart Vault restored Memory C. SHA-256 verified. All 64 blocks match the pre-storm island.'
  } else if (index===11&&attempt&&session.reference) {
    const {index:cell,memories}=session.reference
    island.setOverlay({states:storageStates(session.storage,'smart',attempt,attempt.smart.hashes),selected:cell})
    evidence.textContent='Smart C · '+attempt.smart.needed+' new, '+attempt.smart.reused+' reused. Block '+(cell+1)+' is referenced by '+memories.join(', ')+'.'
  } else if(index===4||index===6) {
    evidence.textContent=session.changedCells.length+' plots changed · '+(index===4?'Garden':'Festival')
  } else evidence.hidden=true
}

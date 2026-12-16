import {expect,test,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {readFileSync} from 'node:fs'

const manifest=JSON.parse(readFileSync(new URL('../src/story-data.json',import.meta.url),'utf8')) as typeof import('../src/story-data.json')

declare global {
  interface Window { storyTestVoices: HTMLAudioElement[]; allowStoryVoice: boolean }
}

const panel=(page:Page)=>page.locator('#story-panel')
const control=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
const path='screenshots/story'
const shot=(page:Page,name:string)=>page.screenshot({path:path+'/'+name+'.png'})

async function begin(page:Page) {
  await control(page,'Story Mode').click()
  await expect(page.getByRole('dialog',{name:manifest.title})).toBeVisible()
  await control(page,'Begin story').click()
  await expect(panel(page)).toBeVisible()
}

test('the real recordings drive all 13 scenes and preserve the regular save',async({page})=>{
  test.setTimeout(145_000)
  await mkdir(path,{recursive:true})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.addInitScript(()=>{
    const NativeAudio=window.Audio
    const voices: HTMLAudioElement[]=[]
    Object.assign(window,{storyTestVoices:voices})
    window.Audio=new Proxy(NativeAudio,{construct(target,args) {
      const audio=Reflect.construct(target,args) as HTMLAudioElement
      if(String(args[0]).includes('/voice/')) {
        audio.playbackRate=4
        audio.addEventListener('loadedmetadata',()=>{audio.dataset.duration=String(audio.duration)})
        voices.push(audio)
      }
      return audio
    }})
  })
  await page.goto('/#play')
  await control(page,'Save World').click()
  await expect(page.getByRole('status')).toContainText('Memory A saved')
  await expect(page.locator('#local-status')).toHaveAttribute('data-state','saved')
  await control(page,'Pause and settings').click()
  await control(page,'Main menu').click()
  await begin(page)
  const stages: Record<number,string>={0:'opening',2:'shrine',7:'comparison',8:'storm',9:'recovery-previews',10:'rewind'}
  for (const [index,scene] of manifest.scenes.entries()) {
    await expect(panel(page)).toHaveAttribute('data-scene',scene.id,{timeout:20000})
    await expect(panel(page)).toHaveAttribute('data-phase','voice')
    await expect(page.locator('#story-caption')).toHaveText(scene.subtitle)
    await expect(panel(page)).toHaveAttribute('data-season',index>=7&&index<12?'winter':'spring')
    if(stages[index]) await shot(page,stages[index]+'-desktop')
    if(index===0) {
      await page.waitForFunction(()=>(window.storyTestVoices[0]?.currentTime??0)>.15)
      await expect(page.locator('canvas')).not.toHaveAttribute('data-keeper','165,124')
      await control(page,'Pause').click()
      const time=await page.evaluate(readVoiceTime)
      await expect.poll(()=>page.evaluate(readVoiceTime)).toBe(time)
      await control(page,'Resume').click()
    }
    if(index===7) await expect(page.locator('#story-evidence')).toContainText('72 / 160 · 4 new, 60 reused')
    if(index===9) {
      await expect(page.locator('#story-evidence .copy')).toContainText('Full Backup · Memory B')
      await expect(page.locator('#story-evidence .smart')).toContainText('Incremental Snapshot · Memory C')
      await expect(page.locator('#story-evidence .story-pair img')).toHaveCount(2)
      await expect(page.locator('#story-evidence')).toContainText('4 plots lost')
      await expect(page.locator('#story-evidence')).toContainText('0 plots lost')
    }
    if(index===10) await expect(page.locator('#story-evidence')).toContainText('SHA-256 verified')
  }
  await expect(panel(page)).toHaveAttribute('data-phase','complete')
  await shot(page,'ending-desktop')
  const durations=await page.evaluate(()=>{
    const voices=window.storyTestVoices
    return voices.map(v=>Number(v.dataset.duration))
  })
  expect(durations).toHaveLength(13)
  durations.forEach((duration,index)=>expect(Math.abs(duration-manifest.scenes[index].durationSeconds)).toBeLessThan(.2))
  await control(page,'Explore').click()
  await expect(page.locator('#observatory')).toContainText('72 / 160')
  await control(page,'Leave story island').click()
  await control(page,'Continue island').click()
  await expect(page.locator('#observatory')).toContainText('64 / 160')
  await page.reload()
  await expect(page.locator('#observatory')).toContainText('64 / 160')
})

function readVoiceTime() {
  const voice=window.storyTestVoices[0]
  return voice?.currentTime??0
}

test('portrait playback failure, repeat, next, restart and exit remain usable',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await mkdir(path,{recursive:true})
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function() {
      if(!window.allowStoryVoice&&this.src.includes('/voice/')) return Promise.reject(new DOMException('Blocked','NotAllowedError'))
      return play.call(this)
    }
  })
  await page.goto('/')
  await begin(page)
  for(const [index,scene] of manifest.scenes.entries()) {
    await expect(panel(page)).toHaveAttribute('data-scene',scene.id)
    await expect(panel(page)).toHaveAttribute('data-phase',index===0?'captions':'voice',{timeout:10000})
    if([0,2,7,8,9,10].includes(index)) await shot(page,scene.id+'-mobile')
    if(index===0) {
      await page.evaluate(()=>{window.allowStoryVoice=true})
      await control(page,'Continue in captions').click()
      continue
    }
    if(index===3) {
      await expect(page.locator('#story-evidence')).toContainText('64 / 160')
      await control(page,'Repeat dialogue').click()
      await expect(panel(page)).toHaveAttribute('data-phase','voice')
      await expect(page.locator('#story-evidence')).toContainText('64 / 160')
    }
    await control(page,'Next scene').click()
  }
  await expect(panel(page)).toHaveAttribute('data-phase','complete')
  await shot(page,'13-goodbye-mobile')
  await page.setViewportSize({width:1280,height:720})
  await shot(page,'ending-desktop')
  await page.setViewportSize({width:390,height:844})
  await control(page,'Replay story').click()
  await expect(panel(page)).toHaveAttribute('data-scene','01-welcome')
  await control(page,'Exit story').click()
  await expect(panel(page)).toBeHidden()
  await expect(control(page,'Story Mode')).toBeVisible()
})

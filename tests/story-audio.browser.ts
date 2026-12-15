import {expect,test} from '@playwright/test'
import {readFileSync} from 'node:fs'

const manifest=JSON.parse(readFileSync(new URL('../src/story-data.json',import.meta.url),'utf8')) as typeof import('../src/story-data.json')

test('all runtime MP3s decode and the draft narration edges can be reviewed',async({page})=>{
  await page.goto('/')
  const paths=[...new Set([
    ...manifest.scenes.map(scene=>scene.voice),...Object.values(manifest.music),...Object.values(manifest.sfx),
  ])]
  const report=await page.evaluate(async files=>{
    const decoder=new OfflineAudioContext(1,1,8000)
    const entries=[]
    for (const path of files) {
      const response=await fetch(new URL('audio/story/'+path,document.baseURI))
      if(!response.ok) throw new Error(path+' could not be loaded')
      const decoded=await decoder.decodeAudioData(await response.arrayBuffer())
      const samples=decoded.getChannelData(0)
      const count=Math.round(decoded.sampleRate*.025)
      const rms=(offset:number)=>{
        let power=0
        for(let i=0;i<count;i++) power+=samples[offset+i]**2
        return Math.sqrt(power/count)
      }
      entries.push({path,seconds:decoded.duration,opening:rms(0),ending:rms(samples.length-count),
        edgeStep:Math.abs(samples[0]-samples[samples.length-1])})
    }
    return entries
  },paths)
  expect(report).toHaveLength(29)
  for (const scene of manifest.scenes) {
    const clip=report.find(entry=>entry.path===scene.voice)!
    expect(Math.abs(scene.durationSeconds-clip.seconds)).toBeLessThan(.2)
  }
  const active=report.filter(entry=>entry.path.startsWith('voice/')&&(entry.opening>.013||entry.ending>.013))
  console.log('Draft clips with signal at a 25 ms edge (listening priority):',active.map(entry=>entry.path).join(', ')||'none')
  console.log('Loop endpoint sample steps:',report.filter(entry=>entry.path.startsWith('music/')||/rain-loop|village-ambience/.test(entry.path))
    .map(entry=>entry.path+' '+entry.edgeStep.toFixed(4)).join(', '))
})

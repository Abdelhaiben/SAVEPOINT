import { StoryAudio } from './story-audio'
import { StorySession, story } from './story-session'

type Scene=(typeof story.scenes)[number]
type Phase='action'|'staging'|'voice'|'captions'|'hold'|'complete'|'error'
type StoryView={
  scene(index:number,scene:Scene,session:StorySession):void
  beat(index:number,fraction:number,session:StorySession):void
  moving():boolean
  skipMotion():void
  pause(value:boolean):void
  phase(value:Phase, message?:string):void
}
const music:Record<string,string>=story.music

export class StoryDirector {
  readonly session=new StorySession()
  readonly audio=new StoryAudio()
  private index=-1
  private phase:Phase='action'
  private elapsed=0
  private frame=0
  private last=0
  private active=true
  private skipping=false
  private paused=false
  private speechToken=0
  private lastPosition=0
  private stalled=0
  constructor(private readonly view:StoryView) {}

  start() {
    this.audio.score(story.music.menu)
    this.audio.atmosphere(story.music.ambience)
    void this.enter()
    this.frame=requestAnimationFrame(this.tick)
  }

  private change(phase:Phase,message?:string) {
    this.phase=phase
    this.elapsed=0
    this.view.phase(phase,message)
  }

  private async enter() {
    if (!this.active) return
    this.audio.clearCues()
    this.index++
    const scene=story.scenes[this.index]
    if (!scene) {
      this.change('complete')
      return
    }
    this.change('action')
    try {
      await this.session.enter(this.index)
      if (!this.active) return
      this.audio.score(music[scene.music])
      this.audio.atmosphere(this.index>=8&&this.index<10?'sfx/rain-loop.mp3':story.music.ambience)
      this.view.scene(this.index,scene,this.session)
      this.change('staging')
      if(this.skipping) this.skip()
    } catch(error) {
      if(!this.active) return
      this.audio.stop()
      this.change('error',error instanceof Error?error.message:'The scene could not be verified.')
    }
  }

  private speak() {
    const token=++this.speechToken
    this.lastPosition=this.stalled=0
    this.change('voice')
    this.audio.speak(story.scenes[this.index].voice,
      ()=>{if(this.active&&token===this.speechToken) this.change('hold')},
      ()=>{if(this.active&&token===this.speechToken) this.change('captions','Audio unavailable. Read the caption, then continue.')})
  }

  private tick=(now:number)=>{
    if(!this.active) return
    const delta=this.last?Math.min(100,now-this.last):0
    this.last=now
    if(!this.paused) {
      this.elapsed+=delta
      this.audio.walking(this.view.moving())
      this.audio.tick(delta)
      if(this.phase==='staging'&&(!this.view.moving()||this.index<=2)&&this.elapsed>=650) this.speak()
      else if(this.phase==='voice') {
        this.view.beat(this.index,this.audio.fraction,this.session)
        // A media element may pause at its natural end before dispatching ended.
        // Only fall back after sustained lack of progress, including slow starts.
        const position=this.audio.fraction
        this.stalled=position===this.lastPosition?this.stalled+delta:0
        this.lastPosition=position
        if(this.stalled>5000) {
          this.speechToken++
          this.audio.stopVoice()
          this.change('captions','Audio stopped. Read the caption, then continue.')
        }
      } else if(this.phase==='hold'&&this.elapsed>=story.scenes[this.index].holdAfterSeconds*1000) void this.enter()
    }
    this.frame=requestAnimationFrame(this.tick)
  }

  togglePause() {
    this.paused=!this.paused
    this.audio.setPaused(this.paused)
    this.view.pause(this.paused)
    return this.paused
  }

  repeat() {
    if(this.phase==='voice'||this.phase==='hold'||this.phase==='captions') this.speak()
  }

  skipDialogue() {
    if(this.phase!=='voice'&&this.phase!=='captions') return
    this.speechToken++
    this.audio.stopVoice()
    this.change('hold')
  }

  skip() {
    if(this.phase==='action') {this.skipping=true;return}
    if(this.phase==='error'||this.phase==='complete') return
    this.skipping=false
    this.speechToken++
    this.audio.stopVoice()
    this.view.skipMotion()
    void this.enter()
  }

  stop() {
    this.active=false
    this.speechToken++
    cancelAnimationFrame(this.frame)
    this.audio.stop()
  }
}

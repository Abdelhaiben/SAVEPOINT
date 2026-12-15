export const storyAudioUrl=(path:string)=>import.meta.env.BASE_URL+'audio/story/'+path

type Channel='voice'|'music'|'effects'
type Track={media:HTMLAudioElement; path:string; channel:Channel; gain:number; target:number}

export class StoryAudio {
  private tracks=new Set<Track>()
  private music?:Track
  private ambience?:Track
  private voice?:Track
  private steps?:Track
  private musicPath?:string
  private paused=false
  private duck=1
  muted=false
  volumes={voice:.95,music:.42,effects:.48}

  private add(path:string,channel:Channel,loop=false,gain=1) {
    const media=new Audio(storyAudioUrl(path))
    media.loop=loop
    const track={media,path,channel,gain,target:gain}
    this.tracks.add(track)
    this.volume(track)
    return track
  }

  private volume(track:Track) {
    track.media.volume=this.muted?0:Math.max(0,Math.min(1,
      track.gain*this.volumes[track.channel]*(track.channel==='voice'?1:track.channel==='music'?this.duck:Math.sqrt(this.duck))))
  }

  private play(track:Track) {
    if (!this.paused) return track.media.play()
    return Promise.resolve()
  }

  cue(path:string) {
    const track=this.add('sfx/'+path+'.mp3','effects')
    track.media.addEventListener('ended',()=>this.remove(track),{once:true})
    void this.play(track).catch(()=>this.remove(track))
  }

  atmosphere(path?:string) {
    if (this.ambience?.media.src.endsWith('/'+path)) return
    if (this.ambience) this.ambience.target=0
    this.ambience=path?this.fadeIn(path,'effects',.43):undefined
  }

  walking(value:boolean) {
    if(value&&!this.steps) this.steps=this.fadeIn('sfx/grass-step.mp3','effects',.65)
    if(!value&&this.steps) {
      this.steps.target=0
      this.steps=undefined
    }
  }

  score(path:string) {
    if (path===this.musicPath) return
    this.musicPath=path
    if (this.music) this.music.target=0
    this.music=this.fadeIn(path,'music',1)
  }

  private fadeIn(path:string,channel:'music'|'effects',level:number) {
    const track=this.add(path,channel,true,0)
    track.target=level
    void this.play(track).catch(()=>this.remove(track))
    return track
  }

  speak(path:string, done:()=>void, failed:()=>void) {
    this.stopVoice()
    const voice=this.voice=this.add(path,'voice')
    voice.media.addEventListener('ended',()=>{
      if(this.voice!==voice) return
      this.stopVoice()
      done()
    },{once:true})
    const error=()=>{
      if(this.voice!==voice) return
      this.stopVoice()
      failed()
    }
    voice.media.addEventListener('error',error,{once:true})
    void this.play(voice).catch(error)
  }

  get fraction() {
    const media=this.voice?.media
    return media && Number.isFinite(media.duration) && media.duration ? media.currentTime/media.duration : 0
  }

  clearCues() {
    for(const track of this.tracks) if(track.channel==='effects'&&!track.media.loop&&track!==this.ambience) this.remove(track)
  }

  setPaused(paused:boolean) {
    this.paused=paused
    for (const track of this.tracks) {
      if (paused) track.media.pause()
      else void this.play(track).catch(()=>{if(track!==this.voice) this.remove(track)})
    }
  }

  tick(delta:number) {
    const blend=Math.min(1,delta/380)
    this.duck+=((this.voice?.media.paused===false?.36:1)-this.duck)*blend
    for (const track of this.tracks) {
      track.gain+=(track.target-track.gain)*blend
      this.volume(track)
      if (track.target===0&&track.gain<.008) this.remove(track)
    }
    this.music=this.loop(this.music)
    this.ambience=this.loop(this.ambience)
  }

  private loop(track:Track|undefined) {
    if (!track||track.channel==='voice'||!this.tracks.has(track)||track.media.paused||!Number.isFinite(track.media.duration)
      ||track.media.duration-track.media.currentTime>.42) return track
    const next=this.fadeIn(track.path,track.channel,track.target)
    track.media.loop=false
    track.target=0
    return next
  }

  stopVoice() {
    const voice=this.voice
    this.voice=undefined
    if (voice) this.remove(voice)
  }

  stop() {
    this.stopVoice()
    for (const track of this.tracks) this.remove(track)
    this.music=undefined
    this.ambience=undefined
    this.steps=undefined
    this.musicPath=undefined
    this.paused=false
  }

  private remove(track:Track) {
    this.tracks.delete(track)
    track.media.pause()
    track.media.removeAttribute('src')
    track.media.load()
  }
}

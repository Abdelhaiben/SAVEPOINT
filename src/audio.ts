const cueNotes = {
  save:[392,523,659], delete:[293,196], storm:[65,43], recover:[330,440,587,660],
  blocked:[247,185],
} as const
type Cue = keyof typeof cueNotes

// Supply a licensed local URL to opt into an ambience loop.
export class IslandAudio {
  private context?: AudioContext
  private master?: GainNode
  private effects?: GainNode
  private ambience?: GainNode
  private loop?: Promise<void>
  private enabled=false

  constructor(private readonly ambienceUrl?: string) {
    document.addEventListener('visibilitychange',()=>{
      if (document.hidden||!this.enabled) void this.context?.suspend().catch(()=>{})
      else if (this.context) void this.context.resume().catch(()=>{})
    })
  }

  setEnabled(enabled: boolean) {
    this.enabled=enabled
    if (!enabled&&this.context&&this.master) {
      this.master.gain.value=0
      void this.context.suspend().catch(()=>{})
    }
  }

  async unlock() {
    if (!this.enabled||document.hidden) return
    try {
      if (!this.context) {
        const context=new AudioContext()
        this.context=context
        this.master=context.createGain()
        this.master.connect(context.destination)
        this.effects=context.createGain()
        this.effects.gain.value=.65
        this.effects.connect(this.master)
        this.ambience=context.createGain()
        this.ambience.gain.value=.16
        this.ambience.connect(this.master)
      }
      this.master!.gain.value=1
      await this.context.resume()
      if (this.enabled&&this.ambienceUrl&&!this.loop) {
        this.loop=this.startLoop(this.context,this.ambienceUrl,this.ambience!)
          .catch(()=>{this.loop=undefined})
      }
    } catch {
      // Sound remains optional when playback is restricted.
    }
  }

  play(cue: Cue) {
    const context=this.context
    const bus=this.effects
    if (!this.enabled||!context||!bus||context.state!=='running'||document.hidden) return
    cueNotes[cue].forEach((frequency,index)=>{
      const start=context.currentTime+index*.075
      const oscillator=context.createOscillator()
      const volume=context.createGain()
      oscillator.type='triangle'
      oscillator.frequency.value=frequency
      volume.gain.setValueAtTime(.001,start)
      volume.gain.exponentialRampToValueAtTime(.05,start+.025)
      volume.gain.exponentialRampToValueAtTime(.001,start+.22)
      oscillator.connect(volume).connect(bus)
      oscillator.onended=()=>{oscillator.disconnect();volume.disconnect()}
      oscillator.start(start)
      oscillator.stop(start+.23)
    })
  }

  private async startLoop(context: AudioContext,url: string,bus: GainNode) {
    const response=await fetch(url)
    if (!response.ok) throw new Error('Ambience unavailable.')
    const source=context.createBufferSource()
    source.buffer=await context.decodeAudioData(await response.arrayBuffer())
    source.loop=true
    source.connect(bus)
    source.start()
  }
}

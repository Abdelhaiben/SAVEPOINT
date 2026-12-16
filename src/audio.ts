import { random } from './pixel'

const cueNotes = {
  save:[392,523,659], delete:[293,196], storm:[65,43], recover:[330,440,587,660],
  blocked:[247,185], pick:[660], plant:[587,880], build:[220,330],
  erase:[330,220], chime:[659,988,1319], step:[105], plank:[165],
} as const
type Cue = keyof typeof cueNotes

// A supplied local recording may replace the synthesized surf.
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
      if (this.enabled&&!this.loop) {
        this.loop=this.startLoop(this.context,this.ambience!)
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
    const foot=cue==='step'||cue==='plank'
    const short=foot||cue==='pick'
    cueNotes[cue].forEach((frequency,index)=>{
      const start=context.currentTime+index*.075
      const oscillator=context.createOscillator()
      const volume=context.createGain()
      oscillator.type='triangle'
      oscillator.frequency.value=frequency
      if(foot) oscillator.frequency.exponentialRampToValueAtTime(frequency*.48,start+.075)
      volume.gain.setValueAtTime(.001,start)
      volume.gain.exponentialRampToValueAtTime(foot?.022:short?.018:.05,start+(short?.007:.025))
      volume.gain.exponentialRampToValueAtTime(.001,start+(short?.08:.22))
      oscillator.connect(volume).connect(bus)
      oscillator.onended=()=>{oscillator.disconnect();volume.disconnect()}
      oscillator.start(start)
      oscillator.stop(start+.23)
    })
  }

  private async startLoop(context: AudioContext,bus: GainNode) {
    let buffer: AudioBuffer
    if (this.ambienceUrl) {
      const response=await fetch(this.ambienceUrl)
      if (!response.ok) throw new Error('Ambience unavailable.')
      buffer=await context.decodeAudioData(await response.arrayBuffer())
    } else {
      buffer=context.createBuffer(1,12*12000,12000)
      const samples=buffer.getChannelData(0)
      const noise=random(1473)
      for (let i=0;i<samples.length;i++) {
        const phase=i/samples.length*Math.PI*2
        const swell=(1-Math.cos(phase*3))*.5
        samples[i]=(noise()*2-1)*swell*(.075+.035*Math.sin(phase))
      }
    }
    const source=context.createBufferSource()
    source.buffer=buffer
    source.loop=true
    if (this.ambienceUrl) source.connect(bus)
    else {
      const surf=context.createBiquadFilter()
      surf.type='bandpass'
      surf.frequency.value=470
      surf.Q.value=.48
      source.connect(surf).connect(bus)
    }
    source.start()
  }
}

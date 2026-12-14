import { strategyNames, type Attempt, type Strategy } from './storage'

export type GuardianSettings = {enabled:boolean; subtitles:boolean; voice:boolean}
export const defaultGuardian:GuardianSettings={enabled:false,subtitles:true,voice:false}

export function saveTips(attempt:Attempt,strategy:Strategy) {
  const tips:string[]=[]
  if (strategy!=='smart'&&!attempt.copy.accepted) {
    tips.push('Copy Vault has '+attempt.copy.freeBefore+' blocks free. Memory '+attempt.id+' needs '+attempt.copy.needed+'.')
  }
  if (strategy!=='copy') {
    const smart=attempt.smart
    tips.push(smart.accepted?'Smart Vault stored '+smart.needed+' blocks and reused '+smart.reused+'.'
      :'Smart Vault needs '+smart.needed+' new blocks, with '+smart.freeBefore+' free.')
  }
  if (strategy==='copy'&&attempt.copy.accepted) tips.push(strategyNames.copy+' stored '+attempt.copy.needed+' blocks.')
  return tips.join(' ')
}

export class Guardian {
  private seen=new Set<string>()
  private last=''
  private utterance?:SpeechSynthesisUtterance
  private unlocked=false
  private timer=0
  private settings={...defaultGuardian}

  constructor(private readonly panel:HTMLElement,private readonly caption:HTMLElement) {}

  configure(settings:GuardianSettings) {
    this.settings={...settings}
    this.skip()
  }

  unlockVoice() { this.unlocked=true }

  cue(key:string,text:string) {
    if (!this.settings.enabled||!text||this.seen.has(key)) return
    this.seen.add(key)
    this.last=text
    this.repeat()
  }

  repeat() {
    if (!this.settings.enabled||!this.last) return
    this.skip()
    const available=this.settings.voice&&this.unlocked&&'speechSynthesis' in window&&'SpeechSynthesisUtterance' in window
    this.caption.textContent=this.last
    this.caption.hidden=!this.settings.subtitles&&available
    this.panel.hidden=false
    if (available) {
      try {
        const voice=new SpeechSynthesisUtterance(this.last)
        voice.rate=.94
        voice.lang='en'
        voice.onerror=()=>{
          if(this.utterance===voice) {this.caption.hidden=false;this.utterance=undefined}
        }
        voice.onend=()=>{if(this.utterance===voice)this.utterance=undefined}
        this.utterance=voice
        window.speechSynthesis.speak(voice)
      } catch { this.caption.hidden=false;this.utterance=undefined }
    }
    this.timer=window.setTimeout(()=>this.skip(),10500)
  }

  skip() {
    clearTimeout(this.timer)
    this.panel.hidden=true
    const speaking=this.utterance!==undefined
    this.utterance=undefined
    if (speaking&&'speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  reset() {
    this.skip()
    this.seen.clear()
    this.last=''
  }
}

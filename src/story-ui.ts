import { story } from './story-session'
import { storyAudioUrl } from './story-audio'

export const storyMarkup=`
<dialog id="story-intro" class="game-dialog parchment" aria-labelledby="story-intro-title">
  <img class="intro-art" alt="" src="${import.meta.env.BASE_URL}art/characters/menu-keeper.png">
  <h2 id="story-intro-title">${story.title}</h2>
  <p>Join the Keeper as the village grows, weathers a storm, and finds its way home.</p>
  <p>Recorded dialogue with music and captions. Your regular island and saves stay in a separate session.</p>
  <div class="dialog-actions">
    <button id="story-begin" class="wood" type="button">Begin story</button>
    <button id="story-review-open" class="plain-action" type="button">Review narration drafts</button>
    <button id="story-intro-back" class="plain-action" type="button">Back</button>
  </div>
</dialog>
<dialog id="story-review" class="game-dialog parchment" aria-labelledby="story-review-title">
  <h2 id="story-review-title">Narration review</h2>
  <p>Draft recordings. Compare each clip with its expected subtitle before approving the cuts.</p>
  <ol>${story.scenes.map((scene,i)=>`<li><strong>${scene.title}</strong><p>${scene.subtitle}</p>
    <audio controls preload="none" aria-label="Clip ${i+1}: ${scene.title}" src="${storyAudioUrl(scene.voice)}"></audio></li>`).join('')}</ol>
  <button id="story-review-back" class="plain-action" type="button">Back</button>
</dialog>
<section id="story-panel" hidden aria-label="Cinematic Story Mode">
  <header class="story-header wood"><strong>${story.title}</strong><span id="story-chapter"></span></header>
  <div id="story-evidence" class="story-evidence parchment" hidden></div>
  <div id="story-controls" class="story-controls">
    <div class="speech">
      <div class="portrait"><img src="${import.meta.env.BASE_URL}art/characters/menu-keeper.png" alt=""></div>
      <div><strong class="speaker">Island Keeper</strong><div id="story-caption" aria-live="polite"></div></div>
    </div>
    <p id="story-status" role="status"></p>
    <div class="transport"><div class="story-actions">
      <button id="story-pause" title="Pause" type="button">Pause</button>
      <button id="story-repeat" title="Repeat dialogue" type="button">Repeat dialogue</button>
      <button id="story-skip" title="Skip dialogue" type="button">Skip dialogue</button>
      <button id="story-next" title="Next scene" type="button">Next scene</button>
      <button id="story-restart" title="Restart" type="button">Restart</button>
      <button id="story-exit" title="Exit story" type="button">Exit story</button>
    </div>
    <details class="story-sound"><summary title="Audio and subtitles">Audio and subtitles</summary><div class="sound-options">
      <label><input id="story-mute" type="checkbox"> Mute story</label>
      <label><input id="story-subtitles" type="checkbox" checked> Subtitles</label>
      <label>Voice <input data-story-volume="voice" aria-label="Voice volume" type="range" min="0" max="1" step=".05" value=".95"></label>
      <label>Music <input data-story-volume="music" aria-label="Music volume" type="range" min="0" max="1" step=".05" value=".42"></label>
      <label>Effects <input data-story-volume="effects" aria-label="Effects volume" type="range" min="0" max="1" step=".05" value=".48"></label>
    </div></details></div>
    <div class="story-actions" id="story-finale" hidden>
      <button id="story-explore" type="button">Explore</button>
      <button id="story-replay" type="button">Replay story</button>
      <button id="story-chaos" type="button">Try Chaos</button>
    </div>
  </div>
</section>
<button id="story-explore-exit" type="button" class="wood" hidden>Leave story island</button>
`

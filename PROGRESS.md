# SAVEPOINT progress

## Milestone 1 — Complete

Run `npm ci` and `npm run dev` from this folder. The game opens directly on Peaceful Island. Use the toolbelt or keys 1–7, then click or tap a plot. Save A, use the two guided actions for B and C, or make your own edits. Open Storage X-Ray with the HUD button or X. Escape closes it.

- Phaser, TypeScript and Vite power a full-viewport pixel-art world with an editable 8×8 grid, animated water and ambient effects, and reduced-motion support. The art combines original terrain and gameplay sprites with Kenney Tiny Town CC0 props. See [asset credits](public/art/CREDITS.txt). Game Studio was unavailable in the plugin search.
- Save World sends identical 1,024-byte serialized worlds to both vaults. Copy Vault stores complete copies. Smart Vault hashes 16-byte blocks with SHA-256 and stores new payloads plus an ordered manifest. Each vault independently checks capacity before committing.
- Observed Peaceful run at 160 blocks per vault. Copy Vault used 64, then 128, then rejected C with 32 free and 64 required. Smart Vault used 64, 68 and 72 and retained A, B and C. Each guided edit changed four encoded blocks.
- Storage X-Ray overlays the same camera and island. It shows the working copy or a selected save attempt, block states, SHA-256 prefixes, Smart Vault references, capacity and retained recovery points. The drawer collapses to expose the full grid.

## Verification

- `npm test` passed all 10 unit tests covering binary round trips, Peaceful totals, atomic rejection, deduplication, deletion, restoration, tampering, and save concurrency.
- `npm run build` passed. Vite emitted its large-chunk warning for the Phaser-containing bundle (approximately 1.25 MB minified, 349 kB gzip). The build uses relative asset URLs.
- `npm run test:browser` passed all 3 Microsoft Edge checks against the production preview. Covered the Peaceful A/B/C sequence and X-Ray at 1280×720, manual editing and reversion at 1440×900, and editing and inspection by touch at 390×844.
- [Gameplay capture](screenshots/01-gameplay-1280x720.png) was compared with the [primary reference](visual-references/01-gameplay-screen.png). The final framing fills most of the viewport with the cottage and blossom tree at left, a visible waterfall and crossing in the center, the campsite at right, and a compact bottom toolbelt.
- [Storage X-Ray capture](screenshots/02-storage-xray-1280x720.png) shows the same island after save C with a changed cell selected, plus each vault’s measured outcome.

## Milestone 1 placement and X-Ray refinement

- The placement outline follows the full 47 × 21 world-pixel hit area. Valid plots show a green check and a translucent preview at the same position, scale, and variant used after placement. Blocked plots show a red cross. Touch still commits on release.
- X-Ray uses the same plot bounds. Click or tap a cell to inspect it, or choose it from the dropdown. Hover uses a pale outline and selection stays amber. The lighter grid leaves the island visible. Collapse the drawer to reach blocks beneath it on desktop.
- Verified all 64 spatial cells map to 16-byte records in row-major order. The cell at zero-based column `x`, row `y` has index `y * 8 + x`. Its coordinate ID occupies the first two bytes of the block, which starts at `index * 16`. The inspector displays the zero-based byte range.
- `npm test` passed all 11 tests. `npm run build` passed with Vite's existing large-chunk warning. `npm run test:browser` passed all three Edge checks at 1280×720, 1440×900 and 390×844. The checks cover both sides of a cell boundary, inspector and dropdown synchronization, blocked water placement, valid editing and touch selection of the last block.
- 1280×720 captures inspected in Edge. Placement [before](screenshots/placement-refinement/before-placement-1280x720.png), [after](screenshots/placement-refinement/after-placement-1280x720.png), and [blocked water cell](screenshots/placement-refinement/after-invalid-1280x720.png). X-Ray [before](screenshots/placement-refinement/before-xray-1280x720.png) and [after](screenshots/placement-refinement/after-xray-1280x720.png).

## Milestone 2 — Recovery and Chaos

- The unchanged island layout opens directly into play. Pause contains the instructions, scenario and capacity settings, optional synthesized sounds, and reduced-motion control. Confirming a reset clears both vaults and restores the original layout. The same 8×8 island supports Peaceful and Island of Chaos at 128, 160, 192, or unlimited blocks per vault.
- Storage X-Ray lets players select and delete each vault's memories independently. The vault bands show full-copy payloads or shared and singly referenced Smart Vault blocks. Reclamation is measured after reference collection. Retry verifies that the working payload matches the failed memory's SHA-256 and writes only to the chosen vault.
- The storm changes the working records and leaves damaged props and scorch marks. The original procedural weather and recovery effects use the existing pixel camera. Restoration reads from the selected vault, checks SHA-256, decodes the verified payload, then replaces and animates the island. A failed integrity check leaves the working world in place.
- The logbook reports actual recovery coverage, the last verified recovery, and payload savings for matching retained snapshot IDs and digests. It also shows an optional model of retaining all three requested memories without capacity limits.
- In the Peaceful browser run, deleting A reclaimed 64 blocks from Copy Vault and 4 from Smart Vault. After retrying C, matching B and C used 128 versus 68 blocks. Both vaults retained all three Chaos memories at capacity 192, using 192 versus 144 blocks.

## Milestone 2 verification

- `npm test` passed all 14 unit tests, including deterministic Chaos seasons, matched-history accounting, exact-byte retry, preservation of backup digests through the storm, tamper detection, and reference-aware deletion.
- `npm run build` passed. The Phaser-containing bundle is approximately 1.27 MB minified and 355 kB gzip. Vite still emits its large-chunk warning.
- `npm run test:browser` passed all 5 Edge tests. The suite covers the 1280×720 projector view, 1440×900 desktop gameplay, and 390×844 portrait touch. It checks deletion cancellation and reclamation, a successful retry, a simulated damaged input failing SHA-256 without replacing the island, successful restore from either vault, confirmed reset, and actual matched comparison.
- Inspected the desktop and portrait screenshots after the final run. Tightened the portrait HUD so the scenario name and Save label fit on one row of controls, and kept the vault drawer scrollable below the island.

## Milestone 2 browser captures

- Desktop at 1440×900. [Peaceful gameplay](screenshots/milestone-2/01-peaceful-1440x900.png), [rejected save in X-Ray](screenshots/milestone-2/02-xray-rejected-1440x900.png), [storm and damage](screenshots/milestone-2/03-storm-1440x900.png), [verified recovery animation](screenshots/milestone-2/04-recovery-1440x900.png), and [matched results](screenshots/milestone-2/05-matched-results-1440x900.png).
- Portrait touch at 390×844. [Chaos vaults](screenshots/milestone-2/06-chaos-xray-390x844.png), [verified recovery](screenshots/milestone-2/07-chaos-recovery-390x844.png), and [Chaos results](screenshots/milestone-2/08-chaos-results-390x844.png).

## Milestone 3 — Release candidate

- Reviewed the asset audit, the Creative Pack guide and all eight supplied images. The concepts informed the amber and teal memory effects, snapshot cards and X-Ray presentation. The original island and camera remain the gameplay view.
- A versioned IndexedDB session preserves the working 1,024-byte island, scenario and storm progress, settings, attempt history and both vaults. Loading validates records, working and stored digests, manifests, capacity and reference topology. Smart Vault persists each physical block once and rebuilds references on load. Invalid sessions stay protected until a confirmed reset. A revision check prevents a stale tab from replacing a newer commit.
- Storage X-Ray includes a scrollable timeline with verified previews and separate retained, rejected and deleted states for each vault. The historical and live reference views share the existing inspection controls and cell geometry. The memory ledger and grouped crystal flights use each vault's real save receipt.
- The synthesized audio has a shared mute and separate ambience and effects gain paths, with a blocked-save cue and an opt-in unlock. The ambience path accepts a locally licensed loop when one is supplied. The release candidate ships with synthesized sound only.

### Browser captures

- Desktop at 1280×720. [Live X-Ray and verified timeline](screenshots/milestone-3/01-timeline-live-1280x720.png), [restored island after reload](screenshots/milestone-3/02-restored-after-reload-1280x720.png), and [grouped Memory Flow](screenshots/milestone-3/04-memory-flow-1280x720.png).
- Portrait touch at 390×844. [Island of Chaos timeline](screenshots/milestone-3/03-timeline-touch-390x844.png).

### Verification

- `npm test` passed all 17 unit tests. The original storage tests still pass, and the new cases cover version validation, archive round trips, byte corruption and orphaned blocks.
- `npm run build` passed. Vite emitted its existing bundle-size warning. The main JS bundle is approximately 1.28 MB minified and 360 kB gzip.
- `npm run test:browser` passed all 8 Edge checks at desktop and portrait touch sizes. Checks include same-origin reloads, corrupt-session protection and confirmed reset, rejection and retry, verified storm recovery, and saving when served under a nested static URL.
- Inspected the final desktop and portrait captures. Verified the ZIP has `index.html` at its root and all 13 files match `dist/` byte for byte.

## Release and limitations

- Local storage belongs to the browser origin. Clearing site data removes the session, and a different origin opens its own session. Wait for the Pause menu's local save confirmation before closing a tab following an edit. Browser storage restrictions can leave a session temporary.
- [Static hosting ZIP](release/SAVEPOINT-v0.1.0-web.zip) and [local setup and hosting instructions](README.md). The optional character and physical vault props remain a separate visual expansion. Publication and testing the final hosted embed are pending.

## Milestone 4A — Keeper and Storage Observatory

- The Keeper uses an original 64 × 96 transparent atlas with 16 × 24 frames in south, west, east and north rows. Idle and walk poses share the (8, 22) pivot. WASD and arrow movement uses feet sorting, terrain and building collision, and a bridge corridor. The original orange pouch prop was removed.
- The Copy Vault, Smart Vault and Save Shrine use original pixel art in the same scene. The two vault windows follow actual utilization. Memory Flow sends grouped crystals from the shrine to the vaults for newly stored blocks, labels reuse and rejection, and renders only actually reclaimed blocks on deletion. Recovery sends a visual pulse back from the chosen vault.
- The Storage Observatory shows actual usage, free space, retained memories and the latest receipt. The expanded flow can be reopened. X-Ray keeps the same grid, separates historical reuse from live references, and adds persistent Block, Snapshots and Vaults navigation. In portrait the map sits above a scrollable bottom inspector.
- Pause, 1×, 2×, 4× and Next Day act on the visual clock. Keeper movement, landmarks, clock and effects are presentation state. The 1,024-byte payload, SHA-256, IndexedDB, capacity rules and storage engine remain the milestone 3 implementation.

### 4A scope and limits

Keeper movement is keyboard-only. Touch editing and inspection remain available. Keeper position and visual day reset with the scene session. Navigation models terrain, the bridge and major building footprints. Unlimited vaults use a relative physical fill and keep literal counts in the Observatory. Story Mode, Sandbox Mode, narration and deployment are pending.

### 4A verification

- `npm test` passed 20 tests. `npm run build` passed with Vite's existing large-chunk warning. `npm run test:browser` passed all 10 Edge checks, including movement, exact serialized bytes, collision, real vault meters, rejection, reclamation, mobile X-Ray selection and visual day changes without a save.
- Inspected [1280×720 gameplay](screenshots/milestone-4a/gameplay-1280x720.png) and [X-Ray](screenshots/milestone-4a/xray-1280x720.png), [1440×900 Memory Flow](screenshots/milestone-4a/gameplay-observatory-1440x900.png), and [390×844 touch X-Ray](screenshots/milestone-4a/xray-touch-390x844.png).
- The milestone 3 baseline is checkpoint `7aa4051`. The original screenshot versions are in that checkpoint. The browser suite also refreshed earlier working-copy captures, which are outside the 4A checkpoint.

## Island visual pass

- Used the supplied illustration for composition, color, and framing. Redrew the coast, waterfall details, flower banks, paths, vault masonry, banners, and crystal accents as original scene art. The HUD uses a crystal title badge, floral trim and a compact dark Observatory.
- Repositioned the twin vaults along the east bank and aligned the decorative paths and Keeper collision footprints. The island shoreline, editable grid, serialized records, and vault calculations use the existing mechanics.
- All 20 unit tests and 10 Edge checks passed. The production build passed with the existing Vite chunk-size warning. Inspected the new [1280×720 gameplay](screenshots/visual-pass/island-1280x720.png), [1440×900 Observatory](screenshots/visual-pass/observatory-1440x900.png), and [390×844 X-Ray](screenshots/visual-pass/xray-390x844.png) captures.

## Milestone 4B.1 — Storage Adventure

- The Adventure menu starts Adventure or Sandbox with Full Backup, Incremental Snapshot, or Comparison. A confirmed reset is required to switch runs. The current island remains the opening view. Version 1 sessions load as Comparison Adventure and are written as version 2 on the next change.
- The active strategy determines which vault receives bytes and which memories can be recovered. Scenario edits, storms and the binary payload are the same across strategies. The Observatory shows actual pressure and unprotected changes relative to each vault’s latest retained memory.
- Comparison shows both receipts, capacity history and matched recovery coverage. X-Ray compares actual A/B/C block hashes and separates save-time reuse from live references. Recovery compares the restored hashes against those recorded before the storm.
- The opt-in Comparison demo starts paused, supports play, pause, step, speed and stop, and ends after attempt C for a player decision. The ordinary day controls remain independent.
- `npm test` passed 23 tests. `npm run build` passed with the existing Vite large-bundle warning. `npm run test:browser` passed all 13 Edge tests. The suite checked Full Backup restoring B with four uncovered plots, Peaceful Comparison at 128 Copy and 72 Smart, and Incremental Sandbox persisting across reload and allowing an early storm.
- Captures include [strategy selection](screenshots/milestone-4b/journey-1280.png), [portrait selection](screenshots/milestone-4b/journey-390.png), [Comparison at C](screenshots/milestone-4b/comparison-390.png), [X-Ray changes](screenshots/milestone-4b/xray-390.png), [storm](screenshots/milestone-4b/storm-1280.png), and [restored island](screenshots/milestone-4b/restored-1280.png).
- The verified core checkpoint is `d76f7c7`.

## Milestone 4B.2 — Guardian

- Optional Guardian tips use the existing crystal art and a compact parchment panel. Save receipts, edits, X-Ray, reclamation, storm, verified recovery and matched Chaos comparison trigger text. The same cue plays once per active session unless repeated. Settings persist with the session, and new Sandbox runs start with tips off.
- The subtitles and read-aloud settings are independent. Skip, repeat, and pause controls cancel or replay optional browser speech. Text remains available when speech is blocked or absent. Browser voices vary by installation. No external voice service is required.
- The release candidate opens directly on the island, with the Adventure menu available from the objective panel. The demo leaves retention and recovery choices to the player after C. Recovery reports compare plots against the pre-storm island. Save-day metadata and recovery day gaps are outside this update.
- Deployment and hosted browser checks remain pending. The existing release ZIP is preserved.
- Final `npm test` passed all 24 tests. The production build passed with the existing Vite bundle-size warning, and `npm run test:browser` passed all 14 Edge tests. The browser test verified skips, repeats, saved settings and the calls to browser speech start and cancellation using a stub for the audio output.
- Inspected the [desktop Guardian](screenshots/milestone-4b/guardian-1280.png), [portrait gameplay](screenshots/milestone-4b/gameplay-390.png) and [portrait Comparison](screenshots/milestone-4b/comparison-390.png) after the final layout pass.

## X-Ray classroom clarity

- Change compares any recorded pair by block hash. Peaceful A–B, B–C and A–C each show 4 changed and 60 unchanged blocks. The same pairs show 40 changed and 24 unchanged in Chaos. Changed Only hides unchanged number badges. Selected changed blocks show before and after hashes and verified plot previews when their bytes are retained.
- Storage reads the selected vault's receipt and retained manifest. Peaceful C shows 4 new and 60 reused blocks in Smart Vault and 64 unavailable blocks in Copy Vault. Copy Vault's retained memories show 64 independently copied blocks.
- Recovery shows which vault can restore each memory. The inspector lists physical Smart Vault references separately from save-time allocation. The reclamation preview marks blocks whose last live reference belongs to the selected memory. The side-by-side Comparison report also shows current storage and recovery coverage for each strategy.
- Desktop frames the whole 8×8 map beside the inspector. Portrait touch keeps a full-width map above a scrollable inspector with Block, Snapshots and Vaults tabs. Existing gameplay framing is used outside X-Ray. Four desktop browser click coordinates were updated for the new X-Ray framing. Their assertions and the storage engine, payload, IndexedDB format and recovery path are unchanged.
- `npm test` passed 28 tests. `npm run build` passed with the existing Vite large-bundle warning. `npm run test:browser` passed all 16 Edge tests, including the existing storm, recovery, deletion and Chaos journeys plus the new desktop and mobile X-Ray checks.
- Desktop captures at 1280×720 show [Change](screenshots/xray-clarity/change-1280.png), [Storage](screenshots/xray-clarity/storage-1280.png) and [Recovery](screenshots/xray-clarity/recovery-1280.png). Portrait captures at 390×844 show [Change](screenshots/xray-clarity/change-390.png), [Storage](screenshots/xray-clarity/storage-390.png) and [Recovery](screenshots/xray-clarity/recovery-390.png).
- For a memory that neither vault retains, Change can still show its recorded block hashes. The plot previews require verified bytes from a retained memory.

## World redesign — Blossom Harbor

- Blossom Harbor is the new default for a fresh game. The map has two terraced headlands, a stepped double waterfall, a joined village and market, a farm, a campsite and a pier. It keeps the movable Keeper, the central Save Shrine and the live amber and cyan vault fills.
- The Adventure menu offers illustrated Blossom Harbor and Classic Island choices separately from the workload, backup strategy and capacity. Adventure, Sandbox and the guided Comparison demo use the selected environment. The choice is stored in IndexedDB settings. Older sessions without a map choice reopen as Classic.
- Cleaned and resized 27 supplied PNGs for live sprites. The set has audited anchors and hard alpha edges. The terrain, lighting and particle details are built at runtime. Credits and the repeatable asset preparation command are in [CREDITS.txt](public/art/CREDITS.txt) and [prepare-blossom.py](scripts/prepare-blossom.py).
- The environment and Keeper pose stay outside the 1,024-byte world. Both maps use the same 64 cells, edit rules, scenario events and vault logic. Blossom has an authored walking mask for water, static obstacles and the bridge. The map picker and retained-memory thumbnails render from the scene's actual assets.
- The original reduced-motion setting covers water streaks, foliage, petals and seasonal leaves. Sound opt-in includes locally synthesized surf and retains the existing mute and reduced-motion controls.
- Pre-change checkpoint `651e4a7` captures the verified X-Ray work. Autumn Harvest and Crystal Ruins await acceptance of Blossom Harbor.
- `npm test` passed 31 tests. The full Edge suite passed 18 tests, including identical Blossom and Classic world digests, theme persistence, direct X-Ray selection, storm recovery and a snapshot preview under delayed asset loading. Both map journeys passed again after the final PNG cleanup. The production build retains the existing Vite bundle-size warning.
- Inspected Blossom Harbor gameplay at [1280×720](screenshots/world-redesign/blossom-1280.png), [1440×900](screenshots/world-redesign/blossom-1440.png) and [390×844](screenshots/world-redesign/blossom-390.png). Inspected X-Ray at [1280×720 after Memory C](screenshots/world-redesign/blossom-xray-memory-c-1280.png), [1440×900](screenshots/world-redesign/blossom-xray-1440.png) and [390×844](screenshots/world-redesign/blossom-xray-390.png). Classic has [gameplay](screenshots/world-redesign/classic-1280.png) and [X-Ray](screenshots/world-redesign/classic-xray-1280.png) captures. The map picker has [desktop](screenshots/world-redesign/map-picker-1280.png) and [portrait](screenshots/world-redesign/map-picker-390.png) captures.
- The terraces add scenic elevation. Editing still takes place on one logical grid. The browser suite refreshed legacy screenshot outputs in addition to the new gallery.

## Main menu and mode selection

- SAVEPOINT opens on a pixel-art title screen with a standalone Keeper portrait, Blossom Harbor scenery and actions for Adventure, Sandbox, Classroom Demo and Settings.
- Each play action opens a separate setup screen. Players can choose their island, workload, and capacity. Adventure and Sandbox also offer a backup strategy. Classroom Demo uses Comparison so both vaults receive the same sequence.
- An existing local island can be continued from the title screen. Players can return to the menu from Settings. Starting a different run still requires confirmation. The `#play` URL opens the island directly for deep links and browser checks.
- Captures include [desktop title](screenshots/title-menu.png), [portrait title](screenshots/title-menu-mobile.png), and [mode setup](screenshots/mode-selection.png).
- The production build passed with the existing bundle-size warning. All 31 unit tests and 20 Edge browser tests passed, including title navigation, canceling a new run, continuing an island and entering the classroom demo.

## Cinematic Story Mode — The Village That Remembered

- Added a thirteen-scene story from the main menu. The Keeper walks the playable Blossom Harbor terrain, the camera follows authored points of interest, and the story uses the existing vault engines, guided edits, storm damage and SHA-256 reconstruction. Narration follows checked results. The recovery previews are reconstructed without altering the damaged world, then Smart C is actually restored.
- Story plays in its own Peaceful Comparison session with 160 blocks per vault. Explore and Try Chaos also stay isolated. The main island and its IndexedDB record remain available on exit.
- Added pause/resume, repeat, skip dialogue, next scene, restart, and exit. Imported only the runtime MP3s from the handoff. The player supports music transitions, ambience, effects, narration, ducking, volume controls, captions and a manual continue if playback is blocked.
- Checkpoint before implementation `d50496f`. Validated all 51 extracted package files against the supplied folder. The [audio review checklist](STORY_AUDIO_REVIEW.md) remains open for narration cut approval, audible loop review and release rights.
- `npm test` passed all 35 tests. The full Edge suite passed all 22 tests, including the 13-scene playback, normal-save isolation, and portrait caption fallback. Edge also decoded all 29 audio assets in the separate audio audit. All 13 clips matched the draft durations within 0.2 seconds. The production build passed with the existing Vite bundle-size warning.
- Actual [desktop opening](screenshots/story/opening-desktop.png), [shrine](screenshots/story/shrine-desktop.png), [vault comparison](screenshots/story/comparison-desktop.png), [storm](screenshots/story/storm-desktop.png), [recovery previews](screenshots/story/recovery-previews-desktop.png), [verified rewind](screenshots/story/rewind-desktop.png) and [ending](screenshots/story/ending-desktop.png) captures are saved alongside [portrait opening](screenshots/story/01-welcome-mobile.png), [shrine](screenshots/story/03-magic-mobile.png), [comparison](screenshots/story/08-no-room-mobile.png), [storm](screenshots/story/09-storm-mobile.png), [recovery](screenshots/story/10-return-mobile.png), [rewind](screenshots/story/11-restore-mobile.png) and [ending](screenshots/story/13-goodbye-mobile.png).

## Storybook and classroom overhaul · 15 December 2026

- Local checkpoint `d67a8bc` follows `93590cf`. Story opens first in the menu. Reworked the title, setup, settings, HUD, demo controls, comparison logbook and X-Ray using selected local nine-slice artwork. The classroom tray replaces the toolbelt while presenting. Block coordinates and hashes expand on demand.
- The Keeper has a new hand-drawn four-direction atlas, footstep dust, a named portrait and a responsive dialogue frame. Live shots follow the actor, shrine, edits, vaults, storm and recovery. Media playback drives camera beats, accents and approximate sentence highlighting. Fixed a premature caption fallback near the end of a recording. Pause, reduced motion, captions, manual navigation and the isolated story session remain available.
- After a storm, the latest retained memory in each active vault gets a digest-checked preview. Choosing one invokes the original verified restore. Peaceful Comparison at 160 blocks reached 64/64, 128/68 and 128/72. Copy rejected C and could restore B with four plot differences. Smart restored C with zero differences. The engine, payload and persistence schema are unchanged.
- `npm test` passed 35/35. `npm run build` passed with the existing Vite chunk-size warning. `npm run test:browser` and a two-worker repeat each passed 28/28 in Edge. The audio audit decoded 29 files and matched all 13 draft durations within 0.2 s. Separate normal-speed desktop and portrait runs reached the ending. Captures include pause/rotation at 844×390, 360×640, 390×844, 1280×720 and 1440×900 layouts.
- [Browser captures](screenshots/deadline-overhaul/) include [before](screenshots/deadline-overhaul/before-opening-1280x720.png), [opening](screenshots/deadline-overhaul/cinema-scene1-1440x900.png), [portrait shrine](screenshots/deadline-overhaul/cinema-scene3-390x844.png), [classroom](screenshots/deadline-overhaul/classroom-1280x720.png), [X-Ray](screenshots/deadline-overhaul/changes-1280x720.png), [comparison](screenshots/deadline-overhaul/compare-1440x900.png) and [recovery](screenshots/deadline-overhaul/choice-390x844.png).
- Local presentation build in `dist/`. Mobile checks used emulated viewports. On short phones, temporary status messages use the day-speed strip and inspectors scroll. Captions use estimated sentence boundaries. [Listening review and audio rights](STORY_AUDIO_REVIEW.md) and permission to redistribute supplied UI artwork remain open. No deployment.
- After clearing the storm notice on opening recovery and adjusting the narrow objective spacing, the final build passed and `npm run test:browser -- storybook.browser.ts mission.browser.ts --workers=2` passed 7/7.

## Gameplay and game feel · 16 December 2026

- Select a destination to walk, steer with WASD, arrows or the analog touch pad, and use Follow Keeper (F) for a closer view. Direct input overrides routes. The Keeper follows the angled bridge, slides around obstacles, takes distance-timed steps and blinks at rest. Tapping a vault shows its live contents. The shrine explains how to save. The combination of tap navigation and direct steering draws on [Stardew Valley mobile controls](https://stardewvalleywiki.com/Mobile_Controls).
- Building returns to the island overview. Ghosts use the final prop pose. Hold and slide on touch to aim, then release to commit one plot. Drag paths, flowers or fences with the mouse to paint multiple plots. Undo (Ctrl/Cmd+Z) reverses a whole stroke during editing. Done or Escape returns to Select. Recent edits are held in memory only, up to 32 strokes. Undo affects the working island and leaves stored snapshots intact.
- Added soft step, plank, tool and planting sounds, placement feedback and a small foot shadow. Movement and camera state stay outside the 1,024-byte payload. No storage algorithm, save schema or story recording changes.
- [Gameplay captures](screenshots/game-feel/) show walking, following, preview and placement at 1280×720, 390×844 and 360×640. [Story captures](screenshots/story/) include the shrine, storm and verified recovery. Portrait checks use emulated touch in Edge. Physical phone ergonomics and subjective audio balance remain unverified.
- Verification: 39/39 Vitest tests passed. The TypeScript and Vite production build passed with the existing chunk-size warning. Final-build Edge suite with two workers and one retry had 29 first-pass successes, two retry successes (brush startup and accelerated Story ending) and one incorrect new test expectation. The Copy Vault approach stops on dry land at x=306, since x=305 is encoded water. Corrected that assertion and waited for scene readiness in the brush test. The four movement and brush tests then passed together on one worker. All 32 browser cases passed across runs. The 13-scene run used 4× recordings and checked verified recovery and the regular save after reload. No deployment.

## Living village and memory effects · 16 December 2026

- Pip tends the garden and Fern walks near camp. Tap them in Select for a greeting. Original pixel sprites are drawn locally in src/village-life.ts. Nearby flowers and gardens attract butterflies that lift when the Keeper approaches. Fireflies, birds, fish and ripples follow the environmental clock. Villagers shelter during the storm and stay out of Story Mode, editing and X-Ray. Hold Shift to run and use E near a shrine or vault.
- Saves send one traveling diamond per allocated record. Reused records light up at their existing vault, and rejected receipts send nothing. Deletion scatters the exact reclaimed quantity. Opening a flow while following the Keeper returns to the overview. Recovery compares encoded records and reveals the changed props as light arrives from the chosen vault. The underlying verified world is published atomically before the reveal. Reduced motion skips the traveling lights and staged reveal.
- [Desktop and mobile captures](screenshots/living-village/) cover the garden, second save, storm and recovery. Villagers are cosmetic and use short local routes. Player buildings can obscure them. No new stored fields, external assets or changes to the vault algorithms.
- Verification on the local production build: npm test passed 40/40. npm run build passed with the Vite chunk-size warning. npm run test:browser -- --retries=1 passed 34/34 on the first attempt (4.4 minutes). Inspected desktop and portrait gameplay and cinematic captures. The 13-scene test ran at 4× playback and checked restore integrity and normal-save isolation. Mobile checks used Edge emulation. No deployment.

## Bridge, depth, controls and purpose · 16 December 2026

- Classic Island's collision strip ended at x=292 inside the river record, which extends to x=306. The deck now overlaps both shores, the art aligns to it, and crossing tolerates slight vertical thumb drift. Bridges and docks render below characters. Follow and overview both use feet depth for buildings and trees. Directed cinematic framing remains separate.
- The touch pad sits on the lower right and follows the measured Observatory height as its sections expand or collapse. The follow toggle stays on the opposite side on phones.
- A visible clock starts at 08:00. A day takes 48 seconds at 1×, 24 at 2× and 12 at 4× under normal frame rates. Pause stops island time, Next Day advances to 08:00, and reduced motion keeps the clock working. Corrected the inverted night tint and added sunset. Saves and storms no longer increment the visual day. Time never writes a memory.
- Adventure shows five stages through three save attempts, the storm and recovery. Perfect rescue requires zero differences from the pre-storm hashes. Sandbox permits open-ended building and early storms. Both retain the existing capacity and workload rules. No storage or persistence format changes.
- [Captures](screenshots/crossing/) show Classic Island at 1280×720 and 390×914, both bridge views, the collapsed panel, daytime, nighttime and front/back cottage occlusion.
- Verification passed 41/41 Vitest tests, production build (existing bundle-size warning) and 37/37 Edge tests on first attempts, including the 13-scene accelerated story. Both maps were unit-tested in both directions with vertical drift. Classic was exercised with keyboard and simulated pad input. Mobile checks used browser emulation. No deployment.

## Island setup, snowy Classic and cinematic storytelling · 16 December 2026

- Setup now shows the pending environment and strategy, checked cards, expandable workload and capacity choices, and explicit Start Adventure / Start Sandbox actions. Confirmation lists the chosen configuration and warns about replacement. Cancel keeps draft choices. Keep playing returns without resetting. The pause menu retains settings. Opening setup pauses a running demo.
- Classic Island retains its ID and logical plots. New original pixel art in src/summit.ts and src/terrain.ts adds mountain ridges, ice shelves, snowy firs and cottage, a striped lighthouse, branching trails, a revised southern coast and falling snow. Blossom Harbor keeps its warm garden setting. Both maps still use the same underlying village records, bridge corridor and vault locations. Existing Classic saves inherit the new scenery.
- Garden and festival scenes reveal the actual edited plots in narration order, with a close view followed by a wide shot, glowing outlines, villagers and festival flags. Flags return at the verified finale. Decorations are presentation only. Reduced motion and captions show the completed changes.
- Captures include [setup](screenshots/expedition/setup.png), [Classic](screenshots/world-redesign/classic-1280.png), [garden](screenshots/expedition/scene-5.png) and [festival](screenshots/expedition/scene-7.png).
- npm test passed 41/41 and npm run build passed with the existing Vite chunk warning. Edge passed 39/39 before final framing, tree placement and demo pause refinements. Final build passed all seven focused setup, map and Story tests including the additional demo pause check, cross-map digest equality and accelerated 13-scene playback with save isolation. Mobile checks used emulated viewports. No deployment.

## v1.0.0 release candidate

- Preserved the development branch and created main from its tip. Moved historical planning documents into docs/history and removed the old ZIP from the tracked tree while preserving it in history. The manual Pages workflow requires explicit dispatch and confirmation.
- npm run release passed 41 unit tests, a production build with the existing Vite chunk-size warning, and 42 Edge browser tests. The packaged-site smoke checks used the extracted archive at root and two nested paths. The full story completed with accelerated recordings and verified recovery.
- The private evaluation ZIP contains 92 files with index.html at its root, all 29 runtime audio tracks and local font assets and notices. Public distribution still needs the audio and artwork clearances and listening review. No live hosting was tested.

## Milestone 6 · Story seasons and recovery comparison

- Story Mode opens in Blossom Harbor, switches to snowy Classic at Memory C, and returns to spring at the finale. The transition is visual and uses the existing recordings. Reduced motion skips the transition effect.
- The recovery scene reconstructs the latest retained memory from each real vault and verifies SHA-256 before displaying it. The preview uses the same winter backdrop for both outcomes. Gold outlines come from actual hash differences against the pre-storm island. Copy B differs on four plots. Smart C differs on zero. The story continues with its verified Smart C restore in the isolated session.
- Verification passed 41/41 unit tests, the production build with the known bundle-size warning, and all seven focused Edge tests. Checked the complete 13-scene playback, save isolation, portrait controls and rotation. Inspected the [desktop](screenshots/milestone-6/recovery-desktop.png) and [mobile](screenshots/milestone-6/recovery-mobile.png) recovery comparison, [winter storm](screenshots/milestone-6/winter-storm.png) and [spring finale](screenshots/milestone-6/spring-finale.png). The v1.0.0 draft was left alone.

## GitHub showcase and Milestone 6 deployment

- Fast-forwarded main through Milestone 6, refreshed the README with existing title artwork and game captures, and added GitHub description, homepage and topics. The owner confirmed runtime asset clearance and approved GitHub Pages.
- The GitHub Pages workflow deployed commit 3ff7e3f. Pages has no custom domain configured. Both live URLs loaded the same JavaScript bundle as the new ZIP. Edge verified artwork, narration loading, navigation, an IndexedDB save and reload, and SHA-256 recovery on both sites. The Pages check also played through to the winter vault comparison.
- Local verification passed 41 unit tests, the production build and 42 Edge regressions. The final ZIP has 92 files, root index.html and 29 audio tracks. Its sole file difference from the regression-tested archive is the updated asset notice, also checked on Pages. The original v1.0.0 draft remains unchanged. Audio listening review remains tracked separately.

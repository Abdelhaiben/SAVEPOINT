# Codex execution prompts

Open the kit folder as a new Codex project. Use one primary agent, Standard speed, Sol Medium if available; if that struggles on a concrete bug, switch just that task to Astra. Check remaining usage after each checkpoint; these are three milestones, not guaranteed usage units. Install Game Studio only if available in Codex's plugin picker; use its Phaser and playtest guidance on demand. Do not install unrelated tools. Give Codex a downloaded coherent tileset or permission to fetch one from REFERENCES.md. Use Git locally to checkpoint working builds.

## 1 — Vertical slice (first prompt)

Build SAVEPOINT in this folder using AGENTS.md and GAME_SPEC.md. Complete milestone 1 only: one polished full-viewport playable island, click/tap editing, two working storage engines, save A/B/C, default capacity and failure handling, X-Ray toggle, and deterministic Peaceful demo. Use the Phaser TypeScript Vite starter or equivalent minimal scaffold, licensed coherent pixel-art assets from REFERENCES.md, and minimal accessible HUD. If Game Studio is available, use its Phaser guidance. Do not spend time on a new design proposal, elaborate title screen, extra features, or backend. Implement the actual binary storage logic and unit tests; no hardcoded results. Run build/tests, launch and inspect the game and X-Ray at 1280×720 if browser is available. Fix blocking issues. Update PROGRESS.md and stop with a working local build, test evidence and screenshot paths. Do not publish.

## 2 — Complete the game (only after playing milestone 1)

Continue from PROGRESS.md and existing code. Preserve the established visuals and working features. Complete the remaining MVP in GAME_SPEC.md: Chaos preset, independent vault deletion and retry, storm, restore/hash verification, scenario reset and free build, clear matched-history comparison and guided objectives. Finish save/collection/restore feedback, compact title/pause/results screens, and mobile/touch controls. Keep default view full-game, X-Ray optional. Run storage unit tests, the complete browser gameplay loop and build. Check game/X-Ray/recovery screenshots, fix blocking issues, update PROGRESS.md and stop. No new scope or deployment.

## 3 — Polish and release candidate

Review the running game against the visual and acceptance requirements of GAME_SPEC.md. Make only targeted fixes to usability, art consistency, animation, contrast, viewport layout and correctness; do not redesign. Verify both missions, capacity rejection, deletion and successful actual restore, failed restore on tamper, mobile touch, keyboard and reset. Run tests and production build. Prepare dist for relative static hosting and a ZIP with index.html at its root for itch.io; include README with local start/build, deployment instructions, source and asset credits. Report observed tests/screenshots and known limitations. Do not publish without approval.

## Small correction template

Fix only [observed issue] on [screen]. Expected behavior: [one measurable result]. Screenshot: [attach]. Preserve all other visuals and behavior. Verify the specific fix plus the relevant smoke test. No unrelated changes.

## If usage gets tight

Stop optional polish and extra features. Prioritize Peaceful + Chaos with real stores, X-Ray, delete and verified recovery. Use existing art and one browser smoke test plus engine tests. Produce a runnable static build and document limitations. Never replace working logic with animation or mock values. Resume from PROGRESS.md after reset.

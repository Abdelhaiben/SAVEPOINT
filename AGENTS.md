# SAVEPOINT development rules

## Start here

- [GAME_SPEC.md](GAME_SPEC.md) defines product requirements, the storage model, expected experiment results, and acceptance scenarios. [PROGRESS.md](PROGRESS.md) records what shipped locally, observed checks, screenshots, and open work. Earlier progress entries describe their milestone.
- Use [REFERENCES.md](REFERENCES.md) for visual and scientific sources, [README.md](README.md) for running and hosting, and [STORY_AUDIO_REVIEW.md](STORY_AUDIO_REVIEW.md) for draft audio approvals.
- Read the relevant spec and latest progress entries, then inspect the code path. Keep changes within the request, preserve unrelated work and existing modes, and reuse working code and assets. Update the spec only when requirements change.

## Architecture and data integrity

- Keep the game browser-only with Phaser 2D, TypeScript, Vite, and local assets. Keep the relative Vite base so builds work under a nested static path. Backend services, remote runtime dependencies, and framework changes require an explicit scope change.
- Keep `src/world.ts` and `src/storage.ts` independent of Phaser and DOM state. Reuse their real engine paths across modes. Preserve the 8×8 grid, indexed 16-byte records, and deterministic 1,024-byte payload. Keeper movement, camera, visual time, decorative map changes, and effects stay outside encoded world data.
- `src/island.ts` and terrain helpers own scene geometry. UI code reads actual engine receipts and manifests. Keep placement, block inspection, and X-Ray aligned to the same cell coordinates.
- `src/persistence.ts` owns versioned IndexedDB validation and origin-local saves. Preserve readable existing saves and handle invalid data explicitly. Keep Story Mode runs, including post-story exploration, isolated from normal saves. Retain confirmation before replacing a regular run.

## Scientific accuracy

- Compare both strategies with identical submitted bytes. Use actual payload blocks and engine outcomes for all metrics, visuals, and result-dependent narration. Separate changed blocks, reuse at save time, and current reference counts.
- Copy Vault stores independent full copies. Smart Vault stores unique blocks and ordered manifests. Reject saves atomically on capacity failure, reclaim only unreferenced blocks, and verify SHA-256 before publishing recovered world state. Preserve backup data during storms.
- Compare actual savings only across matched retained histories. Label modeled demand separately. Counts describe payload storage in a classroom model. Cite [REFERENCES.md](REFERENCES.md) for research claims and avoid attributing the model or its results to AWS or Azure internals.

## Design and assets

- Keep the island dominant during play. Use coherent pixel art, compact controls, and readable, optional X-Ray and comparison views. Preserve keyboard and touch access, non-color status cues, mute, reduced motion, and captions where applicable.
- Use visual references for composition and style. Build screens with actual scene assets and UI. Keep runtime assets local, record provenance and licenses, and preserve draft status where approvals are pending.

## Verification and completion

- Install with `npm ci` when needed. Use `npm run dev` for local play, `npm test` for Vitest, `npm run build` for TypeScript and production output, and then `npm run test:browser` for Edge Playwright against the production preview.
- Match verification to the change. Storage and persistence changes exercise the relevant invariants in [GAME_SPEC.md](GAME_SPEC.md). UI changes require a browser check of the affected path and visual inspection at relevant desktop and portrait sizes. Add or update tests for new behavior and meaningful regression risks.
- Leave a working build. Record implementation changes, checks actually run, screenshot paths where applicable, and known limitations in `PROGRESS.md`. Report skipped or blocked checks accurately. Publication, deployment, and charges require explicit approval.

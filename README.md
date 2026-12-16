# SAVEPOINT

SAVEPOINT is an interactive research game about incremental backups, block reuse and point-in-time recovery. Build a village, save memories in two vaults and see which versions you can restore after a storm.

![Blossom Harbor gameplay](screenshots/expedition/scene-5.png)

## Research model

Both strategies receive the same 1,024-byte world in Comparison mode. The world has 64 fixed-size, 16-byte records. The Copy Vault stores a complete copy of each accepted memory. The Smart Vault stores unique blocks and ordered manifests, and frees a physical block only when no retained memory references it. Recovery verifies the reconstructed payload with SHA-256 before loading it.

Try the Peaceful workload in **Classroom Demo** at the default 160-block capacity. After A and B, Copy holds 128 blocks and rejects C with only 32 free. Smart accepts C using 72 blocks in total. After the storm, compare which memories each vault can restore. With manual edits, results follow the saved bytes. The figures model payload blocks and exclude metadata overhead. Comparisons of storage saved use matched retained histories. See [GAME_SPEC.md](GAME_SPEC.md) and [REFERENCES.md](REFERENCES.md).

## Play locally

Use Node.js 22.12+ and run:

```sh
npm ci
npm run dev
```

- **Adventure** guides you through saving memories, weathering a storm and recovering the village. **Sandbox** allows free building and early storms. Choose Blossom Harbor or snowy Classic Island independently of the workload and backup strategy.
- **Classroom Demo** starts paused and can advance one action at a time. **Story Mode** runs the narrated village story in an isolated session with captions and playback controls.
- With Select active, click or tap to walk, use WASD or the arrow keys, or drag the touch joystick. Use 1–7 to select a tool, then click or tap a plot to edit. **Save World** captures the current world. Open **X-Ray** with X to compare memories, inspect blocks, and manage retained backups. Escape returns to the island.
- Pause opens sound, reduced-motion and other settings. **Continue** resumes an IndexedDB save on the same browser origin. Clearing site data or changing origins can affect access to a save.

[Classic Island](screenshots/world-redesign/classic-1280.png) · [Storage X-Ray](screenshots/xray-clarity/storage-1280.png) · [Cinematic festival](screenshots/expedition/scene-7.png)

## Architecture

| Area | Files |
| --- | --- |
| Binary records and scenarios | [world.ts](src/world.ts) |
| Vaults, manifests and integrity | [storage.ts](src/storage.ts) |
| Validated local sessions | [persistence.ts](src/persistence.ts) |
| Phaser scene, geometry and interaction | [island.ts](src/island.ts), [terrain.ts](src/terrain.ts) |
| Story playback and isolated session | [story-director.ts](src/story-director.ts), [story-session.ts](src/story-session.ts) |
| Storage inspection | [xray-model.ts](src/xray-model.ts), [timeline.ts](src/timeline.ts) |

TypeScript and Vite build the Phaser game and local assets into a static site. No server-side database or account is required.

## Verify, package and host

Run `npm test`, `npm run build` and `npm run test:browser`. Browser tests use Microsoft Edge. With Python 3 installed, `npm run release` runs unit tests, builds, validates the archive, runs browser regressions and writes the ZIP and SHA-256 file under `release/`.

Serve the contents of `dist/` over HTTPS with `index.html` at the site root or at the desired subpath. Provider instructions, the manual GitHub Pages workflow and release approval steps are in the [release guide](docs/RELEASE.md).

[Changelog](CHANGELOG.md) · [Documentation index](docs/README.md) · [Development rules](AGENTS.md) · [Asset credits](public/art/CREDITS.txt)

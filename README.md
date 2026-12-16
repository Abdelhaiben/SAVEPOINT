<div align="center">

# SAVEPOINT

**A cozy island adventure about cloud backups and recovery**

<img src="docs/media/savepoint-hero.webp" alt="SAVEPOINT title screen with the Island Keeper, Blossom Harbor and its two memory vaults" width="1080">

[**Play on the project site**](https://savepoint.jvpass.space/) · [**Play on GitHub Pages**](https://abdelhaiben.github.io/SAVEPOINT/) · [Releases](https://github.com/Abdelhaiben/SAVEPOINT/releases)

</div>

## Build a village. See what survives.

Save the island, make a few changes, and call the storm. Your latest work survives only if a vault actually retained the memory you need. SAVEPOINT turns a university research question into a playable experiment. Given the same workload and capacity, how much can block reuse preserve?

| Mode | What to do |
| --- | --- |
| **Adventure** | Build and save three memories, then try to recover the festival. |
| **Sandbox** | Edit either island, change vault capacity, and run your own storage experiment. |
| **Classroom Demo** | Pause or step through the same workload in both vaults. |
| **Story Mode** | Follow the narrated Keeper adventure from spring through winter and compare both verified recoveries. |

<table>
<tr>
<td align="center"><img src="screenshots/living-village/garden-1280.png" alt="Building and walking around Blossom Harbor"><br><b>Blossom Harbor</b></td>
<td align="center"><img src="screenshots/milestone-6/recovery-desktop.png" alt="Winter recovery comparison showing four differing plots for Copy B and none for Smart C"><br><b>Verified recovery comparison</b></td>
</tr>
</table>

[Snowy Classic Island](screenshots/world-redesign/classic-1280.png) · [Storage X-Ray](screenshots/xray-clarity/storage-1280.png)

## The experiment

Comparison sends the same **1,024-byte world** to each vault. It consists of 64 fixed-size records of 16 bytes. **Copy Vault** stores a complete copy per accepted save. **Smart Vault** stores unique blocks with ordered references and frees a block once its last reference is removed. Both vaults verify the reconstructed world with SHA-256 before restoring it.

At the default 160-block capacity, try the **Peaceful** classroom workload. Copy keeps A and B at 128 blocks total and rejects C. Smart retains A, B and C in 72 blocks. After the storm, Copy B differs on four plots and Smart C matches all 64. X-Ray shows the actual records and references. The counts cover modeled payload storage. They exclude metadata and should be compared across matched retained histories. [Research model](GAME_SPEC.md) · [References](REFERENCES.md)

## Run locally

Use Node.js 22.12 or later on the 22.x line, or Node.js 24.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To preview the production build locally, run `npm run build` and then `npm run preview`.

Click or tap to move with **Select** active, or use WASD, arrow keys or the mobile stick. Choose tools with **1–7**, click **Save World**, and press **X** to open X-Ray. The pause menu has sound and reduced-motion options. Normal saves use IndexedDB and stay with the browser origin. Each play link has its own local saves.

## How it fits together

| Responsibility | Implementation |
| --- | --- |
| World, scenarios and record encoding | [`world.ts`](src/world.ts) |
| Independent vaults and recovery integrity | [`storage.ts`](src/storage.ts) |
| Validated browser saves | [`persistence.ts`](src/persistence.ts) |
| Phaser scene and interactive X-Ray | [`island.ts`](src/island.ts), [`xray-model.ts`](src/xray-model.ts) |
| Narrated scenes and isolated storage session | [`story-director.ts`](src/story-director.ts), [`story-session.ts`](src/story-session.ts) |

TypeScript, Phaser and Vite produce a static browser build. Run `npm test`, `npm run build` and `npm run test:browser` for verification. `npm run release` also packages the build and writes the SHA-256 checksum. [Release and hosting guide](docs/RELEASE.md)

## Releases and credits

See [GitHub Releases](https://github.com/Abdelhaiben/SAVEPOINT/releases) for published downloads and [CHANGELOG.md](CHANGELOG.md) for milestone notes. See [PROGRESS.md](PROGRESS.md) for verification history and the [documentation index](docs/README.md) for project records.

Built with Phaser, Pixelify Sans and Kenney Tiny Town alongside original and supplied SAVEPOINT artwork and recordings. See the [asset credits and licenses](public/art/CREDITS.txt) and [story audio review](STORY_AUDIO_REVIEW.md).

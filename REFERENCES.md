# References (checked 2026-12-14)

## Visual/gameplay direction — inspiration, not assets to copy
- Townscaper: https://store.steampowered.com/app/1291340/Townscaper/ — satisfying direct placement, water framing, uncluttered canvas. Our game is original 2D pixel art.
- Dorfromantik: https://store.steampowered.com/app/1455840/Dorfromantik/ — peaceful tile-based building and approachable rules.
- Little Ritual: https://developers.openai.com/showcase/little-ritual — playable small-scope browser game and a Codex starter prompt example. Do not adopt its 3D implementation.
- OpenAI game showcase: https://developers.openai.com/showcase/games — examples of playable projects.

## Production assets
- Kenney Tiny Town (16×16, CC0): https://kenney.nl/assets/tiny-town — select one coherent pack; inspect sheet and choose actual tiles. Use original procedural pixel water/coastline only if consistent with the pack.
- Kenney Pixel UI Pack: https://kenney.nl/assets/pixel-ui-pack — optional matching controls, verify license in download.
- Kenney Interface Sounds: https://kenney.nl/assets/interface-sounds — optional short sounds, verify license in download.
Use local files and record original asset links and license text. Do not scrape commercial game screenshots for runtime textures. No music required. User may add one approved visual reference image to the project later; don't block on it.

## Development
- Phaser TypeScript Vite starter: https://github.com/phaserjs/template-vite-ts
- Phaser docs: https://www.phaser.io/oss/docs
- OpenAI Game Studio plugin source: https://github.com/openai/plugins/tree/main/plugins/game-studio — use if available; no dependency on plugin access.
- Codex game building article: https://developers.openai.com/blog/how-to-build-games-with-astra
- Concise Codex instructions: https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra
- Current model/usage guide: https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex
- Usage limits: https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-usage-limits
- Playwright screenshots: https://playwright.dev/docs/screenshots
- itch.io HTML5 uploads: https://itch.io/docs/creators/html5
- GitHub Pages deployment: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Research
- Quinlan & Dorward, Venti: A New Approach to Archival Data Storage (FAST '02): https://www.usenix.org/conference/fast-02/venti-new-approach-archival-data-storage
- AWS EBS snapshots: https://docs.aws.amazon.com/ebs/latest/userguide/ebs-snapshots.html
- AWS deletion and shared blocks: https://docs.aws.amazon.com/ebs/latest/userguide/ebs-deleting-snapshot.html
- Azure Managed Disk incremental snapshots: https://learn.microsoft.com/en-us/azure/virtual-machines/disks-incremental-snapshots
The original class proposal motivates two workloads, retention, complete recovery points and block-sharing. The game models a controlled subset; do not present it as measured AWS/Azure performance or proprietary implementation.

## Project-specific generated visual references
- `visual-references/01-gameplay-screen.png` — primary full-screen gameplay composition and cozy pixel-art mood.
- `visual-references/02-visual-reference-board.png` — secondary visual guide for X-Ray, storage comparisons, snapshot timeline, storm, and recovery.
These images are design references, not production art or factual sources. Do not reproduce their placeholder text or sample numbers; compute all metrics from the simulation. Rebuild the interface with actual game assets and UI.

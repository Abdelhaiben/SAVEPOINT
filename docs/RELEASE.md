# SAVEPOINT release guide

The v1.0.0 draft remains the original evaluation package. The project owner cleared the current Milestone 6 assets and approved deployment to the GitHub Pages project URL. See the [story audio review](../STORY_AUDIO_REVIEW.md) for the approval record.

## Repeatable package

Use Node.js 22.12+ (tested with Node 24), Python 3 and Microsoft Edge. Run `npm ci` followed by `npm run release`. The release command runs Vitest, builds the site, checks the inventory and compares an extracted copy with the build. It runs the full Edge suite with additional smoke tests serving that extracted copy at root and nested URLs. It writes the versioned ZIP and SHA-256 file when checks pass.

The ZIP opens with `index.html` at its root. It includes the Phaser build, local sprites and images, all 29 Story Mode audio files, font files and third-party notices. Verify the SHA-256 by comparing the result of `Get-FileHash -Algorithm SHA256 release/SAVEPOINT-v1.0.0-web.zip` on Windows or `sha256sum -c SAVEPOINT-v1.0.0-web.zip.sha256` from the release directory on Linux.

## Static hosting

Hosting needs HTTPS for Web Crypto and normal browser persistence. Vite's relative base supports site roots and nested paths. Open the trailing-slash URL when hosting under a subdirectory.

| Host | Configuration |
| --- | --- |
| Cloudflare Pages | For a Git-based build, use Node 24, build command `npm run build`, and output directory `dist`. For Direct Upload, upload the verified ZIP. [Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) |
| Netlify | For a Git-based build, use Node 24, build command `npm run build`, and publish directory `dist`. For drag-and-drop deployment, extract the ZIP and upload the folder containing `index.html`. [Vite setup](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/) |
| GitHub Pages | After approval, select GitHub Actions as the Pages source and run the manual workflow from `main`. Enter the review confirmation requested by the workflow. Confirm that the repository's current plan supports Pages with its existing visibility. [Custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) |

Compatibility checks use local static servers at `/`, `/SAVEPOINT/` and `/preview/games/savepoint/`. They cover runtime assets, an audio fetch in each category, a real save and IndexedDB status. GitHub Pages uses its own project URL. The custom-domain site is hosted independently. Neither site shares browser saves with the other.

## Release history

`main` continues the development branch history. Earlier milestone ZIPs can be retrieved from their original commits. See [CHANGELOG.md](../CHANGELOG.md) and [PROGRESS.md](../PROGRESS.md) for version notes and observed verification.

# SAVEPOINT

Shape Peaceful Island or the Island of Chaos, save memories into two vaults, then recover from a storm. The game runs entirely in the browser.

## Run and verify locally

Use the Node.js version required by Vite 7 and run these commands in this folder.

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:browser
```

The browser tests use Microsoft Edge through Playwright and start a local production preview. To play the production build separately, use `npm run preview`. Click or tap a plot to build. Use 1–7 for tools, X for Storage X-Ray and Escape to close it. Sound is opt-in. Reduced motion follows the system preference and the Pause setting.

Open **Adventure menu** on the island to start Adventure or Sandbox with Full Backup, Incremental Snapshot, or Comparison. The guided Comparison demo is opt-in and starts paused. Its Step and Play controls attempt saves through memory C, then leave retention and recovery to you. Guardian subtitles and optional browser read-aloud are in Settings.

## Static release

Serve the contents of `dist/` over HTTPS. SAVEPOINT uses relative asset paths and Web Crypto. The ZIP in `release/` has `index.html` at the root and can be used as an itch.io HTML5 upload. Include the entire ZIP so the assets, fonts and licenses travel with the game.

Local saves are stored in IndexedDB for the game's origin. A confirmed scenario reset replaces the saved session. Browser storage restrictions, clearing site data or changing hosts can affect access to a save. A blocked save or invalid local session displays a message in the game.

The game uses original procedural artwork, Kenney Tiny Town 1.1 (CC0), and Pixelify Sans (SIL OFL 1.1). The Creative Pack provided visual direction. See [asset credits](public/art/CREDITS.txt) and [verification and screenshots](PROGRESS.md).

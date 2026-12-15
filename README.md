# SAVEPOINT

Shape an island, save memories into two vaults, then recover from a storm. SAVEPOINT runs locally in the browser.

- [Game requirements and storage experiments](GAME_SPEC.md)
- [Implementation status, verification, and screenshots](PROGRESS.md)
- [Development rules and verification commands](AGENTS.md)

## Play locally

Use a Node.js version supported by the installed Vite version. Run `npm ci` in this folder, then `npm run dev`. For a production preview, run `npm run build` then `npm run preview`.

The title screen offers Adventure, Sandbox, Classroom Demo, and Story Mode. Continue resumes an existing local island. Append `#play` to open the island directly. Click or tap a plot to edit. Use WASD or the arrow keys to move, 1–7 to select tools, X to open Storage X-Ray, and Escape to close it. Sound is opt-in. Reduced motion follows the system preference and the setting in Pause.

## Build and host

Serve the contents of `dist/` over HTTPS. For a ZIP-based host, place `index.html` at the archive root and include the assets, fonts, and license files. Check [PROGRESS.md](PROGRESS.md) for the status of historical packages in `release/` before using one. Review the [Story Mode audio checklist](STORY_AUDIO_REVIEW.md) before publishing.

Local saves use IndexedDB for the game's origin. Clearing site data, changing hosts, or browser storage restrictions can affect access to a save. The game reports blocked or invalid local saves, and replacing a regular island requires confirmation.

See [asset credits](public/art/CREDITS.txt) for provenance and licenses.

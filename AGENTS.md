# SAVEPOINT — repository instructions

Build a game, not a dashboard. Full-viewport playable island is the default screen. Keep the two storage vaults and technical explanations in an optional X-Ray overlay. Use the locked design in GAME_SPEC.md for feature work; use REFERENCES.md when selecting art or checking research claims.

Use Phaser 2D + TypeScript + Vite, a pure TypeScript storage engine, local assets, and minimal accessible DOM controls where helpful. No backend, React requirement, cloud API, accounts, multiplayer, or paid services. Use a consistent licensed pixel-art set and record asset provenance. Never substitute emoji or generic SaaS cards for game art.

Use real serialized bytes, measured block counts, and SHA-256; never fake backup results. Both strategies receive identical inputs. No snapshot succeeds if its vault lacks capacity. Never keep hidden full copies in the incremental store for restoration.

Keep changes within the requested milestone. Reuse existing code and art, avoid unrelated refactors and new dependencies. Run relevant tests and build. For UI work, play in a browser and inspect screenshots if browser tools are available; otherwise disclose the limitation. Do not publish externally or incur charges without approval. End each milestone with concise results, remaining issues, and the next milestone; update PROGRESS.md. Preserve the working build at every checkpoint.

Visual references are in visual-references/. Treat 01-gameplay-screen.png as the primary composition/style target and 02-visual-reference-board.png as secondary guidance for X-Ray, comparisons, timeline, and recovery. They are generated references only: never use them as backgrounds or copy their text/numbers. Rebuild the screens with real game objects and licensed sprites. The default screen must remain a full-screen game, not a dashboard.

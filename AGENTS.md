# Repository Guidelines

## Project Structure & Module Organization
Runtime code lives under `src/`. `src/main.js` boots the canvas loop and exposes `window.game`, while `src/game.js` simply re-exports the modular runtime. Core logic sits in `src/state/game-state.js`; shared entities are under `src/entities/`; logging/config helpers live in `src/core/` and `src/config.js`. The orthogonal path for each run is generated in `src/utils/path.js` so layouts stay fresh. Styling is authored in `src/styles.css` and imported by Vite. Legacy prototype pages (`example.html`, `feedback.html`) still ship for reference but are not wired into the modern build.

## Build, Test, and Development Commands
Install once with `npm install`. Start the hot-reload server via `npm run dev` (Vite), build static assets with `npm run build`, and preview the production bundle using `npm run preview`. Run automated checks with `npm test` (one-shot) or `npm run test:watch` while iterating. Adjust logging noise by updating `Logger.level` inside `src/game.js`.

During local playtests, remember the game now supports a keyboard-driven enemy commander: keep an eye on the HUD elements (`enemy-hud`) for budgets, queue depth, and upgrade status when validating new behaviours.
Enemy purchases respect wave-gated unlocks and per-wave caps, so confirm the config in `src/config.js` stays consistent (e.g., heavies should unlock late and remain pricey). Only the speed (`Q`) and health (`W`) upgrades remain—each press raises enemy stats and gently inflates unit prices.
Tower defenders now earn a wave-completion bounty and each wave enforces a 60 s/100-send limit; keep balance tuning in mind when you alter spawn pacing or upgrade multipliers.

## Coding Style & Naming Conventions
Use modern ES modules with `export`/`import`, favor `const` and `let`, and stick to four-space indentation as seen in `src/state/game-state.js`. Game entities adopt camelCase for methods and properties (`spawnWave`, `isValidTowerPosition`), while configuration keys remain SCREAMING_SNAKE_CASE. Keep side-effects contained; new modules should export pure helpers where practical so they can be imported into tests. When adding UI swatches, prefer the gradient patterns defined in `src/textures.js`.

## Testing Guidelines
Vitest specs live under `tests/` and cover mechanics such as enemy scaling, splash projectiles, and placement validation. When adding behaviours, extend the suite with focused cases rather than broad integration tests. The test runner stubs canvas APIs; if you need new DOM nodes, add them in the test setup (`document.body.innerHTML = ...`). Manual verification is still encouraged after significant gameplay tweaks—try different speed multipliers and procedural paths to ensure time-scaling and layouts stay stable.

If you touch the versus flow, add assertions that exercise `enqueueEnemyByType`, upgrade modifiers, and queue-first spawning—these helpers make it easy to keep the keyboard commander from regressing.

## Commit & Pull Request Guidelines
Write imperative commit subjects (`Add freeze tower slowdown test`) and keep changes scoped. Reference issue IDs in commit bodies or PR descriptions when relevant. Every pull request should note the commands run (`npm test`, manual playthrough) and include screenshots or clips if the UI changes. Ping reviewers when altering core runtime files (`src/game.js`, `src/main.js`) or shared configuration.

## Security & Configuration Tips
The game remains fully client-side. Review licenses for any third-party packages before adding them to `package.json`. Keep heavy assets compressed to avoid bloating the Vite bundle. Document new configuration toggles inline within `CONFIG` (e.g., power-up costs or path generation options) and surface them in `AGENTS.md` or the README so other contributors understand the tuning surface.

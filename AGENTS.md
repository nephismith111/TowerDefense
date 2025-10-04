# Repository Guidelines

## Project Structure & Module Organization
Runtime code lives in `src/`. `src/main.js` bootstraps the canvas loop and exposes `window.game`, while `src/game.js` exports entities, configuration, and helpers used by both the runtime and tests. Styling is authored in `src/styles.css` and imported by Vite. Legacy prototype pages (`example.html`, `feedback.html`) still ship for reference but are not wired into the modern build.

## Build, Test, and Development Commands
Install once with `npm install`. Start the hot-reload server via `npm run dev` (Vite), build static assets with `npm run build`, and preview the production bundle using `npm run preview`. Run automated checks with `npm test`, which executes the Vitest suite in a JSDOM environment. Adjust logging noise by updating `Logger.level` inside `src/game.js`.

## Coding Style & Naming Conventions
Use modern ES modules with `export`/`import`, favor `const` and `let`, and stick to four-space indentation as seen in `src/game.js`. Game entities adopt camelCase for methods and properties (`spawnWave`, `isValidTowerPosition`), while configuration keys remain SCREAMING_SNAKE_CASE. Keep side-effects contained; new modules should export pure helpers where practical so they can be imported into tests.

## Testing Guidelines
Vitest specs live under `tests/` and cover mechanics such as enemy scaling, splash projectiles, and placement validation. When adding behaviours, extend the suite with focused cases rather than broad integration tests. The test runner stubs canvas APIs; if you need new DOM nodes, add them in the test setup (`document.body.innerHTML = ...`). Manual verification is still encouraged after significant gameplay tweaks.

## Commit & Pull Request Guidelines
Write imperative commit subjects (`Add freeze tower slowdown test`) and keep changes scoped. Reference issue IDs in commit bodies or PR descriptions when relevant. Every pull request should note the commands run (`npm test`, manual playthrough) and include screenshots or clips if the UI changes. Ping reviewers when altering core runtime files (`src/game.js`, `src/main.js`) or shared configuration.

## Security & Configuration Tips
The game remains fully client-side. Review licenses for any third-party packages before adding them to `package.json`. Keep heavy assets compressed to avoid bloating the Vite bundle. Document new configuration toggles inline within `CONFIG` and surface them in `AGENTS.md` or the README so other contributors understand the tuning surface.

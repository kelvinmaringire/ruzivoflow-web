# Build commands

Use **`npm run build`** instead of **`quasar build`**.

Running `quasar build` directly uses Node’s default heap (~2GB) and often fails with **JavaScript heap out of memory** while Vite bundles this app (Monaco, Plotly, large editor bundles). The `build` script sets `NODE_OPTIONS=--max-old-space-size=8192` via `cross-env`, matching the electron build scripts.

```bash
npm run build
```

For local dev, prefer **`npm run dev`** over `quasar dev` for the same reason.

---

## Electron (`src-electron/`)

Desktop entry points live in **`src-electron/`** (`electron-main.js`, `electron-preload.js`, `icons/`). Do not run them with `node` directly — Quasar bundles them in electron mode (`-m electron`). Config is in `quasar.config.js` → `electron`.

| Task | Command |
|------|---------|
| Dev (hot reload) | `npm run dev:electron` |
| Production build + installers | `npm run build:electron` |
| Build with debug symbols | `npm run build:electron:debug` |

Use these npm scripts instead of `quasar dev -m electron` / `quasar build -m electron` so the same `NODE_OPTIONS=--max-old-space-size=8192` heap limit applies.

Build output: `dist/electron/` (unpackaged app and Windows NSIS/portable installers when the build completes).

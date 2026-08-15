# Ruzivoflow

> Ruzivoflow is a visual, drag-and-drop node editor for data workflows. Connect data sources,
> clean and transform datasets, run analytics and machine learning, and export results —
> without writing boilerplate code.

This repo is the frontend: a Vue 3 + Quasar single-page app, shipped both as a website
(https://ruzivoflow.com) and as an Electron desktop app. It talks to the
[`ruzivoflow-api`](https://github.com/kelvinmaringire/ruzivoflow-api) Django REST backend,
which lives in a separate repo.

## Features

- **Data ingestion** — pull data from CSV, Excel, JSON, APIs, and databases.
- **Data cleaning** — remove duplicates, handle missing values, standardize formats.
- **Data transformation** — reshape, merge, and aggregate datasets with drag-and-drop nodes
- **Visualization** — turn data into bar charts, heatmaps, scatter plots, and more
- **Machine learning** — train, evaluate, and deploy models without leaving the canvas
- **API integration** — connect to REST APIs to fetch or push data in real time
- **Python extensions** — drop into Python code nodes for full control

Who it's for: developers, data analysts, businesses automating repetitive tasks, AI builders,
researchers, and students learning data workflows hands-on.

## Getting started

Requires Node `^22 || ^20 || ^18 || ^16` and npm (see `engines` in [package.json](package.json)).

```bash
npm install
npm run dev
```

`npm run dev` starts the Quasar dev server (default: http://localhost:9000) and proxies `/api`
requests to a Django backend expected at `http://127.0.0.1:8000` (see
`devServer.proxy` in [quasar.config.js](quasar.config.js) and the hardcoded dev `baseURL` in
[src/boot/axios.js](src/boot/axios.js)). Run
[`ruzivoflow-api`](https://github.com/kelvinmaringire/ruzivoflow-api) locally alongside this
for a working editor — most pages will load without it, but anything that hits the API
(auth, workflows, node execution) needs it running.

**Always use the `npm run <script>` commands below, not the bare `quasar` CLI** — see
[commands.md](commands.md) for why (short version: this app's Vite bundle needs a larger
Node heap than Quasar's default).

| Task | Command |
|------|---------|
| Dev server (hot reload) | `npm run dev` |
| Lint | `npm run lint` |
| Unit tests | `npm run test` (or `npm run test:watch`) |

## Building

### Web (SPA)

```bash
npm run build
```

Output: `dist/spa/`. This is a static build — no server-side rendering. In production it's
deployed straight into `ruzivoflow-api`'s `www/` folder, which Django serves directly (see
`.github/workflows/cd.yml`).

### Electron (desktop)

Desktop entry points live in `src-electron/`. Don't run them with `node` directly — Quasar
bundles them in Electron mode.

| Task | Command |
|------|---------|
| Dev (hot reload) | `npm run dev:electron` |
| Production build + installers | `npm run build:electron` |
| Build with debug symbols | `npm run build:electron:debug` |

Output: `dist/electron/` (unpackaged app plus Windows NSIS/portable installers).

See [commands.md](commands.md) for more detail on both build paths.

## Folder structure

```
├── .github/workflows/   CI (lint + build on PR to develop) and CD (deploy to ruzivoflow-api/www)
├── docs/                 Design notes and planning docs (not user-facing)
├── public/               Static files copied as-is into the build (favicons, robots.txt, llms.txt, sitemap.xml)
├── scripts/               Build-time codegen: sitemap generation, node schema sync from the backend
├── src-electron/         Electron main/preload process entry points
├── src/
│   ├── assets/           Images, logos, static media used by components
│   ├── boot/             Quasar boot files (axios instance, Electron menu, custom directives)
│   ├── components/       Vue components, grouped by feature (Editor, Auth, Billing, Blog, ...)
│   ├── composables/      Reusable composition-API logic (workflow run lifecycle, node editor, ...)
│   ├── css/               Global styles and Quasar SCSS variables
│   ├── layouts/          Top-level page layouts (dashboard, auth, electron, ...)
│   ├── pages/            Route-level page components
│   ├── router/           Vue Router config and route table
│   ├── stores/           Pinia stores
│   ├── tests/            Vitest unit tests, mirroring the src/ layout they cover
│   └── utils/            Framework-agnostic helpers (node connection rules, text/image utils, ...)
├── quasar.config.js      Quasar/Vite build config (aliases, dev proxy, Electron builder config)
└── vitest.config.js      Vitest config (jsdom env, path aliases matching Quasar's)
```

The `src/components/Editor/` and `src/composables/nodeEditor/` trees are the core node-editor
canvas — the most actively developed and most important part of the app to get right.

## Links

- [Documentation](https://ruzivoflow.com/documentation) — getting started, user guide, AI assistant, node reference
- [Pricing](https://ruzivoflow.com/pricing)
- [Blog](https://ruzivoflow.com/blog)
- Contact: ruzivoflow@gmail.com

## More docs

- [commands.md](commands.md) — build commands and why the memory-limited defaults exist
- [docs/node-items-planning.md](docs/node-items-planning.md) — brainstorm/planning notes on node types (not current-state documentation)

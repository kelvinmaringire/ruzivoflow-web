/* eslint-env node */

/*
 * This file runs in a Node context (it's NOT transpiled by Babel), so use only
 * the ES6 features that are supported by your Node version. https://node.green/
 */

// Configuration for your app
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-js

/* eslint func-names: 0 */
/* eslint global-require: 0 */
const path = require('path');
const { configure } = require('quasar/wrappers');

module.exports = configure((ctx) => ({
  // https://v2.quasar.dev/quasar-cli-vite/prefetch-feature
  // preFetch: true,

  // app boot file (/src/boot)
  // --> boot files are part of "main.js"
  // https://v2.quasar.dev/quasar-cli-vite/boot-files
  boot: [
    'axios',
    'electron-menu',
    'reveal-directive',
    'icon-font-display',
  ],

  // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#css
  css: [
    'app.scss',
  ],

  // https://github.com/quasarframework/quasar/tree/dev/extras
  extras: [
    // 'ionicons-v4',
    // 'mdi-v7',
    // 'fontawesome-v6',
    // 'eva-icons',
    // 'themify',
    // 'line-awesome',
    // 'roboto-font-latin-ext', // this or either 'roboto-font', NEVER both!

    'roboto-font', // optional, you are not bound to it
    'material-icons', // optional, you are not bound to it
  ],

  // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#build
  build: {
    target: {
      // Electron ships a current Chromium; Monaco editor CSS uses nesting that esbuild
      // warns on when the target is chrome87-era (see `quasar build -m electron`).
      browser: ctx.modeName === 'electron'
        ? ['es2020', 'edge112', 'firefox115', 'chrome112', 'safari16.4']
        : ['es2019', 'edge88', 'firefox78', 'chrome87', 'safari13.1'],
      node: 'node20',
    },

    extendViteConf(viteConf) {
      // Monaco + Plotly are dynamically imported (see PythonCode.vue, Visualization/
      // MachineLearning nodes) so these large chunks never block initial page load —
      // Rollup's default 500 KiB warning just doesn't know that. Same reasoning as
      // the electron build; applies here too now.
      viteConf.build.chunkSizeWarningLimit = 1400;

      if (ctx.dev) {
        // Vite pre-bundles at startup only what its scan reaches from the entry.
        // Anything it first sees later — a bare import inside a lazily-loaded
        // node panel, or one behind `await import()` — makes the dep optimizer
        // re-run and force a FULL PAGE RELOAD. That is what made opening a node
        // in the editor occasionally reload the whole app. Listing every runtime
        // dependency `src/` imports leaves the optimizer nothing to discover.
        // Keep this in sync with the bare specifiers used under `src/`.
        viteConf.optimizeDeps = viteConf.optimizeDeps || {};
        viteConf.optimizeDeps.include = [
          ...(viteConf.optimizeDeps.include || []),
          '@jsplumb/browser-ui',
          'dompurify',
          'monaco-editor',
          'plotly.js-dist-min',
        ];
      }
    },

    vueRouterMode: 'history', // available values: 'hash', 'history'
    // vueRouterBase,
    // vueDevtools,
    // vueOptionsAPI: false,

    // rebuildCache: true, // rebuilds Vite/linter/etc cache on startup

    // publicPath: '/',
    // analyze: true,
    // env: {},
    // rawDefine: {}
    // ignorePublicFolder: true,
    // minify: false,
    // polyfillModulePreload: true,
    // distDir

    // viteVuePluginOptions: {},

    // ESLint during `quasar build` doubles peak memory (Monaco/Plotly are already heavy).
    // Use `npm run lint` in CI; keep checker for dev only.
    vitePlugins: ctx.dev
      ? [
        ['vite-plugin-checker', {
          eslint: {
            lintCommand: 'eslint --ext .js,.vue ./',
          },
        }, { server: false }],
      ]
      : [],
  },

  // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#devServer
  devServer: {
    // https: true
    open: true, // opens browser window automatically
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },

  // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#framework
  framework: {
    config: {
      dark: true,
    },

    // iconSet: 'material-icons', // Quasar icon set
    // lang: 'en-US', // Quasar language pack

    // For special cases outside of where the auto-import strategy can have an impact
    // (like functional components as one of the examples),
    // you can manually specify Quasar components/directives to be available everywhere:
    //
    // components: [],
    // directives: [],

    // Quasar plugins
    plugins: [
      'Meta',
      'Notify',
      'Loading',
      'Dialog',
    ],
  },

  // animations: 'all', // --- includes all animations
  // https://v2.quasar.dev/options/animations
  animations: [
    'zoomIn',
  ],

  // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#property-sourcefiles
  sourceFiles: {
    // Everything else keeps the Quasar defaults (rootComponent, router, store, pwa*).
    //
    // Only the two Electron entries are overridden: Quasar hands these straight to
    // esbuild as entryPoints, and esbuild (0.14.51) treats an entry point without a
    // leading "./" as a *package* path -> "Could not resolve src-electron/electron-main".
    // Absolute paths sidestep the ambiguity entirely.
    electronMain: path.join(__dirname, 'src-electron/electron-main.js'),
    electronPreload: path.join(__dirname, 'src-electron/electron-preload.js'),
  },

  // https://v2.quasar.dev/quasar-cli-vite/developing-ssr/configuring-ssr
  ssr: {
    // ssrPwaHtmlFilename: 'offline.html', // do NOT use index.html as name!
    // will mess up SSR

    // extendSSRWebserverConf (esbuildConf) {},
    // extendPackageJson (json) {},

    pwa: false,

    // manualStoreHydration: true,
    // manualPostHydrationTrigger: true,

    prodPort: 3000, // The default port that the production server should use
    // (gets superseded if process.env.PORT is specified at runtime)

    middlewares: [
      'render', // keep this as last one
    ],
  },

  // https://v2.quasar.dev/quasar-cli-vite/developing-pwa/configuring-pwa
  pwa: {
    workboxMode: 'generateSW', // or 'injectManifest'
    injectPwaMetaTags: true,
    swFilename: 'sw.js',
    manifestFilename: 'manifest.json',
    useCredentialsForManifestTag: false,
    // useFilenameHashes: true,
    // extendGenerateSWOptions (cfg) {}
    // extendInjectManifestOptions (cfg) {},
    // extendManifestJson (json) {}
    // extendPWACustomSWConf (esbuildConf) {}
  },

  // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-cordova-apps/configuring-cordova
  cordova: {
    // noIosLegacyBuildFlag: true, // uncomment only if you know what you are doing
  },

  // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-capacitor-apps/configuring-capacitor
  capacitor: {
    hideSplashscreen: true,
  },

  // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-electron-apps/configuring-electron
  electron: {
    // extendElectronMainConf (esbuildConf)
    // extendElectronPreloadConf (esbuildConf)

    // specify the debugging port to use for the Electron app when running in development mode
    inspectPort: 5858,

    bundler: 'builder', // 'packager' or 'builder'

    builder: {
      // https://www.electron.build/configuration/configuration

      appId: 'com.ruzivoflow.app',
      productName: 'Ruzivoflow',
      copyright: `Copyright © ${new Date().getFullYear()} Ruzivoflow`,

      // Multi-resolution (16 -> 256) Ruzivoflow mark. src/assets/logo/favicon.png
      // was a single 265x265 PNG, which is not what Windows wants for shell icons.
      icon: path.join(__dirname, 'src-electron/icons/icon.ico'),

      win: {
        icon: path.join(__dirname, 'src-electron/icons/icon.ico'),

        // NOTE: signAndEditExecutable must stay on (its default). Setting it to
        // false short-circuits winPackager.signApp(), which also skips rcedit —
        // so Ruzivoflow.exe keeps the stock Electron icon and no version info.
        // Without a certificate electron-builder just skips the signing step.

        target: [
          {
            target: 'nsis',
            arch: ['x64'],
          },
          {
            target: 'portable',
            arch: ['x64'],
          },
        ],
      },

      // Standard assisted wizard: Welcome -> License-free -> Install location ->
      // Shortcuts -> Progress -> Finish. Custom pages live in build/installer.nsh.
      nsis: {
        oneClick: false,
        perMachine: true, // installs into Program Files for all users (UAC prompt)
        allowElevation: true,
        allowToChangeInstallationDirectory: true,

        // Created unconditionally here; build/installer.nsh removes whichever
        // one the user unticked on the Shortcuts page.
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: 'Ruzivoflow',
        menuCategory: false,

        runAfterFinish: true,
        deleteAppDataOnUninstall: false,
        // Not a JS template literal — electron-builder interpolates ${version}
        // itself, so the placeholder has to survive as a literal string.
        // eslint-disable-next-line no-template-curly-in-string
        uninstallDisplayName: 'Ruzivoflow ${version}',

        installerIcon: path.join(__dirname, 'src-electron/icons/icon.ico'),
        uninstallerIcon: path.join(__dirname, 'src-electron/icons/icon.ico'),
        installerHeaderIcon: path.join(__dirname, 'src-electron/icons/icon.ico'),

        include: path.join(__dirname, 'build/installer.nsh'),
      },
    },
  },

  // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-browser-extensions/configuring-bex
  bex: {
    contentScripts: [
      'my-content-script',
    ],

    // extendBexScriptsConf (esbuildConf) {}
    // extendBexManifestJson (json) {}
  },
}));

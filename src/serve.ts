import { tanstackRouter } from './index'

/**
 * Ready-made plugin instance for Bun's fullstack dev server.
 *
 * `bunfig.toml`'s `[serve.static] plugins` only accepts module
 * specifiers whose default export is a plugin object — there is no way
 * to pass options there, and `Bun.serve` has no programmatic plugins
 * API. So the package ships this preset entry:
 *
 * ```toml
 * # bunfig.toml
 * [serve.static]
 * plugins = ["bun-plugin-tanstack-router/serve"]
 * ```
 *
 * Defaults: `root` is the process cwd (which is where `bunfig.toml`
 * was loaded from), `routesDirectory` `./src/routes`,
 * `generatedRouteTree` `./src/routeTree.gen.ts`,
 * `autoCodeSplitting: true`, `watch: true`. Generator options beyond
 * that can go in a `tsr.config.json` at the root; if you need options
 * the preset cannot express (custom `root`, `autoCodeSplitting: false`,
 * callbacks), point bunfig at your own module that default-exports
 * `tanstackRouter({ ... })` instead.
 */
export default tanstackRouter({
  autoCodeSplitting: true,
  watch: true,
})

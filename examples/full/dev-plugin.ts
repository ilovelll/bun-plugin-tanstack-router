import { tanstackRouter } from 'bun-plugin-tanstack-router'

// Loaded by Bun's fullstack dev server via bunfig.toml
// ([serve.static] plugins). watch: true keeps routeTree.gen.ts
// regenerating when route files are added/removed; the dev server's
// HMR then propagates the change to the entry's accept boundary.
export default tanstackRouter({
  root: import.meta.dir,
  routesDirectory: './src/routes',
  generatedRouteTree: './src/routeTree.gen.ts',
  autoCodeSplitting: true,
  watch: true,
})

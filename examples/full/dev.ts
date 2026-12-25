// Dev server with HMR: Bun's fullstack dev server bundles the HTML
// entry on the fly (plugins come from bunfig.toml), serves React Fast
// Refresh + import.meta.hot, and the plugin injects an
// import.meta.hot.accept() boundary into every route file, so editing
// a route component hot updates in place with state preserved.
// Adding/removing a route file regenerates routeTree.gen.ts (plugin
// watch mode) and the update propagates to the entry's accept
// boundary in src/main.tsx — no full page reload.
//
// Run from this directory so bunfig.toml is picked up:
//   bun run demo:dev        (from the repo root; see package.json)
import index from './dev.html'

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3001),
  routes: {
    '/*': index,
  },
  development: {
    hmr: true,
    console: true,
  },
})

console.log(`Demo dev server (HMR): http://localhost:${server.port}/`)

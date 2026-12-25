import path from 'node:path'
import { watchRoutes } from 'bun-plugin-tanstack-router'
import { buildOnce } from './build'

const root = import.meta.dir
const dist = path.join(root, 'dist')

// Bun.build has no watch mode of its own: watch the routes directory for
// route-tree regeneration, and rebuild the bundle after each generation.
// (For component-only edits, pair this with your own file watcher or
// `bun --hot` setup; route additions/removals are covered here.)
let building = false
let queued = false
async function rebuild() {
  if (building) {
    queued = true
    return
  }
  building = true
  try {
    await buildOnce(false)
  } catch (error) {
    console.error(error)
  } finally {
    building = false
    if (queued) {
      queued = false
      void rebuild()
    }
  }
}

const watcher = watchRoutes({
  root,
  routesDirectory: './src/routes',
  generatedRouteTree: './src/routeTree.gen.ts',
  onGenerate: () => void rebuild(),
})
await watcher.ready

const server = Bun.serve({
  port: 3000,
  async fetch(request) {
    const url = new URL(request.url)
    const file = Bun.file(path.join(dist, url.pathname))
    if (await file.exists()) return new Response(file)
    // SPA fallback (the router uses basepath '/app').
    return new Response(Bun.file(path.join(dist, 'index.html')), {
      headers: { 'content-type': 'text/html' },
    })
  },
})

console.log(`Example dev server: http://localhost:${server.port}/app/`)

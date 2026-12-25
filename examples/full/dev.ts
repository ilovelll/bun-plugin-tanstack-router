import path from 'node:path'
import { watchRoutes } from 'bun-plugin-tanstack-router'
import { BASEPATH, buildOnce } from './build'

const root = import.meta.dir
const dist = path.join(root, 'dist')

let building = false
let queued = false
async function rebuild() {
  if (building) {
    queued = true
    return
  }
  building = true
  try {
    await buildOnce()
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
await buildOnce()

const server = Bun.serve({
  port: 3001,
  async fetch(request) {
    const url = new URL(request.url)
    const rel = url.pathname.startsWith(BASEPATH)
      ? url.pathname.slice(BASEPATH.length)
      : url.pathname
    const file = Bun.file(path.join(dist, rel))
    if (rel !== '/' && (await file.exists())) return new Response(file)
    return new Response(Bun.file(path.join(dist, 'index.html')), {
      headers: { 'content-type': 'text/html' },
    })
  },
})

console.log(`Demo dev server: http://localhost:${server.port}${BASEPATH}/`)

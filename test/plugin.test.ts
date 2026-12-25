import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { generateRouteTree, tanstackRouter, watchRoutes } from '../src/index'

const tempDirs: Array<string> = []

async function makeProject(routes: Record<string, string>): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'bun-plugin-tsr-'))
  tempDirs.push(root)
  for (const [name, content] of Object.entries(routes)) {
    const file = path.join(root, 'src/routes', name)
    await Bun.write(file, content)
  }
  return root
}

const rootRoute = `
import { createRootRoute, Outlet } from '@tanstack/react-router'
export const Route = createRootRoute({ component: () => <Outlet /> })
`

const baseRoutes: Record<string, string> = {
  '__root.tsx': rootRoute,
  '_app.tsx': `
import { createFileRoute, Outlet } from '@tanstack/react-router'
export const Route = createFileRoute('/_app')({
  component: () => <Outlet />,
})
`,
  '_app.index.tsx': `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/_app/')({
  component: () => <div>index</div>,
})
`,
  '_app.posts.$id.tsx': `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/_app/posts/$id')({
  component: () => <div>post</div>,
})
`,
  'login.tsx': `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/login')({
  component: () => <div>login</div>,
})
`,
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

describe('generateRouteTree', () => {
  test('generates a route tree with index, pathless layout and dynamic segment', async () => {
    const root = await makeProject(baseRoutes)

    const info = await generateRouteTree({ root })

    expect(info.routesDirectory).toBe(path.join(root, 'src/routes'))
    expect(info.generatedRouteTree).toBe(
      path.join(root, 'src/routeTree.gen.ts'),
    )

    const generated = await readFile(info.generatedRouteTree, 'utf8')
    // Index route under the pathless layout.
    expect(generated).toContain("id: '/_app/'")
    expect(generated).toContain("fullPaths: '/' | '/login' | '/posts/$id'")
    // Pathless layout route.
    expect(generated).toContain("id: '/_app'")
    // Dynamic segment nested under the layout.
    expect(generated).toContain("id: '/_app/posts/$id'")
    expect(generated).toContain("path: '/posts/$id'")
    expect(generated).toContain('export const routeTree')
  })

  test('honours custom routesDirectory and generatedRouteTree', async () => {
    const root = await makeProject(baseRoutes)

    const info = await generateRouteTree({
      root,
      routesDirectory: './src/routes',
      generatedRouteTree: './src/custom-tree.gen.ts',
      target: 'react',
    })

    expect(info.generatedRouteTree).toBe(
      path.join(root, 'src/custom-tree.gen.ts'),
    )
    const generated = await readFile(info.generatedRouteTree, 'utf8')
    expect(generated).toContain("'/posts/$id'")
  })
})

describe('tanstackRouter plugin', () => {
  test('generates the route tree in onStart, before Bun.build bundles', async () => {
    const root = await makeProject(baseRoutes)
    // The temp project has no install of its own; link this repo's
    // node_modules so Bun can resolve react / @tanstack/react-router.
    await symlink(
      path.join(import.meta.dir, '../node_modules'),
      path.join(root, 'node_modules'),
      'dir',
    )
    await Bun.write(
      path.join(root, 'src/main.ts'),
      `import { routeTree } from './routeTree.gen'\nconsole.log(routeTree)\n`,
    )

    const result = await Bun.build({
      entrypoints: [path.join(root, 'src/main.ts')],
      outdir: path.join(root, 'dist'),
      target: 'browser',
      plugins: [tanstackRouter({ root })],
    })

    expect(result.success).toBe(true)
    expect(result.outputs.length).toBe(1)
    const generated = await readFile(
      path.join(root, 'src/routeTree.gen.ts'),
      'utf8',
    )
    expect(generated).toContain("'/posts/$id'")
  })

  test('throws a clear error for autoCodeSplitting: true', () => {
    expect(() => tanstackRouter({ autoCodeSplitting: true })).toThrow(
      /autoCodeSplitting.*not supported yet/,
    )
  })

  test('generateRouteTree and watchRoutes also reject autoCodeSplitting', async () => {
    await expect(
      generateRouteTree({ autoCodeSplitting: true }),
    ).rejects.toThrow(/not supported yet/)
    expect(() => watchRoutes({ autoCodeSplitting: true })).toThrow(
      /not supported yet/,
    )
  })
})

describe('watchRoutes', () => {
  test('regenerates when a route file is added and removed', async () => {
    const root = await makeProject(baseRoutes)
    const watcher = watchRoutes({ root, disableLogging: true })
    try {
      const info = await watcher.ready
      const readGenerated = () => readFile(info.generatedRouteTree, 'utf8')
      expect(await readGenerated()).not.toContain("'/about'")

      const aboutFile = path.join(root, 'src/routes/about.tsx')
      await writeFile(
        aboutFile,
        `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/about')({
  component: () => <div>about</div>,
})
`,
      )
      await waitFor(async () =>
        (await readGenerated()).includes("id: '/about'"),
      )

      await rm(aboutFile)
      await waitFor(
        async () => !(await readGenerated()).includes("id: '/about'"),
      )
    } finally {
      watcher.close()
    }
  }, 20_000)
})

async function waitFor(
  condition: () => Promise<boolean>,
  timeoutMs = 10_000,
): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await condition()) return
    await Bun.sleep(100)
  }
  throw new Error(`Condition not met within ${timeoutMs}ms`)
}

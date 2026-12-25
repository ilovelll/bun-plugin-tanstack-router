import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { injectHmrAccept, tanstackRouter } from '../src/index'

const tempDirs: Array<string> = []
afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

describe('injectHmrAccept', () => {
  test('appends a literal import.meta.hot.accept() boundary', () => {
    const out = injectHmrAccept('export const Route = 1\n')
    expect(out).toContain('import.meta.hot.accept()')
    expect(out.startsWith('export const Route = 1')).toBe(true)
  })

  test('does not double-inject when a boundary already exists', () => {
    const code = 'import.meta.hot.accept()\n'
    expect(injectHmrAccept(code)).toBe(code)
  })
})

async function buildProject(
  pluginOptions: Parameters<typeof tanstackRouter>[0],
): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'bun-plugin-tsr-hmr-'))
  tempDirs.push(root)
  await symlink(
    path.join(import.meta.dir, '../node_modules'),
    path.join(root, 'node_modules'),
    'dir',
  )
  await Bun.write(
    path.join(root, 'src/routes/__root.tsx'),
    `import { createRootRoute, Outlet } from '@tanstack/react-router'\nexport const Route = createRootRoute({ component: () => <Outlet /> })\n`,
  )
  await Bun.write(
    path.join(root, 'src/routes/index.tsx'),
    `import { createFileRoute } from '@tanstack/react-router'\nexport const Route = createFileRoute('/')({ component: () => <div>home</div> })\n`,
  )
  await Bun.write(
    path.join(root, 'src/main.ts'),
    `import { routeTree } from './routeTree.gen'\nconsole.log(routeTree)\n`,
  )
  // Drive the plugin's onLoad directly: Bun.build replaces
  // `import.meta.hot` with `undefined` and dead-code-eliminates the
  // boundary (which is exactly why production bundles stay clean), so
  // the injected source is only observable before bundling. The dev
  // server path is covered by the Playwright HMR E2E.
  const plugin = tanstackRouter({ root, ...pluginOptions })
  type OnLoad = (args: {
    path: string
  }) => Promise<{ contents: string } | undefined>
  const onLoads: Array<OnLoad> = []
  plugin.setup({
    onStart: () => {},
    onResolve: () => {},
    onLoad: (options, callback) => {
      if (!options.namespace) onLoads.push(callback as OnLoad)
    },
  })
  const routeFile = path.join(root, 'src/routes/index.tsx')
  for (const onLoad of onLoads) {
    const loaded = await onLoad({ path: routeFile })
    if (loaded) return loaded.contents
  }
  throw new Error('plugin did not transform the route file')
}

describe('HMR injection in builds', () => {
  test('dev build injects accept boundary into route files (splitting on)', async () => {
    const bundle = await buildProject({ autoCodeSplitting: true })
    expect(bundle).toContain('import.meta.hot')
  })

  test('dev build injects accept boundary without code splitting', async () => {
    const bundle = await buildProject({})
    expect(bundle).toContain('import.meta.hot')
  })

  test('addHmr: false disables injection', async () => {
    const bundle = await buildProject({
      autoCodeSplitting: true,
      codeSplittingOptions: { addHmr: false },
    })
    expect(bundle).not.toContain('import.meta.hot')
  })

  test('NODE_ENV=production disables injection (no prod residue)', async () => {
    const previous = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const bundle = await buildProject({ autoCodeSplitting: true })
      expect(bundle).not.toContain('import.meta.hot')
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV
      else process.env.NODE_ENV = previous
    }
  })
})

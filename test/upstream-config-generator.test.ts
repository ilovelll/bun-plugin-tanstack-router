/**
 * Cases adapted from the upstream TanStack Router test suite
 * (packages/router-plugin/tests/config.test.ts and
 * packages/router-generator/tests/generator fixtures: flat, nested, lazy,
 * routeFileIgnore, route-groups, only-root), TanStack/router, MIT License.
 * Generator-internal snapshot cases are not ported wholesale — this plugin
 * reuses @tanstack/router-generator — only the file-naming conventions and
 * config resolution that form this plugin's integration surface.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { generateRouteTree } from '../src/index'

const tempDirs: Array<string> = []
afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

const rootRoute = `import { createRootRoute, Outlet } from '@tanstack/react-router'\nexport const Route = createRootRoute({ component: () => <Outlet /> })\n`
const route = (id: string) =>
  `import { createFileRoute } from '@tanstack/react-router'\nexport const Route = createFileRoute('${id}')({ component: () => <div /> })\n`

async function makeProject(
  routes: Record<string, string>,
  extra: Record<string, string> = {},
): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'bun-plugin-tsr-up-'))
  tempDirs.push(root)
  for (const [name, content] of Object.entries(routes)) {
    await Bun.write(path.join(root, 'src/routes', name), content)
  }
  for (const [name, content] of Object.entries(extra)) {
    await Bun.write(path.join(root, name), content)
  }
  return root
}

async function generate(root: string, options = {}) {
  const info = await generateRouteTree({ root, ...options })
  return { info, generated: await readFile(info.generatedRouteTree, 'utf8') }
}

describe('upstream config resolution', () => {
  test('inline config with relative paths', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      'index.tsx': route('/'),
    })
    const { info } = await generate(root, {
      routesDirectory: 'src/routes',
      generatedRouteTree: 'src/tree/routeTree.gen.ts',
    })
    expect(info.routesDirectory).toBe(path.join(root, 'src/routes'))
    expect(info.generatedRouteTree).toBe(
      path.join(root, 'src/tree/routeTree.gen.ts'),
    )
  })

  test('inline config with "./" form relative paths', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      'index.tsx': route('/'),
    })
    const { info } = await generate(root, {
      routesDirectory: './src/routes',
      generatedRouteTree: './src/tree/routeTree.gen.ts',
    })
    expect(info.generatedRouteTree).toBe(
      path.join(root, 'src/tree/routeTree.gen.ts'),
    )
  })

  test('tsr.config.json is honoured, inline options win', async () => {
    const root = await makeProject(
      { '__root.tsx': rootRoute, 'index.tsx': route('/') },
      {
        'tsr.config.json': JSON.stringify({
          routesDirectory: './src/routes',
          generatedRouteTree: './src/from-json.gen.ts',
          quoteStyle: 'double',
        }),
      },
    )
    const fromJson = await generate(root)
    expect(fromJson.info.generatedRouteTree).toBe(
      path.join(root, 'src/from-json.gen.ts'),
    )
    expect(fromJson.generated).toContain('"./routes/__root"')

    const inline = await generate(root, {
      generatedRouteTree: './src/inline.gen.ts',
    })
    expect(inline.info.generatedRouteTree).toBe(
      path.join(root, 'src/inline.gen.ts'),
    )
  })
})

describe('upstream generator file conventions', () => {
  test('flat routes with layout, index and dynamic segments', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      'index.tsx': route('/'),
      'posts.route.tsx': route('/posts'),
      'posts.index.tsx': route('/posts/'),
      'posts.$postId.index.tsx': route('/posts/$postId/'),
      'posts.$postId.deep.tsx': route('/posts/$postId/deep'),
      'blog_.$blogId_.edit.tsx': route('/blog/$blogId/edit'),
    })
    const { generated } = await generate(root)
    expect(generated).toContain("id: '/posts/$postId/'")
    expect(generated).toContain("id: '/posts/$postId/deep'")
    expect(generated).toContain('fullPaths:')
    expect(generated).toContain("'/posts/$postId/deep'")
  })

  test('nested directory routes and pathless layout', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      'index.tsx': route('/'),
      '_pathlessLayout.tsx': route('/_pathlessLayout'),
      '_pathlessLayout/settings.tsx': route('/_pathlessLayout/settings'),
      'blog/$slug.tsx': route('/blog/$slug'),
      'blog/index.tsx': route('/blog/'),
    })
    const { generated } = await generate(root)
    expect(generated).toContain("id: '/_pathlessLayout/settings'")
    expect(generated).toContain("path: '/settings'")
    expect(generated).toContain("id: '/blog/$slug'")
  })

  test('lazy route files pair with their route', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      'posts.route.tsx': route('/posts'),
      'posts.route.lazy.tsx': `import { createLazyFileRoute } from '@tanstack/react-router'\nexport const Route = createLazyFileRoute('/posts')({ component: () => <div /> })\n`,
      'posts.index.tsx': route('/posts/'),
    })
    const { generated } = await generate(root)
    expect(generated).toContain('posts.route.lazy')
    expect(generated).toContain('.lazy(')
  })

  test('routeFileIgnorePrefix and pattern exclude files', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      'index.tsx': route('/'),
      '-guards.ts': `export const guard = () => {}\n`,
      'blog.route.tsx': route('/blog'),
      'blog.ignoredPattern.tsx': route('/blog/ignoredPattern'),
    })
    const { generated } = await generate(root, {
      routeFileIgnorePattern: 'ignoredPattern',
    })
    expect(generated).not.toContain('ignoredPattern')
    expect(generated).not.toContain('-guards')
    expect(generated).toContain("id: '/blog'")
  })

  test('route groups do not add path segments', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      '(bar)/_bar.tsx': route('/_bar'),
      '(bar)/_bar.hello.tsx': route('/_bar/hello'),
    })
    const { generated } = await generate(root)
    expect(generated).toContain("id: '/(bar)/_bar/hello'")
    expect(generated).toContain("fullPaths: '/' | '/hello'")
    expect(generated).toContain("path: '/hello'")
    expect(generated).not.toContain("path: '/(bar)")
  })

  test('only root route', async () => {
    const root = await makeProject({ '__root.tsx': rootRoute })
    const { generated } = await generate(root)
    expect(generated).toContain('export const routeTree')
  })

  test('splat wildcard route', async () => {
    const root = await makeProject({
      '__root.tsx': rootRoute,
      'index.tsx': route('/'),
      'wildcard/$.tsx': route('/wildcard/$'),
    })
    const { generated } = await generate(root)
    expect(generated).toContain("id: '/wildcard/$'")
  })
})

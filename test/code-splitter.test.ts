import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { tanstackRouter } from '../src/index'
import {
  parseSplitSpecifier,
  splitRouteFile,
  splitSpecifier,
} from '../src/code-splitter'

const tempDirs: Array<string> = []
afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

const routeCode = `
import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

export const Route = createFileRoute('/posts/$id')({
  validateSearch: z.object({ tab: z.string().optional() }),
  beforeLoad: () => {
    throw redirect({ to: '/login' })
  },
  loader: async () => 'LOADER_MARKER',
  component: PostComponent,
  pendingComponent: () => <p>PENDING_MARKER</p>,
  errorComponent: () => <p>ERROR_MARKER</p>,
})

function PostComponent() {
  return <p>COMPONENT_MARKER</p>
}
`

describe('splitRouteFile', () => {
  test('splits component and errorComponent by default, keeps guards in reference', () => {
    const result = splitRouteFile({
      code: routeCode,
      filename: '/app/src/routes/posts.$id.tsx',
    })
    expect(result).not.toBeNull()
    expect(result!.splitNodes).toEqual(['component', 'errorComponent'])
    expect(result!.routeId).toBe('/posts/$id')

    const { reference, virtuals } = result!
    expect(reference).toContain('lazyRouteComponent($$splitComponentImporter')
    expect(reference).toContain(
      'lazyRouteComponent($$splitErrorComponentImporter',
    )
    // Non-split options stay in the reference module.
    expect(reference).toContain('beforeLoad')
    expect(reference).toContain('validateSearch')
    expect(reference).toContain('PENDING_MARKER')
    expect(reference).toContain('LOADER_MARKER')

    expect(virtuals.size).toBe(2)
    const componentVirtual = virtuals.get(
      splitSpecifier('/app/src/routes/posts.$id.tsx', ['component']),
    )!
    expect(componentVirtual).toContain('export const component = PostComponent')
    expect(componentVirtual).toContain('COMPONENT_MARKER')
    expect(componentVirtual).not.toContain('export const Route')
  })

  test('virtual modules rewrite relative imports to absolute paths', () => {
    const result = splitRouteFile({
      code: `
import { createFileRoute } from '@tanstack/react-router'
import { helper } from '../lib/helper'
export const Route = createFileRoute('/x')({
  component: () => <p>{helper}</p>,
})
`,
      filename: '/app/src/routes/x.tsx',
    })
    const virtual = [...result!.virtuals.values()][0]!
    expect(virtual).toContain('"/app/src/lib/helper"')
    expect(virtual).not.toContain("'../lib/helper'")
  })

  test('virtual recreates Route via getRouteApi when split code references it', () => {
    // Regression: component functions calling Route.useSearch() /
    // Route.useParams() ended up in chunks where Route was undefined
    // ("Can't find variable: Route" at runtime).
    const result = splitRouteFile({
      code: `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/posts/$id')({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: String(search.tab ?? ''),
  }),
  component: PostComponent,
  errorComponent: () => <p>{Route.id}</p>,
})
function PostComponent() {
  const { id } = Route.useParams()
  const { tab } = Route.useSearch()
  return (
    <p>
      {id}:{tab}:{Route.fullPath}
    </p>
  )
}
`,
      filename: '/app/src/routes/posts.$id.tsx',
    })!
    for (const virtual of result.virtuals.values()) {
      expect(virtual).toContain('getRouteApi as $$getRouteApi')
      expect(virtual).toContain(
        'const Route = Object.assign($$getRouteApi("/posts/$id"), { fullPath: "/posts/$id" })',
      )
      expect(virtual).not.toContain('export const Route')
    }
  })

  test('virtual does not import Route when split code ignores it', () => {
    const result = splitRouteFile({
      code: `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/x')({
  beforeLoad: () => Route.id,
  component: () => <p>hi</p>,
})
`,
      filename: '/app/src/routes/x.tsx',
    })!
    const virtual = [...result.virtuals.values()][0]!
    expect(virtual).not.toContain('$$getRouteApi')
    expect(virtual).not.toContain('import { Route }')
  })

  test('defaultBehavior can split loader via lazyFn and pendingComponent', () => {
    const result = splitRouteFile({
      code: routeCode,
      filename: '/app/src/routes/posts.$id.tsx',
      codeSplittingOptions: {
        defaultBehavior: [['loader'], ['component', 'pendingComponent']],
      },
    })!
    expect(result.splitNodes).toEqual([
      'loader',
      'component',
      'pendingComponent',
    ])
    expect(result.reference).toContain('lazyFn($$splitLoaderImporter')
    // Grouped nodes share one virtual module.
    expect(result.virtuals.size).toBe(2)
    const grouped = result.virtuals.get(
      splitSpecifier('/app/src/routes/posts.$id.tsx', [
        'component',
        'pendingComponent',
      ]),
    )!
    expect(grouped).toContain('export const component')
    expect(grouped).toContain('export const pendingComponent')
  })

  test('splitBehavior receives routeId and can disable splitting', () => {
    const seen: Array<string> = []
    const result = splitRouteFile({
      code: routeCode,
      filename: '/app/src/routes/posts.$id.tsx',
      codeSplittingOptions: {
        splitBehavior: ({ routeId }) => {
          seen.push(routeId)
          return []
        },
      },
    })
    expect(seen).toEqual(['/posts/$id'])
    expect(result).toBeNull()
  })

  test('inline codeSplitGroupings wins over splitBehavior', () => {
    const code = routeCode.replace(
      'component: PostComponent,',
      "codeSplitGroupings: [['pendingComponent']],\n  component: PostComponent,",
    )
    const result = splitRouteFile({
      code,
      filename: '/app/src/routes/posts.$id.tsx',
      codeSplittingOptions: { defaultBehavior: [['component']] },
    })!
    expect(result.splitNodes).toEqual(['pendingComponent'])
    expect(result.reference).not.toContain('codeSplitGroupings')
  })

  test('root routes and files without split nodes are left alone', () => {
    expect(
      splitRouteFile({
        code: `import { createRootRoute } from '@tanstack/react-router'\nexport const Route = createRootRoute({ component: () => null })`,
        filename: '/app/src/routes/__root.tsx',
      }),
    ).toBeNull()
    expect(
      splitRouteFile({
        code: `import { createFileRoute } from '@tanstack/react-router'\nexport const Route = createFileRoute('/x')({ beforeLoad: () => {} })`,
        filename: '/app/src/routes/x.tsx',
      }),
    ).toBeNull()
  })

  test('deleteNodes removes route options', () => {
    const result = splitRouteFile({
      code: routeCode,
      filename: '/app/src/routes/posts.$id.tsx',
      codeSplittingOptions: { deleteNodes: ['loader'] },
    })!
    expect(result.reference).not.toContain('LOADER_MARKER')
  })

  test('split specifier round-trips', () => {
    const specifier = splitSpecifier('/a/b.$id.tsx', ['component', 'loader'])
    expect(parseSplitSpecifier(specifier)).toEqual({
      filename: '/a/b.$id.tsx',
      group: ['component', 'loader'],
    })
  })
})

async function makeApp(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'bun-plugin-tsr-split-'))
  tempDirs.push(root)
  const files: Record<string, string> = {
    'src/main.tsx': `
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { createRoot } from 'react-dom/client'
import { routeTree } from './routeTree.gen'
const router = createRouter({ routeTree })
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />)
`,
    'src/routes/__root.tsx': `
import { createRootRoute, Outlet } from '@tanstack/react-router'
export const Route = createRootRoute({ component: () => <Outlet /> })
`,
    'src/routes/index.tsx': `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>) => ({
    q: String(search.q ?? ''),
  }),
  beforeLoad: () => 'GUARD_MARKER',
  component: IndexComponent,
})
function IndexComponent() {
  const { q } = Route.useSearch()
  return <p>INDEX_COMPONENT_MARKER:{q}</p>
}
`,
    'src/routes/about.tsx': `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/about')({
  component: () => <p>ABOUT_COMPONENT_MARKER</p>,
})
`,
  }
  for (const [name, content] of Object.entries(files)) {
    await Bun.write(path.join(root, name), content)
  }
  // Resolve bare imports against this repo's node_modules.
  const { symlink } = await import('node:fs/promises')
  await symlink(
    path.join(import.meta.dir, '..', 'node_modules'),
    path.join(root, 'node_modules'),
    'dir',
  )
  return root
}

describe('autoCodeSplitting end to end', () => {
  test('emits lazy chunks and keeps components out of the main bundle', async () => {
    const root = await makeApp()
    const result = await Bun.build({
      entrypoints: [path.join(root, 'src/main.tsx')],
      outdir: path.join(root, 'dist'),
      target: 'browser',
      splitting: true,
      plugins: [tanstackRouter({ root, autoCodeSplitting: true })],
    })
    expect(result.success).toBe(true)
    expect(result.outputs.length).toBeGreaterThan(2)

    const contents = await Promise.all(
      result.outputs.map(async (output) => ({
        name: path.basename(output.path),
        text: await output.text(),
      })),
    )
    const main = contents.find((c) => c.name === 'main.js')!
    const chunks = contents.filter((c) => c.name !== 'main.js')
    expect(main.text).toContain('GUARD_MARKER')
    expect(main.text).not.toContain('INDEX_COMPONENT_MARKER')
    expect(main.text).not.toContain('ABOUT_COMPONENT_MARKER')
    expect(chunks.some((c) => c.text.includes('INDEX_COMPONENT_MARKER'))).toBe(
      true,
    )
    // The chunk using Route.useSearch() must define/import Route, not
    // reference a free variable (runtime "Can't find variable: Route").
    const indexChunk = chunks.find((c) =>
      c.text.includes('INDEX_COMPONENT_MARKER'),
    )!
    expect(indexChunk.text).toMatch(
      /import\s*\{[^}]*\bRoute\b[^}]*\}\s*from|(?:var|let|const)\s+Route\b|Route\s*=/,
    )
    expect(chunks.some((c) => c.text.includes('ABOUT_COMPONENT_MARKER'))).toBe(
      true,
    )
  })

  test('without autoCodeSplitting behavior is unchanged (single bundle)', async () => {
    const root = await makeApp()
    const result = await Bun.build({
      entrypoints: [path.join(root, 'src/main.tsx')],
      outdir: path.join(root, 'dist'),
      target: 'browser',
      plugins: [tanstackRouter({ root })],
    })
    expect(result.success).toBe(true)
    expect(result.outputs.length).toBe(1)
    const text = await result.outputs[0]!.text()
    expect(text).toContain('INDEX_COMPONENT_MARKER')
    expect(text).toContain('GUARD_MARKER')
  })
})

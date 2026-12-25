/**
 * Cases adapted from the upstream TanStack Router test suite
 * (packages/router-plugin/tests: code-splitter fixtures,
 * code-splitter-route-options, delete-nodes, detect-route-codesplit-groupings,
 * code-splitter-pragmas), TanStack/router, MIT License.
 * Inputs/expectations keep upstream semantics; assertions are rewritten
 * against this plugin's splitRouteFile API instead of upstream snapshots.
 */
import { describe, expect, test } from 'bun:test'
import {
  sharedSpecifier,
  splitRouteFile,
  splitSpecifier,
} from '../src/code-splitter'
import { injectHmrAccept } from '../src/hmr'

const file = '/app/src/routes/posts.tsx'
const head = `import { createFileRoute } from '@tanstack/react-router'\n`

function split(
  code: string,
  options?: Parameters<typeof splitRouteFile>[0]['codeSplittingOptions'],
) {
  return splitRouteFile({ code, filename: file, codeSplittingOptions: options })
}

describe('upstream code-splitter fixtures', () => {
  test('inline component', () => {
    const r = split(
      `${head}export const Route = createFileRoute('/posts')({ component: () => <div>INLINE</div> })`,
    )!
    expect(r.splitNodes).toEqual(['component'])
    expect(r.reference).not.toContain('INLINE')
    expect([...r.virtuals.values()][0]).toContain('INLINE')
  })

  test('imported component and errorComponent', () => {
    const r = split(
      `${head}import { Posts } from './posts-view'\nimport { PostsError } from './posts-error'\nexport const Route = createFileRoute('/posts')({ component: Posts, errorComponent: PostsError })`,
    )!
    expect(r.splitNodes).toEqual(['component', 'errorComponent'])
    expect(r.virtuals.size).toBe(2)
  })

  test('arrow function, function declaration and react memo components', () => {
    for (const decl of [
      `const Posts = () => <div>M</div>`,
      `function Posts() { return <div>M</div> }`,
      `import { memo } from 'react'\nconst Posts = memo(() => <div>M</div>)`,
    ]) {
      const r = split(
        `${head}${decl}\nexport const Route = createFileRoute('/posts')({ component: Posts })`,
      )!
      expect(r.splitNodes).toEqual(['component'])
      expect([...r.virtuals.values()][0]).toContain(
        'export const component = Posts',
      )
    }
  })

  test('explicit undefined split nodes are not split', () => {
    expect(
      split(
        `${head}export const Route = createFileRoute('/')({ component: undefined })`,
      ),
    ).toBeNull()
    expect(
      split(
        `${head}export const Route = createFileRoute('/u')({ component: undefined, errorComponent: undefined, pendingComponent: undefined, notFoundComponent: undefined })`,
      ),
    ).toBeNull()
  })

  test('boolean/null literal split nodes are left in reference', () => {
    const r = split(
      `${head}export const Route = createFileRoute('/test')({ component: () => <div>C</div>, errorComponent: false, pendingComponent: null, loader: async () => 1 })`,
    )!
    expect(r.splitNodes).toEqual(['component'])
    expect(r.reference).toContain('errorComponent: false')
    expect(r.reference).toContain('pendingComponent: null')
  })

  test('conditional property values split as a whole', () => {
    const r = split(
      `${head}import { isEnabled } from './flags'\nimport { A, B } from './views'\nexport const Route = createFileRoute('/posts')({ component: isEnabled ? A : B })`,
    )!
    expect(r.splitNodes).toEqual(['component'])
    expect([...r.virtuals.values()][0]).toContain('isEnabled ? A : B')
  })

  test('directive prologue stays first in reference and virtual', () => {
    const r = split(
      `'use client'\n${head}export const Route = createFileRoute('/d')({ component: () => <div>D</div> })`,
    )!
    expect(r.reference.startsWith(`'use client'`)).toBe(true)
    expect([...r.virtuals.values()][0]!.startsWith(`'use client'`)).toBe(true)
  })

  test('jsxImportSource pragma stays in effect (before generated imports)', () => {
    const r = split(
      `/** @jsxImportSource preact */\n${head}export const Route = createFileRoute('/p')({ component: () => <div>P</div> })`,
    )!
    expect(r.reference.indexOf('@jsxImportSource')).toBeLessThan(
      r.reference.indexOf('lazyRouteComponent'),
    )
    expect(r.reference.trimStart().startsWith('/** @jsxImportSource')).toBe(
      true,
    )
  })

  test('other exports are retained; exported split component is shared, not duplicated', () => {
    // Upstream refuses to split an exported component identifier; we
    // extract it into the shared module and re-export it, so there is
    // exactly one declaration.
    const r = split(
      `${head}export function Layout() { return <main>L</main> }\nexport const SIDEBAR_WIDTH = '150px'\nexport const Route = createFileRoute('/_layout')({ component: Layout })`,
    )!
    expect(r.sharedBindings).toEqual(['Layout'])
    expect(r.reference).toContain('export { Layout } from "bun-tsr-shared:')
    expect(r.reference).toContain('SIDEBAR_WIDTH')
    expect(r.reference).not.toContain('function Layout')
    expect([...r.virtuals.values()][0]).not.toContain('function Layout')
    expect(r.virtuals.get(sharedSpecifier(file))).toContain(
      'export function Layout',
    )
  })

  test('export default component still splits', () => {
    const r = split(
      `${head}export const Route = createFileRoute('/home')({ component: Home })\nexport default function Home() { return <div>H</div> }`,
    )!
    expect(r.splitNodes).toEqual(['component'])
    // One declaration, in the shared module; the reference preserves
    // the default export as a live re-export.
    expect(r.sharedBindings).toEqual(['Home'])
    expect(r.reference).toContain('export { Home as default } from')
    expect(r.virtuals.get(sharedSpecifier(file))).toContain(
      'export function Home',
    )
  })

  test('chinese identifiers and text', () => {
    const r = split(
      `${head}function 文章列表() { return <div>你好</div> }\nexport const Route = createFileRoute('/posts')({ component: 文章列表 })`,
    )!
    expect([...r.virtuals.values()][0]).toContain('你好')
  })
})

describe('upstream route-options cases', () => {
  test('options declared in a variable are split', () => {
    const r = split(
      `${head}import { fetchPosts } from './api'\nfunction Posts() { return <ul /> }\nconst options = { loader: () => fetchPosts(), component: Posts }\nexport const Route = createFileRoute('/posts')(options)`,
      { defaultBehavior: [['loader'], ['component']] },
    )!
    expect(r.splitNodes).toEqual(['loader', 'component'])
    expect(r.reference).toContain('lazyRouteComponent')
    expect(r.virtuals.get(splitSpecifier(file, ['component']))).toContain(
      'Posts',
    )
  })

  test('repeated split key: last one wins, earlier value leaves reference', () => {
    const r = split(
      `${head}export const Route = createFileRoute('/')({ component: () => <div>first-marker</div>, component: () => <div>last-marker</div> })`,
    )!
    const virtual = [...r.virtuals.values()][0]!
    expect(virtual).toContain('last-marker')
    expect(virtual).not.toContain('first-marker')
    expect(r.reference).not.toContain('first-marker')
    expect(r.reference).not.toContain('last-marker')
  })
})

describe('upstream delete-nodes cases', () => {
  const ssrCases: Array<[string, string]> = [
    [
      'ssr false',
      `${head}export const Route = createFileRoute('/')({ ssr: false, component: () => <div>hi</div> })`,
    ],
    [
      'ssr data-only',
      `${head}export const Route = createFileRoute('/')({ ssr: 'data-only', component: () => <div>hi</div> })`,
    ],
    [
      'ssr function',
      `${head}import crypto from 'node:crypto'\nexport const Route = createFileRoute('/')({ ssr: () => crypto.randomInt(0, 2) === 0, component: () => <div>hi</div> })`,
    ],
  ]
  for (const [name, code] of ssrCases) {
    test(`deleteNodes removes ${name}`, () => {
      const r = split(code, { deleteNodes: ['ssr'] })!
      expect(r.reference).not.toContain('ssr')
      expect(r.splitNodes).toEqual(['component'])
    })
  }

  test('deleteNodes applies to root routes too', () => {
    const code = `import { createRootRoute } from '@tanstack/react-router'\nimport crypto from 'node:crypto'\nexport const Route = createRootRoute({ ssr: () => crypto.randomInt(0, 2) === 0, component: () => <div>hi</div> })`
    const r = splitRouteFile({
      code,
      filename: '/app/src/routes/__root.tsx',
      codeSplittingOptions: { deleteNodes: ['ssr'] },
    })!
    expect(r).not.toBeNull()
    expect(r.reference).not.toContain('ssr')
    expect(r.splitNodes).toEqual([])
  })

  test('deleteNodes applies to createRootRouteWithContext', () => {
    const code = `import { createRootRouteWithContext } from '@tanstack/react-router'\nexport const Route = createRootRouteWithContext<{}>()({ ssr: false, component: () => <div>hi</div> })`
    const r = splitRouteFile({
      code,
      filename: '/app/src/routes/__root.tsx',
      codeSplittingOptions: { deleteNodes: ['ssr'] },
    })!
    expect(r.reference).not.toContain('ssr')
  })
})

describe('upstream detect-route-codesplit-groupings cases', () => {
  const withNodes = (groupings: string) =>
    `${head}export const Route = createFileRoute('/posts')({ codeSplitGroupings: ${groupings}, loader: async () => 1, component: () => <div>C</div>, pendingComponent: () => <div>P</div>, errorComponent: () => <div>E</div>, notFoundComponent: () => <div>N</div> })`

  test('verbose defaults grouping', () => {
    const r = split(
      withNodes(`[['component'],['errorComponent'],['notFoundComponent']]`),
    )!
    expect(r.splitNodes).toEqual([
      'component',
      'errorComponent',
      'notFoundComponent',
    ])
    expect(r.virtuals.size).toBe(3)
  })

  test('loader separate, components combined', () => {
    const r = split(
      withNodes(
        `[['loader'],['component','pendingComponent','errorComponent','notFoundComponent']]`,
      ),
    )!
    expect(r.virtuals.size).toBe(2)
    expect(r.splitNodes).toContain('loader')
  })

  test('loader+component combined', () => {
    const r = split(
      withNodes(
        `[['loader','component'],['pendingComponent','errorComponent','notFoundComponent']]`,
      ),
    )!
    expect(r.virtuals.size).toBe(2)
  })

  test('non-curried createFileRoute(options) form is recognised', () => {
    const r = split(
      `${head}export const Route = createFileRoute({ codeSplitGroupings: [['component']], component: () => <div>C</div> })`,
    )!
    expect(r).not.toBeNull()
    expect(r.splitNodes).toEqual(['component'])
  })

  test('invalid groupings throw: not nested array', () => {
    expect(() => split(withNodes(`['loader']`))).toThrow()
  })

  test('invalid groupings throw: reference variable', () => {
    const code = `${head}const groupings = [['loader'],['component']]\nexport const Route = createFileRoute('/')({ codeSplitGroupings: groupings, component: () => <div>C</div> })`
    expect(() => split(code)).toThrow()
  })

  test('invalid grouping entry throws', () => {
    expect(() => split(withNodes(`[['bogus']]`))).toThrow()
  })
})

describe('upstream shared bindings', () => {
  // Upstream extracts module-level bindings shared between split and
  // non-split options into a ?tsr-shared module; we do the same with a
  // bun-tsr-shared: virtual module. Full adapted suite:
  // test/shared-bindings.test.ts.
  test('shared mutable binding initialised once across chunks', () => {
    const r = split(
      `${head}const store = { n: 0 }
export const Route = createFileRoute('/posts')({
  loader: () => store.n,
  component: () => <div>{store.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['store'])
    expect(r.reference).not.toContain('const store')
  })
  // Upstream addHmr injects an import.meta.hot.accept boundary into
  // route files; Bun's dev server speaks the same API, so we inject
  // the same literal boundary (see test/hmr.test.ts for the plugin
  // wiring and examples/full/e2e/hmr.e2e.ts for the browser proof).
  test('addHmr injects hot-reload runtime', () => {
    const r = split(
      `${head}export const Route = createFileRoute('/posts')({ component: () => <div>INLINE</div> })`,
    )!
    expect(injectHmrAccept(r.reference)).toContain('import.meta.hot.accept()')
  })
})

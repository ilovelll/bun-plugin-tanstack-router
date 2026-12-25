/**
 * Shared-bindings cases adapted from the upstream TanStack Router test
 * suite (packages/router-plugin/tests: shared-bindings-helpers,
 * code-splitter-module-state, code-splitter-scope), TanStack/router, MIT
 * License. Assertions are rewritten against this plugin's splitRouteFile
 * API (sharedBindings + virtual modules) instead of upstream snapshots.
 * Upstream helper-unit tests (collectIdentifiersFromNode,
 * buildDependencyGraph, expandTransitively, ...) are covered indirectly
 * through the computeSharedBindings-level cases below; the upstream
 * filename-encoding tests do not apply to our specifier scheme.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readdir, readFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { tanstackRouter } from '../src/index'
import {
  sharedSpecifier,
  splitRouteFile,
  splitSpecifier,
} from '../src/code-splitter'

const file = '/app/src/routes/posts.tsx'
const head = `import { createFileRoute } from '@tanstack/react-router'\n`

function split(
  code: string,
  options?: Parameters<typeof splitRouteFile>[0]['codeSplittingOptions'],
) {
  return splitRouteFile({ code, filename: file, codeSplittingOptions: options })
}

function sharedModule(code: string, options?: Parameters<typeof split>[1]) {
  const result = split(code, options)!
  return result.virtuals.get(sharedSpecifier(file))
}

describe('computeSharedBindings (upstream shared-bindings-helpers)', () => {
  test('binding shared between split and non-split properties', () => {
    const r = split(
      `${head}const cache = new Map()
function getCached(k: string) { return cache.get(k) }
export const Route = createFileRoute('/cached')({
  loader: () => getCached('data'),
  component: () => <div>{String(getCached('data'))}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['cache', 'getCached'])
    const shared = sharedModule(
      `${head}const cache = new Map()
function getCached(k: string) { return cache.get(k) }
export const Route = createFileRoute('/cached')({
  loader: () => getCached('data'),
  component: () => <div>{String(getCached('data'))}</div>,
})`,
    )!
    expect(shared).toContain('export const cache = new Map()')
    expect(shared).toContain('export function getCached')
    expect(r.reference).toContain('from "bun-tsr-shared:')
    expect(r.reference).not.toContain('new Map()')
    const virtual = [...r.virtuals.values()].find((v) =>
      v.includes('export const component'),
    )!
    expect(virtual).toContain('from "bun-tsr-shared:')
    expect(virtual).not.toContain('new Map()')
  })

  test('not shared when only used by split properties', () => {
    const r = split(
      `${head}const label = 'x'
export const Route = createFileRoute('/')({
  loader: () => 'data',
  component: () => <div>{label}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual([])
    expect(r.virtuals.has(sharedSpecifier(file))).toBe(false)
  })

  test('not shared when only used by non-split properties', () => {
    const r = split(
      `${head}const label = 'x'
export const Route = createFileRoute('/')({
  loader: () => label,
  component: () => <div>hi</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual([])
  })

  test('shared function declaration', () => {
    const r = split(
      `${head}function format(v: string) { return v.toUpperCase() }
export const Route = createFileRoute('/')({
  loader: () => format('a'),
  component: () => <div>{format('b')}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['format'])
  })

  test('shared when used by two different split groups', () => {
    const r = split(
      `${head}const store = { n: 0 }
export const Route = createFileRoute('/')({
  component: () => <div>{store.n}</div>,
  errorComponent: () => <div>{store.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['store'])
  })

  test('shared class used by split and non-split', () => {
    const r = split(
      `${head}class Counter { n = 0 }
const counter = new Counter()
export const Route = createFileRoute('/')({
  loader: () => counter.n,
  component: () => <div>{counter.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['Counter', 'counter'])
  })

  test('transitive deps expand into shared set', () => {
    const r = split(
      `${head}const config = { url: '/api' }
const client = { get: () => config.url }
function load() { return client.get() }
export const Route = createFileRoute('/')({
  loader: () => load(),
  component: () => <div>{load()}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['config', 'client', 'load'])
  })

  test('destructured declarations expand to all siblings', () => {
    const r = split(
      `${head}declare function makeConfig(): { a: string; b: string }
const { a, b } = makeConfig()
export const Route = createFileRoute('/')({
  loader: () => a,
  component: () => <div>{b}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['a', 'b'])
    const shared = r.virtuals.get(sharedSpecifier(file))!
    expect(shared.match(/makeConfig\(\)/g)).toHaveLength(1)
  })

  test('no local bindings: no shared module', () => {
    const r = split(
      `${head}export const Route = createFileRoute('/')({
  loader: () => 'data',
  component: () => <div>hi</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual([])
  })

  test('imported bindings are not shared (bundler dedupes them)', () => {
    const r = split(
      `${head}import { store } from './store'
export const Route = createFileRoute('/')({
  loader: () => store.n,
  component: () => <div>{store.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual([])
  })

  test('multiple shared bindings', () => {
    const r = split(
      `${head}const a = { n: 1 }
const b = { n: 2 }
export const Route = createFileRoute('/')({
  loader: () => a.n + b.n,
  component: () => <div>{a.n}{b.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['a', 'b'])
  })

  test('loader is non-split by default', () => {
    const r = split(
      `${head}const store = { n: 0 }
export const Route = createFileRoute('/')({
  loader: () => store.n,
  component: () => <div>{store.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['store'])
    expect(r.splitNodes).toEqual(['component'])
  })

  test('custom groupings: loader and component in different split groups', () => {
    const r = split(
      `${head}const store = { n: 0 }
export const Route = createFileRoute('/')({
  loader: () => store.n,
  component: () => <div>{store.n}</div>,
})`,
      { defaultBehavior: [['loader'], ['component']] },
    )!
    expect(r.sharedBindings).toEqual(['store'])
    expect(r.splitNodes).toEqual(['loader', 'component'])
  })

  test('deep transitive chain with destructuring', () => {
    const r = split(
      `${head}declare function make(): { x: number; y: number }
const { x, y } = make()
const sum = () => x + y
export const Route = createFileRoute('/')({
  loader: () => sum(),
  component: () => <div>{sum()}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['x', 'y', 'sum'])
  })

  test('bindings that transitively depend on Route are not shared', () => {
    const r = split(
      `${head}const getSearch = () => Route.useSearch()
const label = () => String(getSearch())
const safe = { n: 1 }
export const Route = createFileRoute('/')({
  loader: () => [label(), safe.n],
  component: () => <div>{label()}{safe.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['safe'])
  })

  test('exported shared bindings are re-exported from the reference', () => {
    const r = split(
      `${head}export const store = { n: 0 }
export const Route = createFileRoute('/')({
  loader: () => store.n,
  component: () => <div>{store.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['store'])
    expect(r.reference).toContain('export { store }')
    expect(r.reference).not.toContain('export const store')
  })

  test('mixed declarators: only the shared one moves', () => {
    const r = split(
      `${head}const shared = { n: 1 }, local = { n: 2 }
export const Route = createFileRoute('/')({
  loader: () => shared.n + local.n,
  component: () => <div>{shared.n}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['shared'])
    expect(r.reference).toContain('local = { n: 2 }')
    expect(r.reference).not.toContain('shared = { n: 1 }')
  })
})

describe('scope awareness (upstream code-splitter-scope)', () => {
  const shadowCases: Array<{ name: string; options: string }> = [
    {
      name: 'locals and a named function expression in the split component',
      options: `loader: () => [label, format()],
  component: () => {
    const label = 'local'
    const obj = { a: function format(x: number) { return x } }
    return <div>{label}{obj.a(1)}</div>
  },`,
    },
    {
      name: 'a local in the loader',
      options: `loader: () => {
    const label = 'local'
    return label
  },
  component: () => <div>{label}{format()}</div>,`,
    },
    {
      name: 'destructured parameters',
      options: `loader: ({ label }: any) => [label, format()],
  component: ({ format }: any) => <div>{format}{label}</div>,`,
    },
    {
      name: 'block-scoped names in the split component',
      options: `loader: () => [label, format()],
  component: ({ kind }: any) => {
    try { JSON.parse(kind) } catch (label) { console.log(label) }
    let i = 0
    do { const label = i; i += label + 1 } while (i < 3)
    switch (kind) { case 'a': { const label = 'case'; console.log(label) } }
    block: { const format = 'labeled'; if (format) break block }
    return <p>{i}</p>
  },`,
    },
  ]
  for (const { name, options } of shadowCases) {
    test(`shadowed names do not reference module bindings: ${name}`, () => {
      const r = split(
        `${head}declare function load(): string
const label = load()
function format() { return 'format' }
export const Route = createFileRoute('/')({
  ${options}
})`,
      )!
      expect(r.sharedBindings).toEqual([])
    })
  }

  test('intrinsic JSX tags and attribute names are not references', () => {
    const r = split(
      `${head}import { A, B } from './ui'
declare function load(): string
const a = load()
const p = load()
const label = load()
export const Route = createFileRoute('/')({
  loader: () => [a, p, label],
  component: () => (
    <p label="x" title={<A />}>
      <a href="/">home</a>
      <B.Deep.C />
    </p>
  ),
})`,
    )!
    expect(r.sharedBindings).toEqual([])
  })

  test('object keys are not references, computed keys are', () => {
    const r = split(
      `${head}declare function load(): string
const label = load()
const kind = 'kind'
export const Route = createFileRoute('/')({
  loader: () => [label, kind],
  component: () => {
    const obj = { label: 1, [kind]: 2 }
    return <div>{obj.label}</div>
  },
})`,
    )!
    expect(r.sharedBindings).toEqual(['kind'])
  })

  test('parameter default reads outer binding next to a var of the same name', () => {
    const r = split(
      `${head}const value = { n: 1 }
function Page(props: any, seen = value) {
  var value = 'inner'
  return seen.n + value
}
export const Route = createFileRoute('/')({
  loader: () => value.n,
  component: Page,
})`,
    )!
    expect(r.sharedBindings).toEqual(['value'])
  })

  test('type positions do not count as references', () => {
    const r = split(
      `${head}class Model { n = 0 }
const model = new Model()
export const Route = createFileRoute('/')({
  loader: () => model.n,
  component: () => {
    const m: Model = model
    return <div>{m.n}</div>
  },
})`,
    )!
    // `model` is shared; `Model` only appears as a type in the component
    // but is a real dependency of the shared `model` initializer.
    expect(r.sharedBindings).toEqual(['Model', 'model'])
  })
})

describe('module state (upstream code-splitter-module-state)', () => {
  test('destructuring split between loader and component evaluates once', () => {
    const r = split(
      `${head}import { makeConfig } from './config'
const { a = 'A', ...b } = makeConfig()
export const Route = createFileRoute('/')({
  loader: () => a,
  component: () => <div>{JSON.stringify(b)}</div>,
})`,
    )!
    const all = [r.reference, ...r.virtuals.values()].join('\n')
    expect(all.match(/makeConfig\(\)/g)).toHaveLength(1)
  })

  test('mutually recursive components in two chunks declared once', () => {
    const r = split(
      `${head}function A({ depth }: any) { return depth ? <B depth={depth - 1} /> : <i>a</i> }
function B({ depth }: any) { return <b><A depth={depth} /></b> }
export const Route = createFileRoute('/')({
  component: () => <A depth={1} />,
  errorComponent: () => <B depth={0} />,
})`,
    )!
    expect(r.sharedBindings).toEqual(['A', 'B'])
    const shared = r.virtuals.get(sharedSpecifier(file))!
    expect(shared).toContain('export function A')
    expect(shared).toContain('export function B')
  })

  test('class with static block and private members is shared', () => {
    const r = split(
      `${head}class Counter {
  static created = 0
  static { Counter.created = 1 }
  #n = 0
  increment() { return ++this.#n }
  static owns(value: object) { return #n in value }
}
const counter = new Counter()
export const Route = createFileRoute('/')({
  loader: () => counter.increment(),
  component: () => <div>{String(Counter.owns(counter))}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['Counter', 'counter'])
    const virtual = r.virtuals.get(splitSpecifier(file, ['component']))!
    expect(virtual).not.toContain('class Counter')
  })

  test('let reassigned by a shared helper stays in the shared module', () => {
    const r = split(
      `${head}let pool: Array<number> = [], offset = 0
const fill = () => { pool = [offset++] }
export const Route = createFileRoute('/')({
  loader: () => { fill(); return pool },
  component: () => { fill(); return <p>{pool.join()}</p> },
})`,
    )!
    expect(r.sharedBindings).toEqual(['pool', 'offset', 'fill'])
    expect(r.reference).not.toContain('let pool')
  })

  test('let reassigned directly by both sides goes through the holder', () => {
    const r = split(
      `${head}let count = 0
export const Route = createFileRoute('/')({
  loader: () => ++count,
  component: () => <div>{count}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['count'])
    const shared = r.virtuals.get(sharedSpecifier(file))!
    expect(shared).toContain(
      'export const $$sharedState = { get count() { return count }, set count(value) { count = value } }',
    )
    expect(r.reference).toContain('++$$sharedState.count')
    const virtual = r.virtuals.get(splitSpecifier(file, ['component']))!
    expect(virtual).toContain('{$$sharedState.count}')
  })

  test('self-reassigning function shared between loader and component', () => {
    const r = split(
      `${head}function fetchData() {
  fetchData = function () { return 'memoized' }
  return 'first'
}
export const Route = createFileRoute('/')({
  loader: () => fetchData(),
  component: () => <div>{fetchData()}</div>,
})`,
    )!
    expect(r.sharedBindings).toEqual(['fetchData'])
    const shared = r.virtuals.get(sharedSpecifier(file))!
    expect(shared).toContain('export function fetchData')
  })
})

const tempDirs: Array<string> = []
afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

describe('shared bindings end to end (real Bun.build)', () => {
  test('singleton initialised once; beforeLoad mutation visible in split component', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'bun-plugin-tsr-shared-'))
    tempDirs.push(root)
    await symlink(
      path.join(import.meta.dir, '../node_modules'),
      path.join(root, 'node_modules'),
      'dir',
    )
    await Bun.write(
      path.join(root, 'src/routes/__root.tsx'),
      `import { createRootRoute, Outlet } from '@tanstack/react-router'
export const Route = createRootRoute({ component: () => <Outlet /> })
`,
    )
    await Bun.write(
      path.join(root, 'src/routes/index.tsx'),
      `import { createFileRoute } from '@tanstack/react-router'

const state = (() => {
  const g = globalThis as any
  g.__sharedInits = (g.__sharedInits ?? 0) + 1
  return { visits: 0 }
})()
let renders = 0

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    state.visits++
    renders++
  },
  component: () => (
    <p>
      {state.visits}/{renders}/
      {String((globalThis as any).__sharedInits)}
    </p>
  ),
  errorComponent: () => <p>err {state.visits}</p>,
})
`,
    )
    await Bun.write(
      path.join(root, 'src/main.tsx'),
      `import { createElement, Suspense } from 'react'
import { renderToString } from 'react-dom/server'
import { Route } from './routes/index'

const options = Route.options as any
options.beforeLoad()
options.beforeLoad()
await options.component.preload()
await options.errorComponent.preload()
console.log(
  renderToString(
    createElement(Suspense, null, createElement(options.component)),
  ),
)
`,
    )

    const result = await Bun.build({
      entrypoints: [path.join(root, 'src/main.tsx')],
      outdir: path.join(root, 'dist'),
      target: 'bun',
      splitting: true,
      plugins: [tanstackRouter({ root, autoCodeSplitting: true })],
    })
    expect(result.success).toBe(true)

    // Chunk layout: the singleton initializer lives in exactly one
    // emitted file (the shared chunk), not in main or the split chunks.
    const distFiles = await readdir(path.join(root, 'dist'))
    expect(distFiles.length).toBeGreaterThan(2)
    let initializerCount = 0
    for (const name of distFiles) {
      const content = await readFile(path.join(root, 'dist', name), 'utf8')
      initializerCount += content.match(/__sharedInits/g)?.length ?? 0
    }
    // Two mentions in the initializer (read + assign, shared chunk
    // only) + one read site in the component chunk.
    expect(initializerCount).toBe(3)

    const proc = Bun.spawn(['bun', path.join(root, 'dist/main.js')], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    expect(stderr).toBe('')
    expect(exitCode).toBe(0)
    // beforeLoad ran twice in the reference module; the split component
    // sees both mutations and a single shared initialization.
    expect(stdout.replace(/<!--[^>]*-->/g, '').trim()).toBe('<p>2/2/1</p>')
  }, 30_000)
})

describe('official-plugin audit alignment', () => {
  // Cases where @tanstack/router-plugin 1.170.3 computeSharedBindings /
  // compilers double-initialise, drop exports, or emit broken code.
  // We align with its correct behaviour and keep the better behaviour
  // where it is defective (see README "Differences").

  test('method, spread and computed options attribute to the reference group', () => {
    for (const options of [
      `loader() { return s.n }, component: () => <div>{s.n}</div>`,
      `...{ loader: () => s.n }, component: () => <div>{s.n}</div>`,
      `[k]: () => s.n, component: () => <div>{s.n}</div>`,
      `component() { return <div>{s.n}</div> }, errorComponent: () => <div>{s.n}</div>`,
    ]) {
      const r = split(
        `${head}const s = { n: 0 }\nconst k = 'loader'\nexport const Route = createFileRoute('/')({ ${options} })`,
      )!
      expect(r.sharedBindings).toEqual(['s'])
    }
  })

  test('export { x as y } shared binding keeps its export', () => {
    const r = split(
      `${head}const s = { n: 0 }\nexport { s as store }\nexport const Route = createFileRoute('/')({ loader: () => s.n, component: () => <div>{s.n}</div> })`,
    )!
    expect(r.sharedBindings).toEqual(['s'])
    expect(r.reference).toContain('export { s as store }')
    expect(r.reference).toContain('import { s } from "bun-tsr-shared:')
  })

  test('export default function/class shared binding keeps default export', () => {
    for (const decl of [
      `export default function helper() { return 1 }`,
      `export default class Counter { n = 1 }`,
    ]) {
      const name = decl.includes('helper') ? 'helper' : 'Counter'
      const use = name === 'helper' ? 'helper()' : 'new Counter().n'
      const r = split(
        `${head}${decl}\nexport const Route = createFileRoute('/')({ loader: () => ${use}, component: () => <div>{${use}}</div> })`,
      )!
      expect(r.sharedBindings).toEqual([name])
      expect(r.reference).toContain(`export { ${name} as default } from`)
      expect(r.reference).not.toContain(`export { ${name} }`)
    }
  })

  test('enum shared binding is extracted once', () => {
    const r = split(
      `${head}enum E { A = 1 }\nexport const Route = createFileRoute('/')({ loader: () => E.A, component: () => <div>{E.A}</div> })`,
    )!
    expect(r.sharedBindings).toEqual(['E'])
    expect(
      sharedModule(
        `${head}enum E { A = 1 }\nexport const Route = createFileRoute('/')({ loader: () => E.A, component: () => <div>{E.A}</div> })`,
      ),
    ).toContain('export enum E')
  })

  test('type declarations used by shared bindings are copied to shared module', () => {
    const shared = sharedModule(
      `${head}type T = { n: number }\nconst s: T = { n: 0 }\nexport const Route = createFileRoute('/')({ loader: () => s.n, component: () => <div>{s.n}</div> })`,
    )!
    expect(shared).toContain('type T = { n: number }')
    expect(shared).toContain('export const s: T')
  })

  test('top-level side effects run in the reference only, not again in virtual', () => {
    const r = split(
      `${head}import { register } from './reg'\nregister()\nconst s = { n: 0 }\ns.n++\nexport const Route = createFileRoute('/')({ component: () => <div>{s.n}</div> })`,
    )!
    // `s` is shared between the side effect (reference) and component.
    expect(r.sharedBindings).toEqual(['s'])
    expect(r.reference).toContain('register()')
    expect(r.reference).toContain('s.n++')
    const virtual = [...r.virtuals.values()][0]!
    expect(virtual).not.toContain('register()')
    expect(virtual).not.toContain('s.n++')
  })

  test('exported helper dependency is shared with split component', () => {
    const r = split(
      `${head}const s = { n: 0 }\nexport function getS() { return s.n }\nexport const Route = createFileRoute('/')({ component: () => <div>{s.n}</div> })`,
    )!
    expect(r.sharedBindings).toEqual(['s'])
  })

  test('exported split identifier that depends on Route is not split', () => {
    const r = split(
      `${head}export function Page() { const search = Route.useSearch(); return <div>{String(search)}</div> }\nexport const Route = createFileRoute('/')({ component: Page, errorComponent: () => <div>e</div> })`,
    )!
    expect(r.splitNodes).toEqual(['errorComponent'])
    expect(r.reference).toContain('component: Page')
    expect(r.reference).toContain('export function Page')
  })

  test('shared import is narrowed like official DCE: dead declarations do not pull shared chunk', () => {
    const r = split(
      `${head}const s = { n: 0 }\nfunction Page() { return <div>{s.n}</div> }\nexport const Route = createFileRoute('/')({ component: Page, errorComponent: () => <div>{s.n}</div> })`,
    )!
    expect(r.sharedBindings).toEqual(['s'])
    // Only the two virtual modules need `s`; the reference must not
    // statically import the shared chunk for the dead Page copy.
    expect(r.reference).not.toContain('bun-tsr-shared:')
    for (const [specifier, virtual] of r.virtuals) {
      if (specifier.startsWith('bun-tsr-split:')) {
        expect(virtual).toContain('from "bun-tsr-shared:')
      }
    }
  })

  test('exported and reassigned shared binding stays live via holder accessors', () => {
    const r = split(
      `${head}export let count = 0\nexport const Route = createFileRoute('/')({ loader: () => ++count, component: () => <div>{count}</div> })`,
    )!
    expect(r.sharedBindings).toEqual(['count'])
    expect(r.reference).toContain('export { count } from "bun-tsr-shared:')
    expect(r.reference).toContain('++$$sharedState.count')
    const shared = r.virtuals.get(sharedSpecifier(file))!
    expect(shared).toContain('get count() { return count }')
    expect(shared).toContain('export { count }')
  })

  test('export { x as y } holder binding re-exports live from shared', () => {
    const r = split(
      `${head}let count = 0\nexport { count as c }\nexport const Route = createFileRoute('/')({ loader: () => ++count, component: () => <div>{count}</div> })`,
    )!
    expect(r.reference).toContain('export { count as c } from "bun-tsr-shared:')
    const virtual = [...r.virtuals.values()][0]!
    expect(virtual).not.toContain('export { count')
  })

  test('object-form loader splits by handler, keeping staleReloadMode', () => {
    const r = split(
      `${head}const s = { n: 0 }\nexport const Route = createFileRoute('/')({ loader: { handler: async () => s.n, staleReloadMode: 'background' }, component: () => <div>{s.n}</div> })`,
      { defaultBehavior: [['loader'], ['component']] },
    )!
    expect(r.splitNodes).toEqual(['loader', 'component'])
    expect(r.reference).toContain("staleReloadMode: 'background'")
    expect(r.reference).toContain('handler: lazyFn($$splitLoaderImporter')
    const loaderVirtual = r.virtuals.get(splitSpecifier(file, ['loader']))!
    expect(loaderVirtual).toContain('export const loader = async () => s.n')
  })

  test('object-form loader with spread is left in the reference', () => {
    const r = split(
      `${head}const s = { n: 0 }\nconst extra = { staleReloadMode: 'background' }\nexport const Route = createFileRoute('/')({ loader: { handler: async () => s.n, ...extra }, component: () => <div>{s.n}</div> })`,
      { defaultBehavior: [['loader'], ['component']] },
    )!
    expect(r.splitNodes).toEqual(['component'])
    expect(r.reference).toContain('handler: async () => s.n')
  })

  test('namespace / import-equals dependencies are not extracted dangling', () => {
    for (const decl of [
      `namespace N { export const n = 1 }\nconst s = { n: N.n }`,
      `import cfg = require('./cfg')\nconst s = { n: cfg.n }`,
    ]) {
      const r = split(
        `${head}${decl}\nexport const Route = createFileRoute('/')({ loader: () => s.n, component: () => <div>{s.n}</div> })`,
      )!
      expect(r.sharedBindings).toEqual([])
      expect(r.virtuals.has(sharedSpecifier(file))).toBe(false)
    }
  })

  test('destructured declarator with a Route dependency is unshared whole', () => {
    const r = split(
      `${head}const { a, b } = { a: () => Route.id, b: 2 }\nexport const Route = createFileRoute('/')({ loader: () => [a, b], component: () => <div>{b}</div> })`,
    )!
    expect(r.sharedBindings).toEqual([])
  })

  test('same-group bindings are not shared', () => {
    const r = split(
      `${head}const s = { n: 0 }\nexport const Route = createFileRoute('/')({ component: () => <div>{s.n}</div>, pendingComponent: () => <div>{s.n}</div> })`,
      { defaultBehavior: [['component', 'pendingComponent']] },
    )!
    expect(r.sharedBindings).toEqual([])
  })
})

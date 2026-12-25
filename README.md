# bun-plugin-tanstack-router

[![npm version](https://img.shields.io/npm/v/bun-plugin-tanstack-router.svg)](https://www.npmjs.com/package/bun-plugin-tanstack-router)
[![license](https://img.shields.io/npm/l/bun-plugin-tanstack-router.svg)](https://github.com/ilovelll/bun-plugin-tanstack-router/blob/main/LICENSE)

File-based routing for [TanStack Router](https://tanstack.com/router) in
[Bun](https://bun.com) — **without Vite**.

The official `@tanstack/router-plugin` supports Vite, Webpack, Rspack and
esbuild (via unplugin), but not Bun. This package is a native Bun plugin
that drives the same code generator the official plugin uses,
[`@tanstack/router-generator`](https://www.npmjs.com/package/@tanstack/router-generator),
so the generated `routeTree.gen.ts` — and therefore all route type
inference — is identical to what the Vite plugin produces. Only the host
integration is Bun-specific.

> **Status: early.** Route tree generation, watch mode, automatic code
> splitting (including shared bindings), HMR and the full file-routing
> type experience work today. See
> [Differences from the Vite plugin](#differences-from-the-vite-plugin)
> for the remaining narrow gaps.

## Install

```sh
bun add -d bun-plugin-tanstack-router
bun add @tanstack/react-router react react-dom
```

## Usage

Create your routes as usual (`src/routes/__root.tsx`, `src/routes/index.tsx`,
`src/routes/posts.$id.tsx`, …), then add the plugin to `Bun.build`:

```ts
// build.ts
import { tanstackRouter } from 'bun-plugin-tanstack-router'

const result = await Bun.build({
  entrypoints: ['./src/main.tsx'],
  outdir: './dist',
  target: 'browser',
  plugins: [tanstackRouter()],
})

if (!result.success) {
  for (const log of result.logs) console.error(log)
  process.exit(1)
}
```

The plugin generates `src/routeTree.gen.ts` in Bun's `onStart` hook, before
the module graph is resolved, so your entry can import it normally:

```ts
// src/router.tsx
import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
```

Commit the generated file (as with the Vite plugin) so type-checking works
in editors and CI before the first build.

### Options

Option names match the official plugin, because both pass them through to
`@tanstack/router-generator`'s config schema. A `tsr.config.json` in the
project root is honoured too; inline options win.

| Option                 | Default                    | Description                                                                                                                                             |
| ---------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `routesDirectory`      | `'./src/routes'`           | Directory containing route files.                                                                                                                       |
| `generatedRouteTree`   | `'./src/routeTree.gen.ts'` | Where the route tree is written.                                                                                                                        |
| `target`               | `'react'`                  | Generator target (`'react' \| 'solid' \| 'vue'`; only React is tested).                                                                                 |
| `autoCodeSplitting`    | `false`                    | Split route components into lazy chunks (see below). Requires `splitting: true` in `Bun.build`.                                                         |
| `codeSplittingOptions` | —                          | `splitBehavior` / `defaultBehavior` / `deleteNodes` / `addHmr`, same shape as the official plugin.                                                      |
| `root`                 | `process.cwd()`            | Project root that relative paths and `tsr.config.json` resolve against.                                                                                 |
| `watch`                | `false`                    | Keep regenerating on route file changes while the host process lives (see below).                                                                       |
| `writeRouteFiles`      | `true`                     | Scaffold new route files and keep `createFileRoute('…')` path arguments up to date, like the official plugin. Set `false` to only write the route tree. |
| `onGenerate`           | —                          | Callback after each successful (re)generation.                                                                                                          |
| `onError`              | `console.error`            | Callback for generation errors in watch mode.                                                                                                           |

Any other generator config option (`routeFileIgnorePrefix`,
`routeFileIgnorePattern`, `quoteStyle`, `semicolons`, `disableTypes`,
`addExtensions`, `indexToken`, `routeToken`, `virtualRouteConfig`, …) can
be passed through as-is.

### Automatic code splitting

```ts
const result = await Bun.build({
  entrypoints: ['./src/main.tsx'],
  outdir: './dist',
  target: 'browser',
  splitting: true, // required: emit lazy chunks as separate files
  plugins: [tanstackRouter({ autoCodeSplitting: true })],
})
```

Like the official Vite plugin, each route file is transformed inside the
bundler's module graph: `component`, `errorComponent` and
`notFoundComponent` move into lazily loaded chunks (via
`lazyRouteComponent`), while `beforeLoad`, `validateSearch`, `loaderDeps`
and the rest of the route options stay in the main bundle. Root routes are
never split, and manual `.lazy.tsx` files are left alone.

`codeSplittingOptions` mirrors the official plugin:
`defaultBehavior` (default `[['component'], ['errorComponent'],
['notFoundComponent']]`), `splitBehavior({ routeId })` for per-route
control, `deleteNodes` to strip route options, and an inline
`codeSplitGroupings` option in a route file, which wins over both.
`loader` and `pendingComponent` can be split too by including them in a
grouping (`loader` uses `lazyFn`). Nodes in the same group share a chunk.

Module-level bindings shared between split and non-split options (or
between two split groups) are extracted into a shared chunk, like the
official plugin's `?tsr-shared=1` module, so a shared mutable singleton
is initialised exactly once and mutations from `beforeLoad`/`loader`
are visible in the lazily loaded component. This includes transitive
dependencies, destructured declarations (extracted whole), classes,
enums and mutually recursive helpers. A shared binding that code
outside the shared chunk reassigns directly lives behind a holder
object with accessors over the real binding (imports are read-only),
so even an exported, reassigned binding can be re-exported live.
Bindings that depend on the `Route` binding itself are not extracted
— same as upstream; split code gets `Route` back via
`getRouteApi(routeId)`.

Audited against the official plugin's `computeSharedBindings`
(`@tanstack/router-plugin` 1.170.3), a few places deliberately differ
where upstream double-initialises or emits broken code: method,
spread and computed-key route options and top-level side effects /
exported declarations count as reference-side uses; an exported split
component is extracted to the shared chunk and re-exported instead of
not being split at all (unless it depends on `Route`, where we match
upstream and leave it unsplit); `export { x as y }` and
`export default function/class` shared bindings keep their exports;
object-form loaders (`loader: { handler, staleReloadMode }`) split by
handler instead of throwing in the virtual compiler; and top-level
side effects do not run again when a split chunk loads.

### Dev server + HMR

Bun's fullstack dev server (`Bun.serve` with an HTML entry and
`development: { hmr: true }`) provides React Fast Refresh and the
Vite-style `import.meta.hot` API. This plugin plugs into it via
`bunfig.toml`:

```toml
# bunfig.toml
[serve.static]
plugins = ["bun-plugin-tanstack-router/serve"]
```

Bun's `bunfig.toml` plugin entries are bare module specifiers — there
is no way to pass options there, and `Bun.serve` has no programmatic
plugins API — so the package ships a ready-made preset instance at
`bun-plugin-tanstack-router/serve` (defaults: `root` = cwd,
`routesDirectory` `./src/routes`, `generatedRouteTree`
`./src/routeTree.gen.ts`, `autoCodeSplitting: true`, `watch: true`).
Generator options beyond that go in a `tsr.config.json` at the root.
If you need options the preset cannot express (custom `root`,
`autoCodeSplitting: false`, callbacks), point bunfig at your own
module instead:

```ts
// dev-plugin.ts
import { tanstackRouter } from 'bun-plugin-tanstack-router'

export default tanstackRouter({
  routesDirectory: './src/routes',
  generatedRouteTree: './src/routeTree.gen.ts',
  autoCodeSplitting: true,
  watch: true, // regenerate routeTree.gen.ts on route add/remove
})
```

```ts
// dev.ts
import index from './index.html'

Bun.serve({
  port: 3000,
  routes: { '/*': index },
  development: { hmr: true, console: true },
})
```

with `index.html` loading your entry (`<script type="module"
src="./src/main.tsx">`). Run it from the project root so `bunfig.toml`
is picked up.

How HMR works here, mirroring the official plugin's `addHmr`
(default `true`, never injected when `NODE_ENV=production` — set that
in production build scripts; `Bun.build` also dead-code-eliminates
`import.meta.hot`, so prod bundles carry no residue):

- Every route file gets a literal `import.meta.hot.accept()` boundary
  appended in dev. Route files export the non-component `Route`
  binding, which breaks Fast Refresh boundaries; the accept boundary
  makes route edits hot update in place with component state
  preserved instead of reloading the page. This happens with or
  without `autoCodeSplitting`, like the official plugin's dedicated
  HMR plugin. Opt out with
  `codeSplittingOptions: { addHmr: false }`.
- Plain components Fast Refresh as usual.
- Adding/removing a route file regenerates `routeTree.gen.ts`
  (`watch: true`). To absorb that without a reload, accept the
  generated tree in your router module and re-render with a fresh
  router from the entry — see `examples/full/src/router.tsx` and
  `examples/full/src/main.tsx` for the exact template (entry reuses
  the React root via `import.meta.hot.data`). Note
  `import.meta.hot` must be used literally: `import.meta.hot?.data`
  counts as indirect use and Bun rejects it.
- In dev, split route modules are bundled eagerly (the dev server has
  no `splitting` option); lazy chunks are a production `Bun.build`
  behaviour, same as Vite dev vs build.

### Watch mode (without the dev server)

`Bun.build` has no watch mode of its own, so this package also
provides the route-watching half for custom dev scripts:

```ts
// dev.ts
import { watchRoutes } from 'bun-plugin-tanstack-router'

const watcher = watchRoutes({
  routesDirectory: './src/routes',
  generatedRouteTree: './src/routeTree.gen.ts',
  onGenerate: () => {
    // rebuild your bundle, restart your server, …
  },
})
await watcher.ready // initial generation finished
// watcher.close() when done
```

`watchRoutes` uses Node's recursive `fs.watch` (no extra dependency),
debounces bursts of file events, and regenerates when route files are
added, removed or changed.

Alternatively, pass `watch: true` to the plugin itself inside a
long-running process. That watcher is `unref`ed, so one-shot build
scripts still exit normally.

For a one-off generation without bundling (CI, `prebuild`, editor tooling):

```ts
import { generateRouteTree } from 'bun-plugin-tanstack-router'

await generateRouteTree()
```

See [`examples/basic`](./examples/basic) for a complete app: a pathless
`_app` layout with a `beforeLoad` auth guard redirecting to `/login`
(carrying a `redirect` search param), `validateSearch` with zod, a dynamic
`posts.$id` route nested under the layout, `basepath`, and typed navigation.

```sh
bun install
bun run example:build       # bundle with the plugin
bun run example:dev         # watch routes + rebuild + serve on :3000
bun run example:typecheck   # tsc --noEmit
```

## Live demo

**https://ilovelll.github.io/bun-plugin-tanstack-router/** — built by
`Bun.build` + this plugin (`autoCodeSplitting: true`, `splitting: true`)
from [`examples/full`](./examples/full) and deployed to GitHub Pages.
It covers the full usage surface:

- file routes → generated `routeTree.gen.ts`, per-route split chunks
- `_app` pathless layout + nested `_app.posts` layout, index routes, `$id`
- `createRootRouteWithContext` + `Register` type registration
- `basepath`, `context: { queryClient }`, `defaultPreload: 'intent'`,
  `scrollRestoration`
- `beforeLoad` login guard redirecting to `/login` with `search.redirect`
  (mock sign-in as demo user or admin)
- `requirePermission` guard redirecting to `/forbidden`
- `validateSearch` + Zod, typed `useSearch`, navigate-driven tabs/filter
- `loader` preloading via the query client, `pendingComponent`,
  `errorComponent` / `notFoundComponent`
- `useNavigate` / `useParams` / `useLocation` / `useBlocker`, `remountDeps`
- `TanStackRouterDevtools`

```sh
bun run demo:build          # bundle examples/full to examples/full/dist
bun run demo:dev            # Bun.serve dev server with HMR on :3001
bun run demo:e2e:hmr        # Playwright HMR checks (edit route/component, add route)
bun run demo:e2e            # Playwright click-through of every demo entry
```

The E2E suite (`examples/full/e2e/demo.e2e.ts`) builds the demo, serves
the same static artifact as GitHub Pages, and clicks through every
reachable entry in a real Chromium: login guard + redirect back, both
mock roles, permission guard, posts tabs/filter search params, post
detail + `remountDeps`, `useBlocker` cancel/confirm, error/404 pages,
logout. It needs a Chromium binary — set `CHROMIUM_PATH`, or install one
with `bunx playwright install chromium`.

## Differences from the Vite plugin

- **HMR works, with one template step.** Route/component edits hot
  update with state preserved via injected `import.meta.hot.accept()`
  boundaries (see [Dev server + HMR](#dev-server--hmr)). Adding or
  removing a route file regenerates the tree and re-renders with a
  fresh router (state resets, no page reload); the official plugin
  patches route options in place and preserves slightly more.
- **Automatic code splitting works, including shared bindings.** Split
  nodes are transformed the same way as the official plugin, and
  module-level bindings shared between split and non-split options are
  extracted into a shared chunk so they initialise once. References to
  the route itself from split code (`Route.useSearch()`,
  `Route.useParams()`, `Route.fullPath`, ...) are handled: the binding
  is recreated in the split chunk via `getRouteApi(routeId)`. In the
  places listed under [Automatic code splitting](#automatic-code-splitting)
  this is deliberately more correct than upstream 1.170.3 (holder
  accessors for reassigned exports, handler-split object loaders,
  exported split components shared instead of unsplit, method/spread/
  computed options and side effects attributed to the reference side).
  Remaining narrow gaps: bindings depending on `Route`, on a namespace
  or on an `import x = …` alias are not extracted (upstream extracts
  the latter two and leaves a dangling reference in the shared
  module), an object-form loader that is not a simple literal (spread,
  computed keys, identifier form) stays in the reference module, and a
  top-level statement that references a non-shared local binding is
  still retained in split chunks, as upstream does.
- **Route tree generation is identical.** Same generator, same options,
  same `tsr.config.json`, same route-file scaffolding. Switching a project
  between Vite and Bun does not change the generated file.
- **Ships TypeScript source.** The plugin only ever runs inside Bun (a
  `Bun.build` script or a `bun run` dev script), and Bun executes
  TypeScript natively, so `exports` points at `src/index.ts` — no build
  artifact to go stale, and types come straight from the source.

## Roadmap

1. ~~**`autoCodeSplitting`**~~ — done, including shared-bindings
   extraction into a shared chunk (see above).
2. ~~**Dev ergonomics / HMR**~~ — done: `Bun.serve` HTML entry +
   `bunfig.toml` plugin + injected accept boundaries. Remaining gap:
   route add/remove resets state (fresh router) instead of patching
   route options in place like the official plugin.
3. ~~**Shared-bindings extraction**~~ — done (see above).

## Tests

`bun test` — includes cases adapted from the upstream TanStack Router test
suite (`packages/router-plugin` and `packages/router-generator` tests:
code-splitter fixtures, delete-nodes, code-split groupings detection, config
resolution and generator file conventions), rewritten against this plugin's
API. Upstream is MIT licensed; thanks to the TanStack team.

## License

[MIT](./LICENSE) © johny.li

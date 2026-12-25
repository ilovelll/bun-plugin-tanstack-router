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
> splitting and the full file-routing type experience work today. See
> [Differences from the Vite plugin](#differences-from-the-vite-plugin)
> for what is still missing (mainly HMR).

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
| `codeSplittingOptions` | —                          | `splitBehavior` / `defaultBehavior` / `deleteNodes`, same shape as the official plugin.                                                                 |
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

### Watch mode / dev

`Bun.build` has no watch mode of its own, so this package provides the
route-watching half and leaves serving/rebuilding to your dev script:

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
long-running process (e.g. a `Bun.serve` dev server that calls `Bun.build`
per request). That watcher is `unref`ed, so one-shot build scripts still
exit normally.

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
bun run demo:dev            # watch routes + rebuild + serve on :3001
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

- **No dev server / HMR.** Vite's plugin hooks into Vite's dev server and
  HMR graph. Bun has no equivalent plugin surface for that; you compose
  `watchRoutes` with your own server/rebuild loop instead.
- **Automatic code splitting works, with one caveat.** Split nodes are
  transformed the same way as the official plugin, but module-level
  bindings shared between split and non-split options are not extracted
  into a shared chunk, so a shared _mutable_ module-level binding would
  be initialised once per chunk instead of once overall. Shared imports
  are deduplicated by the bundler as usual. References to the route
  itself from split code (`Route.useSearch()`, `Route.useParams()`,
  `Route.fullPath`, ...) are handled: the binding is recreated in the
  split chunk via `getRouteApi(routeId)`. `addHmr` is accepted for
  option compatibility and is a no-op.
- **Route tree generation is identical.** Same generator, same options,
  same `tsr.config.json`, same route-file scaffolding. Switching a project
  between Vite and Bun does not change the generated file.
- **Ships TypeScript source.** The plugin only ever runs inside Bun (a
  `Bun.build` script or a `bun run` dev script), and Bun executes
  TypeScript natively, so `exports` points at `src/index.ts` — no build
  artifact to go stale, and types come straight from the source.

## Roadmap

1. ~~**`autoCodeSplitting`**~~ — done (see above). Remaining gap: shared
   module-level bindings are not extracted into a shared chunk.
2. **Dev ergonomics** — tighter integration helpers for `Bun.serve`-based
   dev servers (rebuild-on-route-change without boilerplate).

## Tests

`bun test` — includes cases adapted from the upstream TanStack Router test
suite (`packages/router-plugin` and `packages/router-generator` tests:
code-splitter fixtures, delete-nodes, code-split groupings detection, config
resolution and generator file conventions), rewritten against this plugin's
API. Upstream is MIT licensed; thanks to the TanStack team.

## License

[MIT](./LICENSE) © johny.li

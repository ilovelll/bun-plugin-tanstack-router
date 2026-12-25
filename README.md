# bun-plugin-tanstack-router

File-based routing for [TanStack Router](https://tanstack.com/router) in
[Bun](https://bun.com) — **without Vite**.

The official `@tanstack/router-plugin` supports Vite, Webpack, Rspack and
esbuild (via unplugin), but not Bun. This package is a native Bun plugin
that drives the same code generator the official plugin uses,
[`@tanstack/router-generator`](https://www.npmjs.com/package/@tanstack/router-generator),
so the generated `routeTree.gen.ts` — and therefore all route type
inference — is identical to what the Vite plugin produces. Only the host
integration is Bun-specific.

> **Status: MVP.** Route tree generation, watch mode and the full
> file-routing type experience work today. Automatic code splitting does
> not (yet) — see [Roadmap](#roadmap).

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

| Option               | Default                    | Description                                                                                                                                             |
| -------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `routesDirectory`    | `'./src/routes'`           | Directory containing route files.                                                                                                                       |
| `generatedRouteTree` | `'./src/routeTree.gen.ts'` | Where the route tree is written.                                                                                                                        |
| `target`             | `'react'`                  | Generator target (`'react' \| 'solid' \| 'vue'`; only React is tested).                                                                                 |
| `autoCodeSplitting`  | `false`                    | **Not supported yet** — passing `true` throws. See [Roadmap](#roadmap).                                                                                 |
| `root`               | `process.cwd()`            | Project root that relative paths and `tsr.config.json` resolve against.                                                                                 |
| `watch`              | `false`                    | Keep regenerating on route file changes while the host process lives (see below).                                                                       |
| `writeRouteFiles`    | `true`                     | Scaffold new route files and keep `createFileRoute('…')` path arguments up to date, like the official plugin. Set `false` to only write the route tree. |
| `onGenerate`         | —                          | Callback after each successful (re)generation.                                                                                                          |
| `onError`            | `console.error`            | Callback for generation errors in watch mode.                                                                                                           |

Any other generator config option (`routeFileIgnorePrefix`,
`routeFileIgnorePattern`, `quoteStyle`, `semicolons`, `disableTypes`,
`addExtensions`, `indexToken`, `routeToken`, `virtualRouteConfig`, …) can
be passed through as-is.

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

## Differences from the Vite plugin

- **No dev server / HMR.** Vite's plugin hooks into Vite's dev server and
  HMR graph. Bun has no equivalent plugin surface for that; you compose
  `watchRoutes` with your own server/rebuild loop instead.
- **No automatic code splitting (yet).** See below. Manual splitting via
  `.lazy.tsx` route files and `lazyRouteComponent` works as usual — pair
  it with `splitting: true` in `Bun.build`.
- **Route tree generation is identical.** Same generator, same options,
  same `tsr.config.json`, same route-file scaffolding. Switching a project
  between Vite and Bun does not change the generated file.
- **Ships TypeScript source.** The plugin only ever runs inside Bun (a
  `Bun.build` script or a `bun run` dev script), and Bun executes
  TypeScript natively, so `exports` points at `src/index.ts` — no build
  artifact to go stale, and types come straight from the source.

## Roadmap

1. **`autoCodeSplitting`** — the planned second phase. The official plugin
   transforms each route file inside the bundler's module graph, moving the
   component into a lazily loaded chunk. The Bun equivalent is an `onLoad`
   transform plus `Bun.build`'s `splitting`, and needs care to match the
   generator's expectations. Until it lands, `autoCodeSplitting: true`
   throws a descriptive error rather than being silently ignored.
2. **Dev ergonomics** — tighter integration helpers for `Bun.serve`-based
   dev servers (rebuild-on-route-change without boilerplate).

## License

[MIT](./LICENSE) © johny.li

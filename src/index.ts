import {
  existsSync,
  readFileSync,
  watch as fsWatch,
  type FSWatcher,
} from 'node:fs'
import path from 'node:path'
import {
  Generator,
  getConfig,
  resolveConfigPath,
  type Config,
} from '@tanstack/router-generator'
import {
  SHARED_SPECIFIER_PREFIX,
  SPLIT_NAMESPACE,
  SPLIT_SPECIFIER_PREFIX,
  isSharedSpecifier,
  parseSharedSpecifier,
  parseSplitSpecifier,
  splitRouteFile,
  type CodeSplittingOptions,
} from './code-splitter'
import { injectHmrAccept, looksLikeRouteFile } from './hmr'

export { HMR_ACCEPT_SNIPPET, injectHmrAccept } from './hmr'
export {
  defaultCodeSplitGroupings,
  splitRouteIdentNodes,
  type CodeSplitGroupings,
  type CodeSplittingOptions,
  type SplitRouteIdentNode,
} from './code-splitter'

/**
 * Options for {@link tanstackRouter}.
 *
 * The generator options intentionally use the same names as the official
 * `@tanstack/router-plugin` (Vite/Webpack/Rspack/esbuild), because both are
 * thin wrappers around `@tanstack/router-generator`. Any option accepted by
 * the generator's config schema can be passed through here, e.g.
 * `routesDirectory`, `generatedRouteTree`, `target`, `routeFileIgnorePrefix`,
 * `quoteStyle`, `disableTypes`, `indexToken`, ...
 */
export interface TanStackRouterPluginOptions extends Omit<
  Partial<Config>,
  'autoCodeSplitting'
> {
  /**
   * Directory containing the route files.
   * @default './src/routes'
   */
  routesDirectory?: string
  /**
   * Path of the generated route tree file.
   * @default './src/routeTree.gen.ts'
   */
  generatedRouteTree?: string
  /**
   * Framework target passed to the generator.
   * @default 'react'
   */
  target?: 'react' | 'solid' | 'vue'
  /**
   * Split route components (and, per `codeSplittingOptions`, other route
   * options) into lazily loaded chunks, like the official Vite plugin.
   *
   * Requires `splitting: true` in your `Bun.build` config so the lazy
   * chunks are emitted as separate files. `beforeLoad`, `validateSearch`
   * and friends stay in the main bundle; `component` / `errorComponent` /
   * `notFoundComponent` are split by default.
   *
   * @default false
   */
  autoCodeSplitting?: boolean
  /** Fine-grained control over automatic code splitting. */
  codeSplittingOptions?: CodeSplittingOptions
  /**
   * Project root that relative `routesDirectory` / `generatedRouteTree`
   * paths (and an optional `tsr.config.json`) are resolved against.
   * @default process.cwd()
   */
  root?: string
  /**
   * Keep regenerating the route tree when route files are added, removed
   * or changed, for as long as the host process stays alive.
   *
   * `Bun.build` itself has no watch mode, so this is meant for a
   * long-running dev process (e.g. a `Bun.serve` dev server that rebuilds
   * on request). The watcher is `unref`ed, so a one-shot build script can
   * still exit. For a standalone dev script, prefer {@link watchRoutes}.
   *
   * @default false
   */
  watch?: boolean
  /**
   * Let the generator scaffold new route files and keep the path argument
   * of `createFileRoute(...)` in existing ones up to date, matching the
   * official plugin's behaviour. Set to `false` to only write the
   * generated route tree and never touch route files.
   *
   * @default true
   */
  writeRouteFiles?: boolean
  /** Called after every successful (re)generation. */
  onGenerate?: (info: GenerateInfo) => void
  /** Called when generation fails in watch mode. Defaults to `console.error`. */
  onError?: (error: unknown) => void
}

export interface GenerateInfo {
  /** Absolute path of the routes directory that was scanned. */
  routesDirectory: string
  /** Absolute path of the generated route tree file. */
  generatedRouteTree: string
}

/**
 * The subset of Bun's plugin builder this plugin uses. Declared structurally
 * so consumers do not need `@types/bun` installed just to type-check their
 * build script; the returned object is assignable to `Bun.BunPlugin`.
 */
export interface TanStackRouterBunPlugin {
  name: string
  setup(build: {
    onStart(callback: () => void | Promise<void>): unknown
    onResolve(
      options: { filter: RegExp; namespace?: string },
      callback: (args: {
        path: string
      }) => { path: string; namespace?: string } | undefined,
    ): unknown
    onLoad(
      options: { filter: RegExp; namespace?: string },
      callback: (args: { path: string }) => Promise<
        | {
            contents: string
            loader: 'js' | 'jsx' | 'ts' | 'tsx'
            resolveDir?: string
          }
        | undefined
      >,
    ): unknown
  }): void
}

export interface WatchHandle {
  /** Resolves once the initial route tree generation has finished. */
  ready: Promise<GenerateInfo>
  /** Stop watching. */
  close(): void
}

interface ResolvedOptions {
  config: Config
  root: string
  writeRouteFiles: boolean
  watch: boolean
  autoCodeSplitting: boolean
  addHmr: boolean
  codeSplittingOptions?: CodeSplittingOptions
  onGenerate?: (info: GenerateInfo) => void
  onError?: (error: unknown) => void
}

function resolveOptions(options: TanStackRouterPluginOptions): ResolvedOptions {
  const {
    root = process.cwd(),
    watch = false,
    writeRouteFiles = true,
    onGenerate,
    onError,
    autoCodeSplitting = false,
    codeSplittingOptions,
    ...generatorOptions
  } = options

  const splitting =
    autoCodeSplitting ||
    generatorOptions.experimental?.enableCodeSplitting ||
    false

  // `getConfig` applies the official defaults, merges a `tsr.config.json`
  // found in `root` (inline options win) and resolves relative paths
  // against `root`.
  //
  // One default needs anchoring first: the generator writes the route tree
  // to a temp file and renames it into place, but `getConfig` resolves the
  // default `tmpDir` against `process.cwd()`. When `root` is on another
  // filesystem (or simply not the cwd), that rename fails with EXDEV, so
  // default `tmpDir` to a directory under `root` — the same filesystem as
  // the generated file. An explicit `tmpDir` is resolved against `root`,
  // and `TSR_TMP_DIR` is left for `getConfig` to honour.
  const configFileTmpDir = ((): string | undefined => {
    if (generatorOptions.tmpDir || process.env.TSR_TMP_DIR) return undefined
    const configPath = resolveConfigPath({ configDirectory: root })
    if (!existsSync(configPath)) return undefined
    try {
      const parsed: unknown = JSON.parse(readFileSync(configPath, 'utf8'))
      if (
        parsed &&
        typeof parsed === 'object' &&
        'tmpDir' in parsed &&
        typeof parsed.tmpDir === 'string'
      ) {
        return parsed.tmpDir
      }
    } catch {
      // Let `getConfig` surface the malformed config file error.
    }
    return undefined
  })()
  const tmpDir = generatorOptions.tmpDir
    ? path.resolve(root, generatorOptions.tmpDir)
    : configFileTmpDir
      ? path.resolve(root, configFileTmpDir)
      : process.env.TSR_TMP_DIR
        ? undefined
        : path.join(root, '.tanstack', 'tmp')
  const config = getConfig(
    { ...generatorOptions, tmpDir, autoCodeSplitting: splitting },
    root,
  )

  return {
    config,
    root,
    writeRouteFiles,
    watch,
    autoCodeSplitting: splitting,
    // Official default: addHmr on unless explicitly disabled, and never
    // in production, so prod bundles carry no HMR residue. Set
    // NODE_ENV=production in production build scripts.
    addHmr:
      (codeSplittingOptions?.addHmr ?? true) &&
      process.env.NODE_ENV !== 'production',
    codeSplittingOptions,
    onGenerate,
    onError,
  }
}

function createGenerator(resolved: ResolvedOptions): Generator {
  return new Generator({
    config: resolved.config,
    root: resolved.root,
    writeRouteFiles: resolved.writeRouteFiles,
  })
}

function generateInfo(resolved: ResolvedOptions): GenerateInfo {
  return {
    routesDirectory: resolved.config.routesDirectory,
    generatedRouteTree: resolved.config.generatedRouteTree,
  }
}

/**
 * Generate the route tree once, without bundling.
 *
 * Useful in scripts (CI, `prebuild`, editor tooling) where you only want
 * `routeTree.gen.ts` refreshed.
 */
export async function generateRouteTree(
  options: TanStackRouterPluginOptions = {},
): Promise<GenerateInfo> {
  const resolved = resolveOptions(options)
  await createGenerator(resolved).run()
  const info = generateInfo(resolved)
  resolved.onGenerate?.(info)
  return info
}

function startWatcher(
  resolved: ResolvedOptions,
  generator: Generator,
  opts: { unref: boolean },
): FSWatcher {
  const routesDirectory = resolved.config.routesDirectory
  const generatedRouteTree = resolved.config.generatedRouteTree
  let timer: ReturnType<typeof setTimeout> | undefined
  let closed = false

  const schedule = () => {
    if (closed) return
    // Coalesce bursts (editor save-all, `git checkout`, rename = delete +
    // create) into a single regeneration. `Generator.run` also serializes
    // overlapping runs through its internal queue.
    clearTimeout(timer)
    timer = setTimeout(() => {
      generator
        .run()
        .then(() => resolved.onGenerate?.(generateInfo(resolved)))
        .catch((error: unknown) => {
          if (resolved.onError) resolved.onError(error)
          else console.error(error)
        })
    }, 75)
  }

  const watcher = fsWatch(
    routesDirectory,
    { recursive: true },
    (_eventType, filename) => {
      if (filename) {
        const changed = path.resolve(routesDirectory, filename.toString())
        // Never react to our own output if the generated file lives inside
        // the routes directory.
        if (changed === generatedRouteTree) return
      }
      schedule()
    },
  )
  watcher.on('error', (error) => {
    if (resolved.onError) resolved.onError(error)
    else console.error(error)
  })
  if (opts.unref) watcher.unref()

  const originalClose = watcher.close.bind(watcher)
  watcher.close = () => {
    closed = true
    clearTimeout(timer)
    originalClose()
  }
  return watcher
}

/**
 * Generate the route tree, then keep regenerating it whenever route files
 * are added, removed or changed. Intended for dev scripts:
 *
 * ```ts
 * import { watchRoutes } from 'bun-plugin-tanstack-router'
 *
 * const watcher = watchRoutes({ routesDirectory: './src/routes' })
 * await watcher.ready
 * // ... start your dev server / bundler watch of choice
 * ```
 *
 * Unlike the plugin's `watch` option, this watcher keeps the process alive
 * until {@link WatchHandle.close} is called.
 */
export function watchRoutes(
  options: TanStackRouterPluginOptions = {},
): WatchHandle {
  const resolved = resolveOptions(options)
  const generator = createGenerator(resolved)
  const watcher = startWatcher(resolved, generator, { unref: false })
  const ready = generator.run().then(() => {
    const info = generateInfo(resolved)
    resolved.onGenerate?.(info)
    return info
  })
  return {
    ready,
    close: () => watcher.close(),
  }
}

/**
 * Bun plugin that generates the TanStack Router route tree before bundling.
 *
 * ```ts
 * import { tanstackRouter } from 'bun-plugin-tanstack-router'
 *
 * await Bun.build({
 *   entrypoints: ['./src/main.tsx'],
 *   outdir: './dist',
 *   plugins: [tanstackRouter()],
 * })
 * ```
 *
 * Generation happens in `onStart`, so the generated `routeTree.gen.ts` is
 * on disk (and type-checkable) before Bun resolves the module graph.
 */
export function tanstackRouter(
  options: TanStackRouterPluginOptions = {},
): TanStackRouterBunPlugin {
  // Resolve eagerly so misconfiguration (e.g. `autoCodeSplitting: true`)
  // fails at plugin creation, not halfway through a build.
  const resolved = resolveOptions(options)
  const generator = createGenerator(resolved)
  let watcher: FSWatcher | undefined

  const virtualModules = new Map<string, string>()

  return {
    name: 'bun-plugin-tanstack-router',
    setup(build) {
      build.onStart(async () => {
        await generator.run()
        resolved.onGenerate?.(generateInfo(resolved))
        if (resolved.watch && !watcher) {
          watcher = startWatcher(resolved, generator, { unref: true })
        }
      })

      if (!resolved.autoCodeSplitting && !resolved.addHmr) return

      const routesDirectory = resolved.config.routesDirectory
      const ignorePrefix = resolved.config.routeFileIgnorePrefix
      const ignorePattern = resolved.config.routeFileIgnorePattern
        ? new RegExp(resolved.config.routeFileIgnorePattern)
        : undefined

      const isRouteFile = (file: string): boolean => {
        const relative = path.relative(routesDirectory, file)
        if (relative.startsWith('..') || path.isAbsolute(relative)) {
          return false
        }
        if (!/\.(m|c)?[tj]sx?$/.test(file)) return false
        const basename = path.basename(file)
        if (ignorePrefix && basename.startsWith(ignorePrefix)) return false
        if (ignorePattern?.test(relative)) return false
        // Manual lazy route files are already split; leave them alone.
        if (/\.lazy\.(m|c)?[tj]sx?$/.test(basename)) return false
        return true
      }

      const loaderFor = (file: string): 'js' | 'jsx' | 'ts' | 'tsx' =>
        file.endsWith('.tsx')
          ? 'tsx'
          : file.endsWith('.ts')
            ? 'ts'
            : file.endsWith('.jsx')
              ? 'jsx'
              : 'js'

      build.onResolve(
        {
          filter: new RegExp(
            `^(${SPLIT_SPECIFIER_PREFIX}|${SHARED_SPECIFIER_PREFIX})`,
          ),
        },
        (args) => ({ path: args.path, namespace: SPLIT_NAMESPACE }),
      )

      build.onLoad(
        { filter: /.*/, namespace: SPLIT_NAMESPACE },
        async (args) => {
          const filename = isSharedSpecifier(args.path)
            ? parseSharedSpecifier(args.path).filename
            : parseSplitSpecifier(args.path).filename
          let contents = virtualModules.get(args.path)
          if (contents === undefined) {
            // The reference module normally registers its virtuals first;
            // regenerate from disk if this build reached the virtual
            // module first (e.g. a stale importer from a previous build).
            // Regenerate with the original options so shared-bindings
            // attribution matches the reference module exactly.
            const code = readFileSync(filename, 'utf8')
            const result = splitRouteFile({
              code,
              filename,
              target: resolved.config.target,
              codeSplittingOptions: resolved.codeSplittingOptions,
            })
            contents = result?.virtuals.get(args.path)
            if (contents === undefined && !isSharedSpecifier(args.path)) {
              const { group } = parseSplitSpecifier(args.path)
              const fallback = splitRouteFile({
                code,
                filename,
                target: resolved.config.target,
                codeSplittingOptions: {
                  ...resolved.codeSplittingOptions,
                  defaultBehavior: [group],
                  splitBehavior: undefined,
                },
              })
              contents = fallback?.virtuals.get(args.path)
            }
            if (contents === undefined) {
              throw new Error(
                `bun-plugin-tanstack-router: could not produce split module ${args.path}`,
              )
            }
            if (result) {
              for (const [specifier, virtual] of result.virtuals) {
                virtualModules.set(specifier, virtual)
              }
            }
          }
          return {
            contents,
            loader: loaderFor(filename),
            resolveDir: path.dirname(filename),
          }
        },
      )

      build.onLoad({ filter: /\.(m|c)?[tj]sx?$/ }, async (args) => {
        if (!isRouteFile(args.path)) return undefined
        const code = readFileSync(args.path, 'utf8')
        const result = resolved.autoCodeSplitting
          ? splitRouteFile({
              code,
              filename: args.path,
              target: resolved.config.target,
              codeSplittingOptions: resolved.codeSplittingOptions,
            })
          : null
        if (!result) {
          // Nothing split (root route, no splittable nodes, or splitting
          // off): still add the HMR boundary in dev, mirroring the
          // official plugin's dedicated HMR plugin.
          if (!resolved.addHmr || !looksLikeRouteFile(code)) {
            return undefined
          }
          return {
            contents: injectHmrAccept(code),
            loader: loaderFor(args.path),
            resolveDir: path.dirname(args.path),
          }
        }
        for (const [specifier, contents] of result.virtuals) {
          virtualModules.set(specifier, contents)
        }
        return {
          contents: resolved.addHmr
            ? injectHmrAccept(result.reference)
            : result.reference,
          loader: loaderFor(args.path),
          resolveDir: path.dirname(args.path),
        }
      })
    },
  }
}

export default tanstackRouter

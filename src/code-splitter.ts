import path from 'node:path'
import { parse } from '@babel/parser'
import type {
  CallExpression,
  File,
  ObjectExpression,
  ObjectProperty,
} from '@babel/types'

/**
 * Automatic code splitting for route files, modelled on the official
 * `@tanstack/router-plugin` code splitter (which only ships for
 * Vite/Webpack/Rspack; its esbuild entry throws on `autoCodeSplitting`).
 *
 * How it works here:
 *
 * - The *reference* module is the route file itself, transformed in
 *   `onLoad`: every split node (`component`, `errorComponent`, ...) in the
 *   `createFileRoute(...)(options)` call is replaced with
 *   `lazyRouteComponent($$splitXImporter, 'x')` (or `lazyFn(...)` for
 *   `loader`), where the importer dynamically imports a virtual module.
 *   Everything else — `beforeLoad`, `validateSearch`, `loaderDeps`, ...
 *   — stays in the main bundle, exactly like the official plugin.
 * - Each *virtual* module (`bun-tsr-split:<file>?group=...`, resolved via
 *   `onResolve` into a Bun plugin namespace) contains the original route
 *   file with the `Route` export replaced by plain exports of the split
 *   nodes in that group. With `Bun.build({ splitting: true })` each
 *   virtual module becomes its own chunk, loaded on demand by the router.
 * - Dead code left behind on either side (the component implementation in
 *   the reference module, guard-only imports in the virtual module) is
 *   removed by Bun's tree shaking.
 *
 * Known difference from the official plugin: module-level bindings shared
 * between split and non-split options are not extracted into a shared
 * virtual module, so a shared *mutable* module-level binding would be
 * initialised once per chunk instead of once overall. Shared imports are
 * deduplicated by the bundler as usual.
 */

export const splitRouteIdentNodes = [
  'loader',
  'component',
  'pendingComponent',
  'errorComponent',
  'notFoundComponent',
] as const

export type SplitRouteIdentNode = (typeof splitRouteIdentNodes)[number]

export type CodeSplitGroupings = Array<Array<SplitRouteIdentNode>>

/** Same default as the official plugin's `defaultCodeSplitGroupings`. */
export const defaultCodeSplitGroupings: CodeSplitGroupings = [
  ['component'],
  ['errorComponent'],
  ['notFoundComponent'],
]

export interface CodeSplittingOptions {
  /**
   * Programmatically control the code splitting behavior per route.
   * Return `undefined` to fall back to `defaultBehavior`.
   * A `codeSplitGroupings` option written in the route file itself takes
   * precedence over this, matching the official plugin.
   */
  splitBehavior?: (params: {
    routeId: string
  }) => CodeSplitGroupings | undefined | void
  /**
   * The default/global code splitting behavior per route.
   * @default [['component'], ['errorComponent'], ['notFoundComponent']]
   */
  defaultBehavior?: CodeSplitGroupings
  /** Route option keys to delete from the route (e.g. `['loader']` in a client-only build). */
  deleteNodes?: Array<string>
  /**
   * Accepted for option compatibility with the official plugin, but Bun
   * has no Vite-style HMR runtime to inject into, so it is a no-op here.
   */
  addHmr?: boolean
}

export const SPLIT_NAMESPACE = 'bun-tsr-split'
export const SPLIT_SPECIFIER_PREFIX = 'bun-tsr-split:'

const SPLIT_NODE_META: Record<
  SplitRouteIdentNode,
  { importerIdent: string; strategy: 'lazyRouteComponent' | 'lazyFn' }
> = {
  loader: { importerIdent: '$$splitLoaderImporter', strategy: 'lazyFn' },
  component: {
    importerIdent: '$$splitComponentImporter',
    strategy: 'lazyRouteComponent',
  },
  pendingComponent: {
    importerIdent: '$$splitPendingComponentImporter',
    strategy: 'lazyRouteComponent',
  },
  errorComponent: {
    importerIdent: '$$splitErrorComponentImporter',
    strategy: 'lazyRouteComponent',
  },
  notFoundComponent: {
    importerIdent: '$$splitNotFoundComponentImporter',
    strategy: 'lazyRouteComponent',
  },
}

const FRAMEWORK_PACKAGES = {
  react: '@tanstack/react-router',
  solid: '@tanstack/solid-router',
  vue: '@tanstack/vue-router',
} as const

export type SplitTarget = keyof typeof FRAMEWORK_PACKAGES

export interface SplitRouteFileResult {
  /** Transformed route file for the main bundle. */
  reference: string
  /** Virtual modules keyed by their import specifier. */
  virtuals: Map<string, string>
  /** Split nodes that were actually present and split. */
  splitNodes: Array<SplitRouteIdentNode>
  routeId: string
}

interface Edit {
  start: number
  end: number
  text: string
}

function applyEdits(code: string, edits: Array<Edit>): string {
  let result = code
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end)
  }
  return result
}

function parseRouteFile(code: string, filename: string): File {
  const isTs = /\.m?[tj]sx?$/.test(filename) && /\.(m|c)?tsx?$/.test(filename)
  const isJsx = /\.[tj]sx$/.test(filename)
  return parse(code, {
    sourceType: 'module',
    plugins: [
      ...(isTs ? (['typescript'] as const) : []),
      ...(isJsx ? (['jsx'] as const) : []),
    ],
  }) as unknown as File
}

function propertyKeyName(prop: ObjectProperty): string | undefined {
  if (prop.computed) return undefined
  if (prop.key.type === 'Identifier') return prop.key.name
  if (prop.key.type === 'StringLiteral') return prop.key.value
  return undefined
}

interface RouteCall {
  routeId: string
  /** Root routes are never split, but deleteNodes still applies to them. */
  isRoot?: boolean
  options: ObjectExpression
  /** Range of the whole `export const Route = ...` statement, if exported that way. */
  routeStatement?: { start: number; end: number }
}

function findRouteCall(ast: File): RouteCall | undefined {
  // Map of top-level `const x = { ... }` for options passed by identifier.
  const objectBindings = new Map<string, ObjectExpression>()
  for (const stmt of ast.program.body) {
    const decl =
      stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt
    if (decl?.type === 'VariableDeclaration') {
      for (const declarator of decl.declarations) {
        if (
          declarator.id.type === 'Identifier' &&
          declarator.init?.type === 'ObjectExpression'
        ) {
          objectBindings.set(declarator.id.name, declarator.init)
        }
      }
    }
  }

  let found: RouteCall | undefined
  const visit = (node: unknown, statement?: { start: number; end: number }) => {
    if (found || !node || typeof node !== 'object') return
    const n = node as { type?: string; start?: number; end?: number }
    if (n.type === 'CallExpression') {
      const call = node as CallExpression
      const callee = call.callee
      const resolveOptions = (arg: unknown) =>
        (arg as { type?: string })?.type === 'ObjectExpression'
          ? (arg as ObjectExpression)
          : (arg as { type?: string; name?: string })?.type === 'Identifier'
            ? objectBindings.get((arg as { name: string }).name)
            : undefined
      if (
        callee.type === 'CallExpression' &&
        callee.callee.type === 'Identifier' &&
        (callee.callee.name === 'createFileRoute' ||
          callee.callee.name === 'createRootRouteWithContext')
      ) {
        const idArg = callee.arguments[0]
        const options = resolveOptions(call.arguments[0])
        if (options) {
          found = {
            routeId: idArg?.type === 'StringLiteral' ? idArg.value : '',
            isRoot: callee.callee.name !== 'createFileRoute',
            options,
            routeStatement: statement,
          }
          return
        }
      }
      if (
        callee.type === 'Identifier' &&
        (callee.name === 'createFileRoute' || callee.name === 'createRootRoute')
      ) {
        const options = resolveOptions(call.arguments[0])
        if (options) {
          found = {
            routeId: '',
            isRoot: callee.name === 'createRootRoute',
            options,
            routeStatement: statement,
          }
          return
        }
      }
    }
    for (const value of Object.values(node as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        for (const item of value) visit(item, statement)
      } else if (value && typeof value === 'object' && 'type' in value) {
        visit(value, statement)
      }
    }
  }

  for (const stmt of ast.program.body) {
    visit(stmt, { start: stmt.start!, end: stmt.end! })
    if (found) break
  }
  return found
}

/** Parse a literal `codeSplitGroupings: [['component'], ...]` option. */
function readInlineGroupings(
  options: ObjectExpression,
): CodeSplitGroupings | undefined {
  for (const prop of options.properties) {
    if (prop.type !== 'ObjectProperty') continue
    if (propertyKeyName(prop) !== 'codeSplitGroupings') continue
    if (prop.value.type !== 'ArrayExpression') {
      throw new Error(
        "bun-plugin-tanstack-router: codeSplitGroupings must be an inline array of arrays, e.g. [['component']]",
      )
    }
    const groupings: CodeSplitGroupings = []
    for (const group of prop.value.elements) {
      if (group?.type !== 'ArrayExpression') {
        throw new Error(
          "bun-plugin-tanstack-router: codeSplitGroupings must be an array of arrays, e.g. [['component']]",
        )
      }
      const nodes: Array<SplitRouteIdentNode> = []
      for (const el of group.elements) {
        if (el?.type !== 'StringLiteral') {
          throw new Error(
            'bun-plugin-tanstack-router: codeSplitGroupings entries must be string literals',
          )
        }
        if (
          !(splitRouteIdentNodes as ReadonlyArray<string>).includes(el.value)
        ) {
          throw new Error(
            `bun-plugin-tanstack-router: invalid codeSplitGroupings entry "${el.value}". ` +
              `Valid entries: ${splitRouteIdentNodes.join(', ')}`,
          )
        }
        nodes.push(el.value as SplitRouteIdentNode)
      }
      if (nodes.length > 0) groupings.push(nodes)
    }
    return groupings
  }
  return undefined
}

export function splitSpecifier(
  filename: string,
  group: Array<SplitRouteIdentNode>,
): string {
  return `${SPLIT_SPECIFIER_PREFIX}${filename}?group=${group.join(',')}`
}

export function parseSplitSpecifier(specifier: string): {
  filename: string
  group: Array<SplitRouteIdentNode>
} {
  const rest = specifier.slice(SPLIT_SPECIFIER_PREFIX.length)
  const queryIndex = rest.lastIndexOf('?group=')
  const filename = queryIndex === -1 ? rest : rest.slice(0, queryIndex)
  const group =
    queryIndex === -1
      ? []
      : (rest
          .slice(queryIndex + '?group='.length)
          .split(',')
          .filter((name): name is SplitRouteIdentNode =>
            (splitRouteIdentNodes as ReadonlyArray<string>).includes(name),
          ) as Array<SplitRouteIdentNode>)
  return { filename, group }
}

/**
 * Split one route file. Returns `null` when there is nothing to split
 * (root route, no `createFileRoute` call, or none of the grouped nodes
 * are present), mirroring the official plugin leaving such files alone.
 */
export function splitRouteFile(opts: {
  code: string
  filename: string
  target?: SplitTarget
  codeSplittingOptions?: CodeSplittingOptions
}): SplitRouteFileResult | null {
  const { code, filename } = opts
  if (
    !code.includes('createFileRoute') &&
    !(
      opts.codeSplittingOptions?.deleteNodes?.length &&
      code.includes('createRootRoute')
    )
  )
    return null

  let ast: File
  try {
    ast = parseRouteFile(code, filename)
  } catch {
    // Let Bun's own parser report the syntax error with its diagnostics.
    return null
  }
  const routeCall = findRouteCall(ast)
  if (!routeCall) return null

  const groupings = routeCall.isRoot
    ? []
    : (readInlineGroupings(routeCall.options) ??
      opts.codeSplittingOptions?.splitBehavior?.({
        routeId: routeCall.routeId,
      }) ??
      opts.codeSplittingOptions?.defaultBehavior ??
      defaultCodeSplitGroupings)

  const deleteNodes = new Set(opts.codeSplittingOptions?.deleteNodes ?? [])

  const propsByKey = new Map<string, ObjectProperty>()
  const duplicateProps: Array<ObjectProperty> = []
  for (const prop of routeCall.options.properties) {
    if (prop.type !== 'ObjectProperty') continue
    const key = propertyKeyName(prop)
    if (!key) continue
    const previous = propsByKey.get(key)
    if (previous) duplicateProps.push(previous)
    propsByKey.set(key, prop)
  }

  // Resolve which groups actually apply to this file.
  const appliedGroups: Array<{
    group: Array<SplitRouteIdentNode>
    present: Array<SplitRouteIdentNode>
  }> = []
  for (const group of groupings) {
    const present = group.filter((node) => {
      const prop = propsByKey.get(node)
      return (
        prop !== undefined &&
        !deleteNodes.has(node) &&
        !(
          (prop.value.type === 'Identifier' &&
            prop.value.name === 'undefined') ||
          (prop.value.type === 'BooleanLiteral' &&
            prop.value.value === false) ||
          prop.value.type === 'NullLiteral'
        )
      )
    })
    if (present.length > 0) appliedGroups.push({ group, present })
  }

  const hasDeletions = [...deleteNodes].some((key) => propsByKey.has(key))
  if (appliedGroups.length === 0 && !hasDeletions) return null

  const pkg = FRAMEWORK_PACKAGES[opts.target ?? 'react']
  const splitNodes = appliedGroups.flatMap(({ present }) => present)

  // --- reference module -------------------------------------------------
  const referenceEdits: Array<Edit> = []
  const importerDecls: Array<string> = []
  const strategiesUsed = new Set<string>()
  for (const { group, present } of appliedGroups) {
    const specifier = splitSpecifier(filename, present)
    for (const node of present) {
      const meta = SPLIT_NODE_META[node]
      strategiesUsed.add(meta.strategy)
      importerDecls.push(
        `const ${meta.importerIdent} = () => import(${JSON.stringify(specifier)})`,
      )
      const prop = propsByKey.get(node)!
      referenceEdits.push({
        start: prop.value.start!,
        end: prop.value.end!,
        text: `${meta.strategy}(${meta.importerIdent}, ${JSON.stringify(node)})`,
      })
      void group
    }
  }
  for (const prop of duplicateProps) {
    const key = propertyKeyName(prop)!
    if (
      splitNodes.includes(key as SplitRouteIdentNode) ||
      deleteNodes.has(key)
    ) {
      referenceEdits.push({ start: prop.start!, end: prop.end!, text: '' })
    }
  }
  for (const key of deleteNodes) {
    const prop = propsByKey.get(key)
    if (prop)
      referenceEdits.push({ start: prop.start!, end: prop.end!, text: '' })
  }
  const groupingsProp = propsByKey.get('codeSplitGroupings')
  if (groupingsProp) {
    referenceEdits.push({
      start: groupingsProp.start!,
      end: groupingsProp.end!,
      text: '',
    })
  }
  if (strategiesUsed.size > 0) {
    // Keep directive prologue ('use client') and leading pragma comments
    // (@jsxImportSource) in effect: generated imports go after them.
    let insertAt = 0
    for (const directive of ast.program.directives ?? []) {
      insertAt = Math.max(insertAt, directive.end!)
    }
    for (const stmt of ast.program.body) {
      const isDirective =
        stmt.type === 'ExpressionStatement' &&
        stmt.expression.type === 'StringLiteral'
      if (isDirective) insertAt = stmt.end!
      else break
    }
    if (insertAt === 0) {
      const first = ast.program.body[0] as
        { leadingComments?: Array<{ end: number }> } | undefined
      const lastComment = first?.leadingComments?.at(-1)
      if (lastComment) insertAt = lastComment.end
    }
    referenceEdits.push({
      start: insertAt,
      end: insertAt,
      text:
        `import { ${[...strategiesUsed].join(', ')} } from ${JSON.stringify(pkg)}\n` +
        importerDecls.join('\n') +
        '\n',
    })
  }
  const reference = applyEdits(code, referenceEdits)

  // --- virtual modules ----------------------------------------------------
  const virtuals = new Map<string, string>()
  for (const { present } of appliedGroups) {
    const exports = present
      .map((node) => {
        const prop = propsByKey.get(node)!
        const valueSource = code.slice(prop.value.start!, prop.value.end!)
        return `export const ${node} = ${valueSource}`
      })
      .join('\n')
    // Virtual modules live in a Bun plugin namespace, where relative
    // specifiers do not resolve against the route file (resolveDir is
    // ignored there), so rewrite relative import/export sources to
    // absolute paths.
    const dir = path.dirname(filename)
    const specifierEdits: Array<Edit> = []
    for (const stmt of ast.program.body) {
      const source =
        stmt.type === 'ImportDeclaration' ||
        stmt.type === 'ExportNamedDeclaration' ||
        stmt.type === 'ExportAllDeclaration'
          ? stmt.source
          : undefined
      if (
        source &&
        (source.value.startsWith('./') || source.value.startsWith('../'))
      ) {
        specifierEdits.push({
          start: source.start!,
          end: source.end!,
          text: JSON.stringify(path.resolve(dir, source.value)),
        })
      }
    }
    let virtual: string
    if (routeCall.routeStatement) {
      // Replace the whole `export const Route = createFileRoute(...)({...})`
      // statement with plain exports of the split nodes; every other
      // declaration/import stays and is tree-shaken as needed.
      virtual = applyEdits(code, [
        ...specifierEdits,
        {
          start: routeCall.routeStatement.start,
          end: routeCall.routeStatement.end,
          text: exports,
        },
      ])
    } else {
      virtual = `${applyEdits(code, specifierEdits)}\n${exports}\n`
    }
    virtuals.set(splitSpecifier(filename, present), virtual)
  }

  return { reference, virtuals, splitNodes, routeId: routeCall.routeId }
}

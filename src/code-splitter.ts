import path from 'node:path'
import { parse } from '@babel/parser'
import type {
  CallExpression,
  File,
  ObjectExpression,
  ObjectProperty,
} from '@babel/types'
import {
  collectBindingReferences,
  collectReferences,
  collectTopLevelBindings,
  type AstNode,
  type ReferenceOccurrence,
  type TopLevelBinding,
} from './shared-bindings'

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
 *   Split code commonly references the route itself (`Route.useSearch()`,
 *   `Route.useParams()`, `Route.fullPath`, ...), so when a virtual module
 *   still references the route binding it is recreated there with
 *   `getRouteApi(routeId)` — the API TanStack provides for code-split
 *   files — plus a computed `fullPath`. (Importing the real `Route` back
 *   from the reference module would form a static/dynamic cycle that
 *   Bun's splitter merges into the main chunk, defeating the split.)
 * - Module-level local bindings referenced by options in two or more
 *   groups (split groupings plus the non-split options, like the
 *   official plugin's `computeSharedBindings`) are extracted into a
 *   shared virtual module (`bun-tsr-shared:<file>`) that the reference
 *   and split modules import from, so a shared mutable singleton is
 *   initialised exactly once. Bindings that transitively depend on the
 *   route binding itself are not extracted (official behaviour; split
 *   code gets `Route` back via `getRouteApi` instead). A shared binding
 *   that code outside the shared module reassigns cannot be a plain
 *   import (imports are read-only), so references are rewritten to an
 *   exported holder object (`$$sharedState`) whose accessors read/write
 *   the real binding — keeping even exported, reassigned bindings live.
 *   Where the official compilers double-initialise or emit broken code
 *   (method/spread/computed options, exported split identifiers,
 *   `export default function/class`, object-form loaders, top-level
 *   side effects), this implementation deliberately diverges; see the
 *   README and the audit tests in test/shared-bindings.test.ts.
 * - Dead code left behind on either side (the component implementation in
 *   the reference module, guard-only imports in the virtual module) is
 *   removed by Bun's tree shaking.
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
   * Inject an `import.meta.hot.accept()` HMR boundary into route files
   * during development, like the official plugin. Bun's fullstack dev
   * server (`Bun.serve` HTML entry + `development: { hmr: true }`)
   * speaks the same `import.meta.hot` API as Vite, so route edits hot
   * update in place instead of reloading the page. Injection also
   * happens when `autoCodeSplitting` is off (the official plugin ships
   * a dedicated HMR plugin for that case), and never when
   * `NODE_ENV=production`.
   * @default true
   */
  addHmr?: boolean
}

export const SPLIT_NAMESPACE = 'bun-tsr-split'
export const SPLIT_SPECIFIER_PREFIX = 'bun-tsr-split:'
export const SHARED_SPECIFIER_PREFIX = 'bun-tsr-shared:'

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
  /**
   * Module-level bindings extracted into the shared virtual module
   * (present in `virtuals` under the `bun-tsr-shared:` specifier).
   */
  sharedBindings: Array<string>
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
  /** Name of the route binding (`Route`), when declared at top level. */
  routeName?: string
  /** Whether the route binding is exported (so virtuals can import it). */
  routeExported?: boolean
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
  if (found?.routeStatement) {
    // Identify the top-level binding the route call is assigned to
    // (`export const Route = createFileRoute(...)({...})`) so virtual
    // modules can import it back when split code references it.
    const exportedNames = new Set<string>()
    for (const stmt of ast.program.body) {
      if (stmt.type === 'ExportNamedDeclaration' && !stmt.source) {
        for (const specifier of stmt.specifiers) {
          if (
            specifier.type === 'ExportSpecifier' &&
            specifier.local.type === 'Identifier'
          ) {
            exportedNames.add(specifier.local.name)
          }
        }
      }
    }
    for (const stmt of ast.program.body) {
      if (stmt.start !== found.routeStatement.start) continue
      const decl =
        stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt
      if (decl?.type !== 'VariableDeclaration') break
      for (const declarator of decl.declarations) {
        if (
          declarator.id.type === 'Identifier' &&
          declarator.init &&
          declarator.init.start! <= found.options.start! &&
          declarator.init.end! >= found.options.end!
        ) {
          found.routeName = declarator.id.name
          found.routeExported =
            stmt.type === 'ExportNamedDeclaration' ||
            exportedNames.has(declarator.id.name)
        }
      }
      break
    }
  }
  return found
}

/**
 * Does code that ends up in a virtual module reference the route binding?
 * That is: split option values themselves (inline components calling
 * `Route.useSearch()`), plus everything outside the route statement
 * (component functions declared below it). Non-split options such as
 * `beforeLoad` stay in the reference module, so references there do not
 * count.
 */
function virtualReferencesRoute(
  ast: File,
  routeCall: RouteCall,
  splitProps: Array<ObjectProperty>,
): boolean {
  const name = routeCall.routeName
  if (!name || !routeCall.routeExported || !routeCall.routeStatement) {
    return false
  }
  const inRange = (
    node: { start?: number; end?: number },
    range: { start: number; end: number },
  ) => node.start! >= range.start && node.end! <= range.end
  const splitRanges = splitProps.map((prop) => ({
    start: prop.value.start!,
    end: prop.value.end!,
  }))

  let referenced = false
  const visit = (node: unknown, parent?: Record<string, unknown>) => {
    if (referenced || !node || typeof node !== 'object') return
    const n = node as {
      type?: string
      name?: string
      start?: number
      end?: number
      computed?: boolean
    }
    if (n.type === 'Identifier' && n.name === name && n.start !== undefined) {
      const retained =
        !inRange(n, routeCall.routeStatement!) ||
        splitRanges.some((range) => inRange(n, range))
      // Skip non-reference positions: `obj.Route`, `{ Route: 1 }` keys,
      // import/export specifiers and declaration ids.
      const parentType = parent?.type as string | undefined
      const isMemberProperty =
        parentType === 'MemberExpression' &&
        parent!.property === node &&
        !parent!.computed
      const isPropertyKey =
        (parentType === 'ObjectProperty' || parentType === 'ObjectMethod') &&
        parent!.key === node &&
        !parent!.computed
      const isSpecifier =
        parentType === 'ImportSpecifier' ||
        parentType === 'ExportSpecifier' ||
        parentType === 'ImportDefaultSpecifier' ||
        parentType === 'ImportNamespaceSpecifier'
      const isDeclarationId =
        (parentType === 'VariableDeclarator' && parent!.id === node) ||
        ((parentType === 'FunctionDeclaration' ||
          parentType === 'FunctionExpression' ||
          parentType === 'ClassDeclaration') &&
          parent!.id === node)
      if (
        retained &&
        !isMemberProperty &&
        !isPropertyKey &&
        !isSpecifier &&
        !isDeclarationId
      ) {
        referenced = true
        return
      }
    }
    for (const value of Object.values(node as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          visit(item, node as Record<string, unknown>)
        }
      } else if (value && typeof value === 'object' && 'type' in value) {
        visit(value, node as Record<string, unknown>)
      }
    }
  }
  visit(ast.program)
  return referenced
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

export function sharedSpecifier(filename: string): string {
  return `${SHARED_SPECIFIER_PREFIX}${filename}`
}

export function parseSharedSpecifier(specifier: string): {
  filename: string
} {
  return { filename: specifier.slice(SHARED_SPECIFIER_PREFIX.length) }
}

export function isSharedSpecifier(specifier: string): boolean {
  return specifier.startsWith(SHARED_SPECIFIER_PREFIX)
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
  /**
   * Internal: split nodes to leave in the reference module. Used when
   * an exported split identifier cannot be extracted into the shared
   * module (e.g. it depends on `Route`): like the official plugin, we
   * then do not split that node at all instead of duplicating its
   * declaration across chunks.
   */
  excludeSplitNodes?: ReadonlySet<SplitRouteIdentNode>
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

  // Module-level local bindings that are candidates for extraction
  // into the shared module (imports and type-only declarations are
  // not; the bundler deduplicates imports). Unlike the official
  // plugin, which deletes the literal name `Route`, we exclude the
  // actual route binding, whatever it is called.
  const programBody = ast.program.body as unknown as Array<AstNode>
  const allBindings = collectTopLevelBindings(programBody)
  const routeName = routeCall.routeName
  const candidates = new Map<string, TopLevelBinding>()
  for (const [name, binding] of allBindings) {
    if (name === routeName) continue
    // The binding holding the options object (or the route call itself)
    // can never move: the split surgery edits it in place.
    if (
      binding.statement.start! <= routeCall.options.start! &&
      binding.statement.end! >= routeCall.options.end!
    ) {
      continue
    }
    candidates.set(name, binding)
  }
  // Track non-candidate local names too (route binding, options
  // holder, namespaces, `import x = …`) so dangling-reference checks
  // below can see them; group attribution filters to candidates.
  const trackedNames = new Set([
    ...allBindings.keys(),
    ...(routeName ? [routeName] : []),
  ])

  // Object-form loader (`loader: { handler, staleReloadMode }`): the
  // official plugin's virtual compiler throws on it, and exporting the
  // whole object through `lazyFn` would call the object as a function.
  // Split by handler instead when the object is a simple literal;
  // otherwise leave `loader` in the reference module.
  interface ObjectLoader {
    handlerProp: AstNode
    /** Range replaced by `lazyFn(...)` in the reference module. */
    referenceRange: { start: number; end: number }
    referencePrefix: string
    /** Source exported as `loader` from the virtual module. */
    exportNode: AstNode
    /** For method handlers, the key range to turn into `function …`. */
    methodKeyRange?: { start: number; end: number }
  }
  const analyzeObjectLoader = (prop: ObjectProperty): ObjectLoader | null => {
    const value = prop.value
    if (value.type !== 'ObjectExpression') return null
    let handler: ObjectLoader | null = null
    for (const member of value.properties) {
      if (member.type === 'SpreadElement') return null
      const key =
        !member.computed && member.key.type === 'Identifier'
          ? member.key.name
          : !member.computed && member.key.type === 'StringLiteral'
            ? member.key.value
            : undefined
      if (!key) return null
      if (key !== 'handler') continue
      if (handler) return null
      if (member.type === 'ObjectProperty') {
        if (
          (member.value.type === 'Identifier' &&
            member.value.name === 'undefined') ||
          member.value.type === 'BooleanLiteral' ||
          member.value.type === 'NullLiteral'
        ) {
          return null
        }
        handler = {
          handlerProp: member as unknown as AstNode,
          referenceRange: {
            start: member.value.start!,
            end: member.value.end!,
          },
          referencePrefix: '',
          exportNode: member.value as unknown as AstNode,
        }
      } else if (
        member.type === 'ObjectMethod' &&
        member.kind === 'method' &&
        !member.generator
      ) {
        handler = {
          handlerProp: member as unknown as AstNode,
          referenceRange: { start: member.start!, end: member.end! },
          referencePrefix: 'handler: ',
          exportNode: member as unknown as AstNode,
          methodKeyRange: { start: member.key.start!, end: member.key.end! },
        }
      } else {
        return null
      }
    }
    return handler
  }
  const loaderProp = propsByKey.get('loader')
  const objectLoader =
    loaderProp?.value.type === 'ObjectExpression'
      ? analyzeObjectLoader(loaderProp)
      : null
  // `loader: loaderObject` where the identifier is a local object-form
  // loader: splitting it would export the object through `lazyFn`.
  const loaderIsLocalObject =
    loaderProp?.value.type === 'Identifier' &&
    (() => {
      const binding = candidates.get(loaderProp.value.name)
      const init = binding?.declarator?.init as AstNode | undefined
      return init?.type === 'ObjectExpression'
    })()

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
        !opts.excludeSplitNodes?.has(node) &&
        !(
          node === 'loader' &&
          ((prop.value.type === 'ObjectExpression' && !objectLoader) ||
            loaderIsLocalObject)
        ) &&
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
  const loaderSplit = splitNodes.includes('loader') && objectLoader !== null

  // --- shared bindings ----------------------------------------------------
  // Attribute every module-level local binding to the option groups that
  // reference it (transitively through other local bindings). Bindings in
  // 2+ groups are extracted into the shared virtual module. Code that
  // stays in the reference module outside the route options (top-level
  // side effects, `export default …`, control flow) counts as group
  // `-1` too, so a binding it shares with a split group is extracted
  // instead of duplicated — the official plugin only looks at route
  // options and double-initialises such bindings.

  // Top-level local names that are neither candidates nor imports
  // (namespaces, `import x = …`): a shared binding referencing one
  // would dangle in the shared module, so such bindings are not
  // extracted (the official plugin emits the dangling reference).
  const otherLocalNames = new Set<string>()
  for (const stmt of programBody) {
    const decl =
      stmt.type === 'ExportNamedDeclaration' ||
      stmt.type === 'ExportDefaultDeclaration'
        ? (stmt.declaration as AstNode | undefined)
        : stmt
    if (
      decl &&
      (decl.type === 'TSModuleDeclaration' ||
        decl.type === 'TSImportEqualsDeclaration') &&
      (decl.id as AstNode | undefined)?.type === 'Identifier'
    ) {
      otherLocalNames.add((decl.id as AstNode).name as string)
    }
  }

  for (const name of otherLocalNames) trackedNames.add(name)

  // Dependency graph + per-binding reference occurrences.
  const bindingRefs = new Map<string, Array<ReferenceOccurrence>>()
  const dependencies = new Map<string, Set<string>>()
  for (const [name, binding] of candidates) {
    const refs = collectBindingReferences(binding, trackedNames)
    bindingRefs.set(name, refs)
    dependencies.set(
      name,
      new Set(
        refs
          .map((ref) => ref.name)
          .filter((dep) => dep !== name && candidates.has(dep)),
      ),
    )
  }
  const expandTransitively = (names: Iterable<string>): Set<string> => {
    const expanded = new Set<string>()
    const queue = [...names]
    while (queue.length > 0) {
      const name = queue.pop()!
      if (expanded.has(name) || !candidates.has(name)) continue
      expanded.add(name)
      for (const dep of dependencies.get(name) ?? []) queue.push(dep)
    }
    return expanded
  }

  // Option property segments, attributed to a group index (-1 = stays in
  // the reference module). The official plugin only recognises
  // non-computed `ObjectProperty` options, so a binding used by a
  // method (`loader() { … }`), a spread or a computed key plus a split
  // option is double-initialised there; all of those stay in the
  // reference module, so we attribute them to group `-1`.
  interface PropSegment {
    group: number
    node: AstNode
    refs: Array<ReferenceOccurrence>
  }
  const propSegments: Array<PropSegment> = []
  const duplicatePropSet = new Set<unknown>(duplicateProps)
  for (const prop of routeCall.options.properties) {
    if (prop.type === 'SpreadElement') {
      const node = prop.argument as unknown as AstNode
      propSegments.push({
        group: -1,
        node,
        refs: collectReferences(node, trackedNames),
      })
      continue
    }
    if (prop.type !== 'ObjectProperty' && prop.type !== 'ObjectMethod') {
      continue
    }
    const key =
      prop.type === 'ObjectProperty'
        ? propertyKeyName(prop)
        : prop.computed
          ? undefined
          : prop.key.type === 'Identifier'
            ? prop.key.name
            : prop.key.type === 'StringLiteral'
              ? prop.key.value
              : undefined
    if (key === 'codeSplitGroupings' || (key && deleteNodes.has(key))) {
      continue
    }
    // An earlier duplicate of a split/deleted key is removed from
    // every module; do not let its (dead) references force sharing.
    if (
      duplicatePropSet.has(prop) &&
      key &&
      (splitNodes.includes(key as SplitRouteIdentNode) || deleteNodes.has(key))
    ) {
      continue
    }
    const groupIndex = key
      ? appliedGroups.findIndex(({ present }) =>
          present.includes(key as SplitRouteIdentNode),
        )
      : -1
    const isAppliedSplitProp =
      groupIndex !== -1 &&
      prop.type === 'ObjectProperty' &&
      propsByKey.get(key!) === prop
    if (isAppliedSplitProp && key === 'loader' && loaderSplit) {
      // Handler moves to the virtual module; the rest of the object
      // (`staleReloadMode`, …) stays in the reference module.
      const handlerNode = objectLoader!.exportNode
      propSegments.push({
        group: groupIndex,
        node: handlerNode,
        refs: collectReferences(handlerNode, trackedNames),
      })
      const objectValue = prop.value as unknown as AstNode
      for (const member of (objectValue.properties as Array<AstNode>) ?? []) {
        if (member === objectLoader!.handlerProp) continue
        propSegments.push({
          group: -1,
          node: member,
          refs: collectReferences(member, trackedNames),
        })
      }
      continue
    }
    // Unknown/computed keys: the whole property (key expression and
    // value) stays in the reference module.
    const node = (key && prop.type === 'ObjectProperty'
      ? prop.value
      : prop) as unknown as AstNode
    propSegments.push({
      group: isAppliedSplitProp ? groupIndex : -1,
      node,
      refs: collectReferences(node, trackedNames),
    })
  }

  // Other top-level statements (side effects, export-default
  // expressions, control flow, namespaces, …) are retained in the
  // reference module, so their references attribute bindings to
  // group `-1` (see above) and root reachability below.
  const candidateStatements = new Set(
    [...candidates.values()].map((binding) => binding.statement),
  )
  interface OtherSegment {
    statement: AstNode
    refs: Array<ReferenceOccurrence>
  }
  const otherSegments: Array<OtherSegment> = []
  interface ExportSpecifierInfo {
    statement: AstNode
    local: string
    exported: string
  }
  const exportSpecifiers: Array<ExportSpecifierInfo> = []
  const exportSpecifierLocals = new Set<string>()
  for (const stmt of programBody) {
    if (stmt.type === 'ImportDeclaration') continue
    if (stmt.type === 'ExportNamedDeclaration' && !stmt.declaration) {
      if (!stmt.source) {
        for (const specifier of (stmt.specifiers as Array<AstNode>) ?? []) {
          const local = specifier.local as AstNode | undefined
          const exported = specifier.exported as AstNode | undefined
          if (local?.type === 'Identifier' && specifier.exportKind !== 'type') {
            exportSpecifierLocals.add(local.name as string)
            exportSpecifiers.push({
              statement: stmt,
              local: local.name as string,
              exported:
                exported?.type === 'Identifier'
                  ? (exported.name as string)
                  : exported?.type === 'StringLiteral'
                    ? (exported.value as string)
                    : (local.name as string),
            })
          }
        }
      }
      continue
    }
    if (candidateStatements.has(stmt)) continue
    if (
      routeCall.routeStatement &&
      stmt.start === routeCall.routeStatement.start
    ) {
      continue
    }
    if (
      stmt.type === 'TSTypeAliasDeclaration' ||
      stmt.type === 'TSInterfaceDeclaration' ||
      stmt.type === 'ExportAllDeclaration' ||
      // Export-wrapped type declarations.
      ((stmt.type === 'ExportNamedDeclaration' ||
        stmt.type === 'ExportDefaultDeclaration') &&
        ((stmt.declaration as AstNode | undefined)?.type ===
          'TSTypeAliasDeclaration' ||
          (stmt.declaration as AstNode | undefined)?.type ===
            'TSInterfaceDeclaration'))
    ) {
      continue
    }
    otherSegments.push({
      statement: stmt,
      refs: collectReferences(stmt, trackedNames),
    })
  }

  const groupsByBinding = new Map<string, Set<number>>()
  const attributeRefs = (refs: Array<ReferenceOccurrence>, group: number) => {
    for (const name of expandTransitively(refs.map((ref) => ref.name))) {
      let groups = groupsByBinding.get(name)
      if (!groups) groupsByBinding.set(name, (groups = new Set()))
      groups.add(group)
    }
  }
  for (const segment of propSegments) attributeRefs(segment.refs, segment.group)
  for (const segment of otherSegments) attributeRefs(segment.refs, -1)
  // Exported declarations stay in the reference module, so they (and
  // their transitive dependencies) count as group `-1`: an exported
  // helper reading a singleton the split component also reads must
  // not double-initialise it.
  for (const [name, binding] of candidates) {
    if (!binding.exported) continue
    attributeRefs(
      [
        { name, start: 0, end: 0, write: false, shorthand: false },
        ...(bindingRefs.get(name) ?? []),
      ],
      -1,
    )
  }

  let shared = new Set(
    [...groupsByBinding.entries()]
      .filter(([, groups]) => groups.size >= 2)
      .map(([name]) => name),
  )
  // Destructured siblings attributed to different groups share one
  // initialization, so the whole declarator is shared even when no
  // single sibling is in 2+ groups. (Official order: this expansion,
  // then all-siblings expansion, then Route-dependency removal —
  // which there can split siblings apart again; we remove whole
  // declarators below.)
  for (const binding of candidates.values()) {
    if (binding.siblings.length < 2) continue
    const union = new Set<number>()
    for (const sibling of binding.siblings) {
      for (const group of groupsByBinding.get(sibling) ?? []) {
        union.add(group)
      }
    }
    if (union.size >= 2) {
      for (const sibling of binding.siblings) {
        if (candidates.has(sibling)) shared.add(sibling)
      }
    }
  }
  // Destructured siblings share one initialization: all or none.
  const expandSiblings = (set: Set<string>): Set<string> => {
    const expanded = new Set(set)
    for (const name of set) {
      for (const sibling of candidates.get(name)?.siblings ?? []) {
        if (candidates.has(sibling)) expanded.add(sibling)
      }
    }
    return expanded
  }
  shared = expandSiblings(shared)

  // An exported split identifier (`export const Page = …` +
  // `component: Page`) is retained in the reference module for its
  // export and copied into the virtual module. The official plugin
  // refuses to split it at all; extracting it into the shared module
  // keeps one declaration (the reference re-exports it) and still
  // splits. If extraction turns out impossible below (Route
  // dependency, dangling reference, …) we fall back to not splitting
  // that node, like the official plugin.
  const exportedSplitIdents = new Map<SplitRouteIdentNode, string>()
  for (const node of splitNodes) {
    const prop = propsByKey.get(node)!
    if (prop.value.type !== 'Identifier') continue
    const binding = candidates.get(prop.value.name)
    if (binding?.exported) exportedSplitIdents.set(node, prop.value.name)
  }
  for (const name of exportedSplitIdents.values()) shared.add(name)
  shared = expandSiblings(shared)

  // Bindings that transitively depend on the route binding stay put
  // (official behaviour): the shared module must not duplicate `Route`.
  const dependsOnRoute = new Set<string>()
  if (routeName) {
    let changed = true
    while (changed) {
      changed = false
      for (const [name, refs] of bindingRefs) {
        if (dependsOnRoute.has(name)) continue
        if (
          refs.some(
            (ref) => ref.name === routeName || dependsOnRoute.has(ref.name),
          )
        ) {
          dependsOnRoute.add(name)
          changed = true
        }
      }
    }
  }
  for (const name of [...shared]) {
    if (dependsOnRoute.has(name)) {
      for (const sibling of candidates.get(name)?.siblings ?? [name]) {
        shared.delete(sibling)
      }
    }
  }

  // A top-level expression statement is stripped from virtual modules
  // when it references no non-shared local binding: it already ran in
  // the reference module, and re-running it on chunk load would
  // duplicate the side effect. (The official plugin strips only
  // statements referencing no local binding at all, so shared/imported
  // side effects still run twice there.)
  const isStrippedFromVirtual = (
    segment: OtherSegment,
    sharedSet: Set<string>,
  ): boolean => {
    const stmt = segment.statement
    if (stmt.type !== 'ExpressionStatement') return false
    const expression = stmt.expression as AstNode | undefined
    if (expression?.type === 'StringLiteral') return false // directive
    return !segment.refs.some(
      (ref) => candidates.has(ref.name) && !sharedSet.has(ref.name),
    )
  }

  // Reference occurrences retained in each module, given a shared set.
  // `group` is -1 for the reference module, else the split group index.
  // Only declarations reachable from that module's roots (its route
  // options, retained top-level statements, exported bindings) count:
  // the official plugin imports every shared name and lets DCE narrow
  // it, so a shared binding referenced only by a dead declaration in
  // the reference module must not pull the shared chunk into the main
  // bundle here either.
  const retainedRefs = (
    group: number,
    sharedSet: Set<string>,
    opts: { excludePropRefs?: boolean } = {},
  ): Array<ReferenceOccurrence> => {
    const refs: Array<ReferenceOccurrence> = []
    const queue: Array<ReferenceOccurrence> = []
    for (const segment of propSegments) {
      if (segment.group !== group) continue
      queue.push(...segment.refs)
      if (!opts.excludePropRefs) refs.push(...segment.refs)
    }
    for (const segment of otherSegments) {
      if (group >= 0 && isStrippedFromVirtual(segment, sharedSet)) continue
      queue.push(...segment.refs)
      refs.push(...segment.refs)
    }
    const visitedDeclarators = new Set<AstNode>()
    const visitBinding = (name: string) => {
      const binding = candidates.get(name)
      if (!binding || sharedSet.has(name)) return
      const key = binding.declarator ?? binding.declaration
      if (visitedDeclarators.has(key)) return
      visitedDeclarators.add(key)
      const bindingOccurrences = bindingRefs.get(name) ?? []
      queue.push(...bindingOccurrences)
      refs.push(...bindingOccurrences)
    }
    // Exported declarations are retained (and exported) in every
    // module copy, so they root reachability even when nothing in
    // the route options references them.
    for (const [name, binding] of candidates) {
      if (binding.exported) visitBinding(name)
    }
    for (const local of exportSpecifierLocals) visitBinding(local)
    while (queue.length > 0) {
      visitBinding(queue.pop()!.name)
    }
    return refs
  }

  // A shared binding reassigned by code that stays outside the shared
  // module cannot be imported directly (imports are read-only; the
  // official plugin emits an assignment to an import). Such bindings
  // live behind a holder object whose accessors read/write the real
  // binding in the shared module, so even an exported binding can be
  // re-exported live from there. Only `const` writes (already an
  // error in the original code) keep a binding unextracted.
  let holderNames = new Set<string>()
  for (let attempt = 0; attempt < 4; attempt++) {
    const sharedSizeBefore = shared.size
    const writtenOutside = new Set<string>()
    for (let group = -1; group < appliedGroups.length; group++) {
      for (const ref of retainedRefs(group, shared)) {
        if (ref.write && shared.has(ref.name)) writtenOutside.add(ref.name)
      }
    }
    const unshare = new Set<string>()
    holderNames = new Set()
    for (const name of writtenOutside) {
      const binding = candidates.get(name)!
      const isConst =
        binding.kind === 'variable' && binding.declaration.kind === 'const'
      if (isConst) {
        for (const sibling of binding.siblings) unshare.add(sibling)
      } else {
        holderNames.add(name)
      }
    }
    // A shared binding whose dependency is not shared would dangle in
    // the shared module; unshare dependents until the set is closed.
    let changed = true
    for (const name of unshare) shared.delete(name)
    while (changed) {
      changed = false
      for (const name of [...shared]) {
        const deps = dependencies.get(name) ?? new Set()
        const dangling =
          [...deps].some(
            (dep) =>
              !shared.has(dep) && !candidates.get(name)?.siblings.includes(dep),
          ) ||
          // References a local binding that can never move (the options
          // object, a namespace, an `import x = …`): the shared module
          // would not have it.
          (bindingRefs.get(name) ?? []).some(
            (ref) =>
              (allBindings.has(ref.name) && !candidates.has(ref.name)) ||
              otherLocalNames.has(ref.name),
          )
        if (dangling) {
          for (const sibling of candidates.get(name)?.siblings ?? [name]) {
            if (shared.delete(sibling)) changed = true
          }
        }
      }
    }
    holderNames = new Set([...holderNames].filter((name) => shared.has(name)))
    if (shared.size === sharedSizeBefore) break
  }

  // Exported split identifiers that could not be extracted: do not
  // split those nodes (official behaviour) rather than duplicating
  // the declaration. Re-run with them excluded.
  const unsplittableExported = [...exportedSplitIdents.entries()]
    .filter(([, name]) => !shared.has(name))
    .map(([node]) => node)
  if (unsplittableExported.length > 0) {
    return splitRouteFile({
      ...opts,
      excludeSplitNodes: new Set([
        ...(opts.excludeSplitNodes ?? []),
        ...unsplittableExported,
      ]),
    })
  }

  const sharedBindings = [...candidates.keys()].filter((name) =>
    shared.has(name),
  )
  const holderName = ((): string => {
    let name = '$$sharedState'
    while (allBindings.has(name) || trackedNames.has(name)) name += '$'
    return name
  })()

  const holderRewrite = (ref: ReferenceOccurrence): Edit => ({
    start: ref.start,
    end: ref.end,
    text: ref.shorthand
      ? `${ref.name}: ${holderName}.${ref.name}`
      : `${holderName}.${ref.name}`,
  })
  const holderEditsFor = (refs: Array<ReferenceOccurrence>): Array<Edit> =>
    refs.filter((ref) => holderNames.has(ref.name)).map(holderRewrite)

  // Edits removing shared declarations from a module that retains the
  // rest of the file (reference and virtual modules alike).
  const sharedRemovalEdits = (): Array<Edit> => {
    const edits: Array<Edit> = []
    const handledStatements = new Set<AstNode>()
    for (const name of sharedBindings) {
      const binding = candidates.get(name)!
      if (handledStatements.has(binding.statement)) continue
      handledStatements.add(binding.statement)
      if (binding.kind !== 'variable') {
        edits.push({
          start: binding.statement.start!,
          end: binding.statement.end!,
          text: '',
        })
        continue
      }
      const declarators = binding.declaration.declarations as Array<AstNode>
      const isSharedDeclarator = (declarator: AstNode): boolean => {
        const siblings =
          [...candidates.values()].find(
            (candidate) => candidate.declarator === declarator,
          )?.siblings ?? []
        return siblings.length > 0 && siblings.every((s) => shared.has(s))
      }
      if (declarators.every(isSharedDeclarator)) {
        edits.push({
          start: binding.statement.start!,
          end: binding.statement.end!,
          text: '',
        })
        continue
      }
      declarators.forEach((declarator, index) => {
        if (!isSharedDeclarator(declarator)) return
        if (index < declarators.length - 1) {
          edits.push({
            start: declarator.start!,
            end: declarators[index + 1]!.start!,
            text: '',
          })
        } else {
          edits.push({
            start: declarators[index - 1]!.end!,
            end: declarator.end!,
            text: '',
          })
        }
      })
    }
    return edits
  }

  // Import line a module needs from the shared module, given the
  // references it retains. `reexport` adds live re-exports of
  // user-exported shared bindings (reference module only).
  const sharedImportLine = (
    group: number,
    opts: { reexport?: boolean } = {},
  ): string => {
    if (sharedBindings.length === 0) return ''
    const refs = retainedRefs(group, shared)
    const needed = new Set(
      refs
        .map((ref) => ref.name)
        .filter((name) => shared.has(name) && !holderNames.has(name)),
    )
    for (const local of exportSpecifierLocals) {
      if (shared.has(local) && !holderNames.has(local)) needed.add(local)
    }
    const needsHolder = refs.some((ref) => holderNames.has(ref.name))
    const importNames = sharedBindings.filter((name) => needed.has(name))
    if (needsHolder) importNames.push(holderName)
    const specifier = JSON.stringify(sharedSpecifier(filename))
    let line =
      importNames.length > 0
        ? `import { ${importNames.join(', ')} } from ${specifier}\n`
        : ''
    if (opts.reexport) {
      // Inline named declarations (`export const store = …`): the
      // declaration moved, so re-export live from the shared module.
      // Holder bindings are exported from the shared module too (the
      // holder accessors keep them in sync), so this stays live even
      // for reassigned exports. Specifier-form exports
      // (`export { store as s }`) stay in place, satisfied by the
      // import above — or rewritten below when holder-backed.
      const reexported = sharedBindings.filter(
        (name) => candidates.get(name)!.namedDeclarationExported,
      )
      const alreadyImported = reexported.filter((name) => needed.has(name))
      const notImported = reexported.filter((name) => !needed.has(name))
      if (alreadyImported.length > 0) {
        line += `export { ${alreadyImported.join(', ')} }\n`
      }
      if (notImported.length > 0) {
        line += `export { ${notImported.join(', ')} } from ${specifier}\n`
      }
      // `export default function/class Name …`: preserve the default
      // export (the official plugin drops/crashes on this form).
      for (const name of sharedBindings) {
        if (candidates.get(name)!.defaultDeclarationExported) {
          line += `export { ${name} as default } from ${specifier}\n`
        }
      }
    }
    return line
  }

  // `export { x as y }` where `x` is holder-backed: the specifier
  // cannot reference the holder, so the reference module re-exports
  // live from the shared module and virtual modules drop the extra
  // export. Non-holder specifiers stay as they are.
  const exportSpecifierEdits = (isReference: boolean): Array<Edit> => {
    const edits: Array<Edit> = []
    const byStatement = new Map<AstNode, Array<ExportSpecifierInfo>>()
    for (const info of exportSpecifiers) {
      const list = byStatement.get(info.statement) ?? []
      list.push(info)
      byStatement.set(info.statement, list)
    }
    for (const [statement, infos] of byStatement) {
      if (!infos.some((info) => holderNames.has(info.local))) continue
      const kept = infos.filter((info) => !holderNames.has(info.local))
      const holder = infos.filter((info) => holderNames.has(info.local))
      const parts: Array<string> = []
      if (kept.length > 0) {
        parts.push(
          `export { ${kept
            .map((info) =>
              info.local === info.exported
                ? info.local
                : `${info.local} as ${info.exported}`,
            )
            .join(', ')} }`,
        )
      }
      if (isReference && holder.length > 0) {
        parts.push(
          `export { ${holder
            .map((info) =>
              info.local === info.exported
                ? info.local
                : `${info.local} as ${info.exported}`,
            )
            .join(', ')} } from ${JSON.stringify(sharedSpecifier(filename))}`,
        )
      }
      edits.push({
        start: statement.start!,
        end: statement.end!,
        text: parts.join('\n'),
      })
    }
    return edits
  }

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
      if (node === 'loader' && loaderSplit) {
        referenceEdits.push({
          start: objectLoader!.referenceRange.start,
          end: objectLoader!.referenceRange.end,
          text: `${objectLoader!.referencePrefix}${meta.strategy}(${meta.importerIdent}, ${JSON.stringify(node)})`,
        })
      } else {
        referenceEdits.push({
          start: prop.value.start!,
          end: prop.value.end!,
          text: `${meta.strategy}(${meta.importerIdent}, ${JSON.stringify(node)})`,
        })
      }
      void group
    }
  }
  // Remove a route option property together with one adjacent comma,
  // so no `{ , … }` remains.
  const removePropEdit = (prop: ObjectProperty): Edit => {
    const trailing = /^\s*,/.exec(code.slice(prop.end!))
    if (trailing) {
      return {
        start: prop.start!,
        end: prop.end! + trailing[0].length,
        text: '',
      }
    }
    let start = prop.start!
    while (start > 0 && /\s/.test(code[start - 1]!)) start--
    if (code[start - 1] === ',') start--
    return { start, end: prop.end!, text: '' }
  }
  for (const prop of duplicateProps) {
    const key = propertyKeyName(prop)!
    if (
      splitNodes.includes(key as SplitRouteIdentNode) ||
      deleteNodes.has(key)
    ) {
      referenceEdits.push(removePropEdit(prop))
    }
  }
  for (const key of deleteNodes) {
    const prop = propsByKey.get(key)
    if (prop) referenceEdits.push(removePropEdit(prop))
  }
  const groupingsProp = propsByKey.get('codeSplitGroupings')
  if (groupingsProp) {
    referenceEdits.push(removePropEdit(groupingsProp))
  }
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
  referenceEdits.push(...sharedRemovalEdits(), ...exportSpecifierEdits(true))
  // Holder rewrites in code the reference retains; drop any that fall
  // inside a range another edit already removes/replaces (duplicate or
  // deleted props).
  const removalRanges = referenceEdits.filter((edit) => edit.end > edit.start)
  referenceEdits.push(
    ...holderEditsFor(retainedRefs(-1, shared)).filter(
      (edit) =>
        !removalRanges.some(
          (range) => edit.start >= range.start && edit.end <= range.end,
        ),
    ),
  )
  const referenceInsert =
    (strategiesUsed.size > 0
      ? `import { ${[...strategiesUsed].join(', ')} } from ${JSON.stringify(pkg)}\n` +
        importerDecls.join('\n') +
        '\n'
      : '') + sharedImportLine(-1, { reexport: true })
  if (referenceInsert) {
    referenceEdits.push({
      start: insertAt,
      end: insertAt,
      text: referenceInsert,
    })
  }
  const reference = applyEdits(code, referenceEdits)

  // --- virtual modules ----------------------------------------------------
  const virtuals = new Map<string, string>()
  for (const [groupIndex, { present }] of appliedGroups.entries()) {
    const exports = present
      .map((node) => {
        const prop = propsByKey.get(node)!
        const exportNode =
          node === 'loader' && loaderSplit
            ? objectLoader!.exportNode
            : (prop.value as unknown as AstNode)
        const segment = propSegments.find(
          (candidate) =>
            candidate.group === groupIndex &&
            candidate.node.start === exportNode.start,
        )
        const edits = holderEditsFor(segment?.refs ?? []).map((edit) => ({
          start: edit.start - exportNode.start!,
          end: edit.end - exportNode.start!,
          text: edit.text,
        }))
        if (node === 'loader' && loaderSplit && objectLoader!.methodKeyRange) {
          // `async handler() {}` -> `async function handler() {}`
          edits.push({
            start: objectLoader!.methodKeyRange.start - exportNode.start!,
            end: objectLoader!.methodKeyRange.start - exportNode.start!,
            text: 'function ',
          })
        }
        const valueSource = applyEdits(
          code.slice(exportNode.start!, exportNode.end!),
          edits,
        )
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
    // Split code referencing the route binding (`Route.useSearch()` in
    // the component, ...) needs it back. Recreate it with
    // `getRouteApi(routeId)` (hooks + id) and a computed `fullPath`
    // (route id minus pathless `_layout` segments). When the route id
    // is not a literal we cannot do that, so fall back to importing the
    // real binding from the reference module — correct, though Bun may
    // merge that cycle into the main chunk.
    const referencesRoute = virtualReferencesRoute(
      ast,
      routeCall,
      present.map((node) => propsByKey.get(node)!),
    )
    const fullPath =
      '/' +
      routeCall.routeId
        .split('/')
        .filter((segment) => segment && !segment.startsWith('_'))
        .join('/')
    const routeImportText = !referencesRoute
      ? ''
      : routeCall.routeId
        ? `\nimport { getRouteApi as $$getRouteApi } from ${JSON.stringify(pkg)}\n` +
          `const ${routeCall.routeName} = Object.assign($$getRouteApi(${JSON.stringify(routeCall.routeId)}), { fullPath: ${JSON.stringify(fullPath)} })\n`
        : `\nimport { ${routeCall.routeName} } from ${JSON.stringify(filename)}\n`
    const virtualInsert = routeImportText + sharedImportLine(groupIndex)
    const virtualEdits: Array<Edit> = [
      ...specifierEdits,
      ...sharedRemovalEdits(),
      ...exportSpecifierEdits(false),
      // Top-level side effects that already ran in the reference
      // module do not run again when the chunk loads.
      ...otherSegments
        .filter((segment) => isStrippedFromVirtual(segment, shared))
        .map((segment) => ({
          start: segment.statement.start!,
          end: segment.statement.end!,
          text: '',
        })),
      // Holder rewrites outside the route statement (split prop values
      // are rewritten in the exports slice above).
      ...holderEditsFor(
        retainedRefs(groupIndex, shared, { excludePropRefs: true }),
      ),
    ]
    if (virtualInsert) {
      virtualEdits.push({
        start: insertAt,
        end: insertAt,
        text: virtualInsert,
      })
    }
    let virtual: string
    if (routeCall.routeStatement) {
      // Replace the whole `export const Route = createFileRoute(...)({...})`
      // statement with plain exports of the split nodes; every other
      // declaration/import stays and is tree-shaken as needed.
      virtual = applyEdits(code, [
        ...virtualEdits,
        {
          start: routeCall.routeStatement.start,
          end: routeCall.routeStatement.end,
          text: exports,
        },
      ])
    } else {
      virtual = `${applyEdits(code, virtualEdits)}\n${exports}\n`
    }
    virtuals.set(splitSpecifier(filename, present), virtual)
  }

  // --- shared module --------------------------------------------------------
  if (sharedBindings.length > 0) {
    const dir = path.dirname(filename)
    const parts: Array<string> = []
    if (insertAt > 0) parts.push(code.slice(0, insertAt))
    for (const stmt of programBody) {
      if (stmt.type !== 'ImportDeclaration') continue
      const source = stmt.source as AstNode
      const sourceValue = source.value as string
      const rewritten =
        sourceValue.startsWith('./') || sourceValue.startsWith('../')
          ? applyEdits(code.slice(stmt.start!, stmt.end!), [
              {
                start: source.start! - stmt.start!,
                end: source.end! - stmt.start!,
                text: JSON.stringify(path.resolve(dir, sourceValue)),
              },
            ])
          : code.slice(stmt.start!, stmt.end!)
      parts.push(rewritten)
    }
    // Type-only declarations are copied so annotations on shared
    // declarations do not dangle in the shared module (the official
    // plugin drops them). They are erased at transpile time.
    for (const stmt of programBody) {
      const decl =
        stmt.type === 'ExportNamedDeclaration' ||
        stmt.type === 'ExportDefaultDeclaration'
          ? (stmt.declaration as AstNode | undefined)
          : stmt
      if (
        decl?.type === 'TSTypeAliasDeclaration' ||
        decl?.type === 'TSInterfaceDeclaration'
      ) {
        parts.push(code.slice(stmt.start!, stmt.end!))
      }
    }
    if (holderNames.size > 0) {
      // Accessors over the real bindings, so writes through the
      // holder stay visible to live re-exports of the binding itself.
      const accessors = sharedBindings
        .filter((name) => holderNames.has(name))
        .map(
          (name) =>
            `get ${name}() { return ${name} }, set ${name}(value) { ${name} = value }`,
        )
        .join(', ')
      parts.push(`export const ${holderName} = { ${accessors} }`)
    }
    const emittedDeclarators = new Set<AstNode>()
    for (const name of sharedBindings) {
      const binding = candidates.get(name)!
      const segmentKey = binding.declarator ?? binding.declaration
      if (emittedDeclarators.has(segmentKey)) continue
      emittedDeclarators.add(segmentKey)
      // Holder rewrites inside the declaration itself, except pattern
      // defaults referencing a destructured sibling (the local binding
      // is still the correct read at that point).
      const segmentRefs = (bindingRefs.get(name) ?? []).filter(
        (ref) =>
          !(
            binding.declarator &&
            ref.start >= (binding.declarator.id as AstNode).start! &&
            ref.end <= (binding.declarator.id as AstNode).end!
          ),
      )
      const sliceWithHolder = (node: AstNode): string =>
        applyEdits(
          code.slice(node.start!, node.end!),
          holderEditsFor(segmentRefs)
            .filter(
              (edit) => edit.start >= node.start! && edit.end <= node.end!,
            )
            .map((edit) => ({
              start: edit.start - node.start!,
              end: edit.end - node.start!,
              text: edit.text,
            })),
        )
      if (binding.kind === 'variable') {
        const declarator = binding.declarator!
        const kind = binding.declaration.kind as string
        const holderSiblings = binding.siblings.filter((sibling) =>
          holderNames.has(sibling),
        )
        if (holderSiblings.length === 0) {
          parts.push(`export ${kind} ${sliceWithHolder(declarator)}`)
        } else {
          parts.push(`${kind} ${sliceWithHolder(declarator)}`)
          // Export holder siblings too: the reference module may
          // re-export them live (accessors keep them in sync).
          parts.push(`export { ${binding.siblings.join(', ')} }`)
        }
      } else if (holderNames.has(name)) {
        parts.push(sliceWithHolder(binding.declaration))
        parts.push(`export { ${name} }`)
      } else {
        parts.push(`export ${sliceWithHolder(binding.declaration)}`)
      }
    }
    virtuals.set(sharedSpecifier(filename), parts.join('\n') + '\n')
  }

  return {
    reference,
    virtuals,
    splitNodes,
    sharedBindings,
    routeId: routeCall.routeId,
  }
}

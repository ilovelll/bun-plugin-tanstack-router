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
 *   import (imports are read-only), so it lives on an exported holder
 *   object (`$$sharedState`) and references are rewritten to it.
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

  // --- shared bindings ----------------------------------------------------
  // Attribute every module-level local binding to the option groups that
  // reference it (transitively through other local bindings). Bindings in
  // 2+ groups are extracted into the shared virtual module.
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
  const trackedNames = new Set([
    ...candidates.keys(),
    ...(routeName ? [routeName] : []),
  ])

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
  // the reference module).
  interface PropSegment {
    group: number
    node: AstNode
    refs: Array<ReferenceOccurrence>
  }
  const propSegments: Array<PropSegment> = []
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
    if (!key || key === 'codeSplitGroupings' || deleteNodes.has(key)) {
      continue
    }
    const groupIndex = appliedGroups.findIndex(({ present }) =>
      present.includes(key as SplitRouteIdentNode),
    )
    const isAppliedSplitProp =
      groupIndex !== -1 &&
      prop.type === 'ObjectProperty' &&
      propsByKey.get(key) === prop
    const node = (prop.type === 'ObjectProperty'
      ? prop.value
      : prop) as unknown as AstNode
    propSegments.push({
      group: isAppliedSplitProp ? groupIndex : -1,
      node,
      refs: collectReferences(node, trackedNames),
    })
  }

  const groupsByBinding = new Map<string, Set<number>>()
  for (const segment of propSegments) {
    const direct = segment.refs.map((ref) => ref.name)
    for (const name of expandTransitively(direct)) {
      let groups = groupsByBinding.get(name)
      if (!groups) groupsByBinding.set(name, (groups = new Set()))
      groups.add(segment.group)
    }
  }

  let shared = new Set(
    [...groupsByBinding.entries()]
      .filter(([, groups]) => groups.size >= 2)
      .map(([name]) => name),
  )
  // Destructured siblings attributed to different groups share one
  // initialization, so the whole declarator is shared even when no
  // single sibling is in 2+ groups.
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

  // Other top-level statements (side effects, export-default expressions,
  // ...) are retained in every module; their references decide what each
  // module must import, but do not attribute bindings to groups.
  const candidateStatements = new Set(
    [...candidates.values()].map((binding) => binding.statement),
  )
  const otherSegments: Array<Array<ReferenceOccurrence>> = []
  const exportSpecifierLocals = new Set<string>()
  for (const stmt of programBody) {
    if (stmt.type === 'ImportDeclaration') continue
    if (stmt.type === 'ExportNamedDeclaration' && !stmt.declaration) {
      for (const specifier of (stmt.specifiers as Array<AstNode>) ?? []) {
        const local = specifier.local as AstNode | undefined
        if (local?.type === 'Identifier') {
          exportSpecifierLocals.add(local.name as string)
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
      stmt.type === 'ExportAllDeclaration'
    ) {
      continue
    }
    otherSegments.push(collectReferences(stmt, trackedNames))
  }

  // Reference occurrences retained in each module, given a shared set.
  // `group` is -1 for the reference module, else the split group index.
  const retainedRefs = (
    group: number,
    sharedSet: Set<string>,
    opts: { includeProps?: boolean } = {},
  ): Array<ReferenceOccurrence> => {
    const refs: Array<ReferenceOccurrence> = []
    if (opts.includeProps ?? true) {
      for (const segment of propSegments) {
        if (segment.group === group) refs.push(...segment.refs)
      }
    }
    const seenDeclarators = new Set<AstNode>()
    for (const [name, binding] of candidates) {
      if (sharedSet.has(name)) continue
      const segmentKey = binding.declarator ?? binding.declaration
      if (seenDeclarators.has(segmentKey)) continue
      seenDeclarators.add(segmentKey)
      refs.push(...(bindingRefs.get(name) ?? []))
    }
    for (const segment of otherSegments) refs.push(...segment)
    return refs
  }

  // A shared binding reassigned by code that stays outside the shared
  // module cannot be imported directly (imports are read-only). Such
  // bindings live on a holder object instead — unless they are exported
  // (a re-export could not stay live) or `const` (the write was already
  // an error), in which case they are not extracted at all.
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
      if (binding.exported || isConst || binding.kind === 'enum') {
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
          // object): the shared module would not have it.
          (bindingRefs.get(name) ?? []).some(
            (ref) =>
              allBindings.has(ref.name) &&
              !candidates.has(ref.name) &&
              ref.name !== routeName,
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
      const reexported = sharedBindings.filter((name) => {
        const binding = candidates.get(name)!
        return (
          binding.exported &&
          !holderNames.has(name) &&
          !exportSpecifierLocals.has(name)
        )
      })
      const alreadyImported = reexported.filter((name) => needed.has(name))
      const notImported = reexported.filter((name) => !needed.has(name))
      if (alreadyImported.length > 0) {
        line += `export { ${alreadyImported.join(', ')} }\n`
      }
      if (notImported.length > 0) {
        line += `export { ${notImported.join(', ')} } from ${specifier}\n`
      }
    }
    return line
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
  referenceEdits.push(...sharedRemovalEdits())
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
        const segment = propSegments.find(
          (candidate) =>
            candidate.group === groupIndex &&
            candidate.node.start === prop.value.start,
        )
        const valueSource = applyEdits(
          code.slice(prop.value.start!, prop.value.end!),
          holderEditsFor(segment?.refs ?? []).map((edit) => ({
            start: edit.start - prop.value.start!,
            end: edit.end - prop.value.start!,
            text: edit.text,
          })),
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
      // Holder rewrites outside the route statement (split prop values
      // are rewritten in the exports slice above).
      ...holderEditsFor(
        retainedRefs(groupIndex, shared, { includeProps: false }),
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
    if (holderNames.size > 0) {
      parts.push(`export const ${holderName} = {}`)
    }
    const emittedDeclarators = new Set<AstNode>()
    for (const name of sharedBindings) {
      const binding = candidates.get(name)!
      const segmentKey = binding.declarator ?? binding.declaration
      if (emittedDeclarators.has(segmentKey)) continue
      emittedDeclarators.add(segmentKey)
      // Holder rewrites inside the declaration itself, except pattern
      // defaults referencing a destructured sibling (the local binding
      // is still the correct read at that point; the holder is assigned
      // right after).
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
        const plainSiblings = binding.siblings.filter(
          (sibling) => !holderNames.has(sibling),
        )
        if (holderSiblings.length === 0) {
          parts.push(`export ${kind} ${sliceWithHolder(declarator)}`)
        } else {
          parts.push(`${kind} ${sliceWithHolder(declarator)}`)
          for (const sibling of holderSiblings) {
            parts.push(`${holderName}.${sibling} = ${sibling}`)
          }
          if (plainSiblings.length > 0) {
            parts.push(`export { ${plainSiblings.join(', ')} }`)
          }
        }
      } else if (holderNames.has(name)) {
        parts.push(
          `${holderName}.${name} = ${sliceWithHolder(binding.declaration)}`,
        )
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

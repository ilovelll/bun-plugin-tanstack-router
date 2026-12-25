/**
 * Shared-bindings analysis for automatic code splitting, modelled on the
 * official `@tanstack/router-plugin` (`computeSharedBindings`): a
 * module-level local binding referenced by route options in two or more
 * distinct groups (each split grouping is one group; all non-split
 * options form group `-1`) is extracted into a shared virtual module so
 * it is initialised exactly once, instead of once per chunk.
 *
 * The official plugin's helpers live in `@tanstack/router-utils`
 * (public, but they return name sets only — no occurrence positions,
 * write/shorthand flags, or export-form bookkeeping, which the holder
 * rewriting and reachability narrowing here need; their walker also
 * has no enum candidate and counts some type positions). Adopting
 * them, or `@babel/traverse`, would add a dependency and a second,
 * inconsistent analysis next to the one the edits require. To keep
 * this package at two dependencies (`@babel/parser` +
 * `@tanstack/router-generator`) the reference collector below is a
 * hand-written scope-aware walker over the parser AST. It only answers
 * one question — "which top-level names does this subtree reference, and
 * where" — so it tracks shadowing (parameters, block/function/class
 * declarations, catch bindings, `var` hoisting, labels, JSX host tags,
 * object keys, type positions) rather than building a full scope tree.
 */

export interface AstNode {
  type: string
  start?: number
  end?: number
  [key: string]: unknown
}

export interface ReferenceOccurrence {
  name: string
  start: number
  end: number
  /** The reference assigns to the binding (`x = …`, `x++`, `for (x of …)`). */
  write: boolean
  /**
   * Replacement needs `name: <expr>` form: shorthand object property or
   * shorthand destructuring target (`{ x }`).
   */
  shorthand: boolean
}

function asNode(value: unknown): AstNode | undefined {
  return value && typeof value === 'object' && 'type' in value
    ? (value as AstNode)
    : undefined
}

function asNodes(value: unknown): Array<AstNode> {
  return Array.isArray(value)
    ? value.flatMap((item) => {
        const node = asNode(item)
        return node ? [node] : []
      })
    : []
}

/** Names bound by a binding pattern (identifier / destructuring / rest). */
export function patternNames(pattern: AstNode | undefined): Array<string> {
  if (!pattern) return []
  switch (pattern.type) {
    case 'Identifier':
      return [pattern.name as string]
    case 'ObjectPattern':
      return asNodes(pattern.properties).flatMap((prop) =>
        prop.type === 'RestElement'
          ? patternNames(asNode(prop.argument))
          : patternNames(asNode(prop.value)),
      )
    case 'ArrayPattern':
      return asNodes(pattern.elements).flatMap((el) => patternNames(el))
    case 'RestElement':
      return patternNames(asNode(pattern.argument))
    case 'AssignmentPattern':
      return patternNames(asNode(pattern.left))
    case 'TSParameterProperty':
      return patternNames(asNode(pattern.parameter))
    default:
      return []
  }
}

type Scopes = Array<ReadonlySet<string>>

function isBound(scopes: Scopes, name: string): boolean {
  return scopes.some((scope) => scope.has(name))
}

/** Lexical names declared directly in a statement list (one block). */
function blockDeclaredNames(body: Array<AstNode>): Set<string> {
  const names = new Set<string>()
  for (const stmt of body) {
    const decl =
      stmt.type === 'ExportNamedDeclaration' ||
      stmt.type === 'ExportDefaultDeclaration'
        ? asNode(stmt.declaration)
        : stmt
    if (!decl) continue
    if (decl.type === 'VariableDeclaration' && decl.kind !== 'var') {
      for (const declarator of asNodes(decl.declarations)) {
        for (const name of patternNames(asNode(declarator.id))) {
          names.add(name)
        }
      }
    } else if (
      (decl.type === 'FunctionDeclaration' ||
        decl.type === 'ClassDeclaration' ||
        decl.type === 'TSEnumDeclaration' ||
        decl.type === 'TSModuleDeclaration' ||
        decl.type === 'TSImportEqualsDeclaration') &&
      asNode(decl.id)?.type === 'Identifier'
    ) {
      names.add(asNode(decl.id)!.name as string)
    }
  }
  return names
}

/** `var` names hoisted to the enclosing function (not crossing functions). */
function hoistedVarNames(node: AstNode, into: Set<string>): void {
  for (const [key, value] of Object.entries(node)) {
    if (
      key === 'typeAnnotation' ||
      key === 'typeParameters' ||
      key === 'returnType'
    ) {
      continue
    }
    const children = Array.isArray(value) ? value : [value]
    for (const child of children) {
      const childNode = asNode(child)
      if (!childNode) continue
      if (
        childNode.type === 'FunctionDeclaration' ||
        childNode.type === 'FunctionExpression' ||
        childNode.type === 'ArrowFunctionExpression' ||
        childNode.type === 'ClassDeclaration' ||
        childNode.type === 'ClassExpression' ||
        childNode.type === 'StaticBlock'
      ) {
        continue
      }
      if (
        childNode.type === 'VariableDeclaration' &&
        childNode.kind === 'var'
      ) {
        for (const declarator of asNodes(childNode.declarations)) {
          for (const name of patternNames(asNode(declarator.id))) {
            into.add(name)
          }
        }
      }
      hoistedVarNames(childNode, into)
    }
  }
}

const TYPE_ONLY_KEYS = new Set([
  'typeAnnotation',
  'typeParameters',
  'returnType',
  'superTypeParameters',
  'implements',
  'leadingComments',
  'trailingComments',
  'innerComments',
  'loc',
  'start',
  'end',
  '__clone',
])

class ReferenceCollector {
  readonly occurrences: Array<ReferenceOccurrence> = []

  constructor(private readonly topLevelNames: ReadonlySet<string>) {}

  private record(
    node: AstNode,
    scopes: Scopes,
    opts: { write?: boolean; shorthand?: boolean } = {},
  ): void {
    const name = node.name as string
    if (!this.topLevelNames.has(name) || isBound(scopes, name)) return
    if (node.start === undefined || node.end === undefined) return
    this.occurrences.push({
      name,
      start: node.start,
      end: node.end,
      write: opts.write ?? false,
      shorthand: opts.shorthand ?? false,
    })
  }

  /** Expressions inside a binding pattern: defaults and computed keys. */
  private walkPatternExpressions(pattern: AstNode, scopes: Scopes): void {
    switch (pattern.type) {
      case 'ObjectPattern':
        for (const prop of asNodes(pattern.properties)) {
          if (prop.type === 'RestElement') {
            this.walkPatternExpressions(asNode(prop.argument)!, scopes)
          } else {
            if (prop.computed) this.walk(asNode(prop.key), scopes)
            this.walkPatternExpressions(asNode(prop.value)!, scopes)
          }
        }
        return
      case 'ArrayPattern':
        for (const el of asNodes(pattern.elements)) {
          this.walkPatternExpressions(el, scopes)
        }
        return
      case 'RestElement':
        this.walkPatternExpressions(asNode(pattern.argument)!, scopes)
        return
      case 'AssignmentPattern':
        this.walkPatternExpressions(asNode(pattern.left)!, scopes)
        this.walk(asNode(pattern.right), scopes)
        return
      case 'TSParameterProperty':
        this.walkPatternExpressions(asNode(pattern.parameter)!, scopes)
        return
      default:
        return
    }
  }

  /** Assignment target pattern: identifiers are writes. */
  private walkAssignmentTarget(node: AstNode, scopes: Scopes): void {
    switch (node.type) {
      case 'Identifier':
        this.record(node, scopes, { write: true })
        return
      case 'MemberExpression':
      case 'OptionalMemberExpression':
        this.walk(node, scopes)
        return
      case 'ObjectPattern':
        for (const prop of asNodes(node.properties)) {
          if (prop.type === 'RestElement') {
            this.walkAssignmentTarget(asNode(prop.argument)!, scopes)
          } else {
            if (prop.computed) this.walk(asNode(prop.key), scopes)
            const value = asNode(prop.value)!
            if (
              value.type === 'Identifier' &&
              prop.shorthand &&
              !prop.computed
            ) {
              this.record(value, scopes, { write: true, shorthand: true })
            } else {
              this.walkAssignmentTarget(value, scopes)
            }
          }
        }
        return
      case 'ArrayPattern':
        for (const el of asNodes(node.elements)) {
          this.walkAssignmentTarget(el, scopes)
        }
        return
      case 'RestElement':
        this.walkAssignmentTarget(asNode(node.argument)!, scopes)
        return
      case 'AssignmentPattern': {
        const left = asNode(node.left)!
        this.walkAssignmentTarget(left, scopes)
        this.walk(asNode(node.right), scopes)
        return
      }
      default:
        this.walk(node, scopes)
    }
  }

  private walkFunction(node: AstNode, scopes: Scopes): void {
    for (const decorator of asNodes(node.decorators)) {
      this.walk(asNode(decorator.expression), scopes)
    }
    const params = asNodes(node.params)
    const paramNames = new Set(params.flatMap((param) => patternNames(param)))
    // A named function expression binds its name inside itself.
    if (node.type === 'FunctionExpression' && asNode(node.id)) {
      paramNames.add(asNode(node.id)!.name as string)
    }
    const paramScopes = [...scopes, paramNames]
    // Parameter defaults see the parameters but not `var`s hoisted from
    // the body (`function f(seen = value) { var value }` reads the outer
    // `value` in the default).
    for (const param of params) {
      this.walkPatternExpressions(param, paramScopes)
    }
    const body = asNode(node.body)
    if (!body) return
    if (body.type === 'BlockStatement') {
      const vars = new Set<string>()
      hoistedVarNames(body, vars)
      const bodyScopes = [
        ...paramScopes,
        vars,
        blockDeclaredNames(asNodes(body.body)),
      ]
      for (const stmt of asNodes(body.body)) this.walk(stmt, bodyScopes)
    } else {
      this.walk(body, paramScopes)
    }
  }

  private walkClass(node: AstNode, scopes: Scopes): void {
    for (const decorator of asNodes(node.decorators)) {
      this.walk(asNode(decorator.expression), scopes)
    }
    this.walk(asNode(node.superClass), scopes)
    const className = asNode(node.id)?.name as string | undefined
    const classScopes = className ? [...scopes, new Set([className])] : scopes
    for (const member of asNodes(asNode(node.body)?.body)) {
      for (const decorator of asNodes(member.decorators)) {
        this.walk(asNode(decorator.expression), classScopes)
      }
      if (member.computed) this.walk(asNode(member.key), classScopes)
      if (member.type === 'StaticBlock') {
        const vars = new Set<string>()
        hoistedVarNames(member, vars)
        const blockScopes = [
          ...classScopes,
          vars,
          blockDeclaredNames(asNodes(member.body)),
        ]
        for (const stmt of asNodes(member.body)) this.walk(stmt, blockScopes)
      } else if (
        member.type === 'ClassMethod' ||
        member.type === 'ClassPrivateMethod' ||
        member.type === 'ObjectMethod'
      ) {
        this.walkFunction(member, classScopes)
      } else if (
        member.type === 'ClassProperty' ||
        member.type === 'ClassPrivateProperty' ||
        member.type === 'ClassAccessorProperty'
      ) {
        this.walk(asNode(member.value), classScopes)
      }
      // TSDeclareMethod / abstract members: type positions only.
    }
  }

  private walkBlock(body: Array<AstNode>, scopes: Scopes): void {
    const blockScopes = [...scopes, blockDeclaredNames(body)]
    for (const stmt of body) this.walk(stmt, blockScopes)
  }

  walk(node: AstNode | undefined, scopes: Scopes = []): void {
    if (!node) return
    switch (node.type) {
      case 'Identifier':
        this.record(node, scopes)
        return
      case 'PrivateName':
      case 'MetaProperty':
      case 'ImportDeclaration':
      case 'TSTypeAliasDeclaration':
      case 'TSInterfaceDeclaration':
      case 'TSDeclareFunction':
        return
      case 'TSModuleDeclaration': {
        // A namespace body can reference outer bindings; its own
        // declarations shadow them.
        const body = asNode(node.body)
        const statements =
          body?.type === 'TSModuleBlock'
            ? asNodes(body.body)
            : body
              ? [body]
              : []
        this.walkBlock(statements, scopes)
        return
      }
      case 'TSImportEqualsDeclaration':
        // `import x = ns.y` references `ns`; `import x = require('…')`
        // references nothing local.
        this.walk(asNode(node.moduleReference), scopes)
        return
      case 'TSQualifiedName': {
        let left = asNode(node.left)
        while (left?.type === 'TSQualifiedName') left = asNode(left.left)
        if (left) this.walk(left, scopes)
        return
      }
      case 'ExportNamedDeclaration':
      case 'ExportDefaultDeclaration':
        // Specifiers are handled by the caller (exported-name bookkeeping);
        // only an inline declaration can contain references.
        this.walk(asNode(node.declaration), scopes)
        return
      case 'ExportAllDeclaration':
        return
      case 'VariableDeclaration': {
        const names = new Set(
          asNodes(node.declarations).flatMap((declarator) =>
            patternNames(asNode(declarator.id)),
          ),
        )
        const declScopes = node.kind === 'var' ? scopes : [...scopes, names]
        for (const declarator of asNodes(node.declarations)) {
          this.walkPatternExpressions(asNode(declarator.id)!, declScopes)
          this.walk(asNode(declarator.init), declScopes)
        }
        return
      }
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression':
        this.walkFunction(node, scopes)
        return
      case 'ClassDeclaration':
      case 'ClassExpression':
        this.walkClass(node, scopes)
        return
      case 'TSEnumDeclaration': {
        const name = asNode(node.id)?.name as string | undefined
        const enumScopes = name ? [...scopes, new Set([name])] : scopes
        for (const member of asNodes(node.members)) {
          this.walk(asNode(member.initializer), enumScopes)
        }
        return
      }
      case 'BlockStatement':
        this.walkBlock(asNodes(node.body), scopes)
        return
      case 'StaticBlock':
        this.walkBlock(asNodes(node.body), scopes)
        return
      case 'ForStatement': {
        const init = asNode(node.init)
        const loopNames =
          init?.type === 'VariableDeclaration' && init.kind !== 'var'
            ? new Set(
                asNodes(init.declarations).flatMap((declarator) =>
                  patternNames(asNode(declarator.id)),
                ),
              )
            : new Set<string>()
        const loopScopes = [...scopes, loopNames]
        if (init?.type === 'VariableDeclaration') {
          this.walk(init, scopes)
        } else if (init) {
          this.walk(init, loopScopes)
        }
        this.walk(asNode(node.test), loopScopes)
        this.walk(asNode(node.update), loopScopes)
        this.walk(asNode(node.body), loopScopes)
        return
      }
      case 'ForInStatement':
      case 'ForOfStatement': {
        const left = asNode(node.left)!
        const loopNames =
          left.type === 'VariableDeclaration' && left.kind !== 'var'
            ? new Set(
                asNodes(left.declarations).flatMap((declarator) =>
                  patternNames(asNode(declarator.id)),
                ),
              )
            : new Set<string>()
        const loopScopes = [...scopes, loopNames]
        if (left.type === 'VariableDeclaration') {
          for (const declarator of asNodes(left.declarations)) {
            this.walkPatternExpressions(asNode(declarator.id)!, loopScopes)
          }
        } else {
          this.walkAssignmentTarget(left, scopes)
        }
        this.walk(asNode(node.right), loopScopes)
        this.walk(asNode(node.body), loopScopes)
        return
      }
      case 'SwitchStatement': {
        this.walk(asNode(node.discriminant), scopes)
        const cases = asNodes(node.cases)
        const caseNames = blockDeclaredNames(
          cases.flatMap((switchCase) => asNodes(switchCase.consequent)),
        )
        const switchScopes = [...scopes, caseNames]
        for (const switchCase of cases) {
          this.walk(asNode(switchCase.test), switchScopes)
          for (const stmt of asNodes(switchCase.consequent)) {
            this.walk(stmt, switchScopes)
          }
        }
        return
      }
      case 'TryStatement': {
        this.walk(asNode(node.block), scopes)
        const handler = asNode(node.handler)
        if (handler) {
          const param = asNode(handler.param)
          const catchNames = new Set(patternNames(param))
          const catchScopes = [...scopes, catchNames]
          if (param) this.walkPatternExpressions(param, catchScopes)
          this.walk(asNode(handler.body), catchScopes)
        }
        this.walk(asNode(node.finalizer), scopes)
        return
      }
      case 'LabeledStatement':
        this.walk(asNode(node.body), scopes)
        return
      case 'BreakStatement':
      case 'ContinueStatement':
        return
      case 'MemberExpression':
      case 'OptionalMemberExpression':
        this.walk(asNode(node.object), scopes)
        if (node.computed) this.walk(asNode(node.property), scopes)
        return
      case 'ObjectProperty': {
        if (node.computed) this.walk(asNode(node.key), scopes)
        const value = asNode(node.value)!
        if (value.type === 'Identifier' && node.shorthand && !node.computed) {
          this.record(value, scopes, { shorthand: true })
        } else {
          this.walk(value, scopes)
        }
        return
      }
      case 'ObjectMethod':
        for (const decorator of asNodes(node.decorators)) {
          this.walk(asNode(decorator.expression), scopes)
        }
        if (node.computed) this.walk(asNode(node.key), scopes)
        this.walkFunction(node, scopes)
        return
      case 'AssignmentExpression':
        this.walkAssignmentTarget(asNode(node.left)!, scopes)
        this.walk(asNode(node.right), scopes)
        return
      case 'UpdateExpression': {
        const argument = asNode(node.argument)!
        if (argument.type === 'Identifier') {
          this.record(argument, scopes, { write: true })
        } else {
          this.walk(argument, scopes)
        }
        return
      }
      case 'JSXElement': {
        const opening = asNode(node.openingElement)!
        this.walkJsxName(asNode(opening.name), scopes)
        for (const attr of asNodes(opening.attributes)) {
          if (attr.type === 'JSXSpreadAttribute') {
            this.walk(asNode(attr.argument), scopes)
          } else {
            this.walk(asNode(attr.value), scopes)
          }
        }
        for (const child of asNodes(node.children)) this.walk(child, scopes)
        return
      }
      case 'JSXFragment':
        for (const child of asNodes(node.children)) this.walk(child, scopes)
        return
      case 'JSXExpressionContainer':
      case 'JSXSpreadChild':
        this.walk(asNode(node.expression), scopes)
        return
      case 'JSXText':
      case 'JSXEmptyExpression':
        return
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'TSTypeAssertion':
        this.walk(asNode(node.expression), scopes)
        return
      case 'Decorator':
        this.walk(asNode(node.expression), scopes)
        return
      default: {
        for (const [key, value] of Object.entries(node)) {
          if (TYPE_ONLY_KEYS.has(key) || key === 'type') continue
          if (Array.isArray(value)) {
            for (const item of value) this.walk(asNode(item), scopes)
          } else {
            this.walk(asNode(value), scopes)
          }
        }
        return
      }
    }
  }

  private walkJsxName(name: AstNode | undefined, scopes: Scopes): void {
    if (!name) return
    if (name.type === 'JSXIdentifier') {
      const tag = name.name as string
      // Lowercase tags are host elements, not references.
      if (/^[A-Z_$]/.test(tag)) {
        this.record(
          { type: 'Identifier', name: tag, start: name.start, end: name.end },
          scopes,
        )
      }
    } else if (name.type === 'JSXMemberExpression') {
      let root = asNode(name.object)
      while (root?.type === 'JSXMemberExpression') {
        root = asNode(root.object)
      }
      if (root?.type === 'JSXIdentifier') {
        this.record(
          {
            type: 'Identifier',
            name: root.name,
            start: root.start,
            end: root.end,
          },
          scopes,
        )
      }
    }
    // JSXNamespacedName: host tag.
  }
}

/**
 * Collect references to top-level names inside `node`, respecting local
 * shadowing. Type positions, labels, non-computed keys/properties and
 * JSX host tags are not references.
 */
export function collectReferences(
  node: AstNode,
  topLevelNames: ReadonlySet<string>,
): Array<ReferenceOccurrence> {
  const collector = new ReferenceCollector(topLevelNames)
  collector.walk(node)
  return collector.occurrences
}

export interface TopLevelBinding {
  name: string
  /** The top-level statement declaring it (may be an export wrapper). */
  statement: AstNode
  /** The declaration node inside the statement. */
  declaration: AstNode
  /** For variables: the declarator binding this name. */
  declarator?: AstNode
  /** All names bound by the same declarator (destructuring siblings). */
  siblings: Array<string>
  /** Exported in any form (declaration, specifier, `export default x`). */
  exported: boolean
  /**
   * Exported by an inline named declaration (`export const x = …`).
   * Removing the declaration removes the export, so the reference
   * module must re-export it from the shared module. (Specifier form
   * `export { x as y }` stays behind and is satisfied by the import;
   * `export default x` likewise.)
   */
  namedDeclarationExported: boolean
  /**
   * Exported by `export default function/class Name …`. Removing the
   * declaration removes the default export, so the reference module
   * must re-export it as `default` from the shared module. (The
   * official plugin loses/crashes on this form; see README.)
   */
  defaultDeclarationExported: boolean
  kind: 'variable' | 'function' | 'class' | 'enum'
}

/**
 * Inventory of module-level local bindings that are candidates for
 * extraction: `const`/`let`/`var` (incl. destructuring), function, class
 * and enum declarations. Imports are excluded (the bundler deduplicates
 * them) as are type-only declarations.
 */
export function collectTopLevelBindings(
  programBody: Array<AstNode>,
): Map<string, TopLevelBinding> {
  const bindings = new Map<string, TopLevelBinding>()
  const exportedViaSpecifier = new Set<string>()
  const exportedViaDefaultIdentifier = new Set<string>()
  for (const stmt of programBody) {
    if (stmt.type === 'ExportNamedDeclaration' && !stmt.source) {
      for (const specifier of asNodes(stmt.specifiers)) {
        const local = asNode(specifier.local)
        if (local?.type === 'Identifier' && specifier.exportKind !== 'type') {
          exportedViaSpecifier.add(local.name as string)
        }
      }
    } else if (stmt.type === 'ExportDefaultDeclaration') {
      const declaration = asNode(stmt.declaration)
      if (declaration?.type === 'Identifier') {
        exportedViaDefaultIdentifier.add(declaration.name as string)
      }
    }
  }
  for (const stmt of programBody) {
    const namedExported = stmt.type === 'ExportNamedDeclaration'
    const defaultExported = stmt.type === 'ExportDefaultDeclaration'
    const decl =
      namedExported || defaultExported ? asNode(stmt.declaration) : stmt
    if (!decl || decl.declare) continue
    if (decl.type === 'VariableDeclaration') {
      for (const declarator of asNodes(decl.declarations)) {
        const siblings = patternNames(asNode(declarator.id))
        for (const name of siblings) {
          bindings.set(name, {
            name,
            statement: stmt,
            declaration: decl,
            declarator,
            siblings,
            exported:
              namedExported ||
              exportedViaSpecifier.has(name) ||
              exportedViaDefaultIdentifier.has(name),
            namedDeclarationExported: namedExported,
            defaultDeclarationExported: false,
            kind: 'variable',
          })
        }
      }
    } else if (
      decl.type === 'FunctionDeclaration' ||
      decl.type === 'ClassDeclaration' ||
      decl.type === 'TSEnumDeclaration'
    ) {
      const id = asNode(decl.id)
      if (id?.type !== 'Identifier') continue
      const name = id.name as string
      bindings.set(name, {
        name,
        statement: stmt,
        declaration: decl,
        siblings: [name],
        exported:
          namedExported ||
          defaultExported ||
          exportedViaSpecifier.has(name) ||
          exportedViaDefaultIdentifier.has(name),
        namedDeclarationExported: namedExported,
        defaultDeclarationExported: defaultExported,
        kind:
          decl.type === 'FunctionDeclaration'
            ? 'function'
            : decl.type === 'ClassDeclaration'
              ? 'class'
              : 'enum',
      })
    }
  }
  return bindings
}

/**
 * References inside one top-level binding's declaration: the initializer
 * and pattern defaults for variables, the whole declaration for
 * functions/classes/enums.
 */
export function collectBindingReferences(
  binding: TopLevelBinding,
  topLevelNames: ReadonlySet<string>,
): Array<ReferenceOccurrence> {
  if (binding.kind !== 'variable' || !binding.declarator) {
    return collectReferences(binding.declaration, topLevelNames)
  }
  const collector = new ReferenceCollector(topLevelNames)
  const declarator = binding.declarator
  const id = asNode(declarator.id)
  if (id) {
    // Pattern defaults/computed keys, without recording the bound names.
    const names = new Set(patternNames(id))
    const inner = new ReferenceCollector(topLevelNames)
    inner.walk(
      {
        type: 'VariableDeclaration',
        kind: 'const',
        declarations: [declarator],
      },
      [],
    )
    void names
    collector.occurrences.push(...inner.occurrences)
  }
  return collector.occurrences
}

/**
 * HMR boundary injection for route files.
 *
 * A route file exports the non-component `Route` binding, so React Fast
 * Refresh cannot treat it as a refresh boundary: editing the file bubbles
 * up to the generated route tree, nothing accepts the update, and Bun's
 * dev server falls back to a full page reload (losing state).
 *
 * Appending a literal `import.meta.hot.accept()` call makes the route
 * module its own HMR boundary — the same trick the official
 * `@tanstack/router-plugin` uses (it learned the hard way that the call
 * must be spelled out literally: `import.meta.hot.accept(`, no aliasing
 * through a `hot` variable, or the bundler does not recognise the
 * boundary). With the boundary in place, editing a route component hot
 * updates in place and preserves component state.
 *
 * The snippet is guarded by `if (import.meta.hot)`, which is `undefined`
 * outside Bun's dev server, and the plugin only injects it in
 * development (see `codeSplittingOptions.addHmr`), so production bundles
 * carry no residue.
 */
export const HMR_ACCEPT_SNIPPET = `\nif (import.meta.hot) {\n  import.meta.hot.accept()\n}\n`

/**
 * Append the HMR accept boundary to a route file's source, unless the
 * file already declares one.
 */
export function injectHmrAccept(code: string): string {
  if (code.includes('import.meta.hot.accept(')) return code
  return code + HMR_ACCEPT_SNIPPET
}

/** Heuristic matching the official plugin's route-factory code filter. */
export function looksLikeRouteFile(code: string): boolean {
  return (
    code.includes('createFileRoute') ||
    code.includes('createRootRoute') ||
    code.includes('createLazyFileRoute')
  )
}

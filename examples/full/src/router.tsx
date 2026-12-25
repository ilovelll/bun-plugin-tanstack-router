import { QueryClient } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export const queryClient = new QueryClient()

// On GitHub Pages the demo is served from /bun-plugin-tanstack-router/,
// so the router basepath matches the hosting path. build.ts injects
// BASEPATH via Bun.build define; in dev it is undefined and the
// basepath is empty (served from the root).
declare const BASEPATH: string

export function createAppRouter(tree: typeof routeTree = routeTree) {
  return createRouter({
    routeTree: tree,
    basepath: typeof BASEPATH !== 'undefined' ? BASEPATH : '',
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
  })
}

export const router = createAppRouter()

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// HMR: adding/removing a route file regenerates routeTree.gen.ts.
// Accept that dependency here and hand the fresh tree to the entry
// (src/main.tsx), which re-renders with a new router — no full reload.
if (import.meta.hot) {
  import.meta.hot.accept('./routeTree.gen', (newModule) => {
    if (newModule) {
      window.dispatchEvent(
        new CustomEvent('bun-tsr:route-tree', {
          detail: newModule.routeTree,
        }),
      )
    }
  })
}

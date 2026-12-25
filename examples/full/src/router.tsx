import { QueryClient } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export const queryClient = new QueryClient()

// On GitHub Pages the demo is served from /bun-plugin-tanstack-router/,
// so the router basepath matches the hosting path. build.ts injects
// BASEPATH via Bun.build define; it defaults to the Pages path.
declare const BASEPATH: string

export const router = createRouter({
  routeTree,
  basepath:
    typeof BASEPATH !== 'undefined' ? BASEPATH : '/bun-plugin-tanstack-router',
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

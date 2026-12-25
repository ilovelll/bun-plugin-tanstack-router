import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export const router = createRouter({
  routeTree,
  basepath: '/app',
  context: {
    auth: {
      isAuthenticated: false,
    },
  },
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Compile-time proof that route types are inferred from the generated
// route tree: the invalid path below must be a type error. If generation
// or registration breaks, `tsc` fails here because the `@ts-expect-error`
// becomes unused.
export function routeTypeChecks() {
  void router.navigate({ to: '/posts/$id', params: { id: '1' } })
  // @ts-expect-error '/does-not-exist' is not a known route
  void router.navigate({ to: '/does-not-exist' })
}

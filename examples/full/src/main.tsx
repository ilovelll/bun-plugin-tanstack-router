import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createAppRouter, queryClient, router } from './router'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Missing #root element')

// HMR: reuse the React root across hot updates (routeTree changes
// bubble up to this entry) instead of calling createRoot again, and
// accept updates here so adding/removing a route file does not force
// a full page reload. Both are dev-only; import.meta.hot is undefined
// in production builds.
// Note: import.meta.hot must be used literally — optional chaining
// (import.meta.hot?.data) counts as indirect use and Bun rejects it.
let root: ReturnType<typeof createRoot>
if (import.meta.hot) {
  root = import.meta.hot.data.root ?? createRoot(rootElement)
  import.meta.hot.data.root = root
} else {
  root = createRoot(rootElement)
}

function render(activeRouter: typeof router) {
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={activeRouter} />
      </QueryClientProvider>
    </StrictMode>,
  )
}

render(router)

if (import.meta.hot) {
  // router.tsx accepts routeTree.gen.ts updates and dispatches the
  // fresh tree; re-render with a new router instead of reloading.
  window.addEventListener('bun-tsr:route-tree', (event) => {
    render(createAppRouter((event as CustomEvent).detail))
  })
  import.meta.hot.accept()
}

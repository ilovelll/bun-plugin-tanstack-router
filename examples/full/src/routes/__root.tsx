import type { QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  Outlet,
  useLocation,
  useNavigate,
} from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { getSession, logout } from '../auth'

export interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
  errorComponent: ({ error }) => (
    <div>
      <h1>Something went wrong</h1>
      <p>{(error as Error).message}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div>
      <h1>404</h1>
      <p>This route does not exist.</p>
    </div>
  ),
})

function RootComponent() {
  const navigate = useNavigate()
  const location = useLocation()
  const session = getSession()
  return (
    <div
      style={{
        fontFamily: 'system-ui',
        maxWidth: 760,
        margin: '2rem auto',
        padding: '0 1rem',
      }}
    >
      <header
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <strong>bun-plugin-tanstack-router demo</strong>
        <button onClick={() => void navigate({ to: '/' })}>Home</button>
        <button onClick={() => void navigate({ to: '/posts' })}>Posts</button>
        <button onClick={() => void navigate({ to: '/admin' })}>
          Admin (permission)
        </button>
        <button onClick={() => void navigate({ to: '/settings' })}>
          Settings (blocker)
        </button>
        {session ? (
          <button
            onClick={() => {
              logout()
              void navigate({ to: '/login' })
            }}
          >
            Logout ({session.user})
          </button>
        ) : (
          <button onClick={() => void navigate({ to: '/login' })}>Login</button>
        )}
      </header>
      <p style={{ color: '#666' }}>
        useLocation: <code>{location.pathname}</code>
      </p>
      <Outlet />
      <TanStackRouterDevtools />
    </div>
  )
}

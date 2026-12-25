import {
  createRootRouteWithContext,
  Link,
  Outlet,
} from '@tanstack/react-router'

export interface RouterContext {
  auth: {
    isAuthenticated: boolean
  }
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
})

function RootComponent() {
  return (
    <div>
      <nav>
        <Link to="/">Home</Link> <Link to="/login">Login</Link>
      </nav>
      <Outlet />
    </div>
  )
}

import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { sessionQuery } from '../queries'

// Pathless layout: every route under _app requires a session.
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery)
    if (!session) {
      throw redirect({
        to: '/login',
        search: { redirect: location.href },
      })
    }
    return { session }
  },
  component: AppLayout,
})

function AppLayout() {
  const { session } = Route.useRouteContext()
  return (
    <main>
      <p style={{ color: '#666' }}>
        _app layout · signed in as {session.user} · permissions:{' '}
        {session.permissions.join(', ')}
      </p>
      <Outlet />
    </main>
  )
}

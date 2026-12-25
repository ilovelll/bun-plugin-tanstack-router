import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { getSession, loginAs } from '../auth'
import { sessionQuery } from '../queries'

const loginSearchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/login')({
  validateSearch: loginSearchSchema,
  beforeLoad: () => {
    // Already signed in: bounce back home.
    if (getSession()) throw redirect({ to: '/' })
  },
  component: LoginComponent,
})

function LoginComponent() {
  const { redirect: redirectTo } = Route.useSearch()
  const navigate = useNavigate()
  const { queryClient } = Route.useRouteContext()

  async function signIn(role: 'user' | 'admin') {
    const session = loginAs(role)
    queryClient.setQueryData(sessionQuery.queryKey, session)
    // redirect search param carries the originally requested href
    // (router-internal path, without basepath).
    await navigate({ to: redirectTo ?? '/' })
  }

  return (
    <div>
      <h1>Login</h1>
      <p>You were redirected here by the _app beforeLoad guard.</p>
      {redirectTo ? (
        <p>
          After login you will be sent to <code>{redirectTo}</code>
        </p>
      ) : null}
      <button onClick={() => void signIn('user')}>Sign in as demo user</button>{' '}
      <button onClick={() => void signIn('admin')}>Sign in as admin</button>
    </div>
  )
}

import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

const loginSearchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/login')({
  validateSearch: loginSearchSchema,
  component: LoginComponent,
})

function LoginComponent() {
  const { redirect } = Route.useSearch()
  return (
    <div>
      <h1>Login</h1>
      {redirect ? <p>After login you will be sent to {redirect}</p> : null}
    </div>
  )
}

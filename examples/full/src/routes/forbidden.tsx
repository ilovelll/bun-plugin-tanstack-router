import { createFileRoute, useNavigate } from '@tanstack/react-router'

export const Route = createFileRoute('/forbidden')({
  component: ForbiddenComponent,
})

function ForbiddenComponent() {
  const navigate = useNavigate()
  return (
    <div>
      <h1>403 Forbidden</h1>
      <p>
        requirePermission redirected you here. Sign in as admin to open /admin.
      </p>
      <button onClick={() => void navigate({ to: '/' })}>Back home</button>
    </div>
  )
}

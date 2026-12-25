import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from './-guards'

export const Route = createFileRoute('/_app/admin')({
  beforeLoad: ({ context }) => {
    requirePermission(context.session, 'admin')
  },
  component: AdminComponent,
})

function AdminComponent() {
  return (
    <div>
      <h1>Admin</h1>
      <p>
        You have the admin permission, so requirePermission let you through.
      </p>
    </div>
  )
}

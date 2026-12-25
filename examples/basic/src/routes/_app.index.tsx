import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/')({
  component: IndexComponent,
})

function IndexComponent() {
  return (
    <div>
      <p>Index route (inside the pathless `_app` layout).</p>
      <Link to="/posts/$id" params={{ id: '1' }}>
        Open post 1
      </Link>
    </div>
  )
}

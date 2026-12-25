import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Counter } from '../counter'

export const Route = createFileRoute('/_app/')({
  component: IndexComponent,
})

function IndexComponent() {
  const navigate = useNavigate()
  return (
    <div>
      <h1>Home (index route)</h1>
      <p>
        This demo covers the full usage surface, built by Bun + this plugin:
      </p>
      <ul>
        <li>
          File routes → generated routeTree.gen.ts, autoCodeSplitting chunks
        </li>
        <li>
          _app pathless layout with beforeLoad login guard → /login?redirect=…
        </li>
        <li>Nested _app.posts layout, $id dynamic segment, index routes</li>
        <li>
          validateSearch + Zod, typed useSearch, navigate-driven tabs/filter
        </li>
        <li>loader preloading via queryClient context, pendingComponent</li>
        <li>requirePermission guard → /forbidden (try Admin as demo user)</li>
        <li>useNavigate / useParams / useLocation / useBlocker, remountDeps</li>
        <li>basepath, defaultPreload: 'intent', scrollRestoration, devtools</li>
      </ul>
      <Counter />
      <button onClick={() => void navigate({ to: '/posts' })}>
        Open posts
      </button>
    </div>
  )
}

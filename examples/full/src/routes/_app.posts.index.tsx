import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { postsQuery } from '../queries'

const postsSearchSchema = z.object({
  tab: z.enum(['all', 'news', 'guide']).default('all'),
  q: z.string().optional(),
})

export const Route = createFileRoute('/_app/posts/')({
  validateSearch: postsSearchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(postsQuery),
  pendingComponent: () => <p>Loading posts… (pendingComponent)</p>,
  component: PostsComponent,
})

function PostsComponent() {
  const { tab, q } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data: posts } = useSuspenseQuery(postsQuery)
  const visible = posts.filter(
    (p) =>
      (tab === 'all' || p.tag === tab) &&
      (!q || p.title.toLowerCase().includes(q.toLowerCase())),
  )

  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        {(['all', 'news', 'guide'] as const).map((t) => (
          <button
            key={t}
            disabled={tab === t}
            onClick={() =>
              void navigate({ search: (prev) => ({ ...prev, tab: t }) })
            }
          >
            {t}
          </button>
        ))}
        <input
          placeholder="Filter by title"
          value={q ?? ''}
          onChange={(e) =>
            void navigate({
              search: (prev) => ({ ...prev, q: e.target.value || undefined }),
              replace: true,
            })
          }
        />
      </div>
      <ul>
        {visible.map((post) => (
          <li key={post.id}>
            <button
              onClick={() =>
                void navigate({ to: '/posts/$id', params: { id: post.id } })
              }
            >
              {post.title}
            </button>{' '}
            <span style={{ color: '#666' }}>[{post.tag}]</span>
          </li>
        ))}
      </ul>
      {visible.length === 0 ? <p>No posts match.</p> : null}
    </div>
  )
}

import { useSuspenseQuery } from '@tanstack/react-query'
import {
  createFileRoute,
  useBlocker,
  useNavigate,
} from '@tanstack/react-router'
import { useState } from 'react'
import { postQuery } from '../queries'

export const Route = createFileRoute('/_app/posts/$id')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(postQuery(params.id)),
  pendingComponent: () => <p>Loading post… (pendingComponent)</p>,
  errorComponent: ({ error }) => (
    <div>
      <h2>Could not load post</h2>
      <p>{(error as Error).message}</p>
    </div>
  ),
  // Remount the component whenever the id param changes.
  remountDeps: ({ params }) => [params.id],
  component: PostComponent,
})

function PostComponent() {
  const { id } = Route.useParams()
  const { data: post } = useSuspenseQuery(postQuery(id))
  const navigate = useNavigate()
  const [note, setNote] = useState('')
  const [mountedAt] = useState(() => new Date().toLocaleTimeString())

  // Block navigation while the note is unsaved.
  useBlocker({
    shouldBlockFn: () =>
      note.length > 0 && !window.confirm('Discard unsaved note?'),
  })

  return (
    <article>
      <h2>{post.title}</h2>
      <p>{post.body}</p>
      <p style={{ color: '#666' }}>
        useParams id={id} · mounted at {mountedAt} (remountDeps on id)
      </p>
      <div>
        <input
          placeholder="Type a note, then try to leave (useBlocker)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{ width: '100%' }}
        />
      </div>
      <p>
        <button
          onClick={() =>
            void navigate({
              to: '/posts/$id',
              params: { id: String(Number(id) + 1) },
            })
          }
        >
          Next post
        </button>{' '}
        <button onClick={() => void navigate({ to: '/posts' })}>
          Back to list
        </button>
      </p>
    </article>
  )
}

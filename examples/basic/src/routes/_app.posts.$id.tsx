import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/posts/$id')({
  component: PostComponent,
})

function PostComponent() {
  const { id } = Route.useParams()
  return <p>Post {id}</p>
}

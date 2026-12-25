import { createFileRoute, Outlet } from '@tanstack/react-router'

// Nested layout under the pathless _app layout.
export const Route = createFileRoute('/_app/posts')({
  component: PostsLayout,
})

function PostsLayout() {
  return (
    <section>
      <h1>Posts</h1>
      <Outlet />
    </section>
  )
}

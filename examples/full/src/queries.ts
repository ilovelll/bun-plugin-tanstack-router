import { queryOptions } from '@tanstack/react-query'
import { getSession } from './auth'

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

export interface Post {
  id: string
  title: string
  tag: 'news' | 'guide'
  body: string
}

export const POSTS: Post[] = [
  {
    id: '1',
    title: 'Hello file routing',
    tag: 'news',
    body: 'Generated route tree, zero Vite.',
  },
  {
    id: '2',
    title: 'Code splitting with Bun',
    tag: 'guide',
    body: 'Each route component ships in its own chunk.',
  },
  {
    id: '3',
    title: 'Guards and redirects',
    tag: 'guide',
    body: 'beforeLoad + requirePermission.',
  },
  {
    id: '4',
    title: 'Search params with Zod',
    tag: 'news',
    body: 'validateSearch keeps the URL typed.',
  },
]

export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async () => {
    await delay(150)
    return getSession()
  },
})

export const postsQuery = queryOptions({
  queryKey: ['posts'],
  queryFn: async () => {
    await delay(400)
    return POSTS
  },
})

export const postQuery = (id: string) =>
  queryOptions({
    queryKey: ['post', id],
    queryFn: async () => {
      await delay(400)
      const post = POSTS.find((p) => p.id === id)
      if (!post) throw new Error(`Post ${id} not found`)
      return post
    },
  })

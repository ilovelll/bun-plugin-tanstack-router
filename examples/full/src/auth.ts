// Mock session persisted in localStorage so the login guard can be
// demonstrated on static hosting (GitHub Pages).
export interface Session {
  user: string
  permissions: string[]
}

const KEY = 'bun-tsr-demo-session'

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function loginAs(role: 'user' | 'admin'): Session {
  const session: Session =
    role === 'admin'
      ? { user: 'admin', permissions: ['posts:read', 'admin'] }
      : { user: 'demo', permissions: ['posts:read'] }
  localStorage.setItem(KEY, JSON.stringify(session))
  return session
}

export function logout() {
  localStorage.removeItem(KEY)
}

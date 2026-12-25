import { redirect } from '@tanstack/react-router'
import type { Session } from '../auth'

// Reusable permission guard, used from route beforeLoad hooks.
export function requirePermission(session: Session | null, code: string) {
  if (!session?.permissions.includes(code)) {
    throw redirect({ to: '/forbidden' })
  }
}

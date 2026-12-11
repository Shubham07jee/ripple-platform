
import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

export type Workspace = {
  id: string
  name: string
  industry: string | null
}

export type AuthContextValue = {
  session: Session
  user: User
  workspace: Workspace
  workspaces: Workspace[]
  role: string
  displayName: string
  signOut: () => Promise<void>
  refreshWorkspaces: () => Promise<void>
  selectWorkspace: (workspaceId: string) => void
  switchWorkspace: () => void
  createWorkspace: (
    name: string,
    industry: string,
  ) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useRippleAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useRippleAuth must be used inside AuthGate')
  return value
}

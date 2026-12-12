
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ChevronRight, LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { AuthContext } from './AuthContext'
import type { Workspace } from './AuthContext'
import AuthScreen from './AuthScreen'
import WorkspaceSetup from './WorkspaceSetup'
import './auth.css'

type Membership = {
  organization_id: string
  role: string
}

type Props = {
  children: ReactNode
}

export default function AuthGate({ children }: Props) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(
    window.location.hash.includes('type=recovery'),
  )
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [roles, setRoles] = useState<Record<string, string>>({})
  const [selectedWorkspace, setSelectedWorkspace] =
    useState<Workspace | null>(null)
  const [displayName, setDisplayName] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) setLoadError(error.message)

      setSession(data.session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return

      setSession(nextSession)

      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true)
      }

      if (event === 'SIGNED_OUT') {
        setWorkspaces([])
        setRoles({})
        setSelectedWorkspace(null)
        setRecoveryMode(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const refreshWorkspaces = useCallback(
    async (preferredWorkspaceId?: string) => {
      if (!session?.user) return

      setLoadError('')

      const [
        { data: memberships, error: membershipError },
        { data: profile, error: profileError },
      ] = await Promise.all([
        supabase
          .from('memberships')
          .select('organization_id, role')
          .eq('user_id', session.user.id)
          .eq('is_active', true),

        supabase
          .from('profiles')
          .select('display_name')
          .eq('id', session.user.id)
          .maybeSingle(),
      ])

      if (membershipError) {
        setLoadError(membershipError.message)
        return
      }

      if (profileError) {
        setLoadError(profileError.message)
        return
      }

      setDisplayName(
        profile?.display_name?.trim() ||
          session.user.email?.split('@')[0] ||
          'User',
      )

      const membershipRows = (memberships ?? []) as Membership[]
      const ids = membershipRows.map(item => item.organization_id)

      setRoles(
        Object.fromEntries(
          membershipRows.map(item => [
            item.organization_id,
            item.role,
          ]),
        ),
      )

      if (!ids.length) {
        setWorkspaces([])
        setSelectedWorkspace(null)
        return
      }

      const {
        data: organizations,
        error: organizationError,
      } = await supabase
        .from('organizations')
        .select('id, name, industry')
        .in('id', ids)
        .order('name')

      if (organizationError) {
        setLoadError(organizationError.message)
        return
      }

      const list = (organizations ?? []) as Workspace[]

      setWorkspaces(list)

      setSelectedWorkspace(current => {
        if (preferredWorkspaceId) {
          const preferredWorkspace = list.find(
            item => item.id === preferredWorkspaceId,
          )

          if (preferredWorkspace) return preferredWorkspace
        }

        if (current) {
          const updatedWorkspace = list.find(
            item => item.id === current.id,
          )

          if (updatedWorkspace) return updatedWorkspace
        }

        return list.length === 1 ? list[0] : null
      })
    },
    [session],
  )

  useEffect(() => {
  if (session && !recoveryMode) {
    void Promise.resolve().then(() => refreshWorkspaces())
  }
}, [session, recoveryMode, refreshWorkspaces])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const selectWorkspace = useCallback(
    (workspaceId: string) => {
      const workspaceToSelect = workspaces.find(
        item => item.id === workspaceId,
      )

      if (workspaceToSelect) {
        setSelectedWorkspace(workspaceToSelect)
      }
    },
    [workspaces],
  )

  const createWorkspace = useCallback(
    async (name: string, industry: string) => {
      const { data: newWorkspaceId, error } = await supabase.rpc(
        'create_organization',
        {
          organization_name: name.trim(),
          organization_industry: industry || null,
        },
      )

      if (error) {
        throw error
      }

      if (typeof newWorkspaceId !== 'string' || !newWorkspaceId) {
        throw new Error('Workspace was created, but no workspace ID was returned.')
      }

      await refreshWorkspaces(newWorkspaceId)
    },
    [refreshWorkspaces],
  )

  const switchWorkspace = useCallback(() => {
    if (workspaces.length > 1) {
      setSelectedWorkspace(null)
    }
  }, [workspaces.length])

  const contextValue = useMemo(() => {
    if (!session || !selectedWorkspace) return null

    return {
      session,
      user: session.user,
      workspace: selectedWorkspace,
      workspaces,
      role: roles[selectedWorkspace.id] ?? 'viewer',
      displayName,
      signOut,
      refreshWorkspaces,
      selectWorkspace,
      switchWorkspace,
      createWorkspace,
    }
  }, [
    session,
    selectedWorkspace,
    workspaces,
    roles,
    displayName,
    signOut,
    refreshWorkspaces,
    selectWorkspace,
    switchWorkspace,
    createWorkspace,
  ])

  if (loading) {
    return (
      <div className="ripple-loading">
        <span className="ripple-loading-mark">R</span>
        <span>Loading secure workspace…</span>
      </div>
    )
  }

  if (!session || recoveryMode) {
    return (
      <AuthScreen
        recoveryMode={recoveryMode}
        onRecoveryComplete={() => {
          setRecoveryMode(false)
          window.history.replaceState(
            {},
            document.title,
            window.location.pathname,
          )
        }}
      />
    )
  }

  if (loadError) {
    return (
      <main className="ripple-gate-error">
        <h1>We couldn’t load your workspace</h1>
        <p>{loadError}</p>
        <button onClick={() => void refreshWorkspaces()}>
          Try again
        </button>
        <button
          className="ripple-text-button"
          onClick={() => void signOut()}
        >
          Sign out
        </button>
      </main>
    )
  }

  if (!workspaces.length) {
    return (
      <WorkspaceSetup
        onCreated={refreshWorkspaces}
        onSignOut={signOut}
      />
    )
  }

  if (workspaces.length > 1 && !selectedWorkspace) {
    return (
      <main className="ripple-workspace-picker">
        <div className="ripple-auth-brand">
          <span className="ripple-brand-mark">R</span>
          <span>
            ripple<span>.</span>
          </span>
        </div>

        <h1>Select a workspace</h1>
        <p>Choose the organization you want to work in.</p>

        <div className="ripple-workspace-list">
          {workspaces.map(item => (
            <button
              key={item.id}
              onClick={() => selectWorkspace(item.id)}
            >
              <span className="ripple-workspace-icon">
                {item.name.slice(0, 1).toUpperCase()}
              </span>

              <span>
                <strong>{item.name}</strong>
                <small>
                  {item.industry || 'Organization'} · {roles[item.id]}
                </small>
              </span>

              <ChevronRight size={18} />
            </button>
          ))}
        </div>

        <button className="ripple-signout" onClick={signOut}>
          <LogOut size={15} />
          Sign out
        </button>
      </main>
    )
  }

  if (!contextValue) return null

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}

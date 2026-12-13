
import { useEffect, useMemo, useState } from 'react'
import type { ComponentType } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Boxes,
  ChevronDown,
  CircleHelp,
  Command,
  Factory,
  FileSpreadsheet,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Package,
  Plus,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Truck,
  X,
  Zap,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import './App.css'
import { supabase } from './lib/supabase'
import AuthGate from './auth/AuthGate'
import { useRippleAuth } from './auth/AuthContext'
import SupplyNetwork from './SupplyNetwork'
import Disruptions from './Disruptions'
import Simulations from './Simulations'
import RecoveryPlans from './RecoveryPlans'
import DataImports from './DataImports'
import Settings from './Settings'
import CreateWorkspace from './CreateWorkspace'

const navigation = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Supply Network', icon: Globe2 },
  { label: 'Disruptions', icon: AlertTriangle },
  { label: 'Simulations', icon: Activity },
  { label: 'Recovery Plans', icon: ShieldCheck },
  { label: 'Data Imports', icon: FileSpreadsheet },
]

const chartColors = ['#4f8cff', '#9275e8', '#20b8a5', '#e9a23b', '#e36b78']

type OverviewCounts = {
  suppliers: number | null
  facilities: number | null
  materials: number | null
  inventory: number | null
  routes: number | null
  disruptions: number | null
}

type RecentDisruption = {
  id: string
  name: string
  disruption_type: string | null
  affected_entity_type: string | null
  severity: string | null
  status: string | null
  created_at: string
}

type RecentSimulation = {
  id: string
  status: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
}

type RecentRecoveryPlan = {
  id: string
  name: string
  strategy: string | null
  feasibility_status: string | null
  approval_status: string | null
  created_at: string
}

type RecentImport = {
  id: string
  file_name: string
  import_type: string
  total_rows: number
  inserted_rows: number
  failed_rows: number
  status: string
  created_at: string
}

type FacilityNode = {
  id: string
  name: string
  code: string
  facility_type: string | null
  status: string | null
  city: string | null
}

type NetworkRoute = {
  id: string
  code: string
  name: string
  origin_facility_id: string
  destination_facility_id: string
  transport_mode: string | null
  lead_time_hours: number | null
  cost_estimate: number | null
  status: string | null
}

type OverviewData = {
  workspaceId: string
  loading: boolean
  error: string | null
  counts: OverviewCounts
  facilities: FacilityNode[]
  routes: NetworkRoute[]
  disruptions: RecentDisruption[]
  simulations: RecentSimulation[]
  recoveryPlans: RecentRecoveryPlan[]
  imports: RecentImport[]
}

type RealtimeStatus = 'connecting' | 'connected' | 'disconnected'

const emptyCounts: OverviewCounts = {
  suppliers: null,
  facilities: null,
  materials: null,
  inventory: null,
  routes: null,
  disruptions: null,
}

const emptyOverviewData: OverviewData = {
  workspaceId: '',
  loading: true,
  error: null,
  counts: emptyCounts,
  facilities: [],
  routes: [],
  disruptions: [],
  simulations: [],
  recoveryPlans: [],
  imports: [],
}

function formatDate(value: string | null) {
  if (!value) return 'Date unavailable'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatStatus(value: string | null) {
  if (!value) return 'Unknown'

  return value
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase())
}

function formatNumber(value: number) {
  return new Intl.NumberFormat().format(value)
}

function DashboardApp() {
  const {
    workspace,
    workspaces,
    user,
    displayName,
    role,
    signOut,
    selectWorkspace,
  } = useRippleAuth()

  const [overviewData, setOverviewData] =
    useState<OverviewData>(emptyOverviewData)

  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>('connecting')

  const [activePage, setActivePage] = useState('Overview')
  const [query, setQuery] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false)
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false)
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let latestLoadId = 0

    const organizationId = workspace.id

    async function loadOverviewData() {
      const loadId = ++latestLoadId

      try {
        const [
          suppliersResult,
          facilitiesCountResult,
          materialsResult,
          inventoryCountResult,
          routesCountResult,
          disruptionsCountResult,
          facilitiesResult,
          routesResult,
          disruptionsResult,
          simulationsResult,
          recoveryPlansResult,
        ] = await Promise.all([
          supabase
            .from('suppliers')
            .select('id', { count: 'exact', head: true })
            .eq('organization_id', organizationId),

          supabase
            .from('facilities')
            .select('id', { count: 'exact', head: true })
            .eq('organization_id', organizationId),

          supabase
            .from('materials')
            .select('id', { count: 'exact', head: true })
            .eq('organization_id', organizationId),

          supabase
            .from('inventory')
            .select('id', { count: 'exact', head: true })
            .eq('organization_id', organizationId),

          supabase
            .from('routes')
            .select('id', { count: 'exact', head: true })
            .eq('organization_id', organizationId),

          supabase
            .from('disruptions')
            .select('id', { count: 'exact', head: true })
            .eq('organization_id', organizationId),

          supabase
            .from('facilities')
            .select('id, name, code, facility_type, status, city')
            .eq('organization_id', organizationId)
            .order('name'),

          supabase
            .from('routes')
            .select(
              'id, code, name, origin_facility_id, destination_facility_id, transport_mode, lead_time_hours, cost_estimate, status',
            )
            .eq('organization_id', organizationId),

          supabase
            .from('disruptions')
            .select(
              'id, name, disruption_type, affected_entity_type, severity, status, created_at',
            )
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false })
            .limit(100),

          supabase
            .from('simulation_runs')
            .select('id, status, started_at, completed_at, created_at')
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false })
            .limit(5),

          supabase
            .from('recovery_plans')
            .select(
              'id, name, strategy, feasibility_status, approval_status, created_at',
            )
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false })
            .limit(5),
        ])

        if (cancelled || loadId !== latestLoadId) return

        const errors = [
          suppliersResult.error,
          facilitiesCountResult.error,
          materialsResult.error,
          inventoryCountResult.error,
          routesCountResult.error,
          disruptionsCountResult.error,
          facilitiesResult.error,
          routesResult.error,
          disruptionsResult.error,
          simulationsResult.error,
          recoveryPlansResult.error,
        ]
          .filter(Boolean)
          .map(error => error!.message)

        const canReadImports =
          role === 'owner' ||
          role === 'admin' ||
          role === 'analyst'

        let imports: RecentImport[] = []

        if (canReadImports) {
          const importsResult = await supabase
            .from('import_batches')
            .select(
              'id, file_name, import_type, total_rows, inserted_rows, failed_rows, status, created_at',
            )
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false })
            .limit(5)

          if (cancelled || loadId !== latestLoadId) return

          if (importsResult.error) {
            errors.push(`Import history: ${importsResult.error.message}`)
          } else {
            imports = importsResult.data ?? []
          }
        }

        if (cancelled || loadId !== latestLoadId) return

        const counts: OverviewCounts = {
          suppliers: suppliersResult.error
            ? null
            : suppliersResult.count ?? 0,
          facilities: facilitiesCountResult.error
            ? null
            : facilitiesCountResult.count ?? 0,
          materials: materialsResult.error
            ? null
            : materialsResult.count ?? 0,
          inventory: inventoryCountResult.error
            ? null
            : inventoryCountResult.count ?? 0,
          routes: routesCountResult.error
            ? null
            : routesCountResult.count ?? 0,
          disruptions: disruptionsCountResult.error
            ? null
            : disruptionsCountResult.count ?? 0,
        }

        setOverviewData({
          workspaceId: organizationId,
          loading: false,
          error: errors.length ? errors.join(' | ') : null,
          counts,
          facilities: facilitiesResult.data ?? [],
          routes: routesResult.data ?? [],
          disruptions: disruptionsResult.data ?? [],
          simulations: simulationsResult.data ?? [],
          recoveryPlans: recoveryPlansResult.data ?? [],
          imports,
        })
      } catch (error) {
        if (cancelled || loadId !== latestLoadId) return

        setOverviewData({
          ...emptyOverviewData,
          workspaceId: organizationId,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : 'Unable to load Overview data.',
        })
      }
    }

    void loadOverviewData()

    const channel = supabase
      .channel(`overview-${organizationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'suppliers',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'facilities',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'materials',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'routes',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'disruptions',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'simulation_runs',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'recovery_plans',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )

    if (role === 'owner' || role === 'admin' || role === 'analyst') {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'import_batches',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => void loadOverviewData(),
      )
    }

    channel.subscribe(status => {
      if (cancelled) return

      if (status === 'SUBSCRIBED') {
        setRealtimeStatus('connected')
      } else if (
        status === 'CHANNEL_ERROR' ||
        status === 'TIMED_OUT' ||
        status === 'CLOSED'
      ) {
        setRealtimeStatus('disconnected')
      }
    })

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
    }
  }, [workspace.id, role])

  const overviewLoading =
    overviewData.workspaceId !== workspace.id || overviewData.loading

  const currentData =
    overviewData.workspaceId === workspace.id
      ? overviewData
      : emptyOverviewData

  const overviewCounts = currentData.counts
  const recentDisruptions = currentData.disruptions
  const recentSimulations = currentData.simulations
  const recentRecoveryPlans = currentData.recoveryPlans
  const recentImports = currentData.imports

  const filteredDisruptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return recentDisruptions
      .filter(item => {
        if (!normalizedQuery) return true

        const searchableText = [
          item.name,
          item.disruption_type ?? '',
          item.affected_entity_type ?? '',
          item.severity ?? '',
          item.status ?? '',
        ]
          .join(' ')
          .toLowerCase()

        return searchableText.includes(normalizedQuery)
      })
      .slice(0, 5)
  }, [recentDisruptions, query])

  const disruptionTrend = useMemo(() => {
    const buckets = new Map<string, number>()

    for (const item of recentDisruptions) {
      const date = new Date(item.created_at)

      if (Number.isNaN(date.getTime())) continue

      const key = date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })

      buckets.set(key, (buckets.get(key) ?? 0) + 1)
    }

    return Array.from(buckets.entries())
      .reverse()
      .map(([date, count]) => ({ date, count }))
  }, [recentDisruptions])

  const severityData = useMemo(() => {
    const values = new Map<string, number>()

    for (const item of recentDisruptions) {
      const severity = formatStatus(item.severity)

      values.set(severity, (values.get(severity) ?? 0) + 1)
    }

    return Array.from(values.entries()).map(([name, value]) => ({
      name,
      value,
    }))
  }, [recentDisruptions])

  const routeModeData = useMemo(() => {
    const values = new Map<string, number>()

    for (const route of currentData.routes) {
      const mode = formatStatus(route.transport_mode)

      values.set(mode, (values.get(mode) ?? 0) + 1)
    }

    return Array.from(values.entries()).map(([name, value]) => ({
      name,
      value,
    }))
  }, [currentData.routes])

  const selectedFacility = currentData.facilities.find(
    facility => facility.id === selectedFacilityId,
  )

  const facilityPositions = useMemo(() => {
    const facilities = currentData.facilities
    const centerX = 300
    const centerY = 180
    const radius = Math.min(135, 45 + facilities.length * 9)

    return facilities.map((facility, index) => {
      const angle =
        (2 * Math.PI * index) / Math.max(facilities.length, 1) -
        Math.PI / 2

      return {
        ...facility,
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      }
    })
  }, [currentData.facilities])

  const facilityPositionMap = new Map(
    facilityPositions.map(facility => [facility.id, facility]),
  )

  const connectedRoutes = selectedFacility
    ? currentData.routes.filter(
      route =>
        route.origin_facility_id === selectedFacility.id ||
        route.destination_facility_id === selectedFacility.id,
    )
    : []

  const pageDescriptions: Record<string, string> = {
    Overview: 'Monitor your supply chain data and operational footprint.',
    'Supply Network': 'Explore suppliers, facilities, routes, and dependencies.',
    Disruptions: 'Identify, assess, and track supply chain disruptions.',
    Simulations: 'Model potential scenarios before they impact operations.',
    'Recovery Plans': 'Coordinate actions to restore operations and reduce risk.',
    'Data Imports': 'Connect and manage the data powering your supply network.',
    'Create Workspace': 'Create a separate workspace for another supply-chain operation.',
    Settings: 'Manage your workspace preferences and information.',
    'Help & Support': 'Find help and support for your RIPPLE workspace.',
  }

  const closeMobileNavigation = () => setMobileNav(false)

  return (
    <div className="app-shell">
      {mobileNav && (
        <button
          className="mobile-backdrop"
          onClick={closeMobileNavigation}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Activity size={21} strokeWidth={2.5} />
          </div>
          <span>ripple<span className="brand-dot">.</span></span>
          <button
            className="mobile-close"
            onClick={closeMobileNavigation}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="workspace-switch"
            onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
            aria-expanded={showWorkspaceMenu}
            aria-label="Open workspace menu"
          >
            <div className="workspace-avatar">
              {workspace.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="workspace-copy">
              <strong>{workspace.name}</strong>
              <span>{workspace.industry || 'Organization'} · {role}</span>
            </div>
            <ChevronDown size={15} />
          </button>

          {showWorkspaceMenu && (
            <div className="workspace-menu-popover">
              <strong>{workspace.name}</strong>
              <p>{workspace.industry || 'Organization'} · {role}</p>
              <button
                onClick={() => {
                  setShowWorkspaceMenu(false)
                  setActivePage('Settings')
                  closeMobileNavigation()
                }}
              >
                Workspace settings
              </button>
              <button
                onClick={() => {
                  setShowWorkspaceMenu(false)
                  setShowCreateWorkspace(true)
                  setActivePage('Create Workspace')
                  closeMobileNavigation()
                }}
              >
                <Plus size={14} /> Create new workspace
              </button>
              <div className="workspace-menu-list">
                {workspaces.some(item => item.id !== workspace.id) && (
                  <>
                    <span className="nav-label">SWITCH WORKSPACE</span>
                    {workspaces
                      .filter(item => item.id !== workspace.id)
                      .map(item => (
                        <button
                          key={item.id}
                          onClick={() => {
                            selectWorkspace(item.id)
                            setShowWorkspaceMenu(false)
                            closeMobileNavigation()
                          }}
                        >
                          <span>{item.name}</span>
                          <ChevronDown size={14} />
                        </button>
                      ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="main-nav">
          {navigation.map(item => {
            const Icon = item.icon

            return (
              <button
                key={item.label}
                className={`nav-item ${activePage === item.label ? 'active' : ''}`}
                onClick={() => {
                  setActivePage(item.label)
                  closeMobileNavigation()
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-icon"><Zap size={16} /></div>
            <strong>Workspace data</strong>
            <p>
              {overviewLoading
                ? 'Loading workspace data...'
                : `${overviewCounts.suppliers ?? '—'} suppliers · ${overviewCounts.facilities ?? '—'} facilities · ${overviewCounts.routes ?? '—'} routes`}
            </p>
            <button
              onClick={() => {
                setActivePage('Data Imports')
                closeMobileNavigation()
              }}
            >
              Connect your data <ArrowRight size={14} />
            </button>
          </div>

          <button
            className={`nav-item ${activePage === 'Settings' ? 'active' : ''}`}
            onClick={() => {
              setActivePage('Settings')
              closeMobileNavigation()
            }}
          >
            <SettingsIcon size={18} /><span>Settings</span>
          </button>
          <button
            className={`nav-item ${activePage === 'Help & Support' ? 'active' : ''}`}
            onClick={() => {
              setActivePage('Help & Support')
              closeMobileNavigation()
            }}
          >
            <CircleHelp size={18} /><span>Help & support</span>
          </button>
          <button
            className="nav-item"
            onClick={() => {
              setShowProfile(false)
              void signOut()
            }}
          >
            <LogOut size={18} /><span>Sign out</span>
          </button>

          <div
            className="user-profile"
            onClick={() => setShowProfile(!showProfile)}
            role="button"
            tabIndex={0}
            aria-expanded={showProfile}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                setShowProfile(!showProfile)
              }
            }}
          >
            <div className="user-avatar">{displayName.slice(0, 2).toUpperCase()}</div>
            <div className="user-copy">
              <strong>{displayName}</strong>
              <span>{user.email}</span>
            </div>
            <MoreHorizontal size={18} />
          </div>

          {showProfile && (
            <div className="profile-popover">
              <strong>{displayName}</strong>
              <span>{workspace.name} · {role}</span>
              <button
                onClick={() => {
                  setActivePage('Settings')
                  setShowProfile(false)
                  closeMobileNavigation()
                }}
              >
                Open settings
              </button>
              <button
                onClick={() => {
                  setShowProfile(false)
                  void signOut()
                }}
              >
                <LogOut size={15} /> Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setMobileNav(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>

          <div className="breadcrumbs">
            <span>Workspace</span>
            <span className="crumb-slash">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            <div className="global-search">
              <Search size={16} />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search recent disruptions..."
                aria-label="Search recent disruptions"
              />
              <kbd>⌘ K</kbd>
            </div>

            <div className="notification-wrap">
              <button
                className="icon-button notification-button"
                onClick={() => setShowNotifications(!showNotifications)}
                aria-label="Disruption summary"
                aria-expanded={showNotifications}
              >
                <Bell size={18} />
                <i />
              </button>
              {showNotifications && (
                <div className="notification-popover">
                  <div className="popover-heading">
                    <strong>Disruption summary</strong>
                    <span>Workspace</span>
                  </div>
                  <p>
                    <AlertTriangle size={15} />
                    {overviewCounts.disruptions === null
                      ? 'Disruption count is currently unavailable.'
                      : overviewCounts.disruptions > 0
                        ? `${overviewCounts.disruptions} disruption records exist in this workspace.`
                        : 'No disruption records are currently stored.'}
                  </p>
                  <button onClick={() => setShowNotifications(false)}>
                    Close
                  </button>
                </div>
              )}
            </div>
            <div className="top-avatar">{displayName.slice(0, 2).toUpperCase()}</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="live-dot" />
                SUPPLY CHAIN INTELLIGENCE
              </div>
              <h1>{activePage}</h1>
              <p>{pageDescriptions[activePage] ?? 'Manage your workspace preferences and information.'}</p>
            </div>

            {activePage !== 'Supply Network' &&
              activePage !== 'Recovery Plans' &&
              activePage !== 'Settings' &&
              activePage !== 'Create Workspace' && (
                <div className="heading-actions">
                  <button
                    className="primary-button"
                    onClick={() => setActivePage('Simulations')}
                  >
                    <Plus size={16} /> New simulation
                  </button>
                </div>
              )}
          </div>

          {showCreateWorkspace ? (
            <CreateWorkspace
              onClose={() => {
                setShowCreateWorkspace(false)
                setActivePage('Overview')
              }}
            />
          ) : activePage === 'Settings' ? (
            <Settings />
          ) : activePage === 'Supply Network' ? (
            <SupplyNetwork />
          ) : activePage === 'Disruptions' ? (
            <Disruptions />
          ) : activePage === 'Simulations' ? (
            <Simulations />
          ) : activePage === 'Recovery Plans' ? (
            <RecoveryPlans />
          ) : activePage === 'Data Imports' ? (
            <DataImports />
          ) : activePage === 'Overview' ? (
            <>
              {currentData.error && (
                <div className="panel" role="alert">
                  <strong>Some workspace information could not be loaded</strong>
                  <p>{currentData.error}</p>
                </div>
              )}

              <section className="control-tower-heading">
                <div>
                  <span className="eyebrow">OPERATIONAL CONTROL TOWER</span>
                  <h2>{workspace.name}</h2>
                  <p>Live operational view of your connected supply-chain records.</p>
                </div>
                <div className={`connection-status ${realtimeStatus}`}>
                  <span />
                  {realtimeStatus === 'connected'
                    ? 'Realtime connected'
                    : realtimeStatus === 'connecting'
                      ? 'Connecting...'
                      : 'Realtime unavailable'}
                </div>
              </section>

              <section className="metric-grid">
                <CountMetric
                  title="Suppliers"
                  value={overviewLoading ? '...' : overviewCounts.suppliers ?? '—'}
                  detail="Registered suppliers"
                  icon={Factory}
                />
                <CountMetric
                  title="Facilities"
                  value={overviewLoading ? '...' : overviewCounts.facilities ?? '—'}
                  detail="Operational locations"
                  icon={Globe2}
                />
                <CountMetric
                  title="Materials"
                  value={overviewLoading ? '...' : overviewCounts.materials ?? '—'}
                  detail="Tracked materials"
                  icon={Package}
                />
                <CountMetric
                  title="Inventory records"
                  value={overviewLoading ? '...' : overviewCounts.inventory ?? '—'}
                  detail="Stored inventory records"
                  icon={Boxes}
                />
                <CountMetric
                  title="Routes"
                  value={overviewLoading ? '...' : overviewCounts.routes ?? '—'}
                  detail="Configured connections"
                  icon={Truck}
                />
                <CountMetric
                  title="Disruptions"
                  value={overviewLoading ? '...' : overviewCounts.disruptions ?? '—'}
                  detail="Recorded events"
                  icon={AlertTriangle}
                />
              </section>

              <section className="intelligence-grid">
                <div className="panel intelligence-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Disruption activity</h2>
                      <p>Recorded disruptions by creation date · latest 100 records</p>
                    </div>
                    <span className="chart-tag">SUPABASE DATA</span>
                  </div>
                  {overviewLoading ? (
                    <div className="chart-empty">
                      <Activity size={24} />
                      <strong>Loading disruption activity...</strong>
                    </div>
                  ) : disruptionTrend.length ? (
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height={260}>
                        <AreaChart data={disruptionTrend}>
                          <defs>
                            <linearGradient id="disruptionFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#4f8cff" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#4f8cff" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="count"
                            stroke="#4f8cff"
                            strokeWidth={2.5}
                            fill="url(#disruptionFill)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="chart-empty">
                      <Activity size={24} />
                      <strong>No disruption trend available</strong>
                      <span>Disruption records will appear here when they exist.</span>
                    </div>
                  )}
                </div>

                <div className="panel intelligence-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Disruption severity</h2>
                      <p>Distribution of recorded disruption levels</p>
                    </div>
                    <span className="chart-tag">LATEST 100</span>
                  </div>
                  {overviewLoading ? (
                    <div className="chart-empty">
                      <AlertTriangle size={24} />
                      <strong>Loading severity data...</strong>
                    </div>
                  ) : severityData.length ? (
                    <>
                      <div className="chart-container severity-chart">
                        <ResponsiveContainer width="100%" height={220}>
                          <PieChart>
                            <Pie
                              data={severityData}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={62}
                              outerRadius={88}
                              paddingAngle={4}
                            >
                              {severityData.map((item, index) => (
                                <Cell
                                  key={item.name}
                                  fill={chartColors[index % chartColors.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="chart-legend">
                        {severityData.map((item, index) => (
                          <span key={item.name}>
                            <i style={{ background: chartColors[index % chartColors.length] }} />
                            {item.name}: <strong>{item.value}</strong>
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="chart-empty">
                      <AlertTriangle size={24} />
                      <strong>No severity data available</strong>
                      <span>Severity distribution appears after disruptions are recorded.</span>
                    </div>
                  )}
                </div>
              </section>

              <section className="panel network-panel network-topology-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Supply network topology</h2>
                    <p>Facilities connected by actual route origin and destination IDs</p>
                  </div>
                  <button
                    className="subtle-button"
                    onClick={() => setActivePage('Supply Network')}
                  >
                    Open network <ArrowRight size={14} />
                  </button>
                </div>

                {overviewLoading ? (
                  <div className="chart-empty">
                    <Globe2 size={24} />
                    <strong>Loading supply network...</strong>
                  </div>
                ) : currentData.facilities.length ? (
                  <div className="topology-layout">
                    <div className="topology-canvas">
                      <svg
                        viewBox="0 0 600 360"
                        role="img"
                        aria-label="Facility and route network graph"
                      >
                        {currentData.routes.map(route => {
                          const origin = facilityPositionMap.get(route.origin_facility_id)
                          const destination = facilityPositionMap.get(route.destination_facility_id)

                          if (!origin || !destination) return null

                          return (
                            <g key={route.id}>
                              <line
                                x1={origin.x}
                                y1={origin.y}
                                x2={destination.x}
                                y2={destination.y}
                                stroke="#6f8db9"
                                strokeOpacity={0.55}
                                strokeWidth={2}
                              />
                              <title>{route.name}: {origin.name} to {destination.name}</title>
                            </g>
                          )
                        })}

                        {facilityPositions.map(facility => (
                          <g
                            key={facility.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`Select facility ${facility.name}`}
                            aria-pressed={selectedFacilityId === facility.id}
                            onClick={() => setSelectedFacilityId(facility.id)}
                            onKeyDown={event => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                setSelectedFacilityId(facility.id)
                              }
                            }}
                            style={{ cursor: 'pointer' }}
                          >
                            <circle
                              cx={facility.x}
                              cy={facility.y}
                              r={selectedFacilityId === facility.id ? 18 : 13}
                              fill={selectedFacilityId === facility.id ? '#20b8a5' : '#4f8cff'}
                              stroke="white"
                              strokeWidth={3}
                            />
                            <circle cx={facility.x} cy={facility.y} r="4" fill="white" />
                            <text
                              x={facility.x}
                              y={facility.y + 29}
                              textAnchor="middle"
                              fontSize="10"
                              fill="currentColor"
                            >
                              {facility.code || facility.name.slice(0, 12)}
                            </text>
                          </g>
                        ))}
                      </svg>
                    </div>

                    <div className="topology-details">
                      {selectedFacility ? (
                        <>
                          <span className="eyebrow">SELECTED FACILITY</span>
                          <h3>{selectedFacility.name}</h3>
                          <p>{selectedFacility.code} · {selectedFacility.city || 'Location not specified'}</p>
                          <div className="topology-detail-row">
                            <span>Type</span>
                            <strong>{formatStatus(selectedFacility.facility_type)}</strong>
                          </div>
                          <div className="topology-detail-row">
                            <span>Status</span>
                            <strong>{formatStatus(selectedFacility.status)}</strong>
                          </div>
                          <div className="topology-detail-row">
                            <span>Connected routes</span>
                            <strong>{connectedRoutes.length}</strong>
                          </div>
                          <div className="connected-route-list">
                            {connectedRoutes.length ? (
                              connectedRoutes.map(route => (
                                <div key={route.id}>
                                  <strong>{route.code || route.name}</strong>
                                  <span>
                                    {formatStatus(route.transport_mode)} · {route.lead_time_hours ?? '—'} hours
                                  </span>
                                </div>
                              ))
                            ) : (
                              <span>No routes connect to this facility.</span>
                            )}
                          </div>
                          <button
                            className="subtle-button"
                            onClick={() => setSelectedFacilityId(null)}
                          >
                            Clear selection
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="eyebrow">NETWORK SUMMARY</span>
                          <h3>{currentData.facilities.length} facilities</h3>
                          <p>{currentData.routes.length} recorded routes in this workspace.</p>
                          <div className="topology-detail-row">
                            <span>Mapped connections</span>
                            <strong>
                              {currentData.routes.filter(
                                route =>
                                  facilityPositionMap.has(route.origin_facility_id) &&
                                  facilityPositionMap.has(route.destination_facility_id),
                              ).length}
                            </strong>
                          </div>
                          <div className="topology-detail-row">
                            <span>Unmapped route records</span>
                            <strong>
                              {currentData.routes.filter(
                                route =>
                                  !facilityPositionMap.has(route.origin_facility_id) ||
                                  !facilityPositionMap.has(route.destination_facility_id),
                              ).length}
                            </strong>
                          </div>
                          <p className="topology-hint">
                            Select a facility node to inspect its connected routes.
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="chart-empty">
                    <Globe2 size={24} />
                    <strong>No facilities to map</strong>
                    <span>Add facilities and routes to build your real supply network.</span>
                    <button
                      className="subtle-button"
                      onClick={() => setActivePage('Supply Network')}
                    >
                      Open Supply Network
                    </button>
                  </div>
                )}
              </section>

              <section className="intelligence-grid">
                <div className="panel intelligence-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Transport mode distribution</h2>
                      <p>Actual routes grouped by transport mode</p>
                    </div>
                  </div>
                  {overviewLoading ? (
                    <div className="chart-empty">
                      <Truck size={24} />
                      <strong>Loading route data...</strong>
                    </div>
                  ) : routeModeData.length ? (
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height={230}>
                        <BarChart
                          data={routeModeData}
                          layout="vertical"
                          margin={{ left: 12, right: 16 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={95}
                            tick={{ fontSize: 11 }}
                          />
                          <Tooltip />
                          <Bar
                            dataKey="value"
                            fill="#20b8a5"
                            radius={[0, 6, 6, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="chart-empty">
                      <Truck size={24} />
                      <strong>No route data available</strong>
                      <span>Transport modes will appear when routes exist.</span>
                    </div>
                  )}
                </div>

                <div className="panel intelligence-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Inventory position</h2>
                      <p>Stored inventory records in this workspace</p>
                    </div>
                  </div>
                  <div className="inventory-position">
                    <div>
                      <span>Inventory records</span>
                      <strong>
                        {overviewLoading
                          ? '...'
                          : overviewCounts.inventory === null
                            ? '—'
                            : formatNumber(overviewCounts.inventory)}
                      </strong>
                    </div>
                  </div>
                  <p className="chart-footnote">
                    Quantities are not combined because different materials may use different units.
                  </p>
                </div>
              </section>

              <section className="bottom-grid">
                <div className="panel disruptions-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent disruptions</h2>
                      <p>Latest disruption records in this workspace</p>
                    </div>
                    <button
                      className="subtle-button"
                      onClick={() => setActivePage('Disruptions')}
                    >
                      View all <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="disruption-list">
                    {overviewLoading ? (
                      <div className="empty-state">Loading disruption records...</div>
                    ) : filteredDisruptions.length ? (
                      filteredDisruptions.map(item => (
                        <div className="disruption-row" key={item.id}>
                          <div className="disruption-icon">
                            <AlertTriangle size={17} />
                          </div>
                          <div className="disruption-main">
                            <strong>{item.name}</strong>
                            <span>
                              {item.disruption_type || item.affected_entity_type || 'Supply chain event'}
                            </span>
                            <small>{formatDate(item.created_at)}</small>
                          </div>
                          <span
                            className={`severity severity-${(item.severity ?? 'unknown').toLowerCase().replace(/[\s_]+/g, '-')}`}
                          >
                            {formatStatus(item.severity)}
                          </span>
                          <span className="disruption-time">
                            {formatStatus(item.status)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="empty-state">
                        {query.trim()
                          ? 'No disruptions match your search.'
                          : 'No disruption records have been added to this workspace.'}
                      </div>
                    )}
                  </div>
                </div>

                <div className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent simulations</h2>
                      <p>Latest simulation runs</p>
                    </div>
                    <button
                      className="subtle-button"
                      onClick={() => setActivePage('Simulations')}
                    >
                      View all <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="activity-list">
                    {overviewLoading ? (
                      <div className="empty-state">Loading simulations...</div>
                    ) : recentSimulations.length ? (
                      recentSimulations.map(item => (
                        <div className="activity-row" key={item.id}>
                          <div className="activity-icon activity-0">
                            <Activity size={15} />
                          </div>
                          <div>
                            <strong>Simulation {formatStatus(item.status)}</strong>
                            <span>
                              {item.completed_at
                                ? `Completed ${formatDate(item.completed_at)}`
                                : item.started_at
                                  ? `Started ${formatDate(item.started_at)}`
                                  : `Created ${formatDate(item.created_at)}`}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="empty-state">
                        No simulation runs have been recorded yet.
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className="bottom-grid">
                <div className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent recovery plans</h2>
                      <p>Latest recovery strategies</p>
                    </div>
                    <button
                      className="subtle-button"
                      onClick={() => setActivePage('Recovery Plans')}
                    >
                      View all <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="activity-list">
                    {overviewLoading ? (
                      <div className="empty-state">Loading recovery plans...</div>
                    ) : recentRecoveryPlans.length ? (
                      recentRecoveryPlans.map(item => (
                        <div className="activity-row" key={item.id}>
                          <div className="activity-icon activity-1">
                            <ShieldCheck size={15} />
                          </div>
                          <div>
                            <strong>{item.name}</strong>
                            <span>{item.strategy || 'No strategy specified'}</span>
                            <small>
                              Approval: {formatStatus(item.approval_status)} · Feasibility: {formatStatus(item.feasibility_status)}
                            </small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="empty-state">
                        No recovery plans have been created yet.
                      </div>
                    )}
                  </div>
                </div>

                <div className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent data imports</h2>
                      <p>Latest imported files and results</p>
                    </div>
                    <button
                      className="subtle-button"
                      onClick={() => setActivePage('Data Imports')}
                    >
                      View all <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="activity-list">
                    {overviewLoading ? (
                      <div className="empty-state">Loading import history...</div>
                    ) : role === 'viewer' ? (
                      <div className="empty-state">
                        Import history is available to workspace owners, admins, and analysts.
                      </div>
                    ) : recentImports.length ? (
                      recentImports.map(item => (
                        <div className="activity-row" key={item.id}>
                          <div className="activity-icon activity-2">
                            <FileSpreadsheet size={15} />
                          </div>
                          <div>
                            <strong>{item.file_name}</strong>
                            <span>
                              {formatStatus(item.import_type)} · {item.inserted_rows} of {item.total_rows} rows imported
                            </span>
                            <small>
                              {formatStatus(item.status)} · {formatDate(item.created_at)}
                              {item.failed_rows > 0 ? ` · ${item.failed_rows} failed` : ''}
                            </small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="empty-state">
                        No import history is available yet.
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <footer className="page-footer">
                <span>RIPPLE Intelligence Platform</span>
                <span>
                  <span className="demo-tag">
                    {realtimeStatus === 'connected'
                      ? 'REALTIME CONNECTED'
                      : 'DATABASE SNAPSHOT'}
                  </span>
                  {' '}· Workspace: {workspace.name}
                </span>
              </footer>
            </>
          ) : (
            <div className="coming-panel">
              <div className="coming-icon"><Command size={25} /></div>
              <span className="eyebrow">RIPPLE WORKSPACE</span>
              <h2>{activePage}</h2>
              <p>
                This section is part of the product roadmap. We’ll build it as a fully functional module, connected to your workspace data.
              </p>
              <button
                className="primary-button"
                onClick={() => setActivePage('Overview')}
              >
                Return to overview <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function CountMetric({
  title,
  value,
  detail,
  icon: Icon,
}: {
  title: string
  value: number | string
  detail: string
  icon: ComponentType<{ size?: number }>
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className="metric-icon"><Icon size={17} /></div>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-bottom"><span>{detail}</span></div>
    </div>
  )
}

export default function App() {
  return (
    <AuthGate>
      <DashboardApp />
    </AuthGate>
  )
}


import { useMemo, useState } from 'react'
import type { ComponentType } from 'react'

import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Boxes,
  ChevronDown,
  CircleHelp,
  Clock3,
  Command,
  Factory,
  FileSpreadsheet,
  Globe2,
  LayoutDashboard,
  Menu,
  MoreHorizontal,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Truck,
  X,
  Zap,
} from 'lucide-react'

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import './App.css'

const navigation = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Supply Network', icon: Globe2 },
  { label: 'Disruptions', icon: AlertTriangle, count: '4' },
  { label: 'Simulations', icon: Activity },
  { label: 'Recovery Plans', icon: ShieldCheck },
  { label: 'Data Imports', icon: FileSpreadsheet },
]

const chartData = [
  { day: 'Mon', risk: 24, baseline: 34 },
  { day: 'Tue', risk: 32, baseline: 36 },
  { day: 'Wed', risk: 29, baseline: 35 },
  { day: 'Thu', risk: 43, baseline: 38 },
  { day: 'Fri', risk: 38, baseline: 36 },
  { day: 'Sat', risk: 52, baseline: 40 },
  { day: 'Sun', risk: 44, baseline: 37 },
  { day: 'Mon', risk: 58, baseline: 39 },
  { day: 'Tue', risk: 49, baseline: 38 },
  { day: 'Wed', risk: 42, baseline: 36 },
  { day: 'Thu', risk: 35, baseline: 34 },
  { day: 'Fri', risk: 31, baseline: 33 },
]

const disruptions = [
  {
    id: 'DSP-2048',
    title: 'Port congestion detected',
    detail: 'Shanghai Port · Ocean freight',
    severity: 'High',
    status: 'Monitoring',
    time: '18 min ago',
    icon: Boxes,
  },
  {
    id: 'DSP-2047',
    title: 'Supplier capacity reduction',
    detail: 'Apex Components · Tier 1',
    severity: 'Medium',
    status: 'Under review',
    time: '46 min ago',
    icon: Factory,
  },
  {
    id: 'DSP-2046',
    title: 'Severe weather advisory',
    detail: 'Rotterdam corridor · Logistics',
    severity: 'Medium',
    status: 'Mitigating',
    time: '2 hrs ago',
    icon: Truck,
  },
]

const activities = [
  {
    title: 'Simulation completed',
    detail: 'Alternative supplier scenario · Network A',
    time: '12 min ago',
    icon: Activity,
  },
  {
    title: 'New disruption detected',
    detail: 'Port congestion · Shanghai',
    time: '18 min ago',
    icon: AlertTriangle,
  },
  {
    title: 'Recovery plan updated',
    detail: 'Electronics supply chain · Version 3',
    time: '1 hr ago',
    icon: ShieldCheck,
  },
]

function App() {
  const [activePage, setActivePage] = useState('Overview')
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState('Last 30 days')
  const [showNotifications, setShowNotifications] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [showProfile, setShowProfile] = useState(false)

  const filteredDisruptions = useMemo(
    () =>
      disruptions.filter((item) =>
        `${item.title} ${item.detail} ${item.id}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [query],
  )

  const pageDescriptions: Record<string, string> = {
    Overview: 'Monitor your supply chain health and operational exposure.',
    'Supply Network': 'Explore suppliers, facilities, routes, and dependencies.',
    Disruptions: 'Identify, assess, and track supply chain disruptions.',
    Simulations: 'Model potential scenarios before they impact operations.',
    'Recovery Plans':
      'Coordinate actions to restore operations and reduce risk.',
    'Data Imports': 'Connect and manage the data powering your supply network.',
  }

  return (
    <div className="app-shell">
      {mobileNav && (
        <button
          className="mobile-backdrop"
          onClick={() => setMobileNav(false)}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Activity size={21} strokeWidth={2.5} />
          </div>

          <span>
            ripple<span className="brand-dot">.</span>
          </span>

          <button
            className="mobile-close"
            onClick={() => setMobileNav(false)}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-switch">
          <div className="workspace-avatar">N</div>

          <div className="workspace-copy">
            <strong>Northstar Industries</strong>
            <span>Enterprise workspace</span>
          </div>

          <ChevronDown size={15} />
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="main-nav">
          {navigation.map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.label}
                className={`nav-item ${
                  activePage === item.label ? 'active' : ''
                }`}
                onClick={() => {
                  setActivePage(item.label)
                  setMobileNav(false)
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>

                {item.count && (
                  <span className="nav-count">{item.count}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-icon">
              <Zap size={16} />
            </div>

            <strong>Intelligence overview</strong>

            <p>Your workspace is running on sample data.</p>

            <button onClick={() => setActivePage('Data Imports')}>
              Connect your data <ArrowRight size={14} />
            </button>
          </div>

          <button
            className="nav-item"
            onClick={() => setActivePage('Settings')}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>

          <button
            className="nav-item"
            onClick={() => setActivePage('Help & Support')}
          >
            <CircleHelp size={18} />
            <span>Help & support</span>
          </button>

          <div
            className="user-profile"
            onClick={() => setShowProfile(!showProfile)}
            role="button"
            tabIndex={0}
          >
            <div className="user-avatar">SC</div>

            <div className="user-copy">
              <strong>Workspace Admin</strong>
              <span>admin@northstar.io</span>
            </div>

            <MoreHorizontal size={18} />
          </div>

          {showProfile && (
            <div className="profile-popover">
              <strong>Workspace Admin</strong>
              <span>Profile settings coming next</span>

              <button
                onClick={() => {
                  setActivePage('Settings')
                  setShowProfile(false)
                }}
              >
                Open settings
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
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search anything..."
              />

              <kbd>⌘ K</kbd>
            </div>

            <div className="notification-wrap">
              <button
                className="icon-button notification-button"
                onClick={() =>
                  setShowNotifications(!showNotifications)
                }
                aria-label="Notifications"
              >
                <Bell size={18} />
                <i />
              </button>

              {showNotifications && (
                <div className="notification-popover">
                  <div className="popover-heading">
                    <strong>Notifications</strong>
                    <span>2 new</span>
                  </div>

                  <p>
                    <AlertTriangle size={15} />
                    Port congestion detected in Shanghai.
                  </p>

                  <p>
                    <Activity size={15} />
                    Your latest simulation is complete.
                  </p>

                  <button
                    onClick={() => setShowNotifications(false)}
                  >
                    Close notifications
                  </button>
                </div>
              )}
            </div>

            <div className="top-avatar">SC</div>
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

              <p>
                {pageDescriptions[activePage] ??
                  'Manage your workspace preferences and information.'}
              </p>
            </div>

            <div className="heading-actions">
              <label className="period-select">
                <Clock3 size={15} />

                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                >
                  <option>Last 7 days</option>
                  <option>Last 30 days</option>
                  <option>Last 90 days</option>
                </select>

                <ChevronDown size={14} />
              </label>

              <button
                className="primary-button"
                onClick={() => setActivePage('Simulations')}
              >
                <Plus size={16} />
                New simulation
              </button>
            </div>
          </div>

          {activePage === 'Overview' ? (
            <>
              <div className="insight-banner">
                <div className="insight-icon">
                  <ShieldCheck size={19} />
                </div>

                <div>
                  <strong>
                    Your network is stable, with areas to watch
                  </strong>

                  <p>
                    Overall exposure is down 8.4% compared to the previous
                    period.
                  </p>
                </div>

                <button onClick={() => setActivePage('Disruptions')}>
                  Review insights <ArrowRight size={15} />
                </button>
              </div>

              <section className="metric-grid">
                <Metric
                  title="Network health"
                  value="87.6"
                  suffix="/ 100"
                  change="+4.2%"
                  positive
                  detail="vs. previous period"
                  icon={Activity}
                />

                <Metric
                  title="Active disruptions"
                  value="04"
                  change="+1"
                  positive={false}
                  detail="2 require attention"
                  icon={AlertTriangle}
                />

                <Metric
                  title="Suppliers monitored"
                  value="248"
                  change="+12"
                  positive
                  detail="across 18 countries"
                  icon={Factory}
                />

                <Metric
                  title="Est. exposure"
                  value="$1.24M"
                  change="-8.4%"
                  positive
                  detail="potential cost impact"
                  icon={Package}
                />
              </section>

              <section className="dashboard-grid">
                <div className="panel risk-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Network risk exposure</h2>
                      <p>Risk index across your supply chain</p>
                    </div>

                    <button className="subtle-button">
                      View report <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="chart-legend">
                    <span>
                      <i className="legend-blue" />
                      Risk index
                    </span>

                    <span>
                      <i className="legend-gray" />
                      Baseline
                    </span>
                  </div>

                  <div className="chart-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={chartData}
                        margin={{
                          top: 10,
                          right: 8,
                          left: -20,
                          bottom: 0,
                        }}
                      >
                        <defs>
                          <linearGradient
                            id="riskFill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#3978ed"
                              stopOpacity={0.18}
                            />
                            <stop
                              offset="95%"
                              stopColor="#3978ed"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>

                        <CartesianGrid
                          stroke="#edf0f5"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="day"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#8993a5', fontSize: 11 }}
                          dy={10}
                        />

                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#8993a5', fontSize: 11 }}
                        />

                        <Tooltip
                          contentStyle={{
                            borderRadius: 10,
                            border: '1px solid #e8edf4',
                            boxShadow: '0 8px 24px #17203312',
                          }}
                        />

                        <Area
                          type="monotone"
                          dataKey="baseline"
                          stroke="#b8c1ce"
                          strokeDasharray="4 4"
                          strokeWidth={1.7}
                          fill="none"
                        />

                        <Area
                          type="monotone"
                          dataKey="risk"
                          stroke="#3978ed"
                          strokeWidth={2.5}
                          fill="url(#riskFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="chart-footnote">
                    <span>
                      <i className="live-dot" />
                      Updated just now
                    </span>

                    <span>Illustrative sample dataset</span>
                  </div>
                </div>

                <div className="panel network-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Network snapshot</h2>
                      <p>Operational footprint</p>
                    </div>

                    <button
                      className="more-button"
                      aria-label="More options"
                    >
                      <MoreHorizontal size={19} />
                    </button>
                  </div>

                  <div className="network-visual">
                    <div className="network-orbit orbit-one" />
                    <div className="network-orbit orbit-two" />

                    <div className="network-center">
                      <Globe2 size={28} />
                      <strong>248</strong>
                      <span>SUPPLIERS</span>
                    </div>

                    <span className="node node-a">
                      <Factory size={15} />
                    </span>

                    <span className="node node-b">
                      <Truck size={15} />
                    </span>

                    <span className="node node-c">
                      <Boxes size={15} />
                    </span>

                    <span className="node node-d">
                      <Package size={15} />
                    </span>
                  </div>

                  <div className="network-stats">
                    <div>
                      <span>
                        <i className="dot dot-blue" />
                        Suppliers
                      </span>
                      <strong>248</strong>
                    </div>

                    <div>
                      <span>
                        <i className="dot dot-violet" />
                        Facilities
                      </span>
                      <strong>36</strong>
                    </div>

                    <div>
                      <span>
                        <i className="dot dot-teal" />
                        Active routes
                      </span>
                      <strong>112</strong>
                    </div>
                  </div>

                  <button
                    className="full-link"
                    onClick={() => setActivePage('Supply Network')}
                  >
                    Explore supply network <ArrowRight size={15} />
                  </button>
                </div>
              </section>

              <section className="bottom-grid">
                <div className="panel disruptions-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent disruptions</h2>
                      <p>Events that may affect your operations</p>
                    </div>

                    <button
                      className="subtle-button"
                      onClick={() => setActivePage('Disruptions')}
                    >
                      View all <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="disruption-list">
                    {filteredDisruptions.length ? (
                      filteredDisruptions.map((item) => {
                        const Icon = item.icon

                        return (
                          <div className="disruption-row" key={item.id}>
                            <div className="disruption-icon">
                              <Icon size={17} />
                            </div>

                            <div className="disruption-main">
                              <strong>{item.title}</strong>
                              <span>{item.detail}</span>
                            </div>

                            <span
                              className={`severity severity-${item.severity.toLowerCase()}`}
                            >
                              {item.severity}
                            </span>

                            <span className="disruption-time">
                              {item.time}
                            </span>
                          </div>
                        )
                      })
                    ) : (
                      <div className="empty-state">
                        No disruptions match “{query}”.
                      </div>
                    )}
                  </div>
                </div>

                <div className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent activity</h2>
                      <p>Latest workspace updates</p>
                    </div>

                    <button
                      className="more-button"
                      aria-label="More activity options"
                    >
                      <MoreHorizontal size={19} />
                    </button>
                  </div>

                  <div className="activity-list">
                    {activities.map((item, index) => {
                      const Icon = item.icon

                      return (
                        <div className="activity-row" key={item.title}>
                          <div className={`activity-icon activity-${index}`}>
                            <Icon size={15} />
                          </div>

                          <div>
                            <strong>{item.title}</strong>
                            <span>{item.detail}</span>
                            <small>{item.time}</small>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </section>

              <footer className="page-footer">
                <span>RIPPLE Intelligence Platform</span>

                <span>
                  <span className="demo-tag">DEMO ENVIRONMENT</span>
                  {' '}· Sample data for preview only
                </span>
              </footer>
            </>
          ) : (
            <div className="coming-panel">
              <div className="coming-icon">
                <Command size={25} />
              </div>

              <span className="eyebrow">RIPPLE WORKSPACE</span>

              <h2>{activePage}</h2>

              <p>
                This section is part of the product roadmap. We’ll build it
                as a fully functional module, connected to your workspace
                data.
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

function Metric({
  title,
  value,
  suffix,
  change,
  positive,
  detail,
  icon: Icon,
}: {
  title: string
  value: string
  suffix?: string
  change: string
  positive: boolean
  detail: string
  icon: ComponentType<{ size?: number }>
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className="metric-icon">
          <Icon size={17} />
        </div>
      </div>

      <div className="metric-value">
        {value}
        <small>{suffix}</small>
      </div>

      <div className="metric-bottom">
        <span className={positive ? 'change-positive' : 'change-negative'}>
          {positive ? (
            <ArrowUpRight size={14} />
          ) : (
            <ArrowDownRight size={14} />
          )}
          {change}
        </span>

        <span>{detail}</span>
      </div>
    </div>
  )
}

export default App

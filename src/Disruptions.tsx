import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, Clock3, Edit3, Loader2, Plus, RefreshCw, Search, X } from 'lucide-react'
import { supabase } from './lib/supabase'
import { useRippleAuth } from './auth/AuthContext'
import './disruptions.css'

type AssetType = 'supplier' | 'facility' | 'material' | 'route'

type Asset = {
  id: string
  name: string
  code?: string | null
  city?: string | null
}

type Disruption = {
  id: string
  name: string
  disruption_type: string
  affected_entity_type: AssetType
  affected_entity_id: string
  severity: string
  description: string | null
  starts_at: string
  ends_at: string | null
  status: string
  created_at: string
}

type DisruptionForm = {
  name: string
  disruption_type: string
  affected_entity_type: AssetType
  affected_entity_id: string
  severity: string
  description: string
  starts_at: string
  ends_at: string
  status: string
}

const types = [
  'supplier_failure',
  'facility_shutdown',
  'transport_delay',
  'material_shortage',
  'natural_disaster',
  'quality_issue',
  'other',
]

const labels: Record<string, string> = {
  supplier_failure: 'Supplier failure',
  facility_shutdown: 'Facility shutdown',
  transport_delay: 'Transport delay',
  material_shortage: 'Material shortage',
  natural_disaster: 'Natural disaster',
  quality_issue: 'Quality issue',
  other: 'Other',
}

const empty: DisruptionForm = {
  name: '',
  disruption_type: 'supplier_failure',
  affected_entity_type: 'supplier',
  affected_entity_id: '',
  severity: 'medium',
  description: '',
  starts_at: new Date().toISOString().slice(0, 16),
  ends_at: '',
  status: 'active',
}

export default function Disruptions() {
  const { workspace, user, role } = useRippleAuth()

  const [rows, setRows] = useState<Disruption[]>([])
  const [assets, setAssets] = useState<Record<AssetType, Asset[]>>({
    supplier: [],
    facility: [],
    material: [],
    route: [],
  })
  const [form, setForm] = useState<DisruptionForm>(empty)
  const [editing, setEditing] = useState<string | null>(null)
  const [modal, setModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const canEdit = ['owner', 'admin', 'analyst'].includes(role)

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true)
    }

    const [disruptionsResult, suppliersResult, facilitiesResult, materialsResult, routesResult] =
      await Promise.all([
        supabase
          .from('disruptions')
          .select('*')
          .eq('organization_id', workspace.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('suppliers')
          .select('id,name,code,city')
          .eq('organization_id', workspace.id)
          .neq('status', 'archived')
          .order('name'),
        supabase
          .from('facilities')
          .select('id,name,code,city')
          .eq('organization_id', workspace.id)
          .neq('status', 'archived')
          .order('name'),
        supabase
          .from('materials')
          .select('id,name,sku,category')
          .eq('organization_id', workspace.id)
          .neq('status', 'archived')
          .order('name'),
        supabase
          .from('routes')
          .select('id,name,code,transport_mode')
          .eq('organization_id', workspace.id)
          .neq('status', 'archived')
          .order('name'),
      ])

    if (disruptionsResult.error) {
      setError(disruptionsResult.error.message)
    } else {
      setRows((disruptionsResult.data ?? []) as Disruption[])
      setError('')
    }

    const assetError =
      suppliersResult.error?.message ??
      facilitiesResult.error?.message ??
      materialsResult.error?.message ??
      routesResult.error?.message

    if (assetError) {
      setError(currentError => currentError || assetError)
    }

    setAssets({
      supplier: (suppliersResult.data ?? []) as Asset[],
      facility: (facilitiesResult.data ?? []) as Asset[],
      material: (materialsResult.data ?? []) as Asset[],
      route: (routesResult.data ?? []) as Asset[],
    })

    setLoading(false)
  }, [workspace.id])

  useEffect(() => {
    void Promise.resolve().then(() => load(false))
  }, [load])

  const visible = useMemo(
    () =>
      rows.filter(
        disruption =>
          (filter === 'all' || disruption.status === filter) &&
          `${disruption.name} ${disruption.disruption_type} ${disruption.severity} ${disruption.status}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [rows, filter, search],
  )

  const assetName = (disruption: Disruption) =>
    assets[disruption.affected_entity_type]?.find(
      asset => asset.id === disruption.affected_entity_id,
    )?.name ?? 'Asset unavailable'

  function openNew() {
    setEditing(null)
    setForm({ ...empty, starts_at: new Date().toISOString().slice(0, 16) })
    setError('')
    setNotice('')
    setModal(true)
  }

  function openEdit(disruption: Disruption) {
    setEditing(disruption.id)
    setForm({
      name: disruption.name,
      disruption_type: disruption.disruption_type,
      affected_entity_type: disruption.affected_entity_type,
      affected_entity_id: disruption.affected_entity_id,
      severity: disruption.severity,
      description: disruption.description ?? '',
      starts_at: new Date(disruption.starts_at).toISOString().slice(0, 16),
      ends_at: disruption.ends_at
        ? new Date(disruption.ends_at).toISOString().slice(0, 16)
        : '',
      status: disruption.status,
    })
    setError('')
    setNotice('')
    setModal(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')

    if (!form.name.trim() || !form.affected_entity_id) {
      setError('Enter a name and select an affected asset.')
      setSaving(false)
      return
    }

    const start = new Date(form.starts_at)
    const end = form.ends_at ? new Date(form.ends_at) : null

    if (
      Number.isNaN(start.getTime()) ||
      (end !== null && (Number.isNaN(end.getTime()) || end < start))
    ) {
      setError('End time must be after the start time.')
      setSaving(false)
      return
    }

    const payload = {
      organization_id: workspace.id,
      name: form.name.trim(),
      disruption_type: form.disruption_type,
      affected_entity_type: form.affected_entity_type,
      affected_entity_id: form.affected_entity_id,
      severity: form.severity,
      description: form.description.trim() || null,
      starts_at: start.toISOString(),
      ends_at: end?.toISOString() ?? null,
      status: form.status,
    }

    const result = editing
      ? await supabase
          .from('disruptions')
          .update(payload)
          .eq('id', editing)
          .eq('organization_id', workspace.id)
      : await supabase
          .from('disruptions')
          .insert({ ...payload, created_by: user.id })

    if (result.error) {
      setError(result.error.message)
    } else {
      setModal(false)
      setNotice(editing ? 'Disruption updated.' : 'Disruption created.')
      await load()
    }

    setSaving(false)
  }

  async function setStatus(disruption: Disruption, status: string) {
    setError('')
    setNotice('')

    const result = await supabase
      .from('disruptions')
      .update({
        status,
        ends_at:
          status === 'resolved'
            ? new Date().toISOString()
            : disruption.ends_at,
      })
      .eq('id', disruption.id)
      .eq('organization_id', workspace.id)

    if (result.error) {
      setError(result.error.message)
    } else {
      setNotice(`Disruption marked ${status}.`)
      await load()
    }
  }

  const counts = {
    active: rows.filter(disruption => disruption.status === 'active').length,
    critical: rows.filter(
      disruption =>
        disruption.severity === 'critical' && disruption.status === 'active',
    ).length,
    resolved: rows.filter(disruption => disruption.status === 'resolved').length,
  }

  return (
    <section className="disruptions-module">
      <div className="dm-stats">
        <div>
          <strong>{rows.length}</strong>
          <span>Total disruptions</span>
        </div>
        <div>
          <strong>{counts.active}</strong>
          <span>Active</span>
        </div>
        <div>
          <strong>{counts.critical}</strong>
          <span>Critical active</span>
        </div>
        <div>
          <strong>{counts.resolved}</strong>
          <span>Resolved</span>
        </div>
      </div>

      <div className="dm-panel">
        <div className="dm-toolbar">
          <div>
            <h2>Disruption register</h2>
            <p>Workspace records linked to your supply network.</p>
          </div>
          <div className="dm-actions">
            <button className="dm-secondary" onClick={() => void load()}>
              <RefreshCw size={15} /> Refresh
            </button>
            {canEdit && (
              <button className="dm-primary" onClick={openNew}>
                <Plus size={16} /> New disruption
              </button>
            )}
          </div>
        </div>

        {notice && <div className="dm-notice">{notice}</div>}
        {error && <div className="dm-error">{error}</div>}

        <div className="dm-filters">
          <label>
            <Search size={15} />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search disruptions"
            />
          </label>
          <select value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="resolved">Resolved</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <div className="dm-empty">
            <Loader2 className="dm-spin" /> Loading disruptions…
          </div>
        ) : visible.length === 0 ? (
          <div className="dm-empty">
            <AlertTriangle size={24} />
            <strong>
              {rows.length ? 'No matching disruptions' : 'No disruptions recorded yet'}
            </strong>
            <span>
              {rows.length
                ? 'Try changing your search or status filter.'
                : 'Create a disruption to begin tracking an operational issue.'}
            </span>
            {canEdit && (
              <button className="dm-primary" onClick={openNew}>
                <Plus size={15} /> Create first disruption
              </button>
            )}
          </div>
        ) : (
          <div className="dm-table-wrap">
            <table className="dm-table">
              <thead>
                <tr>
                  <th>Disruption</th>
                  <th>Affected asset</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Start time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(disruption => (
                  <tr key={disruption.id}>
                    <td>
                      <strong>{disruption.name}</strong>
                      <small>
                        {labels[disruption.disruption_type] ??
                          disruption.disruption_type.replaceAll('_', ' ')}
                      </small>
                    </td>
                    <td>
                      {assetName(disruption)}
                      <small>{disruption.affected_entity_type}</small>
                    </td>
                    <td>
                      <span className={`dm-pill dm-${disruption.severity}`}>
                        {disruption.severity}
                      </span>
                    </td>
                    <td>
                      <span className={`dm-pill dm-${disruption.status}`}>
                        {disruption.status}
                      </span>
                    </td>
                    <td>{new Date(disruption.starts_at).toLocaleString()}</td>
                    <td>
                      <div className="dm-row-actions">
                        {canEdit && (
                          <button
                            title="Edit disruption"
                            onClick={() => openEdit(disruption)}
                          >
                            <Edit3 size={15} />
                          </button>
                        )}
                        {canEdit &&
                          disruption.status !== 'resolved' &&
                          disruption.status !== 'cancelled' && (
                            <button
                              onClick={() => void setStatus(disruption, 'resolved')}
                            >
                              Resolve
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="dm-foot">
          <Clock3 size={14} /> Disruption records are scoped to this workspace by
          Supabase Row Level Security.
        </div>
      </div>

      {modal && (
        <div
          className="dm-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setModal(false)
            }
          }}
        >
          <form className="dm-modal" onSubmit={save}>
            <div className="dm-modal-head">
              <div>
                <span>SUPPLY CHAIN EVENT</span>
                <h2>{editing ? 'Edit disruption' : 'New disruption'}</h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            {error && <div className="dm-error">{error}</div>}

            <label>
              Disruption name
              <input
                required
                maxLength={140}
                value={form.name}
                onChange={event =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="e.g. Supplier production delay"
              />
            </label>

            <div className="dm-form-grid">
              <label>
                Disruption type
                <select
                  value={form.disruption_type}
                  onChange={event =>
                    setForm({ ...form, disruption_type: event.target.value })
                  }
                >
                  {types.map(type => (
                    <option key={type} value={type}>
                      {labels[type]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Severity
                <select
                  value={form.severity}
                  onChange={event =>
                    setForm({ ...form, severity: event.target.value })
                  }
                >
                  {['low', 'medium', 'high', 'critical'].map(severity => (
                    <option key={severity}>{severity}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="dm-form-grid">
              <label>
                Affected asset type
                <select
                  value={form.affected_entity_type}
                  onChange={event =>
                    setForm({
                      ...form,
                      affected_entity_type: event.target.value as AssetType,
                      affected_entity_id: '',
                    })
                  }
                >
                  {(['supplier', 'facility', 'material', 'route'] as AssetType[]).map(
                    type => (
                      <option key={type} value={type}>
                        {type[0].toUpperCase() + type.slice(1)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Affected asset
                <select
                  required
                  value={form.affected_entity_id}
                  onChange={event =>
                    setForm({ ...form, affected_entity_id: event.target.value })
                  }
                >
                  <option value="">Select asset</option>
                  {assets[form.affected_entity_type].map(asset => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              Description
              <textarea
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={event =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Describe what happened and any known operational context."
              />
            </label>

            <div className="dm-form-grid">
              <label>
                Start time
                <input
                  type="datetime-local"
                  required
                  value={form.starts_at}
                  onChange={event =>
                    setForm({ ...form, starts_at: event.target.value })
                  }
                />
              </label>
              <label>
                Expected / actual end
                <input
                  type="datetime-local"
                  value={form.ends_at}
                  onChange={event =>
                    setForm({ ...form, ends_at: event.target.value })
                  }
                />
              </label>
            </div>

            <label>
              Status
              <select
                value={form.status}
                onChange={event =>
                  setForm({ ...form, status: event.target.value })
                }
              >
                {['draft', 'active', 'resolved', 'cancelled'].map(status => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>

            <div className="dm-modal-actions">
              <button
                type="button"
                className="dm-secondary"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
              <button className="dm-primary" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="dm-spin" size={15} /> Saving…
                  </>
                ) : (
                  'Save disruption'
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

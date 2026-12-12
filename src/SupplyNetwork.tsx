
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Archive,
  Building2,
  Boxes,
  CircleAlert,
  Edit3,
  Factory,
  Link2,
  Loader2,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Route,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import { useRippleAuth } from './auth/AuthContext'
import './supply-network.css'

type Tab =
  | 'suppliers'
  | 'facilities'
  | 'materials'
  | 'inventory'
  | 'routes'
  | 'supplier-materials'

type RowData = Record<string, string | number | boolean | null | undefined>

type Facility = {
  id: string
  name: string
  code: string | null
  facility_type: string
  status: string
  city: string | null
  country: string | null
}

type Material = {
  id: string
  name: string
  sku: string | null
  unit: string
  category: string | null
  status: string
}

type Supplier = {
  id: string
  name: string
  code: string | null
}

type Lookup = {
  id: string
  name: string
}

type Column = {
  key: string
  label: string
  type?: 'text' | 'number' | 'select'
  options?: string[]
  required?: boolean
  placeholder?: string
}

const tabs: {
  id: Tab
  label: string
  icon: typeof Factory
  table: string
  description: string
  columns: Column[]
}[] = [
  {
    id: 'suppliers',
    label: 'Suppliers',
    icon: Truck,
    table: 'suppliers',
    description: 'Organizations that provide goods, components or services.',
    columns: [
      { key: 'name', label: 'Supplier name', required: true },
      { key: 'code', label: 'Supplier code' },
      { key: 'country', label: 'Country' },
      { key: 'region', label: 'State / region' },
      { key: 'city', label: 'City' },
      { key: 'lead_time_days', label: 'Lead time (days)', type: 'number' },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: ['active', 'inactive', 'archived'],
        required: true,
      },
    ],
  },
  {
    id: 'facilities',
    label: 'Facilities',
    icon: Building2,
    table: 'facilities',
    description: 'Factories, warehouses and other operating locations.',
    columns: [
      { key: 'name', label: 'Facility name', required: true },
      { key: 'code', label: 'Facility code' },
      {
        key: 'facility_type',
        label: 'Facility type',
        required: true,
        placeholder: 'Factory, warehouse, distribution centre…',
      },
      { key: 'country', label: 'Country' },
      { key: 'region', label: 'State / region' },
      { key: 'city', label: 'City' },
      { key: 'latitude', label: 'Latitude', type: 'number' },
      { key: 'longitude', label: 'Longitude', type: 'number' },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: ['active', 'inactive', 'archived'],
        required: true,
      },
    ],
  },
  {
    id: 'materials',
    label: 'Materials',
    icon: Package,
    table: 'materials',
    description: 'Raw materials, components and other inventory items.',
    columns: [
      { key: 'name', label: 'Material name', required: true },
      { key: 'sku', label: 'SKU' },
      {
        key: 'unit',
        label: 'Unit of measure',
        required: true,
        placeholder: 'kg, units, litres…',
      },
      { key: 'category', label: 'Category' },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: ['active', 'inactive', 'archived'],
        required: true,
      },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Boxes,
    table: 'inventory',
    description: 'On-hand and reserved quantities by facility and material.',
    columns: [
      { key: 'facility_id', label: 'Facility', type: 'select', required: true },
      { key: 'material_id', label: 'Material', type: 'select', required: true },
      { key: 'on_hand', label: 'On hand', type: 'number', required: true },
      { key: 'reserved', label: 'Reserved', type: 'number', required: true },
    ],
  },
  {
    id: 'routes',
    label: 'Routes',
    icon: Route,
    table: 'routes',
    description: 'Transportation links between facilities.',
    columns: [
      { key: 'name', label: 'Route name', required: true },
      { key: 'code', label: 'Route code' },
      {
        key: 'origin_facility_id',
        label: 'Origin facility',
        type: 'select',
        required: true,
      },
      {
        key: 'destination_facility_id',
        label: 'Destination facility',
        type: 'select',
        required: true,
      },
      {
        key: 'transport_mode',
        label: 'Transport mode',
        type: 'select',
        options: ['road', 'rail', 'air', 'sea', 'multimodal'],
      },
      { key: 'lead_time_hours', label: 'Lead time (hours)', type: 'number' },
      { key: 'cost_estimate', label: 'Estimated cost', type: 'number' },
      { key: 'currency', label: 'Currency', placeholder: 'INR' },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: ['active', 'inactive', 'archived'],
        required: true,
      },
    ],
  },
  {
    id: 'supplier-materials',
    label: 'Supplier–Material Links',
    icon: Link2,
    table: 'supplier_materials',
    description: 'Connect suppliers to the materials they provide.',
    columns: [
      {
        key: 'supplier_id',
        label: 'Supplier',
        type: 'select',
        required: true,
      },
      {
        key: 'material_id',
        label: 'Material',
        type: 'select',
        required: true,
      },
    ],
  },
]

const emptyForm = (tab: Tab): Record<string, string> => {
  const config = tabs.find((item) => item.id === tab)!
  const result: Record<string, string> = {}

  config.columns.forEach((column) => {
    result[column.key] =
      column.key === 'status'
        ? 'active'
        : column.key === 'currency'
          ? 'INR'
          : column.key === 'reserved' || column.key === 'on_hand'
            ? '0'
            : ''
  })

  return result
}

function valueText(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}

export default function SupplyNetwork() {
  const { workspace, role } = useRippleAuth()

  const [tab, setTab] = useState<Tab>('suppliers')
  const [rows, setRows] = useState<RowData[]>([])
  const [facilities, setFacilities] = useState<Facility[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<RowData | null>(null)
  const [form, setForm] = useState<Record<string, string>>(emptyForm('suppliers'))

  const canEdit = ['owner', 'admin', 'analyst'].includes(role)
  const canDelete = ['owner', 'admin'].includes(role)

  const current = tabs.find((item) => item.id === tab)!

  const itemLabel =
    tab === 'inventory'
      ? 'inventory record'
      : tab === 'supplier-materials'
        ? 'supplier–material link'
        : ({
            suppliers: 'supplier',
            facilities: 'facility',
            materials: 'material',
            routes: 'route',
          } as Record<string, string>)[tab]

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setRows([])

    const [main, facilityResult, materialResult, supplierResult] =
      await Promise.all([
        supabase
          .from(current.table)
          .select('*')
          .eq('organization_id', workspace.id)
          .order(current.table === 'inventory' ? 'as_of' : 'created_at', {
            ascending: false,
          }),

        supabase
          .from('facilities')
          .select('id,name,code,facility_type,status,city,country')
          .eq('organization_id', workspace.id)
          .order('name'),

        supabase
          .from('materials')
          .select('id,name,sku,unit,category,status')
          .eq('organization_id', workspace.id)
          .order('name'),

        supabase
          .from('suppliers')
          .select('id,name,code')
          .eq('organization_id', workspace.id)
          .order('name'),
      ])

    if (main.error) {
      setError(main.error.message)
    } else {
      setRows((main.data ?? []) as RowData[])
    }

    if (facilityResult.error) {
      setError((previous) => previous || facilityResult.error.message)
    } else {
      setFacilities((facilityResult.data ?? []) as Facility[])
    }

    if (materialResult.error) {
      setError((previous) => previous || materialResult.error.message)
    } else {
      setMaterials((materialResult.data ?? []) as Material[])
    }

    if (supplierResult.error) {
      setError((previous) => previous || supplierResult.error.message)
    } else {
      setSuppliers((supplierResult.data ?? []) as Supplier[])
    }

    setLoading(false)
  }, [current.table, workspace.id])

  useEffect(() => {
  void Promise.resolve().then(() => load())
}, [load])

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return rows

    return rows.filter((row) => {
      const values = Object.values(row).map((value) =>
        String(value ?? '').toLowerCase(),
      )

      if (tab === 'supplier-materials') {
        const supplier = suppliers.find(
          (item) => item.id === row.supplier_id,
        )
        const material = materials.find(
          (item) => item.id === row.material_id,
        )

        values.push(supplier?.name.toLowerCase() ?? '')
        values.push(supplier?.code?.toLowerCase() ?? '')
        values.push(material?.name.toLowerCase() ?? '')
        values.push(material?.sku?.toLowerCase() ?? '')
      }

      return values.some((value) => value.includes(query))
    })
  }, [rows, search, tab, suppliers, materials])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm(tab))
    setError('')
    setNotice('')
    setModal(true)
  }

  function openEdit(row: RowData) {
    setEditing(row)

    const next = emptyForm(tab)

    current.columns.forEach((column) => {
      next[column.key] =
        row[column.key] === null || row[column.key] === undefined
          ? ''
          : String(row[column.key])
    })

    setForm(next)
    setError('')
    setNotice('')
    setModal(true)
  }

  function selectOptions(key: string): Lookup[] {
    if (key === 'supplier_id') {
      return suppliers.map((item) => ({
        id: item.id,
        name: `${item.name}${item.code ? ` · ${item.code}` : ''}`,
      }))
    }

    if (key.includes('facility')) {
      return facilities.map((item) => ({
        id: item.id,
        name: item.name,
      }))
    }

    if (key === 'material_id') {
      return materials.map((item) => ({
        id: item.id,
        name: `${item.name}${item.sku ? ` · ${item.sku}` : ''}`,
      }))
    }

    return []
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setSaving(true)
    setError('')
    setNotice('')

    const payload: Record<string, string | number | null> = {
      organization_id: workspace.id,
    }

    for (const column of current.columns) {
      const raw = form[column.key]?.trim() ?? ''

      if (column.required && !raw) {
        setError(`${column.label} is required.`)
        setSaving(false)
        return
      }

      if (column.type === 'number') {
        if (raw && !Number.isFinite(Number(raw))) {
          setError(`${column.label} must be a valid number.`)
          setSaving(false)
          return
        }

        payload[column.key] = raw === '' ? null : Number(raw)
      } else {
        payload[column.key] = raw === '' ? null : raw
      }
    }

    if (tab === 'inventory') {
      const onHand = Number(payload.on_hand ?? 0)
      const reserved = Number(payload.reserved ?? 0)

      if (onHand < 0 || reserved < 0 || reserved > onHand) {
        setError(
          'Inventory quantities must be non-negative, and reserved stock cannot exceed on-hand stock.',
        )
        setSaving(false)
        return
      }

      payload.as_of = new Date().toISOString()
    }

    if (
      tab === 'routes' &&
      payload.origin_facility_id === payload.destination_facility_id
    ) {
      setError('Origin and destination must be different facilities.')
      setSaving(false)
      return
    }

    const result = editing
      ? await supabase
          .from(current.table)
          .update(payload)
          .eq('id', String(editing.id))
          .eq('organization_id', workspace.id)
      : tab === 'inventory'
        ? await supabase
            .from('inventory')
            .upsert(payload, {
              onConflict: 'organization_id,facility_id,material_id',
            })
        : await supabase.from(current.table).insert(payload)

    if (result.error) {
      if (
        tab === 'supplier-materials' &&
        result.error.code === '23505'
      ) {
        setError(
          'This supplier is already linked to this material. Duplicate links are not allowed.',
        )
      } else {
        setError(result.error.message)
      }
    } else {
      setModal(false)
      setNotice(
        editing
          ? 'Record updated.'
          : tab === 'supplier-materials'
            ? 'Supplier–material link created.'
            : 'Record created.',
      )
      await load()
    }

    setSaving(false)
  }

  async function archiveRecord(row: RowData) {
    if (!canEdit || tab === 'supplier-materials') return

    if (
      !window.confirm(
        `Archive “${String(row.name ?? row.id)}”? This hides it from active operations but keeps its history.`,
      )
    ) {
      return
    }

    setError('')
    setNotice('')

    const result = await supabase
      .from(current.table)
      .update({ status: 'archived' })
      .eq('id', String(row.id))
      .eq('organization_id', workspace.id)

    if (result.error) {
      setError(result.error.message)
    } else {
      setNotice('Record archived.')
      await load()
    }
  }

  async function deleteMapping(row: RowData) {
    if (!canDelete || tab !== 'supplier-materials') return

    if (!window.confirm('Remove this supplier–material link?')) return

    setError('')
    setNotice('')

    const result = await supabase
      .from('supplier_materials')
      .delete()
      .eq('id', String(row.id))
      .eq('organization_id', workspace.id)

    if (result.error) {
      setError(result.error.message)
    } else {
      setNotice('Supplier–material link removed.')
      await load()
    }
  }

  function displayCell(row: RowData, key: string) {
    if (
      key === 'facility_id' ||
      key === 'origin_facility_id' ||
      key === 'destination_facility_id'
    ) {
      return (
        facilities.find((item) => item.id === row[key])?.name ??
        'Unknown facility'
      )
    }

    if (key === 'supplier_id') {
      return (
        suppliers.find((item) => item.id === row[key])?.name ??
        'Unknown supplier'
      )
    }

    if (key === 'material_id') {
      return (
        materials.find((item) => item.id === row[key])?.name ??
        'Unknown material'
      )
    }

    if (key === 'on_hand' || key === 'reserved') {
      return valueText(row[key])
    }

    if (key === 'status') {
      return (
        <span className={`sn-status sn-${String(row.status)}`}>
          {String(row.status)}
        </span>
      )
    }

    return valueText(row[key])
  }

  const visibleColumns =
    tab === 'supplier-materials'
      ? [
          { key: 'supplier_id', label: 'Supplier' },
          { key: 'material_id', label: 'Material' },
          { key: 'created_at', label: 'Added' },
        ]
      : tab === 'inventory'
        ? [
            { key: 'facility_id', label: 'Facility' },
            { key: 'material_id', label: 'Material' },
            { key: 'on_hand', label: 'On hand' },
            { key: 'reserved', label: 'Reserved' },
            { key: 'available', label: 'Available' },
            { key: 'as_of', label: 'Last updated' },
          ]
        : tab === 'routes'
          ? [
              { key: 'name', label: 'Route' },
              { key: 'origin_facility_id', label: 'Origin' },
              { key: 'destination_facility_id', label: 'Destination' },
              { key: 'transport_mode', label: 'Mode' },
              { key: 'lead_time_hours', label: 'Lead time (h)' },
              { key: 'status', label: 'Status' },
            ]
          : tab === 'suppliers'
            ? [
                { key: 'name', label: 'Supplier' },
                { key: 'code', label: 'Code' },
                { key: 'city', label: 'City' },
                { key: 'country', label: 'Country' },
                { key: 'lead_time_days', label: 'Lead time (days)' },
                { key: 'status', label: 'Status' },
              ]
            : tab === 'facilities'
              ? [
                  { key: 'name', label: 'Facility' },
                  { key: 'code', label: 'Code' },
                  { key: 'facility_type', label: 'Type' },
                  { key: 'city', label: 'City' },
                  { key: 'country', label: 'Country' },
                  { key: 'status', label: 'Status' },
                ]
              : [
                  { key: 'name', label: 'Material' },
                  { key: 'sku', label: 'SKU' },
                  { key: 'category', label: 'Category' },
                  { key: 'unit', label: 'Unit' },
                  { key: 'status', label: 'Status' },
                ]

  const actionColumnVisible =
    tab === 'supplier-materials' ? canDelete : canEdit

  return (
    <section className="supply-module">
      <div className="sn-overview-strip">
        <div>
          <strong>{rows.length}</strong>
          <span>{current.label.toLowerCase()} records</span>
        </div>

        <div>
          <strong>
            {tab === 'supplier-materials'
              ? rows.length
              : rows.filter(
                  (row) => row.status === 'active' || tab === 'inventory',
                ).length}
          </strong>
          <span>active / tracked</span>
        </div>

        <div>
          <strong>{role}</strong>
          <span>your workspace role</span>
        </div>
      </div>

      <div className="sn-card">
        <div className="sn-tabs" role="tablist" aria-label="Supply network data">
          {tabs.map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.id}
                className={tab === item.id ? 'selected' : ''}
                onClick={() => {
                  setTab(item.id)
                  setSearch('')
                  setNotice('')
                  setError('')
                }}
                role="tab"
                aria-selected={tab === item.id}
              >
                <Icon size={16} />
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="sn-toolbar">
          <div>
            <h2>{current.label}</h2>
            <p>{current.description}</p>
          </div>

          <div className="sn-toolbar-actions">
            <label className="sn-search">
              <Search size={15} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${current.label.toLowerCase()}…`}
              />
            </label>

            <button
              className="sn-refresh"
              onClick={() => void load()}
              disabled={loading}
              title="Refresh"
            >
              <RefreshCw size={15} />
            </button>

            {canEdit && (
              <button className="sn-primary" onClick={openCreate}>
                <Plus size={15} />
                Add{' '}
                {tab === 'inventory'
                  ? 'stock'
                  : tab === 'supplier-materials'
                    ? 'link'
                    : itemLabel}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="sn-alert sn-error">
            <CircleAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        {notice && <div className="sn-alert sn-success">{notice}</div>}

        {tab === 'inventory' && (
          <div className="sn-info">
            Available stock is calculated as on-hand minus reserved. Inventory
            is tracked per facility and material.
          </div>
        )}

        {tab === 'supplier-materials' && (
          <div className="sn-info">
            Each link associates one supplier with one material. It does not
            mean the supplier is the exclusive source of that material.
          </div>
        )}

        {loading ? (
          <div className="sn-loading">
            <Loader2 className="sn-spin" size={22} />
            Loading {current.label.toLowerCase()}…
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="sn-empty">
            <div>
              <Package size={25} />
            </div>

            <h3>
              {search
                ? 'No matching records'
                : `No ${current.label.toLowerCase()} yet`}
            </h3>

            <p>
              {search
                ? 'Try a different search term.'
                : tab === 'supplier-materials'
                  ? 'Add a link to connect an existing supplier with an existing material. You must create suppliers and materials first.'
                  : `Add your first ${itemLabel} to start building this workspace's supply network.`}
            </p>

            {canEdit && !search && (
              <button className="sn-primary" onClick={openCreate}>
                <Plus size={15} />
                Add first {tab === 'supplier-materials' ? 'link' : itemLabel}
              </button>
            )}
          </div>
        ) : (
          <div className="sn-table-wrap">
            <table className="sn-table">
              <thead>
                <tr>
                  {visibleColumns.map((column) => (
                    <th key={column.key}>{column.label}</th>
                  ))}

                  {actionColumnVisible && (
                    <th className="sn-actions-heading">Actions</th>
                  )}
                </tr>
              </thead>

              <tbody>
                {filteredRows.map((row) => (
                  <tr key={String(row.id)}>
                    {visibleColumns.map((column) => (
                      <td key={column.key}>
                        {column.key === 'available'
                          ? Math.max(
                              0,
                              Number(row.on_hand ?? 0) -
                                Number(row.reserved ?? 0),
                            ).toLocaleString()
                          : column.key === 'as_of' ||
                              column.key === 'created_at'
                            ? row[column.key]
                              ? new Date(
                                  String(row[column.key]),
                                ).toLocaleString()
                              : '—'
                            : displayCell(row, column.key)}
                      </td>
                    ))}

                    {actionColumnVisible && (
                      <td>
                        <div className="sn-row-actions">
                          {tab === 'supplier-materials' ? (
                            <button
                              onClick={() => void deleteMapping(row)}
                              title="Remove link"
                              aria-label="Remove supplier-material link"
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => openEdit(row)}
                                title="Edit record"
                                aria-label="Edit record"
                              >
                                <Edit3 size={15} />
                              </button>

                              {tab !== 'inventory' &&
                                row.status !== 'archived' && (
                                  <button
                                    onClick={() => void archiveRecord(row)}
                                    title="Archive record"
                                    aria-label="Archive record"
                                  >
                                    <Archive size={15} />
                                  </button>
                                )}
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="sn-card-footer">
          <span>
            Data is scoped to <strong>{workspace.name}</strong> by Supabase Row
            Level Security.
          </span>
          <span>
            {filteredRows.length} shown · {rows.length} total
          </span>
        </div>
      </div>

      {modal && (
        <div
          className="sn-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal(false)
          }}
        >
          <div
            className="sn-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sn-modal-title"
          >
            <div className="sn-modal-head">
              <div>
                <h2 id="sn-modal-title">
                  {editing ? 'Edit' : 'Add'} {itemLabel}
                </h2>
                <p>Changes are saved to your workspace database.</p>
              </div>

              <button
                onClick={() => setModal(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={(event) => void saveRecord(event)}>
              <div className="sn-form-grid">
                {current.columns.map((column) => (
                  <label className="sn-field" key={column.key}>
                    <span>
                      {column.label}
                      {column.required && <i> *</i>}
                    </span>

                    {column.type === 'select' &&
                      (column.options ? (
                        <select
                          required={column.required}
                          value={form[column.key] ?? ''}
                          onChange={(event) =>
                            setForm((old) => ({
                              ...old,
                              [column.key]: event.target.value,
                            }))
                          }
                        >
                          <option value="">Select…</option>

                          {column.options.map((option) => (
                            <option key={option} value={option}>
                              {option[0].toUpperCase() + option.slice(1)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          required={column.required}
                          value={form[column.key] ?? ''}
                          onChange={(event) =>
                            setForm((old) => ({
                              ...old,
                              [column.key]: event.target.value,
                            }))
                          }
                        >
                          <option value="">Select…</option>

                          {selectOptions(column.key).map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                      ))}

                    {column.type !== 'select' && (
                      <input
                        type={column.type === 'number' ? 'number' : 'text'}
                        step={column.type === 'number' ? 'any' : undefined}
                        min={column.type === 'number' ? '0' : undefined}
                        required={column.required}
                        value={form[column.key] ?? ''}
                        placeholder={column.placeholder ?? ''}
                        onChange={(event) =>
                          setForm((old) => ({
                            ...old,
                            [column.key]: event.target.value,
                          }))
                        }
                      />
                    )}
                  </label>
                ))}
              </div>

              {tab === 'routes' && (
                <p className="sn-form-note">
                  <MapPin size={14} />
                  Both facilities must belong to this workspace.
                </p>
              )}

              {tab === 'inventory' && (
                <p className="sn-form-note">
                  <Boxes size={14} />
                  Reserved quantity cannot exceed on-hand quantity.
                </p>
              )}

              {tab === 'supplier-materials' && (
                <p className="sn-form-note">
                  <Link2 size={14} />
                  Select an existing supplier and an existing material.
                </p>
              )}

              <div className="sn-modal-actions">
                <button
                  type="button"
                  className="sn-cancel"
                  onClick={() => setModal(false)}
                >
                  Cancel
                </button>

                <button
                  className="sn-primary"
                  type="submit"
                  disabled={saving}
                >
                  {saving && <Loader2 className="sn-spin" size={15} />}
                  {saving
                    ? 'Saving…'
                    : editing
                      ? 'Save changes'
                      : tab === 'supplier-materials'
                        ? 'Create link'
                        : 'Create record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}

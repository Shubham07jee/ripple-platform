import './data-imports.css'
import { useState } from 'react'
import { supabase } from './lib/supabase'
import { useRippleAuth } from './auth/AuthContext'

type ImportType = 'suppliers' | 'facilities' | 'materials' | 'inventory' | 'routes'
type CsvRow = Record<string, string>

const importOptions: {
  value: ImportType
  label: string
  description: string
  headers: string[]
}[] = [
  {
    value: 'suppliers',
    label: 'Suppliers',
    description: 'Supplier names, codes, locations and lead times.',
    headers: ['name', 'code', 'country', 'region', 'city', 'lead_time_days', 'status'],
  },
  {
    value: 'facilities',
    label: 'Facilities',
    description: 'Warehouses, factories and other operating locations.',
    headers: ['name', 'code', 'facility_type', 'country', 'region', 'city', 'latitude', 'longitude', 'status'],
  },
  {
    value: 'materials',
    label: 'Materials',
    description: 'Materials, SKUs, units and categories.',
    headers: ['name', 'sku', 'unit', 'category', 'status'],
  },
  {
    value: 'inventory',
    label: 'Inventory',
    description: 'Stock quantities linked to facility codes and material SKUs.',
    headers: ['facility_code', 'material_sku', 'on_hand', 'reserved', 'as_of'],
  },
  {
    value: 'routes',
    label: 'Routes',
    description: 'Transport routes linked to facility codes.',
    headers: [
      'name',
      'code',
      'origin_facility_code',
      'destination_facility_code',
      'transport_mode',
      'lead_time_hours',
      'cost_estimate',
      'currency',
      'status',
    ],
  },
]

function parseCsv(content: string): string[][] {
  const text = content.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    const next = text[i + 1]

    if (char === '"' && quoted && next === '"') {
      cell += '"'
      i++
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(cell.trim())
      cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') i++
      row.push(cell.trim())
      if (row.some(value => value !== '')) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }

  row.push(cell.trim())
  if (row.some(value => value !== '')) rows.push(row)

  if (quoted) throw new Error('The CSV contains an unclosed quotation mark.')

  return rows
}

function numberValue(value: string, field: string, rowNumber: number): number | null {
  if (!value.trim()) return null

  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error(`Row ${rowNumber}: ${field} must be a valid number.`)
  }

  return parsed
}

function optionalText(row: CsvRow, field: string): string | undefined {
  const value = row[field]?.trim()
  return value ? value : undefined
}

function requiredText(row: CsvRow, field: string, rowNumber: number): string {
  const value = row[field]?.trim()
  if (!value) throw new Error(`Row ${rowNumber}: ${field} is required.`)
  return value
}

function statusValue(row: CsvRow): string {
  const status = optionalText(row, 'status')?.toLowerCase()
  if (!status) return 'active'
  if (!['active', 'inactive', 'archived'].includes(status)) {
    throw new Error('Status must be active, inactive or archived.')
  }
  return status
}

export default function DataImports() {
  const { workspace, role } = useRippleAuth()

  const [type, setType] = useState<ImportType>('suppliers')
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<CsvRow[]>([])
  const [headers, setHeaders] = useState<string[]>([])
  const [fileError, setFileError] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<{
    inserted: number
    failed: { row: number; message: string }[]
  } | null>(null)

  const selectedOption = importOptions.find(option => option.value === type)!
  const canImport = ['owner', 'admin', 'analyst'].includes(role)

  function clearFile() {
    setFileName('')
    setRows([])
    setHeaders([])
    setFileError('')
    setResult(null)
  }

  async function handleFile(file?: File) {
    clearFile()
    if (!file) return

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setFileError('Please select a CSV file.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError('The file is too large. Maximum size is 5 MB.')
      return
    }

    try {
      const parsed = parseCsv(await file.text())

      if (parsed.length < 2) {
        throw new Error('The CSV must contain a header and at least one data row.')
      }

      const fileHeaders = parsed[0].map(header => header.trim().toLowerCase())

      if (fileHeaders.some(header => !header)) {
        throw new Error('The CSV contains an empty column heading.')
      }

      if (new Set(fileHeaders).size !== fileHeaders.length) {
        throw new Error('The CSV contains duplicate column headings.')
      }

      const missingHeaders = selectedOption.headers.filter(
        header => !fileHeaders.includes(header),
      )

      if (missingHeaders.length) {
        throw new Error(
          `Missing required CSV columns: ${missingHeaders.join(', ')}`,
        )
      }

      const dataRows = parsed.slice(1).map(values => {
        const record: CsvRow = {}
        fileHeaders.forEach((header, index) => {
          record[header] = values[index] ?? ''
        })
        return record
      })

      if (dataRows.length > 500) {
        throw new Error('Maximum 500 records per import. Split your CSV into smaller files.')
      }

      setFileName(file.name)
      setHeaders(fileHeaders)
      setRows(dataRows)
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Could not read this CSV file.')
    }
  }

  async function buildPayload(
    row: CsvRow,
    rowNumber: number,
    facilityMap: Map<string, string>,
    materialMap: Map<string, string>,
  ): Promise<Record<string, unknown>> {
    const organization_id = workspace.id

    if (type === 'suppliers') {
      const leadTime = numberValue(row.lead_time_days, 'lead_time_days', rowNumber)
      if (leadTime !== null && leadTime < 0) {
        throw new Error(`Row ${rowNumber}: lead_time_days cannot be negative.`)
      }

      return {
        organization_id,
        name: requiredText(row, 'name', rowNumber),
        code: optionalText(row, 'code') ?? null,
        country: optionalText(row, 'country') ?? null,
        region: optionalText(row, 'region') ?? null,
        city: optionalText(row, 'city') ?? null,
        lead_time_days: leadTime,
        status: statusValue(row),
      }
    }

    if (type === 'facilities') {
      const latitude = numberValue(row.latitude, 'latitude', rowNumber)
      const longitude = numberValue(row.longitude, 'longitude', rowNumber)

      if (latitude !== null && (latitude < -90 || latitude > 90)) {
        throw new Error(`Row ${rowNumber}: latitude must be between -90 and 90.`)
      }
      if (longitude !== null && (longitude < -180 || longitude > 180)) {
        throw new Error(`Row ${rowNumber}: longitude must be between -180 and 180.`)
      }

      return {
        organization_id,
        name: requiredText(row, 'name', rowNumber),
        code: optionalText(row, 'code') ?? null,
        facility_type: requiredText(row, 'facility_type', rowNumber),
        country: optionalText(row, 'country') ?? null,
        region: optionalText(row, 'region') ?? null,
        city: optionalText(row, 'city') ?? null,
        latitude,
        longitude,
        status: statusValue(row),
      }
    }

    if (type === 'materials') {
      return {
        organization_id,
        name: requiredText(row, 'name', rowNumber),
        sku: optionalText(row, 'sku') ?? null,
        unit: requiredText(row, 'unit', rowNumber),
        category: optionalText(row, 'category') ?? null,
        status: statusValue(row),
      }
    }

    if (type === 'inventory') {
      const facilityCode = requiredText(row, 'facility_code', rowNumber)
      const materialSku = requiredText(row, 'material_sku', rowNumber)
      const facilityId = facilityMap.get(facilityCode)
      const materialId = materialMap.get(materialSku)

      if (!facilityId) {
        throw new Error(`Row ${rowNumber}: facility code "${facilityCode}" was not found in this workspace.`)
      }
      if (!materialId) {
        throw new Error(`Row ${rowNumber}: material SKU "${materialSku}" was not found in this workspace.`)
      }

      const onHand = numberValue(row.on_hand, 'on_hand', rowNumber)
      const reserved = numberValue(row.reserved, 'reserved', rowNumber)

      if (onHand === null || onHand < 0) {
        throw new Error(`Row ${rowNumber}: on_hand must be zero or greater.`)
      }
      if (reserved === null || reserved < 0 || reserved > onHand) {
        throw new Error(`Row ${rowNumber}: reserved must be between zero and on_hand.`)
      }

      const asOf = optionalText(row, 'as_of')
      if (asOf && Number.isNaN(Date.parse(asOf))) {
        throw new Error(`Row ${rowNumber}: as_of must be a valid date or timestamp.`)
      }

      return {
        organization_id,
        facility_id: facilityId,
        material_id: materialId,
        on_hand: onHand,
        reserved,
        ...(asOf ? { as_of: asOf } : {}),
      }
    }

    const originCode = optionalText(row, 'origin_facility_code')
    const destinationCode = optionalText(row, 'destination_facility_code')
    const originId = originCode ? facilityMap.get(originCode) : null
    const destinationId = destinationCode ? facilityMap.get(destinationCode) : null

    if (originCode && !originId) {
      throw new Error(`Row ${rowNumber}: origin facility "${originCode}" was not found in this workspace.`)
    }
    if (destinationCode && !destinationId) {
      throw new Error(`Row ${rowNumber}: destination facility "${destinationCode}" was not found in this workspace.`)
    }

    const leadTime = numberValue(row.lead_time_hours, 'lead_time_hours', rowNumber)
    const cost = numberValue(row.cost_estimate, 'cost_estimate', rowNumber)

    if (leadTime !== null && leadTime < 0) {
      throw new Error(`Row ${rowNumber}: lead_time_hours cannot be negative.`)
    }
    if (cost !== null && cost < 0) {
      throw new Error(`Row ${rowNumber}: cost_estimate cannot be negative.`)
    }

    return {
      organization_id,
      name: requiredText(row, 'name', rowNumber),
      code: optionalText(row, 'code') ?? null,
      origin_facility_id: originId,
      destination_facility_id: destinationId,
      transport_mode: optionalText(row, 'transport_mode') ?? null,
      lead_time_hours: leadTime,
      cost_estimate: cost,
      currency: optionalText(row, 'currency') ?? 'INR',
      status: statusValue(row),
    }
  }

  async function startImport() {
    if (!canImport || !rows.length || importing) return

    setImporting(true)
    setResult(null)

    let inserted = 0
    const failed: { row: number; message: string }[] = []

    try {
      const facilityMap = new Map<string, string>()
      const materialMap = new Map<string, string>()

      if (type === 'inventory' || type === 'routes') {
        const { data, error } = await supabase
          .from('facilities')
          .select('id, code')
          .eq('organization_id', workspace.id)

        if (error) throw error

        for (const item of data ?? []) {
          if (item.code) facilityMap.set(item.code, item.id)
        }
      }

      if (type === 'inventory') {
        const { data, error } = await supabase
          .from('materials')
          .select('id, sku')
          .eq('organization_id', workspace.id)

        if (error) throw error

        for (const item of data ?? []) {
          if (item.sku) materialMap.set(item.sku, item.id)
        }
      }

      for (let index = 0; index < rows.length; index++) {
        try {
          const payload = await buildPayload(
            rows[index],
            index + 2,
            facilityMap,
            materialMap,
          )

          const { error } = await supabase
            .from(type)
            .insert(payload)

          if (error) {
            failed.push({
              row: index + 2,
              message: error.message,
            })
          } else {
            inserted++
          }
        } catch (error) {
          failed.push({
            row: index + 2,
            message: error instanceof Error ? error.message : 'Invalid row.',
          })
        }
      }

      setResult({ inserted, failed })
    } catch (error) {
      setFileError(
        error instanceof Error ? error.message : 'Could not start the import.',
      )
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="data-imports">
      <div className="data-imports-heading">
        <div>
          <h2>Import your data</h2>
          <p>Upload CSV files to add records to your active workspace.</p>
        </div>
        <span className="data-imports-workspace">
          Workspace: {workspace.name}
        </span>
      </div>

      {!canImport && (
        <div className="data-imports-alert">
          Your current role is read-only. Ask a workspace owner or admin for
          import permissions.
        </div>
      )}

      <section className="data-imports-card">
        <h3>1. Choose what to import</h3>
        <div className="data-imports-options">
          {importOptions.map(option => (
            <button
              type="button"
              key={option.value}
              className={`data-import-option ${type === option.value ? 'selected' : ''}`}
              onClick={() => {
                setType(option.value)
                clearFile()
              }}
              disabled={importing}
            >
              <strong>{option.label}</strong>
              <span>{option.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="data-imports-card">
        <h3>2. Upload your CSV file</h3>
        <p className="data-imports-muted">
          Your CSV must contain these column headings:
        </p>
        <div className="data-imports-headers">
          {selectedOption.headers.map(header => (
            <code key={header}>{header}</code>
          ))}
        </div>

        <label className="data-imports-upload">
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={!canImport || importing}
            onChange={event => handleFile(event.target.files?.[0])}
          />
          <strong>{fileName || 'Choose a CSV file'}</strong>
          <span>CSV format · Maximum 5 MB · Maximum 500 records</span>
        </label>

        {fileError && <p className="data-imports-error">{fileError}</p>}
      </section>

      {rows.length > 0 && (
        <section className="data-imports-card">
          <div className="data-imports-preview-heading">
            <div>
              <h3>3. Preview your data</h3>
              <p className="data-imports-muted">
                {rows.length} records found in {fileName}. Showing up to 8.
              </p>
            </div>
            <button
              type="button"
              className="data-imports-clear"
              onClick={clearFile}
              disabled={importing}
            >
              Remove file
            </button>
          </div>

          <div className="data-imports-table-wrap">
            <table className="data-imports-table">
              <thead>
                <tr>
                  {headers.map(header => <th key={header}>{header}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 8).map((row, index) => (
                  <tr key={index}>
                    {headers.map(header => (
                      <td key={header}>{row[header] || '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="data-imports-warning">
            Imports only add new records. Existing records are never updated or
            deleted. Duplicate codes and invalid references will be rejected.
          </p>

          <button
            type="button"
            className="data-imports-submit"
            onClick={startImport}
            disabled={!canImport || importing}
          >
            {importing ? 'Importing records...' : `Import ${rows.length} records`}
          </button>
        </section>
      )}

      {result && (
        <section className="data-imports-card">
          <h3>Import results</h3>
          <div className="data-imports-result">
            <strong>{result.inserted}</strong> records imported successfully.
          </div>

          {result.failed.length > 0 && (
            <>
              <p className="data-imports-error">
                {result.failed.length} records could not be imported:
              </p>
              <div className="data-imports-failures">
                {result.failed.map((failure, index) => (
                  <div key={`${failure.row}-${index}`}>
                    <strong>CSV row {failure.row}:</strong> {failure.message}
                  </div>
                ))}
              </div>
            </>
          )}

          {result.failed.length === 0 && (
            <p className="data-imports-success">
              All records were imported successfully.
            </p>
          )}
        </section>
      )}
    </div>
  )
}

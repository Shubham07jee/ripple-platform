import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  Play,
  RefreshCw,
  Boxes,
  Network,
  ShieldAlert,
  ChevronRight,
  Link2,
  Factory,
  ClipboardCheck,
} from 'lucide-react'
import {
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
import { supabase } from './lib/supabase'
import { useRippleAuth } from './auth/AuthContext'
import './simulations.css'

type Disruption = {
  id: string
  name: string
  disruption_type: string
  affected_entity_type: string
  affected_entity_id: string
  severity: string
  status: string
  starts_at: string
}

type AffectedAsset = {
  id: string
  name: string
  type: string
}

type InventorySnapshot = {
  total_records?: number
  total_on_hand?: number
  total_reserved?: number
  total_available?: number
  related_records?: number
  related_available?: number
  relationship_matched?: boolean
  records?: number
  on_hand?: number
  reserved?: number
  available?: number
  assessment_note?: string
}

type NetworkCounts = {
  suppliers?: number
  facilities?: number
  materials?: number
  routes?: number
  inventory?: number
  supplier_material_links?: number
}

type SupplierMaterialDependency = {
  applicable?: boolean
  linked_materials?: number
  link_records?: number
  related_inventory_records?: number
  related_available?: number
  assessment_note?: string
  linked_material_details?: FacilityMaterialBreakdown[]
}

type FacilityExposureSummary = {
  applicable?: boolean
  exposed_facilities?: number
  inventory_records?: number
  total_on_hand?: number
  total_available?: number
  assessment_note?: string
  facility_details?: FacilityExposure[]
}

type FacilityRiskSummary = {
  applicable?: boolean
  assessment_note?: string
  attention_counts?: {
    high?: number
    elevated?: number
    routine?: number
    unverified?: number
  }
  facility_details?: FacilityRiskAssessment[]
}

type NetworkImpactFacility = {
  id: string
  name: string
  city: string | null
  status: string
  relationship: 'directly_disrupted' | 'inventory_holding_location' | 'route_endpoint'
}

type NetworkImpactRoute = {
  id: string
  name: string
  status: string
  origin_facility_id: string | null
  destination_facility_id: string | null
  origin_facility_name: string
  destination_facility_name: string
  lead_time_hours: number | null
  relationship: 'directly_disrupted' | 'connected_to_disrupted_facility'
}

type NetworkImpactMaterial = {
  id: string
  name: string
  unit: string
  status: string
}

type NetworkImpactSummary = {
  method?: string
  affected_facility_count?: number
  affected_route_count?: number
  affected_material_count?: number
  affected_facilities?: NetworkImpactFacility[]
  affected_routes?: NetworkImpactRoute[]
  affected_materials?: NetworkImpactMaterial[]
  related_inventory?: {
    records?: number
    on_hand?: number
    reserved?: number
    available?: number
    context_only?: boolean
    note?: string
  }
  relationship_note?: string
}

type InventoryMaterialComparison = {
  material_id: string
  material_name: string
  unit: string
  baseline_records: number
  baseline_on_hand: number
  baseline_reserved: number
  baseline_available: number
  exposed_records: number
  exposed_on_hand: number
  exposed_reserved: number
  exposed_available: number
  outside_exposure_available: number
  exposure_percent: number | null
  workspace_baseline_available: number
  workspace_outside_facility_available: number
  workspace_exposure_percent: number | null
}

type InventoryComparison = {
  method: 'recorded_relationship_exposure'
  status: 'calculated' | 'no_matching_materials' | 'not_applicable'
  baseline_material_count: number
  exposed_material_count: number
  materials: InventoryMaterialComparison[]
  note: string
}

type SimulationSummary = {
  assessment_type?: string
  severity?: string
  affected_asset_type?: string
  affected_asset_id?: string
  affected_asset_name?: string
  directly_affected_assets?: AffectedAsset[]
  network_counts?: NetworkCounts
  inventory_snapshot?: InventorySnapshot | null
  inventory_comparison?: InventoryComparison | null
  supplier_material_dependency?: SupplierMaterialDependency | null
  facility_exposure?: FacilityExposureSummary | null
  facility_risk_assessment?: FacilityRiskSummary | null
  network_impact?: NetworkImpactSummary | null
  limitations?: string[]
}

type SimulationInputSnapshot = {
  disruption?: Disruption | null
  [key: string]: unknown
}

type Run = {
  id: string
  scenario_id: string | null
  status: string
  summary: SimulationSummary
  created_at: string
  input_snapshot: SimulationInputSnapshot
}

type Scenario = {
  id: string
  name: string
  description: string | null
  created_at: string
}

type SupplierMaterialLink = {
  id: string
  supplier_id: string
  material_id: string
}

type Material = {
  id: string
  name: string
  status: string
  unit: string
}

type Facility = {
  id: string
  name: string
  status: string
  city: string | null
}

type InventoryRow = {
  id: string
  facility_id: string
  material_id: string
  on_hand: number
  reserved: number
}

type FacilityMaterialBreakdown = {
  material_id: string
  material_name: string
  unit: string
  inventory_records: number
  on_hand: number
  reserved: number
  available: number
}

type FacilityExposure = {
  facility_id: string
  facility_name: string
  city: string | null
  facility_status: string
  inventory_records: number
  affected_material_count: number
  affected_materials: string[]
  material_breakdown: FacilityMaterialBreakdown[]
  on_hand: number
  reserved: number
  available: number
}

type FacilityRiskAssessment = {
  facility_id: string
  facility_name: string
  city: string | null
  facility_status: string
  attention_level: 'high' | 'elevated' | 'routine' | 'unverified'
  attention_label: string
  exposure_records: number
  affected_material_count: number
  affected_materials: string[]
  reason: string
  recommended_check: string
}

const severityWeight: Record<string, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
}

const assetLabel: Record<string, string> = {
  supplier: 'Supplier',
  facility: 'Facility',
  material: 'Material',
  route: 'Route',
}

const severityColors: Record<string, string> = {
  low: '#16a36a',
  medium: '#d69b28',
  high: '#e47735',
  critical: '#d64b55',
}

const asNumber = (v: unknown) =>
  Number.isFinite(Number(v)) ? Number(v) : 0

// Facility attention is classified from the saved facility status.
// Inventory exposure is shown as context; it does not independently
// increase the facility's operational risk classification.
const classifyFacilityStatus = (
  status: string | null | undefined
): Pick<
  FacilityRiskAssessment,
  'attention_level' | 'attention_label' | 'reason' | 'recommended_check'
> => {
  const normalized = String(status ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')

  const highAttentionStatuses = [
    'inactive',
    'closed',
    'blocked',
    'suspended',
    'shutdown',
    'shut_down',
    'non_operational',
    'decommissioned',
  ]

  const elevatedStatuses = [
    'maintenance',
    'under_maintenance',
    'limited',
    'degraded',
    'restricted',
    'partially_operational',
  ]

  const routineStatuses = [
    'active',
    'operational',
    'enabled',
    'running',
    'open',
  ]

  if (highAttentionStatuses.includes(normalized)) {
    return {
      attention_level: 'high',
      attention_label: 'High attention',
      reason: `The saved facility status is "${status}". This status may indicate that normal operations are unavailable or restricted.`,
      recommended_check:
        'Confirm the facility’s current operating status and whether the recorded inventory is accessible. Verify an alternative facility or supply arrangement if needed.',
    }
  }

  if (elevatedStatuses.includes(normalized)) {
    return {
      attention_level: 'elevated',
      attention_label: 'Elevated attention',
      reason: `The saved facility status is "${status}". Maintenance or operating restrictions may affect how inventory can be used.`,
      recommended_check:
        'Confirm the maintenance or restriction period, inventory accessibility, and whether material can be handled at another facility.',
    }
  }

  if (routineStatuses.includes(normalized)) {
    return {
      attention_level: 'routine',
      attention_label: 'Routine review',
      reason: `The saved facility status is "${status}". The record indicates normal or active operations, while supplier-linked inventory exposure still warrants review.`,
      recommended_check:
        'Verify current stock, reserved quantities, material requirements, and whether another supplier can provide the linked materials.',
    }
  }

  return {
    attention_level: 'unverified',
    attention_label: 'Status unverified',
    reason: status
      ? `The saved facility status "${status}" is not covered by the assessment rules.`
      : 'No facility status is recorded.',
    recommended_check:
      'Verify and update the facility status before relying on this assessment for an operational decision.',
  }
}

const attentionColors: Record<string, string> = {
  high: '#d64b55',
  elevated: '#e47735',
  routine: '#16a36a',
  unverified: '#8992a3',
}

export default function Simulations() {
  const { workspace, user, role } = useRippleAuth()

  const [disruptions, setDisruptions] = useState<Disruption[]>([])
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [selected, setSelected] = useState('')
  const [activeRun, setActiveRun] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [creatingRecoveryPlan, setCreatingRecoveryPlan] = useState(false)

  const canEdit = ['owner', 'admin', 'analyst'].includes(role)

const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError('')

    const [d, s, r] = await Promise.all([
      supabase
        .from('disruptions')
        .select(
          'id,name,disruption_type,affected_entity_type,affected_entity_id,severity,status,starts_at'
        )
        .eq('organization_id', workspace.id)
        .order('created_at', { ascending: false }),

      supabase
        .from('scenarios')
        .select('id,name,description,created_at')
        .eq('organization_id', workspace.id)
        .order('created_at', { ascending: false }),

      supabase
        .from('simulation_runs')
        .select('id,scenario_id,status,summary,created_at,input_snapshot')
        .eq('organization_id', workspace.id)
        .order('created_at', { ascending: false })
        .limit(50),
    ])

    setError('')

    if (d.error || s.error || r.error) {
      setError(
        d.error?.message ||
          s.error?.message ||
          r.error?.message ||
          'Unable to load simulation data.'
      )
    }

    setDisruptions((d.data ?? []) as Disruption[])
    setScenarios((s.data ?? []) as Scenario[])
    setRuns((r.data ?? []) as Run[])

    if (!selected && d.data?.length) {
      setSelected(d.data.find(x => x.status === 'active')?.id ?? d.data[0].id)
    }

    if (!activeRun && r.data?.length) {
      setActiveRun(r.data[0].id)
    }

    setLoading(false)
  }, [workspace.id, selected, activeRun])

  useEffect(() => {
    void Promise.resolve().then(() => load(false))
  }, [load])

  const selectedDisruption = useMemo(
    () => disruptions.find(x => x.id === selected),
    [disruptions, selected]
  )

  const currentRun = useMemo(
    () => runs.find(x => x.id === activeRun) ?? runs[0],
    [runs, activeRun]
  )

  const currentSummary = useMemo<SimulationSummary>(
    () => currentRun?.summary ?? {},
    [currentRun],
  )

  const affected = Array.isArray(currentSummary.directly_affected_assets)
    ? currentSummary.directly_affected_assets
    : []

  const inventory = currentSummary.inventory_snapshot ?? null
  const inventoryComparison = currentSummary.inventory_comparison ?? null
  const networkImpact = currentSummary.network_impact ?? null
  const supplierDependency =
    currentSummary.supplier_material_dependency ?? null
  const facilityExposure = currentSummary.facility_exposure ?? null
  const facilityRisk = currentSummary.facility_risk_assessment ?? null

  const severityData = useMemo(
    () =>
      ['low', 'medium', 'high', 'critical'].map(level => ({
        name: level[0].toUpperCase() + level.slice(1),
        count: disruptions.filter(d => d.severity === level).length,
        fill: severityColors[level],
      })),
    [disruptions]
  )

  const networkData = useMemo(() => {
    const c = currentSummary.network_counts ?? {}

    return [
      { name: 'Suppliers', count: asNumber(c.suppliers) },
      { name: 'Facilities', count: asNumber(c.facilities) },
      { name: 'Materials', count: asNumber(c.materials) },
      { name: 'Routes', count: asNumber(c.routes) },
      { name: 'Inventory', count: asNumber(c.inventory) },
      {
        name: 'Supplier links',
        count: asNumber(c.supplier_material_links),
      },
    ]
  }, [currentSummary])

  const runSimulation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')

    if (!canEdit) {
      setError('Your workspace role does not allow creating simulations.')
      return
    }

    if (!selectedDisruption) {
      setError('Select a disruption first.')
      return
    }

    if (name.trim().length < 3) {
      setError('Enter a scenario name of at least 3 characters.')
      return
    }

    setSaving(true)

    try {
      const [
        suppliers,
        facilities,
        materials,
        routes,
        inventoryRows,
        supplierMaterialRows,
      ] = await Promise.all([
        supabase
          .from('suppliers')
          .select('id,name,status,lead_time_days')
          .eq('organization_id', workspace.id),

        supabase
          .from('facilities')
          .select('id,name,status,city')
          .eq('organization_id', workspace.id),

        supabase
          .from('materials')
          .select('id,name,status,unit')
          .eq('organization_id', workspace.id),

        supabase
          .from('routes')
          .select(
            'id,name,status,origin_facility_id,destination_facility_id,lead_time_hours'
          )
          .eq('organization_id', workspace.id),

        supabase
          .from('inventory')
          .select('id,facility_id,material_id,on_hand,reserved')
          .eq('organization_id', workspace.id),

        supabase
          .from('supplier_materials')
          .select('id,supplier_id,material_id')
          .eq('organization_id', workspace.id),
      ])

      const assetErrors = [
        suppliers.error,
        facilities.error,
        materials.error,
        routes.error,
        inventoryRows.error,
        supplierMaterialRows.error,
      ].filter(Boolean)

      if (assetErrors.length) {
        throw new Error(
          assetErrors[0]?.message ?? 'Could not read network data.'
        )
      }

      const allSuppliers = suppliers.data ?? []
      const allFacilities = (facilities.data ?? []) as Facility[]
      const allMaterials = (materials.data ?? []) as Material[]
      const allRoutes = routes.data ?? []
      const allInventory = (inventoryRows.data ?? []) as InventoryRow[]
      const allSupplierMaterialLinks =
        (supplierMaterialRows.data ?? []) as SupplierMaterialLink[]

      const assetSets: Record<string, { id: string; name: string }[]> = {
        supplier: allSuppliers,
        facility: allFacilities,
        material: allMaterials,
        route: allRoutes,
      }

      const directAsset = assetSets[
        selectedDisruption.affected_entity_type
      ]?.find(x => x.id === selectedDisruption.affected_entity_id)

      const disruptionType = selectedDisruption.affected_entity_type

      // STEP 1: Find materials linked to the disrupted supplier.
      const supplierLinks =
        selectedDisruption.affected_entity_type === 'supplier'
          ? allSupplierMaterialLinks.filter(
              link =>
                link.supplier_id === selectedDisruption.affected_entity_id
            )
          : []

      const linkedMaterialIds = new Set(
        supplierLinks.map(link => link.material_id)
      )

      const linkedMaterials = allMaterials.filter(material =>
        linkedMaterialIds.has(material.id)
      )

      // STEP 2: Match inventory to the disruption.
      const relatedInventory = allInventory.filter(row => {
        if (selectedDisruption.affected_entity_type === 'material') {
          return row.material_id === selectedDisruption.affected_entity_id
        }

        if (selectedDisruption.affected_entity_type === 'facility') {
          return row.facility_id === selectedDisruption.affected_entity_id
        }

        if (selectedDisruption.affected_entity_type === 'supplier') {
          return linkedMaterialIds.has(row.material_id)
        }

        return false
      })

      // STEP 2A: Trace only relationships represented in the saved schema.
      // Supplier/material links reach inventory locations; facility links reach
      // connected routes; route links reach their two endpoint facilities.
      const affectedFacilityIds = new Set<string>()
      const affectedRouteIds = new Set<string>()
      const affectedMaterialIds = new Set<string>()

      if (disruptionType === 'supplier') {
        linkedMaterialIds.forEach(id => affectedMaterialIds.add(id))
        relatedInventory.forEach(row => affectedFacilityIds.add(row.facility_id))
      } else if (disruptionType === 'material') {
        affectedMaterialIds.add(selectedDisruption.affected_entity_id)
        relatedInventory.forEach(row => affectedFacilityIds.add(row.facility_id))
      } else if (disruptionType === 'facility') {
        affectedFacilityIds.add(selectedDisruption.affected_entity_id)
        allRoutes.forEach(route => {
          if (
            route.origin_facility_id === selectedDisruption.affected_entity_id ||
            route.destination_facility_id === selectedDisruption.affected_entity_id
          ) {
            affectedRouteIds.add(route.id)
          }
        })
        relatedInventory.forEach(row => affectedMaterialIds.add(row.material_id))
      } else if (disruptionType === 'route') {
        const disruptedRoute = allRoutes.find(
          route => route.id === selectedDisruption.affected_entity_id
        )
        if (disruptedRoute) {
          affectedRouteIds.add(disruptedRoute.id)
          if (disruptedRoute.origin_facility_id) {
            affectedFacilityIds.add(disruptedRoute.origin_facility_id)
          }
          if (disruptedRoute.destination_facility_id) {
            affectedFacilityIds.add(disruptedRoute.destination_facility_id)
          }
        }
      }

      const networkAffectedFacilities: NetworkImpactFacility[] =
        allFacilities
          .filter(facility => affectedFacilityIds.has(facility.id))
          .map(facility => ({
            id: facility.id,
            name: facility.name,
            city: facility.city,
            status: facility.status,
            relationship:
              disruptionType === 'facility'
                ? 'directly_disrupted'
                : disruptionType === 'route'
                  ? 'route_endpoint'
                  : 'inventory_holding_location',
          }))

      const networkAffectedRoutes: NetworkImpactRoute[] = allRoutes
        .filter(route => affectedRouteIds.has(route.id))
        .map(route => ({
          id: route.id,
          name: route.name,
          status: route.status,
          origin_facility_id: route.origin_facility_id,
          destination_facility_id: route.destination_facility_id,
          origin_facility_name:
            allFacilities.find(f => f.id === route.origin_facility_id)?.name ??
            'Unknown facility',
          destination_facility_name:
            allFacilities.find(f => f.id === route.destination_facility_id)?.name ??
            'Unknown facility',
          lead_time_hours:
            route.lead_time_hours == null ? null : asNumber(route.lead_time_hours),
          relationship:
            disruptionType === 'route'
              ? 'directly_disrupted'
              : 'connected_to_disrupted_facility',
        }))

      const networkAffectedMaterials: NetworkImpactMaterial[] =
        allMaterials
          .filter(material => affectedMaterialIds.has(material.id))
          .map(material => ({
            id: material.id,
            name: material.name,
            unit: material.unit,
            status: material.status,
          }))

      // For a route disruption, endpoint stock is context only. The schema
      // has no shipment/order-to-route relationship proving that stock moves
      // over the disrupted route.
      const routeEndpointInventory =
        disruptionType === 'route'
          ? allInventory.filter(row => affectedFacilityIds.has(row.facility_id))
          : []

      const networkInventoryRows =
        disruptionType === 'route' ? routeEndpointInventory : relatedInventory

      const networkInventoryTotals = networkInventoryRows.reduce(
        (totals, row) => ({
          on_hand: totals.on_hand + asNumber(row.on_hand),
          reserved: totals.reserved + asNumber(row.reserved),
        }),
        { on_hand: 0, reserved: 0 }
      )

      const networkImpactNote =
        disruptionType === 'supplier'
          ? 'Facilities are locations holding inventory for materials linked to the supplier. No route-to-material or production dependency is inferred.'
          : disruptionType === 'material'
            ? 'Facilities are locations with recorded stock of the affected material. Routes are not linked to materials in the available schema.'
            : disruptionType === 'facility'
              ? 'Connected routes are those whose origin or destination is the disrupted facility. Inventory and materials are matched by facility ID.'
              : networkAffectedRoutes.length
                ? 'The disrupted route and its endpoint facilities are identified. Endpoint inventory is contextual only; no shipment, order, or material flow is linked to this route.'
                : 'The route record or its endpoint facilities could not be fully matched. No shipment, order, or material flow is available to infer downstream impact.'

      // STEP 3: Calculate inventory totals for each linked material.
      const linkedMaterialInventory = linkedMaterials.map(material => {
        const rows = allInventory.filter(
          row => row.material_id === material.id
        )

        const onHand = rows.reduce(
          (sum, row) => sum + asNumber(row.on_hand),
          0
        )

        const reserved = rows.reduce(
          (sum, row) => sum + asNumber(row.reserved),
          0
        )

        return {
          material_id: material.id,
          material_name: material.name,
          unit: material.unit,
          inventory_records: rows.length,
          on_hand: onHand,
          reserved,
          available: onHand - reserved,
        }
      })

      // STEP 4: Identify facilities holding materials linked to this supplier.
      const facilityExposureMap = new Map<
        string,
        {
          facility: Facility
          inventoryRows: InventoryRow[]
          materialIds: Set<string>
        }
      >()

      if (selectedDisruption.affected_entity_type === 'supplier') {
        relatedInventory.forEach(row => {
          const facility = allFacilities.find(
            item => item.id === row.facility_id
          )

          if (!facility) return

          let entry = facilityExposureMap.get(facility.id)

          if (!entry) {
            entry = {
              facility,
              inventoryRows: [],
              materialIds: new Set<string>(),
            }

            facilityExposureMap.set(facility.id, entry)
          }

          entry.inventoryRows.push(row)
          entry.materialIds.add(row.material_id)
        })
      }

      const facilityExposureDetails: FacilityExposure[] = Array.from(
        facilityExposureMap.values()
      )
        .map(entry => {
          const onHand = entry.inventoryRows.reduce(
            (sum, row) => sum + asNumber(row.on_hand),
            0
          )

          const reserved = entry.inventoryRows.reduce(
            (sum, row) => sum + asNumber(row.reserved),
            0
          )

          const affectedMaterials = linkedMaterials.filter(material =>
            entry.materialIds.has(material.id)
          )

          const materialBreakdown: FacilityMaterialBreakdown[] =
            affectedMaterials.map(material => {
              const rows = entry.inventoryRows.filter(
                row => row.material_id === material.id
              )

              const materialOnHand = rows.reduce(
                (sum, row) => sum + asNumber(row.on_hand),
                0
              )

              const materialReserved = rows.reduce(
                (sum, row) => sum + asNumber(row.reserved),
                0
              )

              return {
                material_id: material.id,
                material_name: material.name,
                unit: material.unit,
                inventory_records: rows.length,
                on_hand: materialOnHand,
                reserved: materialReserved,
                available: materialOnHand - materialReserved,
              }
            })

          return {
            facility_id: entry.facility.id,
            facility_name: entry.facility.name,
            city: entry.facility.city,
            facility_status: entry.facility.status,
            inventory_records: entry.inventoryRows.length,
            affected_material_count: entry.materialIds.size,
            affected_materials: affectedMaterials.map(
              material => material.name
            ),
            material_breakdown: materialBreakdown,
            on_hand: onHand,
            reserved,
            available: onHand - reserved,
          }
        })
        .sort((a, b) =>
          a.facility_name.localeCompare(b.facility_name)
        )

      const exposedFacilityCount = facilityExposureDetails.length

      const facilityInventoryRecords = facilityExposureDetails.reduce(
        (sum, facility) => sum + facility.inventory_records,
        0
      )

      const facilityOnHand = facilityExposureDetails.reduce(
        (sum, facility) => sum + facility.on_hand,
        0
      )

      const facilityReserved = facilityExposureDetails.reduce(
        (sum, facility) => sum + facility.reserved,
        0
      )

      const facilityAvailable = facilityExposureDetails.reduce(
        (sum, facility) => sum + facility.available,
        0
      )

      const facilityExposureNote =
        selectedDisruption.affected_entity_type !== 'supplier'
          ? 'Facility inventory exposure through supplier–material relationships applies only to supplier disruptions.'
          : linkedMaterials.length === 0
            ? 'No linked materials were found. Add supplier–material links before assessing facility exposure.'
            : exposedFacilityCount === 0
              ? 'Linked materials were found, but no matching inventory records at existing facilities were found.'
              : 'Facilities holding inventory for materials linked to this supplier were identified. Quantities represent recorded stock, not predicted production impact.'

      // STEP 5: Classify facility operational attention from saved status.
      // This is a transparent status-based rule, not a probability model.
      const facilityRiskDetails: FacilityRiskAssessment[] =
        facilityExposureDetails.map(facility => {
          const classification = classifyFacilityStatus(
            facility.facility_status
          )

          return {
            facility_id: facility.facility_id,
            facility_name: facility.facility_name,
            city: facility.city,
            facility_status: facility.facility_status,
            attention_level: classification.attention_level,
            attention_label: classification.attention_label,
            exposure_records: facility.inventory_records,
            affected_material_count: facility.affected_material_count,
            affected_materials: facility.affected_materials,
            reason: classification.reason,
            recommended_check: classification.recommended_check,
          }
        })

      const facilityRiskCounts = {
        high: facilityRiskDetails.filter(
          item => item.attention_level === 'high'
        ).length,
        elevated: facilityRiskDetails.filter(
          item => item.attention_level === 'elevated'
        ).length,
        routine: facilityRiskDetails.filter(
          item => item.attention_level === 'routine'
        ).length,
        unverified: facilityRiskDetails.filter(
          item => item.attention_level === 'unverified'
        ).length,
      }

      const facilityRiskNote =
        selectedDisruption.affected_entity_type !== 'supplier'
          ? 'Facility-level attention assessment currently applies to facilities exposed through supplier–material inventory relationships.'
          : facilityRiskDetails.length === 0
            ? 'No exposed facilities were identified, so no facility attention classifications could be produced.'
            : 'Facility attention classifications are based on saved facility status. Inventory exposure is displayed as context and is not used as a probability or predicted operational-loss score.'

      // STEP 6: Calculate network-wide inventory totals.
      const totalOnHand = allInventory.reduce(
        (sum, row) => sum + asNumber(row.on_hand),
        0
      )

      const totalReserved = allInventory.reduce(
        (sum, row) => sum + asNumber(row.reserved),
        0
      )

      const totalAvailable = totalOnHand - totalReserved

      // STEP 7: Calculate inventory totals related to this disruption.
      const relatedOnHand = relatedInventory.reduce(
        (sum, row) => sum + asNumber(row.on_hand),
        0
      )

      const relatedReserved = relatedInventory.reduce(
        (sum, row) => sum + asNumber(row.reserved),
        0
      )

      const relatedAvailable = relatedOnHand - relatedReserved

      // STEP 7A: Compare workspace baseline with inventory exposed through
      // relationships that are explicitly represented in the saved schema.
      // This measures exposure only; it does not model stock depletion.
      const comparisonMaterialIds = new Set<string>()
      if (disruptionType === 'supplier' || disruptionType === 'facility') {
        affectedMaterialIds.forEach(id => comparisonMaterialIds.add(id))
      } else if (disruptionType === 'material') {
        comparisonMaterialIds.add(selectedDisruption.affected_entity_id)
      }

      const inventoryComparisonMaterials: InventoryMaterialComparison[] =
        allMaterials
          .filter(material => comparisonMaterialIds.has(material.id))
          .map(material => {
            const workspaceBaselineRows = allInventory.filter(
              row => row.material_id === material.id
            )
            const facilityBaselineRows = allInventory.filter(
              row =>
                row.material_id === material.id &&
                row.facility_id === selectedDisruption.affected_entity_id
            )
            // Keep the original facility-specific baseline for facility
            // disruptions. Add workspace-wide context separately below.
            const baselineRows =
              disruptionType === 'facility'
                ? facilityBaselineRows
                : workspaceBaselineRows
            const exposedRows = relatedInventory.filter(
              row => row.material_id === material.id
            )
            const sumField = (
              rows: InventoryRow[],
              field: 'on_hand' | 'reserved'
            ) => rows.reduce((sum, row) => sum + asNumber(row[field]), 0)

            const baselineOnHand = sumField(baselineRows, 'on_hand')
            const baselineReserved = sumField(baselineRows, 'reserved')
            const exposedOnHand = sumField(exposedRows, 'on_hand')
            const exposedReserved = sumField(exposedRows, 'reserved')
            const baselineAvailable = Math.max(
              0,
              baselineOnHand - baselineReserved
            )
            const exposedAvailable = Math.max(
              0,
              exposedOnHand - exposedReserved
            )
            const workspaceBaselineOnHand = sumField(
              workspaceBaselineRows,
              'on_hand'
            )
            const workspaceBaselineReserved = sumField(
              workspaceBaselineRows,
              'reserved'
            )
            const workspaceBaselineAvailable = Math.max(
              0,
              workspaceBaselineOnHand - workspaceBaselineReserved
            )
            const workspaceOutsideFacilityAvailable = Math.max(
              0,
              workspaceBaselineAvailable -
                (disruptionType === 'facility'
                  ? baselineAvailable
                  : exposedAvailable)
            )

            return {
              material_id: material.id,
              material_name: material.name,
              unit: material.unit,
              baseline_records: baselineRows.length,
              baseline_on_hand: baselineOnHand,
              baseline_reserved: baselineReserved,
              baseline_available: baselineAvailable,
              exposed_records: exposedRows.length,
              exposed_on_hand: exposedOnHand,
              exposed_reserved: exposedReserved,
              exposed_available: exposedAvailable,
              outside_exposure_available: Math.max(
                0,
                baselineAvailable - exposedAvailable
              ),
              exposure_percent:
                baselineAvailable > 0
                  ? Math.min(
                      100,
                      (exposedAvailable / baselineAvailable) * 100
                    )
                  : null,
              workspace_baseline_available: workspaceBaselineAvailable,
              workspace_outside_facility_available:
                workspaceOutsideFacilityAvailable,
              workspace_exposure_percent:
                workspaceBaselineAvailable > 0
                  ? Math.min(
                      100,
                      ((disruptionType === 'facility'
                        ? baselineAvailable
                        : exposedAvailable) /
                        workspaceBaselineAvailable) *
                        100
                    )
                  : null,
            }
          })
          .sort((a, b) => a.material_name.localeCompare(b.material_name))

      const inventoryComparison: InventoryComparison = {
        method: 'recorded_relationship_exposure',
        status:
          !['supplier', 'material', 'facility'].includes(disruptionType)
            ? 'not_applicable'
            : inventoryComparisonMaterials.length
              ? 'calculated'
              : 'no_matching_materials',
        baseline_material_count: inventoryComparisonMaterials.length,
        exposed_material_count: inventoryComparisonMaterials.filter(
          item => item.exposed_records > 0
        ).length,
        materials: inventoryComparisonMaterials,
        note:
          disruptionType === 'supplier'
            ? 'Baseline is all recorded workspace inventory for materials linked to this supplier. Exposed stock is the portion matched through those material links; it is not proof that every unit was sourced exclusively from this supplier.'
            : disruptionType === 'material'
              ? 'Baseline and exposed stock both cover the affected material across the workspace. This identifies material exposure, not physical stock loss.'
              : disruptionType === 'facility'
                ? 'Facility baseline and exposed stock show inventory recorded at the disrupted facility. Workspace baseline adds all recorded inventory for the same material across every facility; outside-facility stock is the remaining workspace quantity. These are recorded stock positions, not proof that stock elsewhere can be transferred or used.'
                : 'Route disruptions cannot be compared against inventory because the saved schema does not link shipments or material flows to routes.',
      }

      const inventoryRelationshipAvailable = [
        'material',
        'facility',
        'supplier',
      ].includes(disruptionType)

      const supplierDependencyAvailable = disruptionType === 'supplier'

      const supplierDependencyNote =
        disruptionType !== 'supplier'
          ? 'This assessment was not triggered by a supplier disruption.'
          : supplierLinks.length === 0
            ? 'No supplier–material links were found for this supplier. Add links in Supply Network to assess its associated materials.'
            : linkedMaterials.length === 0
              ? 'Supplier links exist, but their material records could not be matched.'
              : 'Materials linked to this supplier were identified, and their saved inventory records were checked.'

      const limitations = [
        'Supplier-to-material links are used for first-level dependency matching.',
        'Facility exposure identifies facilities holding linked-material inventory; it does not prove production stoppage.',
        'Facility attention classifications use saved facility status and are not predicted risk probabilities.',
        'Inventory quantities describe saved workspace records, not predicted shortages or future availability.',
        'Route endpoint inventory is contextual only because shipment and order records are not linked to routes.',
        'No bill-of-material, multi-level propagation, financial loss, production loss, demand, or capacity forecast is calculated.',
      ]

      const summary = {
        assessment_type: 'network_relationship_assessment',
        severity: selectedDisruption.severity,
        severity_score:
          severityWeight[selectedDisruption.severity] ?? null,
        affected_asset_type: disruptionType,
        affected_asset_id: selectedDisruption.affected_entity_id,
        affected_asset_name: directAsset?.name ?? 'Asset unavailable',

        directly_affected_assets: directAsset
          ? [
              {
                type: disruptionType,
                id: directAsset.id,
                name: directAsset.name,
              },
            ]
          : [],

        network_impact: {
          method: 'schema_relationship_traversal',
          affected_facility_count: networkAffectedFacilities.length,
          affected_route_count: networkAffectedRoutes.length,
          affected_material_count: networkAffectedMaterials.length,
          affected_facilities: networkAffectedFacilities,
          affected_routes: networkAffectedRoutes,
          affected_materials: networkAffectedMaterials,
          related_inventory: {
            records: networkInventoryRows.length,
            on_hand: networkInventoryTotals.on_hand,
            reserved: networkInventoryTotals.reserved,
            available: networkInventoryTotals.on_hand - networkInventoryTotals.reserved,
            context_only: disruptionType === 'route',
            note:
              disruptionType === 'route'
                ? 'Endpoint facility stock is displayed for context only and is not counted as route-affected inventory.'
                : 'Inventory is matched through the saved supplier-material, material, or facility relationship.',
          },
          relationship_note: networkImpactNote,
        },

        network_counts: {
          suppliers: allSuppliers.length,
          facilities: allFacilities.length,
          materials: allMaterials.length,
          routes: allRoutes.length,
          inventory: allInventory.length,
          supplier_material_links: allSupplierMaterialLinks.length,
        },

        supplier_material_dependency: {
          applicable: supplierDependencyAvailable,
          supplier_id: supplierDependencyAvailable
            ? selectedDisruption.affected_entity_id
            : null,
          supplier_name: supplierDependencyAvailable
            ? directAsset?.name ?? 'Supplier unavailable'
            : null,
          link_records: supplierLinks.length,
          linked_materials: linkedMaterials.length,
          linked_material_details: linkedMaterialInventory,
          related_inventory_records: supplierDependencyAvailable
            ? relatedInventory.length
            : 0,
          related_on_hand: supplierDependencyAvailable
            ? relatedOnHand
            : 0,
          related_reserved: supplierDependencyAvailable
            ? relatedReserved
            : 0,
          related_available: supplierDependencyAvailable
            ? relatedAvailable
            : 0,
          assessment_note: supplierDependencyNote,
        },

        facility_exposure: {
          applicable: supplierDependencyAvailable,
          exposed_facilities: supplierDependencyAvailable
            ? exposedFacilityCount
            : 0,
          inventory_records: supplierDependencyAvailable
            ? facilityInventoryRecords
            : 0,
          total_on_hand: supplierDependencyAvailable
            ? facilityOnHand
            : 0,
          total_reserved: supplierDependencyAvailable
            ? facilityReserved
            : 0,
          total_available: supplierDependencyAvailable
            ? facilityAvailable
            : 0,
          facility_details: supplierDependencyAvailable
            ? facilityExposureDetails
            : [],
          assessment_note: facilityExposureNote,
          assessment_basis: 'facility_inventory_for_supplier_linked_materials',
        },

        // Transparent, status-based facility attention assessment.
        facility_risk_assessment: {
          applicable: supplierDependencyAvailable,
          method: 'facility_status_rule_based_attention',
          is_predictive: false,
          facility_count: supplierDependencyAvailable
            ? facilityRiskDetails.length
            : 0,
          attention_counts: supplierDependencyAvailable
            ? facilityRiskCounts
            : {
                high: 0,
                elevated: 0,
                routine: 0,
                unverified: 0,
              },
          facility_details: supplierDependencyAvailable
            ? facilityRiskDetails
            : [],
          assessment_note: facilityRiskNote,
          rules: {
            high:
              'Saved status is inactive, closed, blocked, suspended, shutdown, non-operational, or decommissioned.',
            elevated:
              'Saved status is maintenance, under maintenance, limited, degraded, restricted, or partially operational.',
            routine:
              'Saved status is active, operational, enabled, running, or open.',
            unverified:
              'Saved status is missing or does not match a recognized status.',
          },
          limitation:
            'This is a status-based review classification, not a probability of disruption, production loss, or facility failure.',
        },

        inventory_comparison: inventoryComparison,

        inventory_snapshot: {
          total_records: allInventory.length,
          total_on_hand: totalOnHand,
          total_reserved: totalReserved,
          total_available: totalAvailable,

          related_records: relatedInventory.length,
          related_on_hand: relatedOnHand,
          related_reserved: relatedReserved,
          related_available: relatedAvailable,

          relationship_available: inventoryRelationshipAvailable,
          relationship_matched: relatedInventory.length > 0,
          relationship_basis:
            disruptionType === 'supplier'
              ? 'supplier_material_links'
              : disruptionType === 'material' ||
                  disruptionType === 'facility'
                ? disruptionType
                : 'not_available',

          assessment_note:
            disruptionType === 'supplier'
              ? supplierDependencyNote
              : disruptionType === 'material'
                ? relatedInventory.length
                  ? 'Inventory records were matched using the affected material ID.'
                  : 'No inventory records matched the affected material.'
                : disruptionType === 'facility'
                  ? relatedInventory.length
                    ? 'Inventory records were matched using the affected facility ID.'
                    : 'No inventory records matched the affected facility.'
                  : 'Inventory records exist, but this disruption type cannot be directly connected to inventory.',
        },

        propagation_status:
          'schema_relationship_traversal_supplier_material_facility_route',
        limitations,
      }

      const snapshot = {
        disruption: selectedDisruption,
        network: {
          suppliers: allSuppliers,
          facilities: allFacilities,
          materials: allMaterials,
          routes: allRoutes,
          inventory: allInventory,
          supplier_materials: allSupplierMaterialLinks,
        },
        facility_exposure: facilityExposureDetails,
        facility_risk_assessment: facilityRiskDetails,
        captured_at: new Date().toISOString(),
      }

      const scenarioResult = await supabase
        .from('scenarios')
        .insert({
          organization_id: workspace.id,
          name: name.trim(),
          description: description.trim() || null,
          configuration: {
            disruption_id: selectedDisruption.id,
            method: 'schema_relationship_traversal',
            supplier_material_matching: true,
            facility_inventory_exposure: true,
            facility_route_matching: true,
            route_endpoint_context: true,
            facility_status_attention_assessment: true,
          },
          assumptions: summary.limitations,
          created_by: user.id,
        })
        .select('id')
        .single()

      if (scenarioResult.error) {
        throw new Error(scenarioResult.error.message)
      }

      const runResult = await supabase
        .from('simulation_runs')
        .insert({
          organization_id: workspace.id,
          scenario_id: scenarioResult.data.id,
          engine_version: 'ripple-network-relationships-2.0',
          input_snapshot: snapshot,
          status: 'completed',
          summary,
          started_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
          created_by: user.id,
        })
        .select('id')
        .single()

      if (runResult.error) {
        await supabase
          .from('scenarios')
          .delete()
          .eq('id', scenarioResult.data.id)
          .eq('organization_id', workspace.id)

        throw new Error(runResult.error.message)
      }

      setName('')
      setDescription('')
      setNotice(
        'Simulation completed and saved. Network relationships, connected routes, facility exposure and inventory context are included.'
      )

      await load()
      setActiveRun(runResult.data.id)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Simulation could not be completed.'
      )
    } finally {
      setSaving(false)
    }
  }

  const scenarioName = (id: string | null) =>
    scenarios.find(x => x.id === id)?.name ?? 'Scenario'

  const createRecoveryPlan = async () => {
    setError('')
    setNotice('')

    if (!canEdit) {
      setError('Your workspace role does not allow creating recovery plans.')
      return
    }

    if (!currentRun || currentRun.status !== 'completed') {
      setError('A recovery plan can only be created from a completed simulation.')
      return
    }

    if (!user?.id || !workspace?.id) {
      setError('Your user or workspace information is unavailable. Please sign in again.')
      return
    }

    setCreatingRecoveryPlan(true)

    try {
      // Check whether a plan already exists for this simulation.
      const existingResult = await supabase
        .from('recovery_plans')
        .select('id,name')
        .eq('organization_id', workspace.id)
        .eq('simulation_run_id', currentRun.id)
        .limit(1)

      if (existingResult.error) {
        throw new Error(existingResult.error.message)
      }

      if (existingResult.data && existingResult.data.length > 0) {
        setNotice(
          `A recovery plan already exists for this simulation: ${existingResult.data[0].name}. Open Recovery Plans to manage it.`
        )
        return
      }

      const summary: SimulationSummary = currentRun.summary ?? {}
      const snapshot: SimulationInputSnapshot = currentRun.input_snapshot ?? {}
      const disruption = snapshot.disruption ?? null

      const planName = `${scenarioName(currentRun.scenario_id)} — Recovery Plan`

      const assumptions = [
        ...(Array.isArray(summary.limitations)
          ? summary.limitations.map((item: unknown) => String(item))
          : []),
        'This recovery plan was created from a completed RIPPLE simulation.',
        'The simulation traces saved supplier-material, facility-inventory, and facility-route relationships; it does not predict production loss or future shortages.',
        'Recovery actions, feasibility, owners, deadlines and operational decisions must be verified by the workspace team.',
      ]

      const estimatedMetrics = {
        source: 'simulation_run',
        assessment_type: summary.assessment_type ?? 'direct_asset_assessment',
        simulation_run_id: currentRun.id,
        scenario_id: currentRun.scenario_id,
        scenario_name: scenarioName(currentRun.scenario_id),

        disruption: disruption
          ? {
              id: disruption.id,
              name: disruption.name,
              disruption_type: disruption.disruption_type,
              affected_entity_type: disruption.affected_entity_type,
              affected_entity_id: disruption.affected_entity_id,
              severity: disruption.severity,
              status: disruption.status,
              starts_at: disruption.starts_at,
            }
          : null,

        affected_asset: {
          type: summary.affected_asset_type ?? null,
          id: summary.affected_asset_id ?? null,
          name: summary.affected_asset_name ?? 'Asset unavailable',
        },

        directly_affected_assets: Array.isArray(
          summary.directly_affected_assets
        )
          ? summary.directly_affected_assets
          : [],

        network_counts: summary.network_counts ?? {},

        inventory_snapshot: summary.inventory_snapshot ?? {},

        supplier_material_dependency:
          summary.supplier_material_dependency ?? {},

        facility_exposure: summary.facility_exposure ?? {},

        facility_risk_assessment:
          summary.facility_risk_assessment ?? {},

        captured_at: currentRun.created_at,
        source_input_snapshot: snapshot,
      }

      const result = await supabase
        .from('recovery_plans')
        .insert({
          organization_id: workspace.id,
          simulation_run_id: currentRun.id,
          name: planName,
          strategy: 'coordinated_recovery_review',
          feasibility_status: 'needs_data',
          estimated_metrics: estimatedMetrics,
          assumptions,
          approval_status: 'draft',
          reviewed_by: null,
          reviewed_at: null,
          review_note: null,
          created_by: user.id,
        })
        .select('id,name')
        .single()

      if (result.error) {
        throw new Error(result.error.message)
      }

      setNotice(
        `Recovery plan "${result.data.name}" was created successfully as a draft. Open Recovery Plans to review and develop its actions.`
      )
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not create the recovery plan.'
      )
    } finally {
      setCreatingRecoveryPlan(false)
    }
  }

  // Backward compatibility for simulation runs saved before this update.
  const inventoryTotalRecords = asNumber(
    inventory?.total_records ?? currentSummary.network_counts?.inventory
  )

  const inventoryTotalOnHand = asNumber(
    inventory?.total_on_hand ?? inventory?.on_hand
  )

  const inventoryTotalReserved = asNumber(
    inventory?.total_reserved ?? inventory?.reserved
  )

  const inventoryTotalAvailable = asNumber(
    inventory?.total_available ?? inventory?.available
  )

  const inventoryRelatedRecords = asNumber(
    inventory?.related_records ?? inventory?.records
  )

  const inventoryRelatedAvailable = asNumber(
    inventory?.related_available ?? inventory?.available
  )

  const hasInventoryRelationship =
    inventory?.relationship_matched ??
    Boolean(inventory && (inventory.records ?? 0) > 0)

  const linkedMaterialDetails = Array.isArray(
    supplierDependency?.linked_material_details
  )
    ? supplierDependency.linked_material_details
    : []

  const facilityExposureDetails: FacilityExposure[] = Array.isArray(
    facilityExposure?.facility_details
  )
    ? facilityExposure.facility_details
    : []

  const facilityRiskDetails: FacilityRiskAssessment[] = Array.isArray(
    facilityRisk?.facility_details
  )
    ? facilityRisk.facility_details
    : []

  const facilityAttentionCounts = facilityRisk?.attention_counts ?? {
    high: 0,
    elevated: 0,
    routine: 0,
    unverified: 0,
  }

  return (
    <section className="sim-module">
      <header className="sim-hero">
        <div>
          <span className="sim-eyebrow">
            SUPPLY CHAIN INTELLIGENCE / DECISION LAB
          </span>
          <h1>Simulation command center</h1>
          <p>
            Model disruption scenarios, inspect measured exposure and preserve
            an auditable record of every assessment.
          </p>
        </div>

        <button
          className="sim-refresh"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw size={16} /> Refresh data
        </button>
      </header>

      <div className="sim-stats">
        <div>
          <span className="sim-stat-icon"><Activity /></span>
          <strong>{scenarios.length}</strong>
          <span>Scenarios saved</span>
        </div>
        <div>
          <span className="sim-stat-icon"><Boxes /></span>
          <strong>{runs.length}</strong>
          <span>Simulation runs</span>
        </div>
        <div>
          <span className="sim-stat-icon"><CheckCircle2 /></span>
          <strong>{runs.filter(x => x.status === 'completed').length}</strong>
          <span>Completed runs</span>
        </div>
        <div>
          <span className="sim-stat-icon"><ShieldAlert /></span>
          <strong>{disruptions.filter(x => x.status === 'active').length}</strong>
          <span>Active disruptions</span>
        </div>
      </div>

      {error && (
        <div className="sim-error">
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      {notice && (
        <div className="sim-notice">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      <div className="sim-workgrid">
        <form className="sim-panel sim-create" onSubmit={runSimulation}>
          <div className="sim-panel-head">
            <div>
              <span className="sim-eyebrow">SCENARIO DESIGNER</span>
              <h2>Configure assessment</h2>
              <p>Start with a recorded disruption and a named decision question.</p>
            </div>
            <Activity size={22} />
          </div>

          <label>
            Scenario name
            <input
              required
              minLength={3}
              maxLength={120}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Critical supplier outage"
            />
          </label>

          <label>
            Related disruption
            <select
              required
              value={selected}
              onChange={e => setSelected(e.target.value)}
            >
              <option value="">Select a disruption</option>
              {disruptions.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.severity} · {d.status}
                </option>
              ))}
            </select>
          </label>

          {selectedDisruption && (
            <div className="sim-selected">
              <AlertTriangle size={17} />
              <div>
                <strong>{selectedDisruption.name}</strong>
                <span>
                  {assetLabel[selectedDisruption.affected_entity_type] ??
                    selectedDisruption.affected_entity_type}{' '}
                  · {selectedDisruption.severity} · {selectedDisruption.status}
                </span>
              </div>
            </div>
          )}

          <label>
            Assessment objective
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="What operational question should this scenario help answer?"
            />
          </label>

          <div className="sim-method">
            <strong><Network size={15} /> Current engine: Network relationship assessment</strong>
            <span>
              Deterministic assessment using saved workspace records.
              Supplier and material disruptions are traced to inventory
              locations. Facility disruptions are traced to connected routes,
              and route disruptions identify endpoint facilities. Facility
              attention uses recorded status, not predicted failure probabilities.
            </span>
          </div>

          <button
            className="sim-primary"
            disabled={saving || loading || !canEdit || disruptions.length === 0}
          >
            <Play size={16} />
            {saving ? 'Running assessment…' : 'Run simulation'}
          </button>

          {!canEdit && (
            <small>Your workspace role is read-only for simulations.</small>
          )}

          {!loading && disruptions.length === 0 && (
            <small>Create a disruption first to run a simulation.</small>
          )}
        </form>

        <div className="sim-panel sim-history">
          <div className="sim-panel-head">
            <div>
              <span className="sim-eyebrow">AUDIT TRAIL</span>
              <h2>Simulation history</h2>
              <p>Latest 50 saved runs in this workspace.</p>
            </div>
            <span className="sim-history-count">{runs.length} runs</span>
          </div>

          {loading ? (
            <div className="sim-empty">
              <Loader2 className="sim-spin" /> Loading history…
            </div>
          ) : runs.length === 0 ? (
            <div className="sim-empty">
              <Clock3 size={25} />
              <strong>No simulation runs yet</strong>
              <span>Create a scenario to begin the assessment history.</span>
            </div>
          ) : (
            <div className="sim-run-list">
              {runs.map(run => (
                <button
                  type="button"
                  className={`sim-run ${
                    activeRun === run.id ? 'sim-run-active' : ''
                  }`}
                  key={run.id}
                  onClick={() => {
                    setActiveRun(run.id)
                    document
                      .getElementById('sim-impact-assessment')
                      ?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      })
                  }}
                >
                  <span className="sim-run-main">
                    <strong>{scenarioName(run.scenario_id)}</strong>
                    <small>
                      {String(
                        run.summary?.affected_asset_name ??
                          'Direct asset assessment'
                      )}{' '}
                      · {new Date(run.created_at).toLocaleString()}
                    </small>
                  </span>

                  <span className={`sim-status sim-${run.status}`}>
                    {run.status}
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div id="sim-impact-assessment" className="sim-section-title">
        <div>
          <span className="sim-eyebrow">ANALYTICS</span>
          <h2>Impact assessment</h2>
          <p>
            {currentRun
              ? scenarioName(currentRun.scenario_id)
              : 'Run a simulation to populate the analytics workspace.'}
          </p>
        </div>

        {currentRun && (
          <div className="sim-section-actions">
            <span className={`sim-status sim-${currentRun.status}`}>
              {currentRun.status}
            </span>

            {currentRun.status === 'completed' && canEdit && (
              <button
                type="button"
                className="sim-primary sim-recovery-action"
                onClick={() => void createRecoveryPlan()}
                disabled={creatingRecoveryPlan}
              >
                {creatingRecoveryPlan ? (
                  <Loader2 size={16} className="sim-spin" />
                ) : (
                  <ClipboardCheck size={16} />
                )}

                {creatingRecoveryPlan
                  ? 'Creating recovery plan…'
                  : 'Create Recovery Plan'}
              </button>
            )}
          </div>
        )}
      </div>

      {!currentRun ? (
        <div className="sim-panel sim-empty sim-empty-large">
          <Activity size={30} />
          <strong>Your analytics workspace is ready</strong>
          <span>
            Run your first simulation to see impact indicators, network context
            and assumptions here.
          </span>
        </div>
      ) : (
        <>
          <div className="sim-kpis">
            <article>
              <span>Directly affected assets</span>
              <strong>{affected.length}</strong>
              <small>Identified in this run</small>
            </article>

            <article>
              <span>Disruption severity</span>
              <strong
                className="sim-severity-text"
                style={{
                  color:
                    severityColors[String(currentSummary.severity)] ??
                    'inherit',
                }}
              >
                {String(currentSummary.severity ?? 'Unknown').toUpperCase()}
              </strong>
              <small>Source: selected disruption</small>
            </article>

            <article>
              <span>Network records scanned</span>
              <strong>
                {networkData.reduce((a, b) => a + b.count, 0)}
              </strong>
              <small>
                Suppliers, facilities, materials, routes, inventory and links
              </small>
            </article>

            <article>
              <span>Network inventory available</span>
              <strong>
                {inventory
                  ? inventoryTotalAvailable.toLocaleString()
                  : '—'}
              </strong>
              <small>
                {inventory
                  ? 'Total on-hand stock less reserved stock'
                  : 'Not recorded in this simulation'}
              </small>
            </article>
          </div>

          <div className="sim-analytics-grid">
            <article className="sim-panel">
              <div className="sim-panel-head">
                <div>
                  <span className="sim-eyebrow">WORKSPACE CONTEXT</span>
                  <h3>Network footprint</h3>
                  <p>Records included in the saved input snapshot.</p>
                </div>
              </div>

              <div className="sim-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={networkData}
                    margin={{ top: 8, right: 10, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Records"
                      fill="#536fe5"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="sim-panel">
              <div className="sim-panel-head">
                <div>
                  <span className="sim-eyebrow">DISRUPTION REGISTER</span>
                  <h3>Severity distribution</h3>
                  <p>
                    Current workspace disruptions, not predicted losses.
                  </p>
                </div>
              </div>

              <div className="sim-chart sim-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={severityData}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {severityData.map(entry => (
                        <Cell
                          key={entry.name}
                          fill={entry.fill}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="sim-legend">
                {severityData.map(x => (
                  <span key={x.name}>
                    <i style={{ background: x.fill }} />
                    {x.name} <b>{x.count}</b>
                  </span>
                ))}
              </div>
            </article>
          </div>

          {/* Inventory Impact Assessment */}
          <article className="sim-panel sim-inventory-assessment">
            <div className="sim-panel-head">
              <div>
                <span className="sim-eyebrow">INVENTORY INTELLIGENCE</span>
                <h3>Inventory impact assessment</h3>
                <p>
                  Recorded stock position at the time this simulation ran.
                </p>
              </div>
              <Boxes size={22} />
            </div>

            {!inventory ? (
              <div className="sim-inline-empty">
                Inventory information was not saved with this simulation.
                Run a new simulation to capture inventory totals.
              </div>
            ) : (
              <>
                <div className="sim-inventory-grid">
                  <div>
                    <span>Inventory records</span>
                    <strong>{inventoryTotalRecords}</strong>
                    <small>Across the workspace</small>
                  </div>

                  <div>
                    <span>Total on hand</span>
                    <strong>{inventoryTotalOnHand.toLocaleString()}</strong>
                    <small>Recorded stock quantity</small>
                  </div>

                  <div>
                    <span>Reserved stock</span>
                    <strong>{inventoryTotalReserved.toLocaleString()}</strong>
                    <small>Already reserved quantity</small>
                  </div>

                  <div>
                    <span>Available stock</span>
                    <strong>{inventoryTotalAvailable.toLocaleString()}</strong>
                    <small>On hand minus reserved</small>
                  </div>
                </div>

                <div className="sim-inventory-related">
                  <h4>Inventory related to this disruption</h4>

                  {hasInventoryRelationship ? (
                    <>
                      <div className="sim-inventory-related-grid">
                        <div>
                          <span>Matching records</span>
                          <strong>{inventoryRelatedRecords}</strong>
                        </div>
                        <div>
                          <span>Related available stock</span>
                          <strong>
                            {inventoryRelatedAvailable.toLocaleString()}
                          </strong>
                        </div>
                      </div>

                      <div className="sim-assumption">
                        <CheckCircle2 size={17} />
                        <div>
                          <strong>Direct inventory match checked</strong>
                          <span>
                            {inventory.assessment_note ??
                              'Inventory records were checked against the affected asset.'}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="sim-assumption sim-assumption-warn">
                      <AlertTriangle size={17} />
                      <div>
                        <strong>No matching inventory records found</strong>
                        <span>
                          {inventory.assessment_note ??
                            'No inventory records matched the affected asset.'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="sim-inventory-comparison">
                  <div className="sim-inventory-comparison-head">
                    <div>
                      <span className="sim-eyebrow">BASELINE VS DISRUPTION</span>
                      <h4>Inventory exposure comparison</h4>
                      <p>Recorded baseline stock compared with quantities matched to this disruption.</p>
                    </div>
                    <span className="sim-comparison-tag">Exposure analysis</span>
                  </div>

                  {!inventoryComparison ||
                  inventoryComparison.status === 'not_applicable' ? (
                    <div className="sim-inline-empty">
                      A defensible inventory comparison is not available for this disruption type. Route-to-shipment and route-to-material relationships are not recorded.
                    </div>
                  ) : inventoryComparison.status === 'no_matching_materials' ? (
                    <div className="sim-inline-empty">
                      No affected material records were available to build a baseline comparison. Check the material and supplier–material links in Supply Network.
                    </div>
                  ) : (
                    <>
                      <div className="sim-comparison-kpis">
                        <div>
                          <span>Materials assessed</span>
                          <strong>{inventoryComparison.baseline_material_count}</strong>
                          <small>Materials with a recorded baseline</small>
                        </div>
                        <div>
                          <span>Materials exposed</span>
                          <strong>{inventoryComparison.exposed_material_count}</strong>
                          <small>Materials with matched inventory records</small>
                        </div>
                        <div>
                          <span>{currentSummary.affected_asset_type === 'facility' ? 'Stock outside facility' : 'Outside exposure'}</span>
                          <strong>{inventoryComparison.materials.filter(item => currentSummary.affected_asset_type === 'facility' ? item.workspace_outside_facility_available > 0 : item.outside_exposure_available > 0).length}</strong>
                          <small>{currentSummary.affected_asset_type === 'facility' ? 'Materials with available stock at other facilities' : 'Materials with available stock outside the match'}</small>
                        </div>
                      </div>

                      <div className="sim-assumption">
                        <CheckCircle2 size={17} />
                        <div>
                          <strong>How to read this comparison</strong>
                          <span>{inventoryComparison.note} Values are compared per material and retain their original units. Exposure is not inventory loss, shortage, or a forecast.</span>
                        </div>
                      </div>

                      <div className="sim-table-wrap">
                        <table className={`sim-table sim-comparison-table ${currentSummary.affected_asset_type === 'facility' ? 'sim-comparison-facility-table' : ''}`}>
                          <thead>
                            <tr>
                              <th>Material</th>
                              <th>Unit</th>
                              {currentSummary.affected_asset_type === 'facility' ? (
                                <>
                                  <th>Facility baseline</th>
                                  <th>Exposed at facility</th>
                                  <th>Workspace baseline</th>
                                  <th>Outside facility</th>
                                  <th>Workspace exposure</th>
                                </>
                              ) : (
                                <>
                                  <th>Baseline available</th>
                                  <th>Exposed available</th>
                                  <th>Outside exposure</th>
                                  <th>Exposure share</th>
                                </>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {inventoryComparison.materials.map(material => (
                              <tr key={material.material_id}>
                                <td><strong>{material.material_name}</strong></td>
                                <td>{material.unit || '—'}</td>
                                {currentSummary.affected_asset_type === 'facility' ? (
                                  <>
                                    <td>{material.baseline_available.toLocaleString()}</td>
                                    <td>{material.exposed_available.toLocaleString()}</td>
                                    <td>{asNumber(material.workspace_baseline_available).toLocaleString()}</td>
                                    <td>{asNumber(material.workspace_outside_facility_available).toLocaleString()}</td>
                                    <td>
                                      {material.workspace_exposure_percent == null
                                        ? 'Not measurable (zero workspace baseline)'
                                        : `${material.workspace_exposure_percent.toFixed(1)}%`}
                                    </td>
                                  </>
                                ) : (
                                  <>
                                    <td>{material.baseline_available.toLocaleString()}</td>
                                    <td>{material.exposed_available.toLocaleString()}</td>
                                    <td>{material.outside_exposure_available.toLocaleString()}</td>
                                    <td>
                                      {material.exposure_percent == null
                                        ? 'Not measurable (zero baseline)'
                                        : `${material.exposure_percent.toFixed(1)}%`}
                                    </td>
                                  </>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                <p className="sim-inventory-note">
                  Stock quantities are recorded inventory values. Available
                  stock does not automatically mean stock is sufficient to meet
                  demand. No shortage, supplier dependency or production loss
                  is inferred beyond the saved supplier–material and
                  facility-inventory relationships.
                </p>
              </>
            )}
          </article>


          <article className="sim-panel sim-inventory-assessment">
            <div className="sim-panel-head">
              <div>
                <span className="sim-eyebrow">NETWORK PROPAGATION</span>
                <h3>Connected network impact</h3>
                <p>Relationships traced from the selected asset using saved workspace records.</p>
              </div>
              <Network size={22} />
            </div>

            {!networkImpact ? (
              <div className="sim-inline-empty">
                This is an older simulation run. Run a new simulation to calculate connected network impact.
              </div>
            ) : (
              <>
                <div className="sim-inventory-grid">
                  <div>
                    <span>Connected facilities</span>
                    <strong>{asNumber(networkImpact.affected_facility_count)}</strong>
                    <small>Direct site, inventory locations or route endpoints</small>
                  </div>
                  <div>
                    <span>Connected routes</span>
                    <strong>{asNumber(networkImpact.affected_route_count)}</strong>
                    <small>Direct route or routes touching the disrupted facility</small>
                  </div>
                  <div>
                    <span>Related materials</span>
                    <strong>{asNumber(networkImpact.affected_material_count)}</strong>
                    <small>Matched through inventory or supplier links</small>
                  </div>
                  <div>
                    <span>{networkImpact.related_inventory?.context_only ? 'Endpoint stock (context)' : 'Related inventory rows'}</span>
                    <strong>{asNumber(networkImpact.related_inventory?.records)}</strong>
                    <small>
                      {asNumber(networkImpact.related_inventory?.available).toLocaleString()} available
                    </small>
                  </div>
                </div>

                <div className="sim-assumption">
                  <CheckCircle2 size={17} />
                  <div>
                    <strong>Relationship trace</strong>
                    <span>{networkImpact.relationship_note}</span>
                  </div>
                </div>

                {(networkImpact.affected_routes?.length ?? 0) > 0 && (
                  <div className="sim-table-wrap">
                    <table className="sim-table">
                      <thead>
                        <tr>
                          <th>Route</th>
                          <th>Origin</th>
                          <th>Destination</th>
                          <th>Status</th>
                          <th>Lead time</th>
                          <th>Relationship</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkImpact.affected_routes?.map(route => (
                          <tr key={route.id}>
                            <td><strong>{route.name}</strong></td>
                            <td>{route.origin_facility_name}</td>
                            <td>{route.destination_facility_name}</td>
                            <td>{route.status}</td>
                            <td>{route.lead_time_hours == null ? '—' : `${route.lead_time_hours} hrs`}</td>
                            <td>{route.relationship === 'directly_disrupted' ? 'Disrupted route' : 'Connected to facility'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {(networkImpact.affected_facilities?.length ?? 0) > 0 && (
                  <div className="sim-table-wrap">
                    <table className="sim-table">
                      <thead>
                        <tr>
                          <th>Facility</th>
                          <th>City</th>
                          <th>Status</th>
                          <th>Relationship</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkImpact.affected_facilities?.map(facility => (
                          <tr key={facility.id}>
                            <td><strong>{facility.name}</strong></td>
                            <td>{facility.city || '—'}</td>
                            <td>{facility.status || 'Unknown'}</td>
                            <td>
                              {facility.relationship === 'directly_disrupted'
                                ? 'Directly disrupted'
                                : facility.relationship === 'route_endpoint'
                                  ? 'Route endpoint'
                                  : 'Holds related inventory'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {(networkImpact.affected_materials?.length ?? 0) > 0 && (
                  <div className="sim-table-wrap">
                    <table className="sim-table">
                      <thead>
                        <tr>
                          <th>Material</th>
                          <th>Unit</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkImpact.affected_materials?.map(material => (
                          <tr key={material.id}>
                            <td><strong>{material.name}</strong></td>
                            <td>{material.unit || '—'}</td>
                            <td>{material.status || 'Unknown'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {networkImpact.related_inventory?.context_only && (
                  <p className="sim-inventory-note">
                    Endpoint inventory is contextual only. The database does not currently link shipments or orders to routes, so this stock is not treated as route-affected inventory.
                  </p>
                )}
              </>
            )}
          </article>

          {/* Supplier-to-material dependency assessment */}
          <article className="sim-panel sim-inventory-assessment">
            <div className="sim-panel-head">
              <div>
                <span className="sim-eyebrow">SUPPLIER DEPENDENCY</span>
                <h3>Supplier–material impact assessment</h3>
                <p>
                  First-level material relationships saved in Supply Network.
                </p>
              </div>
              <Link2 size={22} />
            </div>

            {!supplierDependency?.applicable ? (
              <div className="sim-inline-empty">
                This run was not triggered by a supplier disruption.
                Supplier-to-material dependency matching applies when the
                selected disrupted asset is a supplier.
              </div>
            ) : (
              <>
                <div className="sim-inventory-grid">
                  <div>
                    <span>Linked materials</span>
                    <strong>
                      {asNumber(supplierDependency.linked_materials)}
                    </strong>
                    <small>Materials linked to this supplier</small>
                  </div>

                  <div>
                    <span>Link records</span>
                    <strong>
                      {asNumber(supplierDependency.link_records)}
                    </strong>
                    <small>Saved supplier–material relationships</small>
                  </div>

                  <div>
                    <span>Related inventory records</span>
                    <strong>
                      {asNumber(
                        supplierDependency.related_inventory_records
                      )}
                    </strong>
                    <small>Inventory rows for linked materials</small>
                  </div>

                  <div>
                    <span>Related available stock</span>
                    <strong>
                      {asNumber(
                        supplierDependency.related_available
                      ).toLocaleString()}
                    </strong>
                    <small>On hand less reserved, across linked materials</small>
                  </div>
                </div>

                <div className="sim-assumption">
                  <CheckCircle2 size={17} />
                  <div>
                    <strong>Supplier relationship check</strong>
                    <span>
                      {supplierDependency.assessment_note}
                    </span>
                  </div>
                </div>

                {linkedMaterialDetails.length > 0 ? (
                  <div className="sim-table-wrap">
                    <table className="sim-table">
                      <thead>
                        <tr>
                          <th>Linked material</th>
                          <th>Inventory records</th>
                          <th>On hand</th>
                          <th>Reserved</th>
                          <th>Available</th>
                        </tr>
                      </thead>
                      <tbody>
                        {linkedMaterialDetails.map(material => (
                          <tr key={material.material_id}>
                            <td>
                              <strong>{material.material_name}</strong>
                            </td>
                            <td>{material.inventory_records}</td>
                            <td>
                              {asNumber(material.on_hand).toLocaleString()}{' '}
                              {material.unit}
                            </td>
                            <td>
                              {asNumber(material.reserved).toLocaleString()}{' '}
                              {material.unit}
                            </td>
                            <td>
                              {asNumber(material.available).toLocaleString()}{' '}
                              {material.unit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="sim-inline-empty">
                    No linked materials were found for this supplier in the
                    saved records.
                  </div>
                )}
              </>
            )}
          </article>

          {/* Facility-level inventory exposure */}
          <article className="sim-panel sim-inventory-assessment">
            <div className="sim-panel-head">
              <div>
                <span className="sim-eyebrow">DOWNSTREAM FACILITY EXPOSURE</span>
                <h3>Facility inventory exposure</h3>
                <p>
                  Facilities holding inventory for materials linked to the
                  disrupted supplier.
                </p>
              </div>
              <Factory size={22} />
            </div>

            {!facilityExposure?.applicable ? (
              <div className="sim-inline-empty">
                Facility exposure through supplier–material relationships is
                available for supplier disruption assessments. Select a
                supplier disruption and run a new simulation.
              </div>
            ) : (
              <>
                <div className="sim-inventory-grid">
                  <div>
                    <span>Exposed facilities</span>
                    <strong>
                      {asNumber(facilityExposure.exposed_facilities)}
                    </strong>
                    <small>Facilities with matching inventory</small>
                  </div>

                  <div>
                    <span>Matching inventory records</span>
                    <strong>
                      {asNumber(facilityExposure.inventory_records)}
                    </strong>
                    <small>Rows for supplier-linked materials</small>
                  </div>

                  <div>
                    <span>On-hand stock</span>
                    <strong>
                      {asNumber(facilityExposure.total_on_hand).toLocaleString()}
                    </strong>
                    <small>Across exposed facilities</small>
                  </div>

                  <div>
                    <span>Available stock</span>
                    <strong>
                      {asNumber(facilityExposure.total_available).toLocaleString()}
                    </strong>
                    <small>On hand less reserved</small>
                  </div>
                </div>

                <div className="sim-assumption">
                  {facilityExposureDetails.length > 0 ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <AlertTriangle size={17} />
                  )}
                  <div>
                    <strong>Facility relationship assessment</strong>
                    <span>{facilityExposure.assessment_note}</span>
                  </div>
                </div>

                {facilityExposureDetails.length > 0 ? (
                  <div className="sim-table-wrap">
                    <table className="sim-table">
                      <thead>
                        <tr>
                          <th>Facility</th>
                          <th>City</th>
                          <th>Status</th>
                          <th>Affected materials</th>
                          <th>Inventory records</th>
                          <th>On hand</th>
                          <th>Reserved</th>
                          <th>Available</th>
                        </tr>
                      </thead>
                      <tbody>
                        {facilityExposureDetails.map(facility => (
                          <tr key={facility.facility_id}>
                            <td>
                              <strong>{facility.facility_name}</strong>
                            </td>
                            <td>{facility.city || '—'}</td>
                            <td>{facility.facility_status || 'Unknown'}</td>
                            <td>
                              <strong>
                                {facility.affected_material_count}
                              </strong>
                              <small>
                                {facility.affected_materials.join(', ')}
                              </small>
                            </td>
                            <td>{facility.inventory_records}</td>
                            <td>
                              {asNumber(facility.on_hand).toLocaleString()}
                            </td>
                            <td>
                              {asNumber(facility.reserved).toLocaleString()}
                            </td>
                            <td>
                              <strong>
                                {asNumber(facility.available).toLocaleString()}
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="sim-inline-empty">
                    No facilities with inventory for the supplier's linked
                    materials were found in this simulation.
                  </div>
                )}

                <p className="sim-inventory-note">
                  This section identifies facilities holding affected
                  materials. It does not establish that a facility is unable
                  to operate, that its stock will run out, or that production
                  will stop. Different materials may use different units, so
                  facility totals should not be treated as a single combined
                  physical quantity when units differ.
                </p>
              </>
            )}
          </article>

          {/* Facility-level status and attention assessment */}
          <article className="sim-panel sim-inventory-assessment">
            <div className="sim-panel-head">
              <div>
                <span className="sim-eyebrow">FACILITY RISK REVIEW</span>
                <h3>Facility-level risk & attention assessment</h3>
                <p>
                  Rule-based review of saved facility status alongside
                  supplier-linked inventory exposure.
                </p>
              </div>
              <ClipboardCheck size={22} />
            </div>

            {!facilityRisk?.applicable ? (
              <div className="sim-inline-empty">
                This assessment is available for supplier disruptions that
                can be traced to linked materials and their inventory
                locations.
              </div>
            ) : (
              <>
                <div className="sim-inventory-grid">
                  <div>
                    <span>High attention</span>
                    <strong style={{ color: attentionColors.high }}>
                      {asNumber(facilityAttentionCounts.high)}
                    </strong>
                    <small>Saved status indicates unavailable or restricted operations</small>
                  </div>

                  <div>
                    <span>Elevated attention</span>
                    <strong style={{ color: attentionColors.elevated }}>
                      {asNumber(facilityAttentionCounts.elevated)}
                    </strong>
                    <small>Maintenance or limited-operation status</small>
                  </div>

                  <div>
                    <span>Routine review</span>
                    <strong style={{ color: attentionColors.routine }}>
                      {asNumber(facilityAttentionCounts.routine)}
                    </strong>
                    <small>Saved status indicates active operations</small>
                  </div>

                  <div>
                    <span>Status unverified</span>
                    <strong style={{ color: attentionColors.unverified }}>
                      {asNumber(facilityAttentionCounts.unverified)}
                    </strong>
                    <small>Status is missing or not recognized</small>
                  </div>
                </div>

                <div className="sim-assumption">
                  {facilityRiskDetails.length > 0 ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <AlertTriangle size={17} />
                  )}
                  <div>
                    <strong>Assessment method</strong>
                    <span>
                      {facilityRisk.assessment_note ??
                        'Facility attention is classified from saved facility status. Inventory exposure is context, not a predicted risk score.'}
                    </span>
                  </div>
                </div>

                {facilityRiskDetails.length > 0 ? (
                  <div className="sim-table-wrap">
                    <table className="sim-table">
                      <thead>
                        <tr>
                          <th>Facility</th>
                          <th>Saved status</th>
                          <th>Attention</th>
                          <th>Exposed materials</th>
                          <th>Inventory records</th>
                          <th>Assessment reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {facilityRiskDetails.map(facility => (
                          <tr key={facility.facility_id}>
                            <td>
                              <strong>{facility.facility_name}</strong>
                              <small>{facility.city || 'City not recorded'}</small>
                            </td>
                            <td>{facility.facility_status || 'Not recorded'}</td>
                            <td>
                              <span
                                className="sim-tag"
                                style={{
                                  color: attentionColors[facility.attention_level],
                                  borderColor: attentionColors[facility.attention_level],
                                }}
                              >
                                {facility.attention_label}
                              </span>
                            </td>
                            <td>
                              <strong>{facility.affected_material_count}</strong>
                              <small>
                                {facility.affected_materials.join(', ')}
                              </small>
                            </td>
                            <td>{facility.exposure_records}</td>
                            <td>{facility.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="sim-inline-empty">
                    No exposed facilities were found, so there are no facility
                    status classifications to display.
                  </div>
                )}

                {facilityRiskDetails.length > 0 && (
                  <div className="sim-inventory-related">
                    <h4>Recommended operational checks</h4>
                    {facilityRiskDetails.map(facility => (
                      <div
                        className="sim-assumption"
                        key={facility.facility_id}
                      >
                        <ClipboardCheck size={17} />
                        <div>
                          <strong>{facility.facility_name}</strong>
                          <span>{facility.recommended_check}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <p className="sim-inventory-note">
                  Attention categories are determined only by the facility
                  status saved in the workspace. The assessment does not
                  calculate the probability of facility failure, quantify
                  production risk, or prove that inventory is inaccessible.
                  Verify current facility conditions before acting.
                </p>
              </>
            )}
          </article>

          <div className="sim-analytics-grid sim-detail-grid">
            <article className="sim-panel">
              <div className="sim-panel-head">
                <div>
                  <span className="sim-eyebrow">DIRECT EXPOSURE</span>
                  <h3>Affected asset register</h3>
                  <p>
                    Assets directly identified by the selected disruption.
                  </p>
                </div>
              </div>

              {affected.length ? (
                <div className="sim-table-wrap">
                  <table className="sim-table">
                    <thead>
                      <tr>
                        <th>Asset</th>
                        <th>Type</th>
                        <th>Assessment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {affected.map((a, i) => (
                        <tr key={a.id ?? i}>
                          <td>{a.name}</td>
                          <td>{assetLabel[a.type] ?? a.type}</td>
                          <td>
                            <span className="sim-tag">Direct impact</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="sim-inline-empty">
                  The affected asset could not be matched to a current
                  workspace record. Verify the disruption's linked asset.
                </div>
              )}
            </article>

            <article className="sim-panel">
              <div className="sim-panel-head">
                <div>
                  <span className="sim-eyebrow">DATA QUALITY & LIMITS</span>
                  <h3>What this run can conclude</h3>
                  <p>Transparent boundaries for decision-making.</p>
                </div>
              </div>

              <div className="sim-assumption">
                <CheckCircle2 size={17} />
                <div>
                  <strong>Measured from saved records</strong>
                  <span>
                    Direct asset identity, disruption severity, network
                    counts, supplier–material links, facility inventory
                    locations, saved facility status and recorded stock
                    quantities.
                  </span>
                </div>
              </div>

              <div className="sim-assumption sim-assumption-warn">
                <AlertTriangle size={17} />
                <div>
                  <strong>Facility attention is status-based</strong>
                  <span>
                    The attention category is assigned from the saved
                    facility status. It is not a probability of failure,
                    shutdown, or production loss.
                  </span>
                </div>
              </div>

              <div className="sim-assumption sim-assumption-warn">
                <AlertTriangle size={17} />
                <div>
                  <strong>Production propagation not calculated</strong>
                  <span>
                    Bill-of-material, demand, production capacity and
                    downstream operational dependencies are not available.
                  </span>
                </div>
              </div>

              <div className="sim-assumption sim-assumption-warn">
                <AlertTriangle size={17} />
                <div>
                  <strong>No financial or production estimate</strong>
                  <span>
                    Lead-time, demand, capacity and cost inputs are
                    insufficient for a defensible forecast.
                  </span>
                </div>
              </div>

              {Array.isArray(currentSummary.limitations) && (
                <ul className="sim-limit-list">
                  {currentSummary.limitations.map(
                    (v: unknown, i: number) => (
                      <li key={i}>{String(v)}</li>
                    )
                  )}
                </ul>
              )}
            </article>
          </div>

          <div className="sim-run-meta">
            <span>
              Engine{' '}
              {String(
                currentRun.summary?.assessment_type ??
                  'direct_asset_assessment'
              )}{' '}
              · {String(currentRun.id).slice(0, 8)}
            </span>
            <span>
              Captured {new Date(currentRun.created_at).toLocaleString()}
            </span>
          </div>
        </>
      )}

      <div className="sim-disclaimer">
        <ShieldAlert size={16} />
        Decision support only. Findings trace relationships present in saved
        workspace records; they are not forecasts. Route endpoint stock is
        contextual because shipments and orders are not linked to routes.
        Facility attention uses saved status only. Production propagation,
        predicted shortages and financial impact are not calculated.
      </div>
    </section>
  )
}
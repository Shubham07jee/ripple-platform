export type RecoveryRecommendation = {
    id: string
    title: string
    description: string
    priority: 'low' | 'medium' | 'high' | 'critical'
    reason: string
    evidence: string
    confirmation: string
}

type Data = Record<string, unknown>

const object = (value: unknown): Data =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value as Data
        : {}

const number = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value) ? value : null

const text = (value: unknown, fallback = ''): string =>
    typeof value === 'string' ? value : fallback


const countText = (value: unknown, label: string): string => {
    const count = number(value)
    return count === null ? `${label}: not recorded` : `${label}: ${count}`
}

export function generateRecoveryRecommendations(
    metrics: Data,
): RecoveryRecommendation[] {
    const disruption = object(metrics.disruption)
    const inventory = object(metrics.inventory_snapshot)
    const exposure = object(metrics.facility_exposure)
    const dependency = object(metrics.supplier_material_dependency)
    const network = object(metrics.network_impact)
    const comparison = object(metrics.inventory_comparison)
    const asset = object(metrics.affected_asset)

    const type = text(disruption.disruption_type, 'other')
    const severity = text(disruption.severity, 'unknown').toLowerCase()
    const assetName = text(asset.name, 'the affected asset')

    const recommendations: RecoveryRecommendation[] = []
    const add = (
        id: string,
        title: string,
        description: string,
        reason: string,
        evidence: string,
        confirmation: string,
        priority: RecoveryRecommendation['priority'] = 'high',
    ) => {
        recommendations.push({
            id,
            title,
            description,
            reason,
            evidence,
            confirmation,
            priority,
        })
    }

    const severityPriority =
        severity === 'critical' ? 'critical' :
        severity === 'high' ? 'high' : 'medium'

    const available = number(inventory.related_available)
    const relatedRecords = number(inventory.related_records)
    const linkedMaterials = number(dependency.linked_materials)
    const exposedFacilities = number(exposure.exposed_facilities)
    const affectedRoutes = number(network.affected_route_count)
    const affectedMaterials = number(network.affected_material_count)

    const inventoryEvidence = [
        countText(relatedRecords, 'Related inventory records'),
        countText(available, 'Related available quantity'),
    ].join(' · ')

    switch (type) {
        case 'supplier_failure': {
            add(
                'supplier-contact',
                'Contact and assess the affected supplier',
                `Confirm the cause, scope, expected duration, and current fulfilment status of the disruption involving ${assetName}.`,
                'A supplier failure is recorded for this simulation.',
                `${text(disruption.name, 'Supplier disruption')} · ${countText(linkedMaterials, 'Linked materials')} · ${inventoryEvidence}`,
                'Obtain a confirmed supplier update before changing procurement commitments.',
                severityPriority,
            )

            if (linkedMaterials !== null && linkedMaterials > 0) {
                add(
                    'material-exposure-review',
                    'Review materials dependent on this supplier',
                    'Identify which linked materials are operationally critical and check their current stock, reservations, and near-term demand.',
                    'The simulation contains supplier-to-material relationship records.',
                    `${linkedMaterials} linked materials; ${countText(dependency.related_inventory_records, 'Related inventory records')}.`,
                    'Validate demand, stock accuracy, and whether recorded inventory is usable.',
                    'high',
                )
            }

            add(
                'alternate-source-validation',
                'Validate alternative supply options',
                'Check whether qualified alternative suppliers can provide the affected materials, then verify capacity, quality, lead time, and commercial terms.',
                'Supplier continuity may require another source, but this simulation does not establish that an alternative supplier is available.',
                'No alternative supplier is assumed or automatically selected.',
                'Procurement must confirm an approved alternative before reallocating orders.',
                'high',
            )
            break
        }

        case 'facility_shutdown': {
            add(
                'facility-status',
                'Confirm facility safety and operating status',
                `Contact the responsible facility team and establish whether ${assetName} is safe, accessible, and capable of operating.`,
                'A facility shutdown is recorded.',
                `${countText(exposedFacilities, 'Exposed facilities')} · ${countText(exposure.inventory_records, 'Inventory records at exposed facilities')}.`,
                'Do not resume operations or move stock until site conditions and authorization are confirmed.',
                severityPriority,
            )

            if (exposedFacilities !== null && exposedFacilities > 0) {
                add(
                    'inventory-relocation-review',
                    'Assess inventory held at the affected facility',
                    'Review affected materials, on-hand quantities, reservations, and storage condition. Identify whether any stock requires protection or controlled relocation.',
                    'The simulation identified facility inventory exposure.',
                    `${countText(exposure.inventory_records, 'Exposed inventory records')} · ${countText(exposure.total_available, 'Recorded available quantity')}.`,
                    'Confirm physical stock, ownership, transport capacity, and receiving-site capacity before transfer.',
                    'high',
                )
            }

            if (Array.isArray(comparison.materials) && comparison.materials.length > 0) {
                add(
                    'outside-inventory-review',
                    'Review inventory outside the exposed facilities',
                    'Compare recorded stock outside the affected facilities with operational requirements before considering redistribution.',
                    'The simulation includes a material-level inventory comparison.',
                    `${comparison.materials.length} material comparison records are available.`,
                    'Outside inventory is not automatically transferable or unreserved; verify it with the relevant teams.',
                    'high',
                )
            }
            break
        }

        case 'transport_delay': {
            add(
                'route-status',
                'Verify the affected transport route',
                'Contact the transport provider and confirm the delay cause, current shipment status, restrictions, and revised delivery commitment.',
                'A transport delay is recorded for this disruption.',
                `${countText(affectedRoutes, 'Affected routes')} · ${countText(network.affected_facility_count, 'Connected facilities')}.`,
                'Confirm actual shipment-to-route relationships separately; the simulation does not establish shipment-level impact.',
                severityPriority,
            )

            if (Array.isArray(network.affected_routes) && network.affected_routes.length > 0) {
                add(
                    'route-alternative-review',
                    'Evaluate alternative transport arrangements',
                    'Review the affected route endpoints and ask logistics providers to validate feasible alternative routes or modes.',
                    'The simulation identifies routes connected to the disrupted network.',
                    `${network.affected_routes.length} affected route records are available.`,
                    'Do not reroute shipments until availability, capacity, cost, restrictions, and delivery commitments are confirmed.',
                    'high',
                )
            }
            break
        }

        case 'material_shortage': {
            add(
                'shortage-validation',
                'Validate the material shortage',
                'Confirm the physical stock, reserved quantity, open demand, affected production requirements, and shortage duration.',
                'A material shortage is recorded.',
                `${countText(relatedRecords, 'Related inventory records')} · ${countText(inventory.related_on_hand, 'Related on-hand quantity')} · ${countText(inventory.related_reserved, 'Related reserved quantity')} · ${countText(available, 'Related available quantity')}.`,
                'Reconcile system quantities with physical stock and current demand before allocation.',
                severityPriority,
            )

            if (linkedMaterials !== null && linkedMaterials > 0) {
                add(
                    'shortage-supplier-review',
                    'Review suppliers linked to the affected material',
                    'Contact the recorded suppliers to confirm available supply, open orders, quality status, and realistic replenishment commitments.',
                    'Supplier-material relationships are present in the simulation evidence.',
                    `${linkedMaterials} linked materials are recorded.`,
                    'Confirm supplier capacity and delivery commitments directly; no replenishment date is predicted.',
                    'high',
                )
            }

            add(
                'stock-allocation',
                'Prepare a priority-based stock allocation',
                'Identify critical customers, orders, and production requirements, then prepare an allocation proposal for approval.',
                'A shortage may require prioritizing limited available stock.',
                inventoryEvidence,
                'Allocation must account for reservations, contractual commitments, and verified demand.',
                'high',
            )
            break
        }

        case 'natural_disaster': {
            add(
                'disaster-safety',
                'Verify personnel safety and site conditions',
                'Follow the organizationâ€™s emergency procedures, confirm personnel safety, and obtain verified facility status before operational decisions.',
                'A natural disaster is recorded.',
                `${countText(exposedFacilities, 'Exposed facilities')} · ${countText(affectedRoutes, 'Affected routes')}.`,
                'Use verified emergency and local authority information; do not rely on this simulation for safety decisions.',
                'critical',
            )

            add(
                'disaster-network-review',
                'Assess affected facilities and connected routes',
                'Contact facility and logistics teams to establish which locations and transport connections are operational, restricted, or inaccessible.',
                'The simulation contains facility and route exposure information.',
                `${countText(exposedFacilities, 'Exposed facilities')} · ${countText(affectedRoutes, 'Affected routes')} · ${countText(affectedMaterials, 'Affected materials')}.`,
                'Confirm current conditions directly before resuming operations or arranging transfers.',
                severityPriority,
            )
            break
        }

        case 'quality_issue': {
            add(
                'quality-containment',
                'Contain potentially affected material',
                'Work with Quality Assurance to identify affected material, batches, receipts, and locations. Apply the organizationâ€™s approved hold or quarantine procedure where warranted.',
                'A quality issue is recorded, but affected batches and quantities are not established by this assessment.',
                `${assetName} · ${inventoryEvidence}`,
                'QA must identify the affected lots and authorize any release, rework, return, or disposal.',
                severityPriority,
            )

            add(
                'quality-traceability',
                'Investigate quality traceability and supplier records',
                'Review inspection results, certificates, supplier records, receiving documents, and downstream usage to establish the scope of the issue.',
                'The recorded disruption requires a verified quality investigation.',
                `${countText(dependency.linked_materials, 'Linked materials')} · ${countText(dependency.link_records, 'Supplier-material link records')}.`,
                'Batch-level traceability and affected quantities must be verified from quality and operational records.',
                'high',
            )
            break
        }

        default: {
            add(
                'scope-confirmation',
                'Clarify the disruption scope',
                'Confirm the event, affected asset, operational impact, responsible contact, and immediate containment requirements.',
                'The disruption is categorized as other or its type is unavailable.',
                `${text(disruption.name, 'Disruption name unavailable')} · Affected asset: ${assetName}.`,
                'Record verified facts before selecting a recovery approach.',
                severityPriority,
            )

            add(
                'network-impact-review',
                'Review related supply network exposure',
                'Check relevant suppliers, facilities, materials, routes, and inventory records to establish the operational scope.',
                'The simulation provides a snapshot of recorded network relationships.',
                `${countText(metrics.network_counts && object(metrics.network_counts).suppliers, 'Suppliers')} · ${countText(metrics.network_counts && object(metrics.network_counts).facilities, 'Facilities')} · ${countText(metrics.network_counts && object(metrics.network_counts).routes, 'Routes')}.`,
                'Only treat recorded relationships as evidence; investigate missing or unverified connections.',
                'medium',
            )
        }
    }

    if (recommendations.length === 0) {
        add(
            'manual-review',
            'Perform a manual recovery assessment',
            'Review the disruption details and contact the responsible operational teams to define suitable recovery actions.',
            'The available simulation evidence is insufficient for more specific recommendations.',
            'No relevant relationship evidence was available.',
            'A responsible team member must validate the situation and define the next steps.',
            'medium',
        )
    }

    return recommendations
}

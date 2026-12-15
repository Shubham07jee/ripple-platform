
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

const array = (value: unknown): Data[] =>
    Array.isArray(value) ? value.map(object) : []

const countText = (value: unknown, label: string): string => {
    const count = number(value)
    return count === null ? `${label}: not recorded` : `${label}: ${count}`
}

const quantityText = (value: unknown, label: string): string => {
    const quantity = number(value)
    return quantity === null ? `${label}: not recorded` : `${label}: ${quantity}`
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
    const counts = object(metrics.network_counts)

    const type = text(disruption.disruption_type, 'other').toLowerCase()
    const severity = text(disruption.severity, 'unknown').toLowerCase()
    const assetName = text(asset.name, 'the affected asset')

    const linkedMaterials = array(dependency.linked_material_details)
    const exposedFacilities = array(exposure.facility_details)
    const affectedRoutes = array(network.affected_routes)
    const affectedMaterials = array(network.affected_materials)
    const comparisonMaterials = array(comparison.materials)

    const recommendations: RecoveryRecommendation[] = []

    const severityPriority: RecoveryRecommendation['priority'] =
        severity === 'critical' ? 'critical' :
        severity === 'high' ? 'high' : 'medium'

    const add = (
        id: string,
        title: string,
        description: string,
        reason: string,
        evidence: string,
        confirmation: string,
        priority: RecoveryRecommendation['priority'] = 'high',
    ) => {
        if (recommendations.some(item => item.id === id)) return

        recommendations.push({
            id,
            title,
            description,
            priority,
            reason,
            evidence,
            confirmation,
        })
    }

    const inventoryEvidence = [
        countText(inventory.related_records, 'Related inventory records'),
        quantityText(inventory.related_on_hand, 'On-hand quantity'),
        quantityText(inventory.related_reserved, 'Reserved quantity'),
        quantityText(inventory.related_available, 'Recorded available quantity'),
    ].join(' · ')

    const materialNames = (items: Data[]) =>
        items
            .map(item => text(item.material_name ?? item.name))
            .filter(Boolean)
            .slice(0, 8)
            .join(', ')

    const facilityNames = (items: Data[]) =>
        items
            .map(item => text(item.facility_name ?? item.name))
            .filter(Boolean)
            .slice(0, 8)
            .join(', ')

    const routeNames = (items: Data[]) =>
        items
            .map(item => text(item.name))
            .filter(Boolean)
            .slice(0, 8)
            .join(', ')

    // First response is relevant to every disruption.
    add(
        'confirm-disruption',
        'Confirm the disruption and operational impact',
        `Verify the current situation involving ${assetName}, establish its operational impact, identify responsible contacts and record the expected duration.`,
        'Every recovery decision must begin with verified disruption information.',
        `${text(disruption.name, 'Disruption name unavailable')} · Severity: ${severity} · Affected asset: ${assetName}.`,
        'Obtain confirmation from the responsible operational team before committing to recovery actions.',
        severityPriority,
    )

    switch (type) {
        case 'supplier_failure': {
            add(
                'supplier-status',
                'Obtain a supplier recovery commitment',
                'Contact the affected supplier to establish the cause, affected orders, remaining fulfilment capability and realistic resumption date.',
                'The simulation records a supplier disruption.',
                `${countText(dependency.linked_materials, 'Linked materials')} · ${countText(dependency.link_records, 'Supplier-material links')} · ${inventoryEvidence}`,
                'Obtain a confirmed supply commitment and revised delivery schedule.',
                severityPriority,
            )

            if (linkedMaterials.length > 0) {
                add(
                    'material-dependency-review',
                    'Prioritize exposed materials',
                    `Review the operational importance and stock position of these recorded materials: ${materialNames(linkedMaterials) || 'Linked materials'}.`,
                    'The simulation contains supplier-to-material dependency records.',
                    `${linkedMaterials.length} linked material details are available. ${countText(dependency.related_inventory_records, 'Related inventory records')}.`,
                    'Validate demand, reservations, physical stock and material criticality.',
                    'high',
                )
            } else if (number(dependency.linked_materials) === null ||
                       number(dependency.linked_materials) === 0) {
                add(
                    'supplier-dependency-verification',
                    'Establish the affected material dependencies',
                    'Verify which materials, purchase orders and incoming supplies actually depend on the affected supplier.',
                    'The available simulation does not establish a usable material dependency breakdown.',
                    countText(dependency.linked_materials, 'Linked materials'),
                    'Confirm supplier-material and purchase-order relationships before estimating supply exposure.',
                    'high',
                )
            }

            add(
                'alternative-supplier-assessment',
                'Assess alternative supplier options',
                'Identify qualified alternative suppliers for the affected materials and request quotations, available quantities, quality documentation and delivery commitments.',
                'An alternative supply source may reduce dependency on the disrupted supplier.',
                `Recorded supplier-material links: ${countText(dependency.linked_materials, 'Linked materials')}. No alternative supplier capacity is confirmed by this simulation.`,
                'Procurement must validate supplier qualification, capacity, price, quality and delivery before switching supply.',
                'high',
            )

            if (comparisonMaterials.some(item =>
                (number(item.outside_exposure_available) ?? 0) > 0
            )) {
                add(
                    'inventory-reallocation-assessment',
                    'Assess inventory available outside supplier exposure',
                    'Review the material-level stock comparison and identify whether inventory outside the exposed facilities could support affected operations.',
                    'The simulation identifies recorded inventory outside the exposed facilities for one or more materials.',
                    `${comparisonMaterials.length} material comparison records are available.`,
                    'Confirm physical stock, reservations, ownership, material usability and transfer feasibility. Outside stock is not automatically transferable.',
                    'high',
                )
            }

            break
        }

        case 'facility_shutdown': {
            add(
                'facility-safety',
                'Verify facility safety and operating conditions',
                `Confirm whether ${assetName} is safe, accessible and authorized to resume operations.`,
                'A facility shutdown is recorded.',
                `${countText(exposure.inventory_records, 'Facility inventory records')} · ${countText(exposure.exposed_facilities, 'Exposed facilities')}.`,
                'Obtain authorization from the responsible facility and safety teams before resuming operations or moving inventory.',
                severityPriority,
            )

            if (exposedFacilities.length > 0) {
                add(
                    'facility-inventory-protection',
                    'Protect and assess exposed inventory',
                    `Review stock held at the affected or exposed facilities: ${facilityNames(exposedFacilities) || 'Exposed facilities'}. Identify materials requiring protection, inspection or controlled relocation.`,
                    'The simulation identifies facilities holding related inventory.',
                    `${exposedFacilities.length} facility exposure records are available. ${quantityText(exposure.total_available, 'Recorded available quantity')}.`,
                    'Verify physical stock, storage conditions, reservations and receiving-site capacity before relocation.',
                    'high',
                )
            }

            if (comparisonMaterials.length > 0) {
                add(
                    'alternative-facility-stock',
                    'Evaluate inventory outside affected facilities',
                    'Review the workspace inventory comparison to identify materials with recorded stock outside the exposed facilities.',
                    'The simulation contains a material-level comparison of exposed and outside inventory.',
                    `${comparisonMaterials.length} material comparison records. ${comparisonMaterials.filter(item => (number(item.outside_exposure_available) ?? 0) > 0).length} have positive recorded outside-exposure availability.`,
                    'Confirm stock usability, reservations, transport, authorization and receiving capacity. This is an assessment opportunity, not a confirmed transfer.',
                    'high',
                )
            }

            if (affectedRoutes.length > 0) {
                add(
                    'facility-logistics-review',
                    'Assess logistics connections to the affected facility',
                    `Review connected routes involving ${routeNames(affectedRoutes) || 'the affected facility'} and determine whether inbound or outbound movements require adjustment.`,
                    'The simulation identifies connected transport routes.',
                    `${affectedRoutes.length} connected route records are available.`,
                    'Verify actual shipment relationships, route operation, transport capacity and revised delivery commitments.',
                    'high',
                )
            }

            break
        }

        case 'transport_delay': {
            add(
                'transport-confirmation',
                'Confirm shipment and transport status',
                'Contact the transport provider to establish shipment location, delay cause, restrictions and revised delivery commitment.',
                'A transport delay is recorded.',
                `${countText(network.affected_route_count, 'Affected routes')} · ${countText(network.affected_facility_count, 'Connected facilities')}.`,
                'Verify shipment-to-route relationships independently; connected routes do not prove that a specific shipment is affected.',
                severityPriority,
            )

            if (affectedRoutes.length > 0) {
                add(
                    'alternative-route-assessment',
                    'Assess alternative transport routes',
                    `Request feasible alternative route or transport-mode proposals for the affected connections: ${routeNames(affectedRoutes) || 'Affected routes'}.`,
                    'The simulation identifies routes connected to the disrupted network.',
                    `${affectedRoutes.length} affected route records are available.`,
                    'Confirm carrier availability, route capacity, restrictions, cost, transit time and delivery commitments before rerouting.',
                    'high',
                )
            }

            add(
                'delivery-prioritization',
                'Prioritize delayed material deliveries',
                'Identify critical materials, customer commitments and production requirements that depend on delayed deliveries. Prepare a revised delivery priority proposal.',
                'A transport disruption may require coordination across affected deliveries.',
                `${countText(network.affected_material_count, 'Affected materials')} · ${countText(network.affected_facility_count, 'Connected facilities')}.`,
                'Validate actual orders, demand, shipment quantities and contractual commitments before changing priorities.',
                'high',
            )

            break
        }

        case 'material_shortage': {
            add(
                'shortage-validation',
                'Verify the material shortage',
                'Reconcile physical stock, system quantities, reservations, open orders, demand and production requirements to establish the actual shortage.',
                'A material shortage is recorded.',
                inventoryEvidence,
                'Do not allocate stock based only on recorded available quantity. Confirm usable physical stock and actual demand.',
                severityPriority,
            )

            if (linkedMaterials.length > 0 || affectedMaterials.length > 0) {
                const materials = linkedMaterials.length > 0 ? linkedMaterials : affectedMaterials

                add(
                    'supplier-replenishment-assessment',
                    'Assess supplier replenishment options',
                    `Contact the recorded suppliers and review replenishment options for: ${materialNames(materials) || 'Affected materials'}.`,
                    'The simulation contains material and supplier dependency information.',
                    `${materials.length} material details are available.`,
                    'Confirm supplier capacity, quality, quantity, price and delivery dates. Do not assume replenishment is available.',
                    'high',
                )
            }

            if (number(inventory.related_available) !== null &&
                number(inventory.related_available)! > 0) {
                add(
                    'stock-reallocation-assessment',
                    'Assess stock reallocation and priority distribution',
                    'Prepare a stock allocation proposal based on critical demand, production requirements and customer commitments.',
                    'The simulation records a positive related available inventory quantity.',
                    `${quantityText(inventory.related_available, 'Recorded available quantity')} · ${countText(inventory.related_records, 'Related records')}.`,
                    'Validate physical stock, reservations, material quality, location and transfer feasibility before allocation.',
                    'high',
                )
            } else {
                add(
                    'shortage-contingency',
                    'Prepare a shortage contingency plan',
                    'Assess production rescheduling, demand prioritization and confirmed replenishment opportunities while the shortage is investigated.',
                    'No positive related available quantity is established by the current simulation evidence.',
                    inventoryEvidence,
                    'Confirm demand, production flexibility and replenishment commitments before implementing changes.',
                    'high',
                )
            }

            break
        }

        case 'natural_disaster': {
            add(
                'emergency-response',
                'Coordinate emergency response and personnel safety',
                'Follow organizational emergency procedures, verify personnel safety and obtain confirmed site conditions from responsible teams.',
                'A natural disaster is recorded.',
                `${countText(exposure.exposed_facilities, 'Exposed facilities')} · ${countText(network.affected_route_count, 'Affected routes')}.`,
                'Follow local authority and emergency-service instructions. This simulation is not a safety assessment.',
                'critical',
            )

            add(
                'network-continuity-assessment',
                'Assess facility and route continuity',
                'Contact affected facility and logistics teams to establish which locations and transport connections remain operational.',
                'The simulation contains network relationship information.',
                `${facilityNames(exposedFacilities) || countText(network.affected_facility_count, 'Affected facilities')} · ${routeNames(affectedRoutes) || countText(network.affected_route_count, 'Affected routes')}.`,
                'Confirm current operating conditions, access restrictions and logistics availability directly.',
                severityPriority,
            )

            if (comparisonMaterials.length > 0) {
                add(
                    'disaster-inventory-protection',
                    'Assess inventory protection and relocation requirements',
                    'Identify exposed inventory and evaluate whether verified stock outside affected locations can support continuity.',
                    'The simulation includes material-level inventory comparison evidence.',
                    `${comparisonMaterials.length} material comparison records are available.`,
                    'Confirm safety, stock usability, reservations, transport and receiving capacity before moving stock.',
                    'high',
                )
            }

            break
        }

        case 'quality_issue': {
            add(
                'quality-containment',
                'Contain potentially affected materials',
                'Coordinate with Quality Assurance to identify affected batches, receipts and locations. Apply approved quarantine or hold procedures where warranted.',
                'A quality issue is recorded, but the simulation does not establish affected batches or quantities.',
                `${assetName} · ${inventoryEvidence}`,
                'QA must identify affected lots and authorize release, rework, return or disposal.',
                severityPriority,
            )

            add(
                'quality-traceability',
                'Investigate supplier and material traceability',
                'Review inspection records, supplier documentation, certificates, receiving records and downstream usage to establish the scope of the quality issue.',
                'The recorded quality disruption requires a traceability investigation.',
                `${countText(dependency.linked_materials, 'Linked materials')} · ${countText(dependency.link_records, 'Supplier-material links')}.`,
                'Verify batch-level traceability and affected quantities using quality and operational records.',
                'high',
            )

            if (linkedMaterials.length > 0) {
                add(
                    'quality-alternative-sourcing',
                    'Assess qualified replacement material sources',
                    `Review qualified sources for the affected materials: ${materialNames(linkedMaterials) || 'Affected materials'}.`,
                    'The simulation identifies materials associated with the affected supplier.',
                    `${linkedMaterials.length} linked material details are available.`,
                    'Quality Assurance and Procurement must approve any replacement source and material specification.',
                    'high',
                )
            }

            break
        }

        default: {
            add(
                'network-impact-assessment',
                'Assess the affected supply network',
                'Review connected suppliers, facilities, materials, routes and inventory to establish the operational scope of the disruption.',
                'The disruption type is not covered by a specialized recovery assessment.',
                `${countText(counts.suppliers, 'Suppliers')} · ${countText(counts.facilities, 'Facilities')} · ${countText(counts.materials, 'Materials')} · ${countText(counts.routes, 'Routes')}.`,
                'Verify actual operational relationships and identify missing evidence before selecting recovery actions.',
                'high',
            )

            add(
                'continuity-assessment',
                'Prepare a business continuity response',
                'Identify immediate operational priorities, responsible teams, dependencies and feasible continuity measures.',
                'The available evidence requires a broader operational review.',
                `${text(disruption.name, 'Disruption name unavailable')} · Affected asset: ${assetName}.`,
                'Obtain operational, procurement and logistics confirmation before implementing a recovery response.',
                'medium',
            )
        }
    }

    // Add a general inventory review only when inventory evidence exists
    // and a disruption-specific recommendation has not already covered it.
    if (
        number(inventory.related_records) !== null &&
        number(inventory.related_records)! > 0 &&
        !recommendations.some(item =>
            item.id.includes('inventory') ||
            item.id.includes('stock') ||
            item.id.includes('shortage')
        )
    ) {
        add(
            'inventory-verification',
            'Verify inventory exposure and usability',
            'Review recorded on-hand, reserved and available quantities at the relevant locations.',
            'The simulation contains related inventory records.',
            inventoryEvidence,
            'Verify physical stock, reservations, quality and actual operational requirements.',
            'medium',
        )
    }

    if (recommendations.length === 1) {
        add(
            'manual-recovery-review',
            'Conduct a cross-functional recovery review',
            'Bring together the responsible operational, procurement and logistics teams to identify additional recovery possibilities.',
            'The available evidence supports only a limited number of specific recommendations.',
            'Additional operational and commercial information is required.',
            'Record verified decisions and outstanding information before approving recovery actions.',
            'medium',
        )
    }

    return recommendations
}


export type RecoveryStrategy = {
    id: string
    title: string
    description: string
    priority: 'low' | 'medium' | 'high' | 'critical'
    feasibility: 'needs_validation' | 'insufficient_data'
    evidence: string
    requiredChecks: string[]
}

export function generateRecoveryStrategies(
    metrics: Data,
): RecoveryStrategy[] {
    const disruption = object(metrics.disruption)
    const dependency = object(metrics.supplier_material_dependency)
    const inventory = object(metrics.inventory_snapshot)
    const comparison = object(metrics.inventory_comparison)
    const network = object(metrics.network_impact)
    const exposure = object(metrics.facility_exposure)

    const type = text(disruption.disruption_type, 'other').toLowerCase()
    const severity = text(disruption.severity, 'unknown').toLowerCase()

    const priority: RecoveryStrategy['priority'] =
        severity === 'critical' ? 'critical' :
        severity === 'high' ? 'high' : 'medium'

    const strategies: RecoveryStrategy[] = []

    const add = (
        id: string,
        title: string,
        description: string,
        evidence: string,
        requiredChecks: string[],
        hasSupportingEvidence: boolean,
    ) => {
        strategies.push({
            id,
            title,
            description,
            priority,
            feasibility: hasSupportingEvidence
                ? 'needs_validation'
                : 'insufficient_data',
            evidence,
            requiredChecks,
        })
    }

    const linkedMaterials = number(dependency.linked_materials) ?? 0
    const inventoryRecords = number(inventory.related_records) ?? 0
    const outsideStock = array(comparison.materials).some(
        item => (number(item.outside_exposure_available) ?? 0) > 0,
    )
    const affectedRoutes = array(network.affected_routes)
    const exposedFacilities = array(exposure.facility_details)

    switch (type) {
        case 'supplier_failure':
            add(
                'restore-supplier',
                'Restore supply through the affected supplier',
                'Coordinate with the disrupted supplier to recover fulfilment and resume the existing supply relationship.',
                `${countText(dependency.linked_materials, 'Linked materials')}; ${countText(dependency.link_records, 'Supplier-material links')}.`,
                [
                    'Confirm supplier recovery date and available quantities.',
                    'Verify affected purchase orders and delivery commitments.',
                    'Validate revised lead times and quality requirements.',
                ],
                linkedMaterials > 0,
            )

            add(
                'alternative-sourcing',
                'Shift supply to qualified alternative suppliers',
                'Evaluate qualified alternative sources for affected materials and arrange replacement supply where commercially and operationally feasible.',
                `${countText(dependency.linked_materials, 'Linked materials')}. Alternative supplier capacity is not recorded.`,
                [
                    'Identify qualified alternative suppliers.',
                    'Confirm available quantities, pricing and delivery dates.',
                    'Obtain procurement and quality approval.',
                ],
                linkedMaterials > 0,
            )

            add(
                'inventory-continuity',
                'Use verified inventory to maintain operations',
                'Assess whether existing stock outside the exposed supply or facility network can temporarily support affected operations.',
                `${countText(inventory.related_records, 'Related inventory records')}; outside-exposure stock ${outsideStock ? 'has positive recorded quantities' : 'is not established'}.`,
                [
                    'Verify physical stock and material usability.',
                    'Check reservations, ownership and actual demand.',
                    'Confirm transfer authorization and transport capacity.',
                ],
                outsideStock || inventoryRecords > 0,
            )
            break

        case 'facility_shutdown':
            add(
                'facility-restoration',
                'Restore operations at the affected facility',
                'Assess whether the affected facility can safely resume operations after the underlying disruption is resolved.',
                `${countText(exposure.inventory_records, 'Facility inventory records')}; ${countText(exposure.exposed_facilities, 'Exposed facilities')}.`,
                [
                    'Obtain facility safety and restart authorization.',
                    'Confirm equipment, workforce and utility readiness.',
                    'Validate production capacity and restart schedule.',
                ],
                number(exposure.inventory_records) !== null ||
                    number(exposure.exposed_facilities) !== null,
            )

            add(
                'facility-transfer',
                'Shift operations or inventory to another facility',
                'Evaluate whether another facility can temporarily support affected operations or receive protected inventory.',
                `${exposedFacilities.length} facility exposure records; receiving capacity is not established.`,
                [
                    'Identify an operational alternative facility.',
                    'Confirm spare production or storage capacity.',
                    'Validate material transfer, logistics and authorization.',
                ],
                exposedFacilities.length > 0 ||
                    number(network.affected_facility_count) !== null,
            )
            break

        case 'transport_delay':
            add(
                'transport-recovery',
                'Recover the existing transport movement',
                'Coordinate with the carrier to recover delayed shipments using the existing transport arrangement.',
                `${countText(network.affected_route_count, 'Affected routes')}.`,
                [
                    'Confirm actual affected shipments and locations.',
                    'Obtain a revised carrier delivery commitment.',
                    'Verify shipment priority and delivery requirements.',
                ],
                affectedRoutes.length > 0,
            )

            add(
                'alternative-transport',
                'Use an alternative route or transport arrangement',
                'Evaluate alternative routes or carriers to restore material movement where the existing transport arrangement cannot meet requirements.',
                `${affectedRoutes.length} connected route records; alternative route capacity is not confirmed.`,
                [
                    'Confirm alternative route and carrier availability.',
                    'Check capacity, restrictions, cost and transit time.',
                    'Confirm revised delivery commitments.',
                ],
                affectedRoutes.length > 0,
            )
            break

        case 'material_shortage':
            add(
                'replenishment',
                'Replenish the affected material',
                'Prioritize confirmed replenishment through existing or alternative qualified suppliers.',
                `${countText(dependency.linked_materials, 'Linked materials')}; ${countText(inventory.related_records, 'Related inventory records')}.`,
                [
                    'Verify actual shortage against physical stock and demand.',
                    'Confirm supplier quantities and delivery commitments.',
                    'Validate material quality and purchasing approval.',
                ],
                linkedMaterials > 0,
            )

            add(
                'allocation',
                'Reallocate verified available stock',
                'Evaluate redistribution of usable inventory to the operations with the highest validated requirements.',
                `${countText(inventory.related_records, 'Related inventory records')}; ${quantityText(inventory.related_available, 'Recorded available quantity')}.`,
                [
                    'Verify physical stock and reservations.',
                    'Prioritize actual production and customer requirements.',
                    'Confirm transfer feasibility and receiving capacity.',
                ],
                inventoryRecords > 0,
            )
            break

        case 'natural_disaster':
            add(
                'emergency-continuity',
                'Activate emergency business continuity',
                'Coordinate personnel safety, site status and continuity measures with responsible teams and local authorities.',
                `${countText(network.affected_facility_count, 'Affected facilities')}; ${countText(network.affected_route_count, 'Affected routes')}.`,
                [
                    'Follow emergency-service and authority instructions.',
                    'Confirm personnel safety and site accessibility.',
                    'Obtain verified facility and logistics status.',
                ],
                true,
            )
            break

        case 'quality_issue':
            add(
                'quality-containment',
                'Contain affected materials and restore quality compliance',
                'Identify and isolate affected batches before determining whether replacement, rework or release is appropriate.',
                `${countText(dependency.linked_materials, 'Linked materials')}; batch-level traceability is not established by the simulation.`,
                [
                    'Identify affected batches and quantities.',
                    'Obtain Quality Assurance disposition.',
                    'Verify replacement material compliance.',
                ],
                linkedMaterials > 0 || inventoryRecords > 0,
            )
            break

        default:
            add(
                'coordinated-continuity',
                'Coordinate a cross-functional recovery response',
                'Develop a coordinated response across affected suppliers, facilities, materials and logistics based on verified operational conditions.',
                `${countText(network.affected_facility_count, 'Affected facilities')}; ${countText(network.affected_route_count, 'Affected routes')}; ${countText(network.affected_material_count, 'Affected materials')}.`,
                [
                    'Confirm the actual operational impact.',
                    'Identify available resources and constraints.',
                    'Obtain operational, procurement and logistics approval.',
                ],
                true,
            )
    }

    return strategies
}

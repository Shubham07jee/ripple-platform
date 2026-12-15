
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
    const dependency = object(metrics.supplier_material_dependency)
    const network = object(metrics.network_impact)
    const comparison = object(metrics.inventory_comparison)
    const asset = object(metrics.affected_asset)
    const counts = object(metrics.network_counts)

    const type = text(disruption.disruption_type, 'other').toLowerCase()
    const severity = text(disruption.severity, 'unknown').toLowerCase()
    const assetName = text(asset.name, 'the affected asset')

    const linkedMaterials = array(dependency.linked_material_details)
    const affectedRoutes = array(network.affected_routes)
    const affectedFacilities = array(network.affected_facilities)
    const affectedMaterials = array(network.affected_materials)
    const comparisonMaterials = array(comparison.materials)

    const affectedAssetType = text(
        asset.type,
        text(disruption.affected_entity_type),
    ).toLowerCase()

    const isFacilityDisruption =
        type === 'facility_shutdown' ||
        affectedAssetType.includes('facility')

    const outsideStockField = isFacilityDisruption
        ? 'workspace_outside_facility_available'
        : 'outside_exposure_available'

    const outsideStockLabel = isFacilityDisruption
        ? 'recorded stock outside affected facilities'
        : 'recorded stock outside the exposure match'

    const outsideStockAvailable = (item: Data) =>
        number(item[outsideStockField]) ?? 0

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
            } else if (
                number(dependency.linked_materials) === null ||
                number(dependency.linked_materials) === 0
            ) {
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
                    'Review the material-level stock comparison and identify whether inventory outside the exposed network could support affected operations.',
                    'The simulation identifies recorded inventory outside the exposure match for one or more materials.',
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
                `Related inventory context: ${inventoryEvidence}.`,
                'Obtain authorization from the responsible facility and safety teams before resuming operations or moving inventory.',
                severityPriority,
            )

            if ((number(inventory.related_records) ?? 0) > 0) {
                add(
                    'facility-inventory-protection',
                    'Protect and assess inventory at the affected facility',
                    `Review inventory recorded against ${assetName}. Identify materials requiring protection, inspection or controlled relocation.`,
                    'The inventory snapshot contains records related to the affected facility.',
                    inventoryEvidence,
                    'Verify physical stock, storage conditions, reservations, ownership and receiving-site capacity before relocation. Recorded available quantity is not confirmed transferable stock.',
                    'high',
                )
            }

            if (comparisonMaterials.length > 0) {
                add(
                    'alternative-facility-stock',
                    'Evaluate inventory outside affected facilities',
                    'Review the workspace inventory comparison to identify materials with recorded stock outside the affected facility.',
                    'The simulation contains a material-level comparison of affected-facility and workspace inventory.',
                    `${comparisonMaterials.length} material comparison records. ${comparisonMaterials.filter(item => outsideStockAvailable(item) > 0).length} have positive ${outsideStockLabel}.`,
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

            if (linkedMaterials.length > 0) {
                add(
                    'supplier-replenishment-assessment',
                    'Assess supplier replenishment options',
                    `Contact the recorded suppliers and review replenishment options for: ${materialNames(linkedMaterials) || 'Affected materials'}.`,
                    'The simulation contains recorded supplier-material dependency information.',
                    `${linkedMaterials.length} linked material details are available.`,
                    'Confirm supplier capacity, quality, quantity, price and delivery dates. Do not assume replenishment is available.',
                    'high',
                )
            } else if (affectedMaterials.length > 0) {
                add(
                    'material-source-assessment',
                    'Identify and assess material sourcing options',
                    `Identify approved sources and replenishment options for: ${materialNames(affectedMaterials) || 'Affected materials'}.`,
                    'The simulation identifies affected materials, but does not establish recorded supplier relationships.',
                    `${affectedMaterials.length} affected material details are available. Supplier availability is not established.`,
                    'Verify approved suppliers, capacity, quality, quantity, price and delivery dates before relying on replenishment.',
                    'high',
                )
            }

            if (
                number(inventory.related_available) !== null &&
                number(inventory.related_available)! > 0
            ) {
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
                `${facilityNames(affectedFacilities) || countText(network.affected_facility_count, 'Network-affected facilities')} · ${countText(network.affected_route_count, 'Affected routes')}.`,
                'Follow local authority and emergency-service instructions. This simulation is not a safety assessment.',
                'critical',
            )

            add(
                'network-continuity-assessment',
                'Assess facility and route continuity',
                'Contact affected facility and logistics teams to establish which locations and transport connections remain operational.',
                'The simulation contains network relationship information.',
                `${facilityNames(affectedFacilities) || countText(network.affected_facility_count, 'Network-affected facilities')} · ${routeNames(affectedRoutes) || countText(network.affected_route_count, 'Affected routes')}.`,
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
    evidenceScore: number
    rank: number
    missingEvidence: string[]
    requiredChecks: string[]
    rankingReason: string
}

type StrategyEvidenceSignal = {
    label: string
    supported: boolean
}

export function generateRecoveryStrategies(
    metrics: Data,
): RecoveryStrategy[] {
    const disruption = object(metrics.disruption)
    const affectedAsset = object(metrics.affected_asset)
    const dependency = object(metrics.supplier_material_dependency)
    const inventory = object(metrics.inventory_snapshot)
    const comparison = object(metrics.inventory_comparison)
    const network = object(metrics.network_impact)
    const networkCounts = object(metrics.network_counts)
    const facilityRisk = object(metrics.facility_risk_assessment)

    const type = text(disruption.disruption_type, 'other').toLowerCase()
    const severity = text(disruption.severity, 'unknown').toLowerCase()

    const priority: RecoveryStrategy['priority'] =
        severity === 'critical' ? 'critical' :
            severity === 'high' ? 'high' :
                severity === 'low' ? 'low' : 'medium'

    const linkedMaterials = number(dependency.linked_materials) ?? 0
    const supplierLinks = number(dependency.link_records) ?? 0
    const supplierInventoryRecords =
        number(dependency.related_inventory_records) ?? 0

    const inventoryRecords = number(inventory.related_records) ?? 0
    const relatedAvailable = number(inventory.related_available)

    const comparisonMaterials = array(comparison.materials)

    const affectedRoutes = array(network.affected_routes)
    const affectedFacilities = array(network.affected_facilities)
    const affectedMaterials = array(network.affected_materials)

    const affectedAssetType = text(
        affectedAsset.type,
        text(disruption.affected_entity_type),
    ).toLowerCase()

    const isFacilityDisruption =
        type === 'facility_shutdown' ||
        affectedAssetType.includes('facility')

    const outsideStockField = isFacilityDisruption
        ? 'workspace_outside_facility_available'
        : 'outside_exposure_available'

    const outsideStockMaterials = comparisonMaterials.filter(
        item => (number(item[outsideStockField]) ?? 0) > 0,
    )

    const outsideStock = outsideStockMaterials.length > 0
    const comparisonCalculated = comparison.status === 'calculated'

    const affectedRouteCount =
        number(network.affected_route_count) ?? affectedRoutes.length

    const affectedFacilityCount =
        number(network.affected_facility_count) ?? affectedFacilities.length

    const affectedMaterialCount =
        number(network.affected_material_count) ?? affectedMaterials.length

    const totalSuppliers = number(networkCounts.suppliers) ?? 0
    const totalFacilities = number(networkCounts.facilities) ?? 0
    const totalRoutes = number(networkCounts.routes) ?? 0

    const isDirectFacilityDisruption =
        type === 'facility_shutdown' &&
        affectedAssetType.includes('facility')

    const facilityRiskApplicable = facilityRisk.applicable === true
    const facilityRiskCount = number(facilityRisk.facility_count) ?? 0

    const strategies: RecoveryStrategy[] = []

    const add = (
        id: string,
        title: string,
        description: string,
        evidence: string,
        signals: StrategyEvidenceSignal[],
        missingEvidence: string[],
        requiredChecks: string[],
    ) => {
        const supportedSignals = signals.filter(
            signal => signal.supported,
        )

        const unsupportedSignals = signals
            .filter(signal => !signal.supported)
            .map(signal => signal.label)

        const evidenceScore = signals.length > 0
            ? Math.round(
                (supportedSignals.length / signals.length) * 100,
            )
            : 0

        const allMissingEvidence = [
            ...new Set([
                ...unsupportedSignals,
                ...missingEvidence,
            ]),
        ]

        strategies.push({
            id,
            title,
            description,
            priority,
            feasibility: supportedSignals.length > 0
                ? 'needs_validation'
                : 'insufficient_data',
            evidence,
            evidenceScore,
            rank: 0,
            missingEvidence: allMissingEvidence,
            requiredChecks,
            rankingReason: signals.length === 0
                ? 'No measurable supporting evidence was available.'
                : `${supportedSignals.length} of ${signals.length} evidence signals are supported by recorded simulation data.`,
        })
    }

    switch (type) {
        case 'supplier_failure':
            add(
                'restore-supplier',
                'Restore supply through the affected supplier',
                'Coordinate with the disrupted supplier to recover fulfilment and resume the existing supply relationship.',
                `${countText(dependency.linked_materials, 'Linked materials')}; ${countText(dependency.link_records, 'Supplier-material links')}; ${countText(dependency.related_inventory_records, 'Related supplier inventory records')}.`,
                [
                    {
                        label: 'Affected supplier-material dependencies are recorded.',
                        supported: dependency.applicable === true && linkedMaterials > 0,
                    },
                    {
                        label: 'Supplier-material relationship records are available.',
                        supported: supplierLinks > 0,
                    },
                    {
                        label: 'Inventory linked to the affected supplier is recorded.',
                        supported: supplierInventoryRecords > 0,
                    },
                ],
                [
                    'Supplier recovery status and restart date are not confirmed.',
                    'Available supplier quantities and fulfilment capacity are unknown.',
                    'Purchase order commitments and revised delivery dates are not verified.',
                ],
                [
                    'Confirm supplier recovery date and available quantities.',
                    'Verify affected purchase orders and delivery commitments.',
                    'Validate revised lead times and quality requirements.',
                ],
            )

            add(
                'alternative-sourcing',
                'Shift supply to qualified alternative suppliers',
                'Evaluate alternative sources for affected materials and arrange replacement supply where commercially and operationally feasible.',
                `${countText(dependency.linked_materials, 'Linked materials')}; ${countText(networkCounts.suppliers, 'Workspace suppliers')}. Other supplier records do not establish qualification or available capacity.`,
                [
                    {
                        label: 'Affected material requirements are identified through supplier dependencies.',
                        supported: dependency.applicable === true && linkedMaterials > 0,
                    },
                    {
                        label: 'Other supplier records exist in the workspace.',
                        supported: totalSuppliers > 1,
                    },
                ],
                [
                    'Qualified alternative suppliers have not been established.',
                    'Alternative supplier-material compatibility is not confirmed.',
                    'Available quantities, pricing, capacity and delivery dates are unknown.',
                ],
                [
                    'Identify qualified alternative suppliers for affected materials.',
                    'Confirm supplier-material compatibility and available quantities.',
                    'Verify pricing, delivery dates and quality requirements.',
                    'Obtain procurement and quality approval.',
                ],
            )

            add(
                'inventory-continuity',
                'Use verified inventory to maintain operations',
                'Assess whether existing stock outside the exposed supply network can temporarily support affected operations.',
                `${countText(inventory.related_records, 'Related inventory records')}; ${outsideStockMaterials.length} materials have positive calculated outside-exposure quantities. These quantities are not confirmed transferable stock.`,
                [
                    {
                        label: 'Related inventory records exist.',
                        supported: inventoryRecords > 0,
                    },
                    {
                        label: 'Inventory comparison has been calculated.',
                        supported: comparisonCalculated,
                    },
                    {
                        label: 'Positive outside-exposure quantities are recorded.',
                        supported: outsideStock,
                    },
                ],
                [
                    'Physical stock, ownership and material usability are not verified.',
                    'Actual demand and stock reservations may change available quantities.',
                    'Transfer authorization and transport capacity are unknown.',
                ],
                [
                    'Verify physical stock and material usability.',
                    'Check reservations, ownership and actual demand.',
                    'Confirm transfer authorization and transport capacity.',
                ],
            )
            break

        case 'facility_shutdown':
            add(
                'facility-restoration',
                'Restore operations at the affected facility',
                'Assess whether the affected facility can safely resume operations after the underlying disruption is resolved.',
                `Direct facility disruption: ${isDirectFacilityDisruption ? 'identified' : 'not established'}; ${countText(facilityRisk.facility_count, 'Facilities in facility risk assessment')}; ${countText(inventory.related_records, 'Related inventory records')}.`,
                [
                    {
                        label: 'The disrupted entity is identified as a facility.',
                        supported: isDirectFacilityDisruption,
                    },
                    {
                        label: 'Facility risk assessment contains recorded facility data.',
                        supported: facilityRiskApplicable && facilityRiskCount > 0,
                    },
                    {
                        label: 'Related inventory records are available.',
                        supported: inventoryRecords > 0,
                    },
                ],
                [
                    'Facility safety and physical condition are not verified.',
                    'Equipment, workforce and utility readiness are unknown.',
                    'Production capacity and restart schedule are not recorded.',
                ],
                [
                    'Obtain facility safety and restart authorization.',
                    'Confirm equipment, workforce and utility readiness.',
                    'Validate production capacity and restart schedule.',
                ],
            )

            add(
                'facility-transfer',
                'Shift operations or inventory to another facility',
                'Evaluate whether another facility can temporarily support affected operations or receive protected inventory.',
                `${countText(networkCounts.facilities, 'Workspace facilities')}; ${countText(inventory.related_records, 'Related inventory records')}; workspace facility count does not establish spare capacity.`,
                [
                    {
                        label: 'The disrupted entity is identified as a facility.',
                        supported: isDirectFacilityDisruption,
                    },
                    {
                        label: 'Other facility records exist in the workspace.',
                        supported: isDirectFacilityDisruption && totalFacilities > 1,
                    },
                    {
                        label: 'Related inventory records are available for assessment.',
                        supported: inventoryRecords > 0,
                    },
                ],
                [
                    'An operational alternative receiving facility is not confirmed.',
                    'Spare production or storage capacity is unknown.',
                    'Transfer feasibility, logistics and authorization are not verified.',
                ],
                [
                    'Identify an operational alternative facility.',
                    'Confirm spare production or storage capacity.',
                    'Validate material transfer, logistics and authorization.',
                ],
            )
            break

        case 'transport_delay':
            add(
                'transport-recovery',
                'Recover the existing transport movement',
                'Coordinate with the carrier to recover delayed shipments using the existing transport arrangement.',
                `${countText(network.affected_route_count, 'Affected routes')}; ${affectedRoutes.length} affected route records are available.`,
                [
                    {
                        label: 'Affected route records are available.',
                        supported: affectedRoutes.length > 0,
                    },
                    {
                        label: 'The simulation identifies at least one affected route.',
                        supported: affectedRouteCount > 0,
                    },
                ],
                [
                    'Actual shipment-to-route relationships are not established.',
                    'Carrier location and revised delivery commitment are unknown.',
                    'Shipment quantities and delivery priorities are not verified.',
                ],
                [
                    'Confirm actual affected shipments and locations.',
                    'Obtain a revised carrier delivery commitment.',
                    'Verify shipment priority and delivery requirements.',
                ],
            )

            add(
                'alternative-transport',
                'Use an alternative route or transport arrangement',
                'Evaluate alternative routes or carriers to restore material movement where the existing transport arrangement cannot meet requirements.',
                `${affectedRoutes.length} affected route records; ${countText(networkCounts.routes, 'Workspace routes')}. Other route records do not prove alternative route availability.`,
                [
                    {
                        label: 'Affected transport routes are identified.',
                        supported: affectedRoutes.length > 0,
                    },
                    {
                        label: 'Other route records exist beyond the affected route records.',
                        supported: totalRoutes > affectedRoutes.length,
                    },
                ],
                [
                    'Alternative route connectivity and suitability are not verified.',
                    'Carrier availability and transport capacity are unknown.',
                    'Cost, restrictions and revised transit time are not confirmed.',
                ],
                [
                    'Identify and verify an alternative route or carrier.',
                    'Check capacity, restrictions, cost and transit time.',
                    'Confirm revised delivery commitments.',
                ],
            )
            break

        case 'material_shortage':
            add(
                'replenishment',
                'Replenish the affected material',
                'Prioritize confirmed replenishment through existing or alternative qualified suppliers.',
                `${countText(dependency.linked_materials, 'Linked materials')}; ${countText(inventory.related_records, 'Related inventory records')}.`,
                [
                    {
                        label: 'Supplier-material dependencies are recorded.',
                        supported: dependency.applicable === true && linkedMaterials > 0,
                    },
                    {
                        label: 'Related inventory records are available.',
                        supported: inventoryRecords > 0,
                    },
                    {
                        label: 'Affected material records are identified.',
                        supported: affectedMaterialCount > 0,
                    },
                ],
                [
                    'Actual shortage against demand is not calculated.',
                    'Supplier availability and replenishment quantities are unknown.',
                    'Delivery commitments and material quality are not confirmed.',
                ],
                [
                    'Verify actual shortage against physical stock and demand.',
                    'Confirm supplier quantities and delivery commitments.',
                    'Validate material quality and purchasing approval.',
                ],
            )

            add(
                'allocation',
                'Reallocate verified available stock',
                'Evaluate redistribution of usable inventory to operations with the highest validated requirements.',
                `${countText(inventory.related_records, 'Related inventory records')}; ${quantityText(relatedAvailable, 'Recorded related available quantity')}; ${outsideStockMaterials.length} materials have positive calculated outside-exposure quantities.`,
                [
                    {
                        label: 'Related inventory records exist.',
                        supported: inventoryRecords > 0,
                    },
                    {
                        label: 'A related available inventory quantity is recorded.',
                        supported: relatedAvailable !== null,
                    },
                    {
                        label: 'Positive outside-exposure quantities are recorded.',
                        supported: outsideStock,
                    },
                ],
                [
                    'Physical stock and reservations are not independently verified.',
                    'Material usability and actual operational demand are unknown.',
                    'Transfer feasibility and receiving capacity are not established.',
                ],
                [
                    'Verify physical stock and reservations.',
                    'Prioritize actual production and customer requirements.',
                    'Confirm transfer feasibility and receiving capacity.',
                ],
            )
            break

        case 'natural_disaster':
            add(
                'emergency-continuity',
                'Activate emergency business continuity',
                'Coordinate personnel safety, site status and continuity measures with responsible teams and local authorities.',
                `${countText(network.affected_facility_count, 'Affected facilities')}; ${countText(network.affected_route_count, 'Affected routes')}; ${countText(network.affected_material_count, 'Affected materials')}.`,
                [
                    {
                        label: 'Affected facilities are identified.',
                        supported: affectedFacilityCount > 0,
                    },
                    {
                        label: 'Affected routes are identified.',
                        supported: affectedRouteCount > 0,
                    },
                    {
                        label: 'Affected materials are identified.',
                        supported: affectedMaterialCount > 0,
                    },
                ],
                [
                    'Personnel safety and emergency status are not verified.',
                    'Site accessibility and infrastructure condition are unknown.',
                    'Authority instructions and verified logistics status are required.',
                ],
                [
                    'Follow emergency-service and authority instructions.',
                    'Confirm personnel safety and site accessibility.',
                    'Obtain verified facility and logistics status.',
                ],
            )
            break

        case 'quality_issue':
            add(
                'quality-containment',
                'Contain affected materials and restore quality compliance',
                'Identify and isolate affected batches before determining whether replacement, rework or release is appropriate.',
                `${countText(dependency.linked_materials, 'Linked materials')}; ${countText(inventory.related_records, 'Related inventory records')}; batch-level traceability is not established by the simulation.`,
                [
                    {
                        label: 'Affected supplier-material dependencies are recorded.',
                        supported: dependency.applicable === true && linkedMaterials > 0,
                    },
                    {
                        label: 'Related inventory records are available.',
                        supported: inventoryRecords > 0,
                    },
                    {
                        label: 'Affected material records are identified.',
                        supported: affectedMaterialCount > 0,
                    },
                ],
                [
                    'Affected batches and exact quantities are not identified.',
                    'Quality inspection results and disposition are not recorded.',
                    'Replacement material compliance is not confirmed.',
                ],
                [
                    'Identify affected batches and quantities.',
                    'Obtain Quality Assurance disposition.',
                    'Verify replacement material compliance.',
                ],
            )
            break

        default:
            add(
                'coordinated-continuity',
                'Coordinate a cross-functional recovery response',
                'Develop a coordinated response across affected suppliers, facilities, materials and logistics based on verified operational conditions.',
                `${countText(network.affected_facility_count, 'Affected facilities')}; ${countText(network.affected_route_count, 'Affected routes')}; ${countText(network.affected_material_count, 'Affected materials')}.`,
                [
                    {
                        label: 'Affected facilities are identified.',
                        supported: affectedFacilityCount > 0,
                    },
                    {
                        label: 'Affected routes are identified.',
                        supported: affectedRouteCount > 0,
                    },
                    {
                        label: 'Affected materials are identified.',
                        supported: affectedMaterialCount > 0,
                    },
                ],
                [
                    'The complete operational impact requires verification.',
                    'Available resources and operational constraints are unknown.',
                    'Cross-functional recovery approvals are outstanding.',
                ],
                [
                    'Confirm the actual operational impact.',
                    'Identify available resources and constraints.',
                    'Obtain operational, procurement and logistics approval.',
                ],
            )
    }

    // Rank by recorded evidence coverage only.
    // This is not a prediction of recovery success or feasibility.
    strategies.sort(
        (a, b) => b.evidenceScore - a.evidenceScore,
    )

    return strategies.map((strategy, index) => ({
        ...strategy,
        rank: index + 1,
    }))
}

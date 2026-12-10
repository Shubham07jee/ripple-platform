# Simulation and Recovery Engine

## Disruptions
Supplier unavailable/reduced supply; material shortage; facility capacity reduction/shutdown; route unavailable/delayed.

## Model
Typed nodes: suppliers, facilities, materials, products, routes and orders. Typed directed relationships. Validate missing endpoints, invalid units, duplicate relationships and prohibited cycles.

## Impact
Start at disruption and traverse downstream dependencies. Respect quantities, capacities, inventory, lead times and time windows where data exists. Identify affected production, inventory and orders. Record each propagation path. Avoid double-counting across multiple paths. Treat missing values as unknown, not zero. Store engine version, input snapshot and assumptions.

## Recovery strategies
Switch/split supply; transfer inventory; reroute; reschedule/prioritize production/orders; wait for original supply as baseline.

## Feasibility
Check supplier availability/limits, material compatibility, unreserved stock, facility capacity, route capacity/lead time, units, deadlines and budgets where known. If a required constraint is unknown, label the plan conditional/needs data, not feasible.

## Comparison
Orders affected/recovered; estimated delay; delivery shift; procurement/transport cost; fulfilled quantity/shortfall; capacity utilization; residual risk. Every metric includes unit/currency, source and assumptions.

Generate two distinct alternatives when data permits. Explain ranking and trade-offs. Plans are drafts until human approval. No automated purchasing or shipment changes in initial release.

Test deterministic fixtures: disconnected nodes, multiple paths, cycles, unavailable alternatives, insufficient stock, capacity limits, missing values, unit mismatch and route outage.

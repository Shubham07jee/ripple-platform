# Supply Network — Phase 2

This phase adds a workspace-scoped CRUD interface for the existing `suppliers`, `facilities`, `materials`, `inventory`, and `routes` tables. It does not add or modify database migrations.

## Included

- Search and list views for the five existing data sets.
- Create and edit forms for suppliers, facilities, materials, routes, and inventory.
- Soft-archive through the existing `record_status` enum for suppliers, facilities, materials, and routes.
- Inventory availability calculated as `on_hand - reserved`.
- Inventory upsert on `(organization_id, facility_id, material_id)` to respect the existing unique constraint.
- Route origin/destination facility selectors and same-facility validation.
- Client-side role-aware editing controls. Supabase RLS remains the security boundary.
- Workspace ID is applied to reads and update filters; inserts include the active workspace ID.

## Existing schema assumptions verified from the repository migration and supplied schema export

- `record_status`: `active`, `inactive`, `archived`.
- Supplier, facility, material, route and inventory rows all contain `organization_id`.
- Inventory has a unique constraint on `(organization_id, facility_id, material_id)` and requires `reserved <= on_hand`.
- Routes reference facilities through organization-scoped composite foreign keys.
- Owner, admin and analyst can insert/update these records; viewers are read-only. Owner/admin have delete permissions, but this UI archives instead of deleting.

## Important limitations

- The current schema has no supplier-to-material relationship table, supplier reliability score, or minimum-stock/reorder threshold. This phase does not invent those fields.
- Inventory records have no `status` or `created_at`; the UI orders them by `as_of`.
- Existing dashboard metrics and disruption content outside the Supply Network page remain sample/illustrative and must not be treated as live operational metrics.
- A production build and live Supabase CRUD test must be run in the user's Windows environment after applying this update.

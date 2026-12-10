# Dynamic Import, Mapping and Export

## Initial formats
CSV required; XLSX targeted for complete release. Reject unsupported, encrypted or malformed files. Enforce file-size and row-count limits.

## Wizard
Choose entity → upload → detect encoding/delimiter/headers/types → preview → map source columns to target fields → transform/normalize → validate required fields/types/references/duplicates/tenant ownership → review row-level errors → confirm → import in transaction or controlled batches → show created/updated/skipped/failed counts → download error CSV.

## Dynamic mapping
Users map headers regardless of source names or column positions (e.g. Vendor, Supplier Name, Supplier_Name). Show required/optional target fields, descriptions and expected types. Allow optional unmapped fields. Prevent accidental duplicate target mappings. Preview transformed values. Do not silently discard unmapped columns. Save reusable mappings with schema version. Offer templates.

## Duplicate handling
Offer skip, update matching records or create new records. Define matching keys per entity and scope to organization. Show policy before import. Require explicit confirmation for overwrite.

## Export
Export filtered view or selected records; respect tenant and role permissions; include units/currency; sanitize formula-leading spreadsheet values; use server-side export for large data; audit sensitive bulk exports. Download actions must create real files.

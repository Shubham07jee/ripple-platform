# Data Model

Identity/tenancy: profiles (auth user id, display name, job title, avatar, timezone); organizations; memberships (role/status); invitations.

Supply chain: suppliers; facilities; materials; products; routes; inventory; bills_of_materials; supplier_materials; production_capacity; customer_orders; order_lines.

Simulation: disruptions; scenarios; simulation_runs (engine version, input snapshot, status); impact_records (affected entity, type, severity, quantities/delay/cost, explanation); recovery_plans; recovery_plan_actions; approvals.

Operations: import_jobs; import_job_rows; saved_mappings; audit_logs; notifications.

Use UUIDs, timestamps, foreign keys, useful indexes, organization-scoped uniqueness and constraints. Store money as decimal plus currency code, not floating point. Store quantities with units. Distinguish unknown from zero. Use archive/status where deletion would damage history. Use transactions for imports and approval transitions. Every tenant-owned row includes organization_id and RLS.

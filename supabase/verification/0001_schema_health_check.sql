-- RIPPLE initial schema health check
-- READ ONLY: safe to run in the Supabase SQL Editor.
-- This does not create, alter, or delete any database objects.

-- 1) Confirm every table from 0001_initial_schema.sql exists and has RLS enabled.
WITH expected(table_name) AS (
  VALUES
    ('profiles'),
    ('organizations'),
    ('memberships'),
    ('suppliers'),
    ('facilities'),
    ('materials'),
    ('routes'),
    ('inventory'),
    ('disruptions'),
    ('scenarios'),
    ('simulation_runs'),
    ('recovery_plans'),
    ('audit_logs')
)
SELECT
  e.table_name,
  (c.oid IS NOT NULL) AS table_exists,
  COALESCE(c.relrowsecurity, false) AS rls_enabled,
  COUNT(p.policyname)::integer AS policy_count
FROM expected e
LEFT JOIN pg_namespace n
  ON n.nspname = 'public'
LEFT JOIN pg_class c
  ON c.relnamespace = n.oid
 AND c.relname = e.table_name
 AND c.relkind IN ('r', 'p')
LEFT JOIN pg_policies p
  ON p.schemaname = 'public'
 AND p.tablename = e.table_name
GROUP BY e.table_name, c.oid, c.relrowsecurity
ORDER BY e.table_name;

-- 2) Confirm required security/bootstrap/trigger functions exist.
WITH expected(function_name) AS (
  VALUES
    ('set_updated_at'),
    ('handle_new_user'),
    ('is_org_member'),
    ('has_org_role'),
    ('create_organization'),
    ('write_audit_log'),
    ('transition_recovery_plan'),
    ('prevent_immutable_field_changes'),
    ('validate_disruption_entity')
)
SELECT
  e.function_name,
  COUNT(p.oid)::integer AS matching_function_count
FROM expected e
LEFT JOIN pg_namespace n
  ON n.nspname = 'public'
LEFT JOIN pg_proc p
  ON p.pronamespace = n.oid
 AND p.proname = e.function_name
GROUP BY e.function_name
ORDER BY e.function_name;

-- 3) Overall policy count for public tables.
SELECT COUNT(*)::integer AS public_table_policy_count
FROM pg_policies
WHERE schemaname = 'public';

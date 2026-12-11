
-- =========================================================
-- RIPPLE: Initial Secure Database Foundation
-- Apply only to a NEW Supabase project where the original
-- draft migration has NOT already been executed.
-- =========================================================

begin;

create extension if not exists pgcrypto;

-- =========================================================
-- ENUMS
-- =========================================================

create type public.organization_role as enum (
  'owner', 'admin', 'analyst', 'viewer'
);

create type public.record_status as enum (
  'active', 'inactive', 'archived'
);

-- =========================================================
-- PROFILES
-- =========================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  job_title text,
  avatar_path text,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep updated_at under database control.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- =========================================================
-- ORGANIZATIONS AND MEMBERSHIPS
-- =========================================================

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  industry text,
  country_code char(2) not null default 'IN',
  default_currency char(3) not null default 'INR',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (id)
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.organization_role not null default 'viewer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (organization_id, id)
);

create index memberships_user_idx
on public.memberships(user_id, is_active);

-- SECURITY DEFINER helpers avoid recursive membership RLS checks.

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = target_org
      and m.user_id = (select auth.uid())
      and m.is_active
  );
$$;

create or replace function public.has_org_role(
  target_org uuid,
  allowed_roles public.organization_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = target_org
      and m.user_id = (select auth.uid())
      and m.is_active
      and m.role = any(allowed_roles)
  );
$$;

-- Secure organization bootstrap.
-- The caller creates an organization for themselves
-- and becomes its first owner.

create or replace function public.create_organization(
  organization_name text,
  organization_industry text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  new_org_id uuid;
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if organization_name is null
     or length(trim(organization_name)) not between 2 and 120 then
    raise exception 'Organization name must be between 2 and 120 characters';
  end if;

  insert into public.organizations (name, industry, created_by)
  values (trim(organization_name), organization_industry, current_user_id)
  returning id into new_org_id;

  insert into public.memberships (organization_id, user_id, role)
  values (new_org_id, current_user_id, 'owner');

  return new_org_id;
end;
$$;

-- =========================================================
-- SUPPLY CHAIN MASTER DATA
-- =========================================================

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text,
  name text not null,
  status public.record_status not null default 'active',
  country text,
  region text,
  city text,
  lead_time_days numeric(12,2)
    check (lead_time_days is null or lead_time_days >= 0),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, code)
);

create table public.facilities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text,
  name text not null,
  facility_type text not null,
  status public.record_status not null default 'active',
  country text,
  region text,
  city text,
  latitude numeric(9,6)
    check (latitude is null or latitude between -90 and 90),
  longitude numeric(9,6)
    check (longitude is null or longitude between -180 and 180),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, code)
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sku text,
  name text not null,
  unit text not null,
  category text,
  status public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, sku)
);

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text,
  name text not null,
  origin_facility_id uuid,
  destination_facility_id uuid,
  transport_mode text,
  lead_time_hours numeric(12,2)
    check (lead_time_hours is null or lead_time_hours >= 0),
  cost_estimate numeric(14,2)
    check (cost_estimate is null or cost_estimate >= 0),
  currency char(3) not null default 'INR',
  status public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, origin_facility_id)
    references public.facilities(organization_id, id),
  foreign key (organization_id, destination_facility_id)
    references public.facilities(organization_id, id)
);

create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  facility_id uuid not null,
  material_id uuid not null,
  on_hand numeric(18,4) not null default 0 check (on_hand >= 0),
  reserved numeric(18,4) not null default 0,
  as_of timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, facility_id, material_id),
  foreign key (organization_id, facility_id)
    references public.facilities(organization_id, id),
  foreign key (organization_id, material_id)
    references public.materials(organization_id, id),
  check (reserved >= 0 and reserved <= on_hand)
);

-- =========================================================
-- DISRUPTIONS AND SIMULATION
-- =========================================================

create table public.disruptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  disruption_type text not null,
  affected_entity_type text not null,
  affected_entity_id uuid not null,
  severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high', 'critical')),
  description text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'resolved', 'cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  check (ends_at is null or ends_at >= starts_at)
);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  configuration jsonb not null default '{}'::jsonb,
  assumptions jsonb not null default '[]'::jsonb,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.simulation_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  scenario_id uuid,
  engine_version text not null,
  input_snapshot jsonb not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed', 'cancelled')),
  summary jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, scenario_id)
    references public.scenarios(organization_id, id)
);

create table public.recovery_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  simulation_run_id uuid not null,
  name text not null,
  strategy text not null,
  feasibility_status text not null default 'needs_data',
  estimated_metrics jsonb not null default '{}'::jsonb,
  assumptions jsonb not null default '[]'::jsonb,
  approval_status text not null default 'draft'
    check (approval_status in ('draft', 'pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (organization_id, simulation_run_id)
    references public.simulation_runs(organization_id, id),
  check (
    (
      approval_status in ('approved', 'rejected')
      and reviewed_by is not null
      and reviewed_at is not null
    )
    or
    (
      approval_status in ('draft', 'pending')
      and reviewed_by is null
      and reviewed_at is null
    )
  )
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- =========================================================
-- AUTOMATIC AUDIT LOGGING
-- =========================================================
-- Records who performed an operation and which fields changed.
-- It deliberately does not copy full row contents into the audit log.

create or replace function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  row_data jsonb;
  target_organization_id uuid;
  target_entity_id uuid;
  changed_fields jsonb := '[]'::jsonb;
begin
  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
  else
    row_data := to_jsonb(new);
  end if;

  if tg_table_name = 'organizations' then
    target_organization_id := (row_data ->> 'id')::uuid;
  else
    target_organization_id := (row_data ->> 'organization_id')::uuid;
  end if;

  target_entity_id := (row_data ->> 'id')::uuid;

  -- Cascading deletes during organization removal must not try to create
  -- audit rows whose organization parent is being deleted.
  if not exists (
    select 1
    from public.organizations o
    where o.id = target_organization_id
  ) then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(n.key order by n.key), '[]'::jsonb)
    into changed_fields
    from jsonb_each(to_jsonb(new)) as n(key, value)
    join jsonb_each(to_jsonb(old)) as o(key, value) using (key)
    where n.value is distinct from o.value;
  elsif tg_op = 'INSERT' then
    select coalesce(jsonb_agg(k order by k), '[]'::jsonb)
    into changed_fields
    from jsonb_object_keys(row_data) as keys(k);
  else
    select coalesce(jsonb_agg(k order by k), '[]'::jsonb)
    into changed_fields
    from jsonb_object_keys(row_data) as keys(k);
  end if;

  insert into public.audit_logs (
    organization_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    target_organization_id,
    auth.uid(),
    lower(tg_op) || '_' || tg_table_name,
    tg_table_name,
    target_entity_id,
    jsonb_build_object(
      'operation', tg_op,
      'changed_fields', changed_fields
    )
  );

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

-- Audit business-data changes. Organization deletion is intentionally
-- omitted because its audit rows are removed by the organization cascade.
create trigger audit_organizations_updates
after update on public.organizations
for each row execute function public.write_audit_log();

create trigger audit_memberships_changes
after insert or update or delete on public.memberships
for each row execute function public.write_audit_log();

create trigger audit_suppliers_changes
after insert or update or delete on public.suppliers
for each row execute function public.write_audit_log();

create trigger audit_facilities_changes
after insert or update or delete on public.facilities
for each row execute function public.write_audit_log();

create trigger audit_materials_changes
after insert or update or delete on public.materials
for each row execute function public.write_audit_log();

create trigger audit_routes_changes
after insert or update or delete on public.routes
for each row execute function public.write_audit_log();

create trigger audit_inventory_changes
after insert or update or delete on public.inventory
for each row execute function public.write_audit_log();

create trigger audit_disruptions_changes
after insert or update or delete on public.disruptions
for each row execute function public.write_audit_log();

create trigger audit_scenarios_changes
after insert or update or delete on public.scenarios
for each row execute function public.write_audit_log();

create trigger audit_simulation_runs_changes
after insert or update or delete on public.simulation_runs
for each row execute function public.write_audit_log();

create trigger audit_recovery_plans_changes
after insert or update or delete on public.recovery_plans
for each row execute function public.write_audit_log();

-- =========================================================
-- RECOVERY PLAN APPROVAL WORKFLOW
-- =========================================================
-- Allowed transitions:
-- draft -> pending: creator submits the plan.
-- pending -> approved: organization owner/admin approves.
-- pending -> rejected: organization owner/admin rejects.
--
-- Direct client updates to approval fields are not granted.

create or replace function public.transition_recovery_plan(
  target_plan_id uuid,
  new_status text,
  decision_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  plan_record record;
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if new_status is null
     or new_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Invalid recovery-plan transition';
  end if;

  select
    rp.id,
    rp.organization_id,
    rp.created_by,
    rp.approval_status
  into plan_record
  from public.recovery_plans rp
  where rp.id = target_plan_id
  for update;

  if not found then
    raise exception 'Recovery plan not found';
  end if;

  if new_status = 'pending' then
    if plan_record.created_by <> current_user_id
       or plan_record.approval_status <> 'draft'
       or not public.has_org_role(
         plan_record.organization_id,
         array['owner','admin','analyst']::public.organization_role[]
       ) then
      raise exception 'You cannot submit this recovery plan';
    end if;
  else
    if plan_record.approval_status <> 'pending'
       or plan_record.created_by = current_user_id
       or not public.has_org_role(
         plan_record.organization_id,
         array['owner','admin']::public.organization_role[]
       ) then
      raise exception 'You cannot review this recovery plan';
    end if;
  end if;

  update public.recovery_plans
  set
    approval_status = new_status,
    reviewed_by = case
      when new_status in ('approved', 'rejected') then current_user_id
      else null
    end,
    reviewed_at = case
      when new_status in ('approved', 'rejected') then now()
      else null
    end,
    review_note = case
      when new_status in ('approved', 'rejected') then decision_note
      else null
    end
  where id = target_plan_id;

  -- The recovery_plans audit trigger records this status change.
end;
$$;

-- =========================================================
-- INDEXES
-- =========================================================

create index suppliers_org_idx
on public.suppliers(organization_id);

create index facilities_org_idx
on public.facilities(organization_id);

create index materials_org_idx
on public.materials(organization_id);

create index routes_org_idx
on public.routes(organization_id);

create index inventory_org_idx
on public.inventory(organization_id);

create index disruptions_org_idx
on public.disruptions(organization_id);

create index scenarios_org_idx
on public.scenarios(organization_id);

create index simulation_runs_org_idx
on public.simulation_runs(organization_id);

create index recovery_plans_org_idx
on public.recovery_plans(organization_id);

create index audit_logs_org_idx
on public.audit_logs(organization_id);


-- =========================================================
-- IMMUTABLE FIELD PROTECTION
-- =========================================================

-- Create the trigger function FIRST.
create or replace function public.prevent_immutable_field_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  field_name text;
begin
  foreach field_name in array tg_argv loop
    if (to_jsonb(old) -> field_name)
       is distinct from
       (to_jsonb(new) -> field_name) then
      raise exception 'Field % cannot be changed', field_name;
    end if;
  end loop;

  return new;
end;
$$;

-- Profiles
create trigger profiles_immutable_fields
before update on public.profiles
for each row execute function public.prevent_immutable_field_changes(
  'id', 'created_at'
);

-- Organizations
create trigger organizations_immutable_fields
before update on public.organizations
for each row execute function public.prevent_immutable_field_changes(
  'id', 'created_by', 'created_at'
);

-- Suppliers
create trigger suppliers_immutable_fields
before update on public.suppliers
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_at'
);

-- Facilities
create trigger facilities_immutable_fields
before update on public.facilities
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_at'
);

-- Materials
create trigger materials_immutable_fields
before update on public.materials
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_at'
);

-- Routes
create trigger routes_immutable_fields
before update on public.routes
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_at'
);

-- Inventory
create trigger inventory_immutable_fields
before update on public.inventory
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_at'
);

-- Disruptions
create trigger disruptions_immutable_fields
before update on public.disruptions
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_by', 'created_at'
);

-- Scenarios
create trigger scenarios_immutable_fields
before update on public.scenarios
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_by', 'created_at'
);

-- Simulation runs
create trigger simulation_runs_immutable_fields
before update on public.simulation_runs
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'created_by', 'created_at'
);

-- Recovery plans
create trigger recovery_plans_immutable_fields
before update on public.recovery_plans
for each row execute function public.prevent_immutable_field_changes(
  'organization_id', 'simulation_run_id', 'created_by', 'created_at'
);

-- =========================================================
-- DISRUPTION ENTITY VALIDATION
-- =========================================================

create or replace function public.validate_disruption_entity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  entity_exists boolean := false;
begin
  case new.affected_entity_type
    when 'supplier' then
      select exists (
        select 1 from public.suppliers
        where id = new.affected_entity_id
          and organization_id = new.organization_id
      ) into entity_exists;

    when 'facility' then
      select exists (
        select 1 from public.facilities
        where id = new.affected_entity_id
          and organization_id = new.organization_id
      ) into entity_exists;

    when 'material' then
      select exists (
        select 1 from public.materials
        where id = new.affected_entity_id
          and organization_id = new.organization_id
      ) into entity_exists;

    when 'route' then
      select exists (
        select 1 from public.routes
        where id = new.affected_entity_id
          and organization_id = new.organization_id
      ) into entity_exists;

    else
      raise exception 'Unsupported disruption entity type';
  end case;

  if not entity_exists then
    raise exception 'Affected entity does not exist in this organization';
  end if;

  return new;
end;
$$;

create trigger disruptions_validate_entity
before insert or update of
  affected_entity_type,
  affected_entity_id,
  organization_id
on public.disruptions
for each row execute function public.validate_disruption_entity();


-- =========================================================
-- ROW LEVEL SECURITY
-- =========================================================

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.suppliers enable row level security;
alter table public.facilities enable row level security;
alter table public.materials enable row level security;
alter table public.routes enable row level security;
alter table public.inventory enable row level security;
alter table public.disruptions enable row level security;
alter table public.scenarios enable row level security;
alter table public.simulation_runs enable row level security;
alter table public.recovery_plans enable row level security;
alter table public.audit_logs enable row level security;

-- =========================================================
-- PROFILES POLICIES
-- =========================================================

create policy profiles_select_self
on public.profiles
for select to authenticated
using (id = (select auth.uid()));

create policy profiles_insert_self
on public.profiles
for insert to authenticated
with check (id = (select auth.uid()));

create policy profiles_update_self
on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- =========================================================
-- ORGANIZATION POLICIES
-- =========================================================

create policy organizations_select_member
on public.organizations
for select to authenticated
using (public.is_org_member(id));

create policy organizations_update_admin
on public.organizations
for update to authenticated
using (
  public.has_org_role(
    id,
    array['owner','admin']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- MEMBERSHIP POLICIES
-- No direct client-side role changes.
-- =========================================================

create policy memberships_select_self_or_admin
on public.memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- SUPPLIER POLICIES
-- =========================================================

create policy suppliers_select_member
on public.suppliers
for select to authenticated
using (public.is_org_member(organization_id));

create policy suppliers_insert_editor
on public.suppliers
for insert to authenticated
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy suppliers_update_editor
on public.suppliers
for update to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy suppliers_delete_admin
on public.suppliers
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- FACILITY POLICIES
-- =========================================================

create policy facilities_select_member
on public.facilities
for select to authenticated
using (public.is_org_member(organization_id));

create policy facilities_insert_editor
on public.facilities
for insert to authenticated
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy facilities_update_editor
on public.facilities
for update to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy facilities_delete_admin
on public.facilities
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- MATERIAL POLICIES
-- =========================================================

create policy materials_select_member
on public.materials
for select to authenticated
using (public.is_org_member(organization_id));

create policy materials_insert_editor
on public.materials
for insert to authenticated
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy materials_update_editor
on public.materials
for update to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy materials_delete_admin
on public.materials
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- ROUTE POLICIES
-- =========================================================

create policy routes_select_member
on public.routes
for select to authenticated
using (public.is_org_member(organization_id));

create policy routes_insert_editor
on public.routes
for insert to authenticated
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy routes_update_editor
on public.routes
for update to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy routes_delete_admin
on public.routes
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- INVENTORY POLICIES
-- =========================================================

create policy inventory_select_member
on public.inventory
for select to authenticated
using (public.is_org_member(organization_id));

create policy inventory_insert_editor
on public.inventory
for insert to authenticated
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy inventory_update_editor
on public.inventory
for update to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy inventory_delete_admin
on public.inventory
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- DISRUPTION POLICIES
-- =========================================================

create policy disruptions_select_member
on public.disruptions
for select to authenticated
using (public.is_org_member(organization_id));

create policy disruptions_insert_editor
on public.disruptions
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy disruptions_update_editor
on public.disruptions
for update to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy disruptions_delete_admin
on public.disruptions
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- SCENARIO POLICIES
-- =========================================================

create policy scenarios_select_member
on public.scenarios
for select to authenticated
using (public.is_org_member(organization_id));

create policy scenarios_insert_editor
on public.scenarios
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy scenarios_update_editor
on public.scenarios
for update to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy scenarios_delete_admin
on public.scenarios
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- SIMULATION RUN POLICIES
-- Clients may submit queued runs.
-- Execution status and results are backend-managed.
-- =========================================================

create policy simulation_runs_select_member
on public.simulation_runs
for select to authenticated
using (public.is_org_member(organization_id));

create policy simulation_runs_insert_editor
on public.simulation_runs
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and status = 'queued'
  and public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

-- Intentionally NO client UPDATE or DELETE policy.

-- =========================================================
-- RECOVERY PLAN POLICIES
-- =========================================================

create policy recovery_plans_select_member
on public.recovery_plans
for select to authenticated
using (public.is_org_member(organization_id));

create policy recovery_plans_insert_editor
on public.recovery_plans
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and approval_status = 'draft'
  and reviewed_by is null
  and reviewed_at is null
  and review_note is null
  and public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy recovery_plans_update_draft_creator
on public.recovery_plans
for update to authenticated
using (
  created_by = (select auth.uid())
  and approval_status = 'draft'
  and public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
)
with check (
  created_by = (select auth.uid())
  and approval_status = 'draft'
  and reviewed_by is null
  and reviewed_at is null
  and review_note is null
  and public.has_org_role(
    organization_id,
    array['owner','admin','analyst']::public.organization_role[]
  )
);

create policy recovery_plans_delete_admin
on public.recovery_plans
for delete to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- AUDIT LOG POLICIES
-- Admins and owners can read audit logs.
-- Client-side insert/update/delete are not allowed.
-- =========================================================

create policy audit_logs_select_admin
on public.audit_logs
for select to authenticated
using (
  public.has_org_role(
    organization_id,
    array['owner','admin']::public.organization_role[]
  )
);

-- =========================================================
-- FUNCTION PERMISSIONS
-- =========================================================

revoke all on function public.is_org_member(uuid)
from public, anon;

revoke all on function public.has_org_role(
  uuid,
  public.organization_role[]
)
from public, anon;

revoke all on function public.create_organization(text, text)
from public, anon;

revoke all on function public.transition_recovery_plan(uuid, text, text)
from public, anon;

revoke all on function public.set_updated_at()
from public, anon, authenticated;

revoke all on function public.write_audit_log()
from public, anon, authenticated;

grant execute on function public.is_org_member(uuid)
to authenticated;

grant execute on function public.has_org_role(
  uuid,
  public.organization_role[]
)
to authenticated;

grant execute on function public.create_organization(text, text)
to authenticated;

grant execute on function public.transition_recovery_plan(uuid, text, text)
to authenticated;


-- =========================================================
-- EXPLICIT AUTHENTICATED TABLE PERMISSIONS
-- =========================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete
on table
  public.profiles,
  public.organizations,
  public.memberships,
  public.suppliers,
  public.facilities,
  public.materials,
  public.routes,
  public.inventory,
  public.disruptions,
  public.scenarios,
  public.simulation_runs,
  public.recovery_plans,
  public.audit_logs
to authenticated;

-- Keep entities referenced by disruptions from being physically deleted
-- through the client API. Archive them by changing their status instead.
-- This also avoids orphaning the polymorphic affected_entity reference.
revoke delete
on table
  public.suppliers,
  public.facilities,
  public.materials,
  public.routes
from authenticated;


-- =========================================================
-- COLUMN-LEVEL PERMISSIONS
-- =========================================================

-- Simulation runs:
-- Users may submit queued jobs but cannot edit execution
-- status, output summary, timestamps, or other result fields.

revoke insert, update, delete
on table public.simulation_runs
from authenticated;

grant insert (
  organization_id,
  scenario_id,
  engine_version,
  input_snapshot,
  created_by
)
on table public.simulation_runs
to authenticated;

-- Recovery plans:
-- Users may create draft plans and edit plan content.
-- Approval and review fields are controlled by the function.

revoke insert, update
on table public.recovery_plans
from authenticated;

grant insert (
  organization_id,
  simulation_run_id,
  name,
  strategy,
  feasibility_status,
  estimated_metrics,
  assumptions,
  created_by
)
on table public.recovery_plans
to authenticated;

grant update (
  name,
  strategy,
  feasibility_status,
  estimated_metrics,
  assumptions
)
on table public.recovery_plans
to authenticated;

commit;

-- =========================================================
-- END OF RIPPLE INITIAL DATABASE FOUNDATION
-- =========================================================

-- RIPPLE initial schema DRAFT. Review and test before production.
create extension if not exists pgcrypto;
create type public.organization_role as enum ('owner','admin','analyst','viewer');
create type public.record_status as enum ('active','inactive','archived');

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '',
 job_title text, avatar_path text,
 timezone text not null default 'Asia/Kolkata',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.organizations (
 id uuid primary key default gen_random_uuid(),
 name text not null, industry text,
 country_code char(2) not null default 'IN',
 default_currency char(3) not null default 'INR',
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table public.memberships (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role public.organization_role not null default 'viewer',
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 unique(organization_id,user_id)
);
create index memberships_user_idx on public.memberships(user_id,is_active);

create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.memberships m
 where m.organization_id=target_org and m.user_id=auth.uid() and m.is_active=true);
$$;
create or replace function public.has_org_role(target_org uuid, allowed_roles public.organization_role[])
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.memberships m
 where m.organization_id=target_org and m.user_id=auth.uid()
 and m.is_active=true and m.role=any(allowed_roles));
$$;

create table public.suppliers (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 code text, name text not null, status public.record_status not null default 'active',
 country text, region text, city text, lead_time_days numeric(12,2),
 created_at timestamptz not null default now(),
 unique(organization_id,code), check(lead_time_days is null or lead_time_days>=0)
);
create table public.facilities (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 code text, name text not null, facility_type text not null,
 status public.record_status not null default 'active',
 country text, region text, city text,
 latitude numeric(9,6), longitude numeric(9,6),
 created_at timestamptz not null default now(),
 unique(organization_id,code),
 check(latitude is null or latitude between -90 and 90),
 check(longitude is null or longitude between -180 and 180)
);
create table public.materials (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 sku text, name text not null, unit text not null, category text,
 status public.record_status not null default 'active',
 created_at timestamptz not null default now(), unique(organization_id,sku)
);
create table public.routes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 code text, name text not null,
 origin_facility_id uuid references public.facilities(id),
 destination_facility_id uuid references public.facilities(id),
 transport_mode text, lead_time_hours numeric(12,2),
 cost_estimate numeric(14,2), currency char(3) not null default 'INR',
 status public.record_status not null default 'active',
 created_at timestamptz not null default now(), unique(organization_id,code),
 check(lead_time_hours is null or lead_time_hours>=0),
 check(cost_estimate is null or cost_estimate>=0)
);
create table public.inventory (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 facility_id uuid not null references public.facilities(id),
 material_id uuid not null references public.materials(id),
 on_hand numeric(18,4) not null default 0,
 reserved numeric(18,4) not null default 0,
 as_of timestamptz not null default now(),
 unique(organization_id,facility_id,material_id),
 check(on_hand>=0), check(reserved>=0 and reserved<=on_hand)
);
create table public.disruptions (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 name text not null, disruption_type text not null,
 affected_entity_type text not null, affected_entity_id uuid not null,
 severity text not null default 'medium', description text,
 starts_at timestamptz not null default now(), ends_at timestamptz,
 status text not null default 'draft',
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 check(ends_at is null or ends_at>=starts_at)
);
create table public.scenarios (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 name text not null, description text,
 configuration jsonb not null default '{}'::jsonb,
 assumptions jsonb not null default '[]'::jsonb,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table public.simulation_runs (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 scenario_id uuid references public.scenarios(id) on delete set null,
 engine_version text not null, input_snapshot jsonb not null,
 status text not null default 'queued', summary jsonb not null default '{}'::jsonb,
 started_at timestamptz, completed_at timestamptz,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table public.recovery_plans (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 simulation_run_id uuid not null references public.simulation_runs(id) on delete cascade,
 name text not null, strategy text not null,
 feasibility_status text not null default 'needs_data',
 estimated_metrics jsonb not null default '{}'::jsonb,
 assumptions jsonb not null default '[]'::jsonb,
 approval_status text not null default 'draft',
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 actor_user_id uuid references auth.users(id) on delete set null,
 action text not null, entity_type text, entity_id uuid,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);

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

create policy profile_select_self on public.profiles for select to authenticated using(id=auth.uid());
create policy profile_insert_self on public.profiles for insert to authenticated with check(id=auth.uid());
create policy profile_update_self on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy organizations_select_member on public.organizations for select to authenticated using(public.is_org_member(id));
create policy memberships_select_self_or_admin on public.memberships for select to authenticated using(
 user_id=auth.uid() or public.has_org_role(organization_id,array['owner','admin']::public.organization_role[])
);
create policy suppliers_select_member on public.suppliers for select to authenticated using(public.is_org_member(organization_id));
create policy facilities_select_member on public.facilities for select to authenticated using(public.is_org_member(organization_id));
create policy materials_select_member on public.materials for select to authenticated using(public.is_org_member(organization_id));
create policy routes_select_member on public.routes for select to authenticated using(public.is_org_member(organization_id));
create policy inventory_select_member on public.inventory for select to authenticated using(public.is_org_member(organization_id));
create policy disruptions_select_member on public.disruptions for select to authenticated using(public.is_org_member(organization_id));
create policy scenarios_select_member on public.scenarios for select to authenticated using(public.is_org_member(organization_id));
create policy simulation_runs_select_member on public.simulation_runs for select to authenticated using(public.is_org_member(organization_id));
create policy recovery_plans_select_member on public.recovery_plans for select to authenticated using(public.is_org_member(organization_id));
create policy audit_logs_select_admin on public.audit_logs for select to authenticated using(
 public.has_org_role(organization_id,array['owner','admin']::public.organization_role[])
);

-- Deliberately no broad write policies yet. Add role-specific INSERT/UPDATE/DELETE
-- policies and a safe server-side organization bootstrap transaction before use.
-- This draft is not production-ready until all policies and cross-tenant tests exist.

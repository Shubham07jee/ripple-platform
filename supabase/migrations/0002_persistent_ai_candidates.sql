
-- Persist AI-generated recovery candidates.
-- Reconstructed from the existing production database schema.

CREATE TABLE public.recovery_ai_candidates (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    recovery_plan_id uuid NOT NULL,
    simulation_run_id uuid NOT NULL,
    generated_by uuid NOT NULL,
    model text NOT NULL,
    candidates jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT recovery_ai_candidates_pkey
        PRIMARY KEY (id),

    CONSTRAINT recovery_ai_candidates_candidates_check
        CHECK (
            jsonb_typeof(candidates) = 'array'
            AND jsonb_array_length(candidates) = 3
        ),

    CONSTRAINT recovery_ai_candidates_generated_by_fkey
        FOREIGN KEY (generated_by)
        REFERENCES auth.users(id),

    CONSTRAINT recovery_ai_candidates_plan_fk
        FOREIGN KEY (organization_id, recovery_plan_id)
        REFERENCES public.recovery_plans(organization_id, id)
        ON DELETE CASCADE,

    CONSTRAINT recovery_ai_candidates_run_fk
        FOREIGN KEY (organization_id, simulation_run_id)
        REFERENCES public.simulation_runs(organization_id, id)
        ON DELETE CASCADE
);

CREATE INDEX recovery_ai_candidates_plan_idx
ON public.recovery_ai_candidates
USING btree (organization_id, recovery_plan_id, created_at DESC);

ALTER TABLE public.recovery_ai_candidates
ENABLE ROW LEVEL SECURITY;

CREATE POLICY recovery_ai_candidates_select_member
ON public.recovery_ai_candidates
FOR SELECT
TO authenticated
USING (public.is_org_member(organization_id));

GRANT SELECT ON public.recovery_ai_candidates TO authenticated;
GRANT ALL ON public.recovery_ai_candidates TO service_role;

CREATE OR REPLACE FUNCTION public.save_recovery_ai_candidates(
    target_organization_id uuid,
    target_recovery_plan_id uuid,
    target_simulation_run_id uuid,
    target_model text,
    target_candidates jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
SET row_security TO 'off'
AS $function$
DECLARE
    current_user_id uuid := auth.uid();
    target_id uuid;
    plan_record record;
BEGIN
    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF target_model IS NULL OR length(trim(target_model)) = 0 THEN
        RAISE EXCEPTION 'Model information is required';
    END IF;

    IF jsonb_typeof(target_candidates) <> 'array'
       OR jsonb_array_length(target_candidates) <> 3 THEN
        RAISE EXCEPTION 'Exactly three candidates are required';
    END IF;

    IF NOT public.has_org_role(
        target_organization_id,
        ARRAY['owner','admin','analyst']::public.organization_role[]
    ) THEN
        RAISE EXCEPTION 'You cannot generate candidates in this workspace';
    END IF;

    SELECT
        rp.id,
        rp.organization_id,
        rp.simulation_run_id
    INTO plan_record
    FROM public.recovery_plans rp
    WHERE rp.id = target_recovery_plan_id
      AND rp.organization_id = target_organization_id
      AND rp.simulation_run_id = target_simulation_run_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Recovery plan and simulation do not match';
    END IF;

    INSERT INTO public.recovery_ai_candidates (
        organization_id,
        recovery_plan_id,
        simulation_run_id,
        generated_by,
        model,
        candidates
    )
    VALUES (
        target_organization_id,
        target_recovery_plan_id,
        target_simulation_run_id,
        current_user_id,
        trim(target_model),
        target_candidates
    )
    RETURNING id INTO target_id;

    RETURN target_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_recovery_ai_candidates(
    uuid, uuid, uuid, text, jsonb
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.save_recovery_ai_candidates(
    uuid, uuid, uuid, text, jsonb
) TO authenticated, service_role;
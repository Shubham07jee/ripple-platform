
import {
    generateRecoveryRecommendations,
    generateRecoveryStrategies,
} from './recoveryRecommendations'
import { useCallback, useEffect, useState } from 'react'
import {
    AlertCircle,
    CheckCircle2,
    Clock3,
    FileText,
    Loader2,
    RefreshCw,
    ShieldCheck,
    XCircle,
    Plus,
    Pencil,
    Trash2,
    ClipboardList,
    CalendarDays,
    User,
    Save,
    Ban,
} from 'lucide-react'

import { useRippleAuth } from './auth/AuthContext'
import { supabase } from './lib/supabase'

type ApprovalStatus = 'draft' | 'pending' | 'approved' | 'rejected'

type AssessmentAsset = {
    id?: string
    name?: string
    type?: string
}

type NetworkCounts = {
    suppliers?: number
    facilities?: number
    materials?: number
    routes?: number
    inventory?: number
}

type AssessmentSummary = {
    scenario_name?: string | number
    affected_asset?: AssessmentAsset | null
    network_counts?: NetworkCounts | null
    inventory_snapshot?: unknown
    inventory_comparison?: unknown
    network_impact?: unknown
    disruption?: unknown
    facility_exposure?: unknown
    supplier_material_dependency?: unknown
    facility_risk_assessment?: unknown
    directly_affected_assets?: unknown
    [key: string]: unknown
}

type RecoveryPlan = {
    id: string
    organization_id: string
    simulation_run_id: string
    name: string
    strategy: string
    feasibility_status: string
    estimated_metrics: AssessmentSummary
    assumptions: string[]
    approval_status: ApprovalStatus
    reviewed_by: string | null
    reviewed_at: string | null
    review_note: string | null
    created_by: string
    created_at: string
}

type AIRecoveryCandidate = {
    title: string
    action: string
    rationale: string
    priority: 'critical' | 'high' | 'medium' | 'low'
    risk: string
    required_validations: string[]
    evidence_used: string[]
    evidence_gaps: string[]
}

type AIRecoveryResponse = {
    candidates?: AIRecoveryCandidate[]
    error?: string
}

type ActionPriority = 'low' | 'medium' | 'high' | 'critical'
type ActionStatus = 'pending' | 'in_progress' | 'blocked' | 'completed'

type RecoveryAction = {
    id: string
    organization_id: string
    recovery_plan_id: string
    title: string
    description: string | null
    priority: ActionPriority
    status: ActionStatus
    assigned_to: string | null
    due_date: string | null
    completed_at: string | null
    created_by: string
    created_at: string
    updated_at: string
}

type WorkspaceMember = {
    membership_id: string
    user_id: string
    display_name: string
    email: string | null
    role: string
    is_active: boolean
    created_at: string
}

type ActionForm = {
    title: string
    description: string
    priority: ActionPriority
    status: ActionStatus
    assigned_to: string
    due_date: string
}

const statusLabels: Record<ApprovalStatus, string> = {
    draft: 'Draft',
    pending: 'Pending review',
    approved: 'Approved',
    rejected: 'Rejected',
}

const statusColors: Record<ApprovalStatus, string> = {
    draft: '#64748b',
    pending: '#b7791f',
    approved: '#16845b',
    rejected: '#c24141',
}

const actionStatusLabels: Record<ActionStatus, string> = {
    pending: 'Not started',
    in_progress: 'In progress',
    blocked: 'Blocked',
    completed: 'Completed',
}

const priorityColors: Record<ActionPriority, string> = {
    low: '#64748b',
    medium: '#3978ed',
    high: '#b7791f',
    critical: '#c24141',
}

const actionStatusColors: Record<ActionStatus, string> = {
    pending: '#64748b',
    in_progress: '#3978ed',
    blocked: '#c24141',
    completed: '#16845b',
}

const initialActionForm: ActionForm = {
    title: '',
    description: '',
    priority: 'medium',
    status: 'pending',
    assigned_to: '',
    due_date: '',
}

const formatDate = (value: string) =>
    new Date(value).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })

const formatDateOnly = (value: string | null) => {
    if (!value) return 'No deadline'
    return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
        dateStyle: 'medium',
    })
}

const formatLabel = (value: string) =>
    value
        .replace(/_/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\b\w/g, (letter) => letter.toUpperCase())

const formatReadableValue = (value: unknown): string => {
    if (value === null || value === undefined || value === '') return 'Not recorded'
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    if (typeof value === 'number') return value.toLocaleString()

    if (typeof value === 'string') {
        if (
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) &&
            !Number.isNaN(Date.parse(value))
        ) {
            return new Date(value).toLocaleString()
        }
        return value.replace(/_/g, ' ')
    }

    return String(value)
}

const cardStyle: React.CSSProperties = {
    background: 'var(--panel, #fff)',
    border: '1px solid var(--border, #e8edf4)',
    borderRadius: 14,
    padding: 20,
}

const buttonStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '10px 14px',
    borderRadius: 9,
    border: '1px solid var(--border, #e2e8f0)',
    background: '#fff',
    color: '#344054',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
}

const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    border: '1px solid #dfe5ed',
    borderRadius: 9,
    color: '#344054',
    background: '#fff',
    font: 'inherit',
    fontSize: 13,
    outlineColor: '#3978ed',
}

const fieldLabel: React.CSSProperties = {
    display: 'block',
    marginBottom: 7,
    color: '#475467',
    fontSize: 12,
    fontWeight: 600,
}

export default function RecoveryPlans() {
    const [addingRecommendationId, setAddingRecommendationId] = useState<string | null>(null)
    const { workspace, user, role } = useRippleAuth()

    const [plans, setPlans] = useState<RecoveryPlan[]>([])
    const [actions, setActions] = useState<RecoveryAction[]>([])
    const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)

    const [members, setMembers] = useState<WorkspaceMember[]>([])
    const [membersLoading, setMembersLoading] = useState(false)
    const [membersError, setMembersError] = useState('')

    const [loading, setLoading] = useState(true)
    const [actionsLoading, setActionsLoading] = useState(false)
    const [processing, setProcessing] = useState(false)

    const [aiCandidates, setAiCandidates] = useState<AIRecoveryCandidate[]>([])
    const [aiCandidatesRunId, setAiCandidatesRunId] = useState<string | null>(null)
    const [aiLoading, setAiLoading] = useState(false)
    const [aiError, setAiError] = useState('')

    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [decisionNote, setDecisionNote] = useState('')

    const [showActionForm, setShowActionForm] = useState(false)
    const [editingActionId, setEditingActionId] = useState<string | null>(null)
    const [actionForm, setActionForm] = useState<ActionForm>(initialActionForm)

    const canCreateOrSubmit = ['owner', 'admin', 'analyst'].includes(role)
    const canApprove = ['owner', 'admin'].includes(role)


    // Load active workspace members for the assignee dropdown.
    useEffect(() => {
        if (!workspace?.id) return

        let cancelled = false

        const fetchMembers = async () => {
            try {
                const result = await supabase.rpc('get_workspace_members', {
                    p_organization_id: workspace.id,
                })

                if (result.error) {
                    throw new Error(result.error.message)
                }

                const loadedMembers = (result.data ?? []) as WorkspaceMember[]

                if (!cancelled) {
                    setMembers(loadedMembers.filter((member) => member.is_active))
                    setMembersError('')
                }
            } catch (e) {
                if (!cancelled) {
                    setMembersError(
                        e instanceof Error
                            ? e.message
                            : 'Could not load workspace members.',
                    )
                }
            } finally {
                if (!cancelled) {
                    setMembersLoading(false)
                }
            }
        }

        void fetchMembers()

        return () => {
            cancelled = true
        }
    }, [workspace?.id])



    const getMemberLabel = (userId: string | null) => {
        if (!userId) return 'Unassigned'

        const member = members.find((item) => item.user_id === userId)

        if (!member) return 'Previously assigned member'

        return member.display_name || member.email || 'Workspace member'
    }

    const loadPlans = useCallback(async (showLoading = true) => {
        if (!workspace?.id) {
            setPlans([])
            setLoading(false)
            return
        }

        if (showLoading) setLoading(true)

        try {
            const result = await supabase
                .from('recovery_plans')
                .select('*')
                .eq('organization_id', workspace.id)
                .order('created_at', { ascending: false })

            if (result.error) throw new Error(result.error.message)

            setError('')
            const loadedPlans = (result.data ?? []) as RecoveryPlan[]
            setPlans(loadedPlans)

            setSelectedPlanId((current) => {
                if (current && loadedPlans.some((plan) => plan.id === current)) {
                    return current
                }
                return loadedPlans[0]?.id ?? null
            })
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load recovery plans.')
        } finally {
            setLoading(false)
        }
    }, [workspace])

    useEffect(() => {
        void Promise.resolve().then(() => loadPlans(false))
    }, [loadPlans])

    const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) ?? null

    useEffect(() => {
        if (!workspace?.id || !selectedPlan?.id || !selectedPlan.simulation_run_id) {
            setAiCandidates([])
            setAiCandidatesRunId(null)
            setAiError('')
            return
        }
        let cancelled = false
        setAiCandidates([])
        setAiCandidatesRunId(null)
        setAiError('')
        const loadSavedAICandidates = async () => {
            const result = await supabase
                .from('recovery_ai_candidates')
                .select('simulation_run_id, candidates')
                .eq('organization_id', workspace.id)
                .eq('recovery_plan_id', selectedPlan.id)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle()
            if (result.error) {
                throw new Error(result.error.message)
            }
            if (cancelled) return
            const savedCandidates = result.data?.candidates
            if (
                result.data &&
                result.data.simulation_run_id === selectedPlan.simulation_run_id &&
                Array.isArray(savedCandidates)
            ) {
                setAiCandidates(savedCandidates as AIRecoveryCandidate[])
                setAiCandidatesRunId(result.data.simulation_run_id)
            }
        }
        void loadSavedAICandidates().catch((e) => {
            if (!cancelled) {
                setAiError(
                    e instanceof Error
                        ? `Could not load saved AI candidates: ${e.message}`
                        : 'Could not load saved AI candidates.',
                )
            }
        })
        return () => {
            cancelled = true
        }
    }, [workspace?.id, selectedPlan?.id, selectedPlan?.simulation_run_id])

    const recommendations = selectedPlan
        ? generateRecoveryRecommendations(selectedPlan.estimated_metrics)
        : []

    const strategies = selectedPlan
        ? generateRecoveryStrategies(selectedPlan.estimated_metrics)
        : []

    const generateAICandidates = async () => {
        if (!workspace?.id || !user?.id || !selectedPlan?.simulation_run_id) {
            setAiError('A valid workspace, user, and simulation run are required.')
            return
        }

        setAiLoading(true)
        setAiError('')
        setAiCandidates([])
        setAiCandidatesRunId(null)

        try {
            const { data, error: functionError } =
                await supabase.functions.invoke<AIRecoveryResponse>(
                    'generate-recovery-candidates',
                    {
                        body: {
                            organizationId: workspace.id,
                            recoveryPlanId: selectedPlan.id,
                            simulationRunId: selectedPlan.simulation_run_id,
                        },
                    },
                )

            if (functionError) {
                throw new Error(functionError.message)
            }

            if (data?.error) {
                throw new Error(data.error)
            }

            if (!Array.isArray(data?.candidates)) {
                throw new Error('The AI service returned an invalid response.')
            }

            setAiCandidates(data.candidates)
            setAiCandidatesRunId(selectedPlan.simulation_run_id)

            if (data.candidates.length === 0) {
                setAiError('No AI candidates were generated for this simulation.')
            }
        } catch (e) {
            setAiError(
                e instanceof Error
                    ? e.message
                    : 'Could not generate AI recovery candidates.',
            )
        } finally {
            setAiLoading(false)
        }
    }

    const getCurrentRecommendation = (action: RecoveryAction) =>
        recommendations.find(
            (recommendation) =>
                recommendation.title.trim().toLowerCase() ===
                action.title.trim().toLowerCase(),
        )

    const loadActions = useCallback(async (showLoading = true) => {
        if (!workspace?.id || !selectedPlanId) {
            setActions([])
            return
        }

        if (showLoading) setActionsLoading(true)

        try {
            const result = await supabase
                .from('recovery_actions')
                .select('*')
                .eq('organization_id', workspace.id)
                .eq('recovery_plan_id', selectedPlanId)
                .order('created_at', { ascending: false })

            if (result.error) throw new Error(result.error.message)
            setActions((result.data ?? []) as RecoveryAction[])
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load recovery actions.')
        } finally {
            setActionsLoading(false)
        }
    }, [workspace, selectedPlanId])

    useEffect(() => {
        void Promise.resolve().then(() => loadActions(false))
    }, [loadActions])

    const addRecommendedAction = async (
        recommendation: ReturnType<typeof generateRecoveryRecommendations>[number],
    ) => {
        if (!selectedPlan || !workspace?.id || !user?.id) {
            setError('Your workspace or user information is unavailable.')
            return
        }

        if (!canCreateOrSubmit) {
            setError('Your workspace role cannot manage recovery actions.')
            return
        }

        const alreadyExists = actions.some(
            (action) =>
                action.title.trim().toLowerCase() ===
                recommendation.title.trim().toLowerCase(),
        )

        if (alreadyExists) {
            setNotice('This recommendation is already present in the action list.')
            return
        }

        setAddingRecommendationId(recommendation.id)
        setError('')
        setNotice('')

        try {
            const result = await supabase
                .from('recovery_actions')
                .insert({
                    organization_id: workspace.id,
                    recovery_plan_id: selectedPlan.id,
                    title: recommendation.title,
                    description: `${recommendation.description}\n\nReason: ${recommendation.reason}\nEvidence: ${recommendation.evidence}\nConfirmation required: ${recommendation.confirmation}`,
                    priority: recommendation.priority,
                    status: 'pending',
                    assigned_to: null,
                    due_date: null,
                    completed_at: null,
                    created_by: user.id,
                })
                .select('*')
                .single()

            if (result.error) throw new Error(result.error.message)

            setActions((current) => [result.data as RecoveryAction, ...current])
            setNotice(`"${recommendation.title}" added to recovery actions.`)
        } catch (e) {
            setError(
                e instanceof Error ? e.message : 'Could not add the recommended recovery action.',
            )
        } finally {
            setAddingRecommendationId(null)
        }
    }

    const selectRecoveryStrategy = async (strategy: (typeof strategies)[number]) => {
        if (!selectedPlan || !workspace?.id || !user?.id) {
            setError('Your workspace, user or recovery plan information is unavailable.')
            return
        }

        if (
            selectedPlan.approval_status !== 'draft' ||
            selectedPlan.created_by !== user.id
        ) {
            setError('Only the creator can select a strategy while the plan is in draft.')
            return
        }

        if (!canCreateOrSubmit) {
            setError('Your workspace role cannot select a recovery strategy.')
            return
        }

        setProcessing(true)
        setError('')
        setNotice('')

        try {
            const result = await supabase
                .from('recovery_plans')
                .update({
                    strategy: strategy.title,
                    feasibility_status: strategy.feasibility,
                })
                .eq('id', selectedPlan.id)
                .eq('organization_id', workspace.id)
                .eq('created_by', user.id)
                .eq('approval_status', 'draft')
                .select('*')
                .single()

            if (result.error) throw new Error(result.error.message)

            setPlans(current =>
                current.map(plan =>
                    plan.id === selectedPlan.id
                        ? result.data as RecoveryPlan
                        : plan
                )
            )

            setNotice(`"${strategy.title}" selected as the recovery strategy.`)
        } catch (e) {
            setError(
                e instanceof Error
                    ? e.message
                    : 'Could not save the selected recovery strategy.'
            )
        } finally {
            setProcessing(false)
        }
    }

    const useAICandidateAsDraft = async (candidate: AIRecoveryCandidate) => {
        if (!selectedPlan || !workspace?.id || !user?.id) {
            setError('Your workspace, user or recovery plan information is unavailable.')
            return
        }
        if (
            selectedPlan.approval_status !== 'draft' ||
            selectedPlan.created_by !== user.id
        ) {
            setError('Only the creator can use an AI candidate on a draft plan.')
            return
        }
        if (!canCreateOrSubmit) {
            setError('Your workspace role cannot modify this recovery plan.')
            return
        }
        if (
            !aiCandidatesRunId ||
            aiCandidatesRunId !== selectedPlan.simulation_run_id
        ) {
            setError('These AI candidates belong to a different simulation. Generate candidates again.')
            return
        }
        setProcessing(true)
        setError('')
        setNotice('')
        try {
            const candidateAssumptions = [
                `AI-generated candidate: ${candidate.title}`,
                `Proposed action: ${candidate.action}`,
                `Rationale: ${candidate.rationale}`,
                `Risk: ${candidate.risk}`,
                ...(candidate.evidence_used ?? []).map(item => `Evidence used: ${item}`),
                ...(candidate.evidence_gaps ?? []).map(item => `Evidence gap: ${item}`),
                ...(candidate.required_validations ?? []).map(item => `Required validation: ${item}`),
            ]
            const strategyText = [
                candidate.title,
                candidate.action,
                `Rationale: ${candidate.rationale}`,
                `Risk: ${candidate.risk}`,
            ].join('\n\n')
            const result = await supabase
                .from('recovery_plans')
                .update({
                    strategy: strategyText,
                    feasibility_status: 'needs_validation',
                    approval_status: 'draft',
                    assumptions: [
                        ...(selectedPlan.assumptions ?? []),
                        ...candidateAssumptions,
                    ],
                })
                .eq('id', selectedPlan.id)
                .eq('organization_id', workspace.id)
                .eq('created_by', user.id)
                .eq('simulation_run_id', aiCandidatesRunId)
                .eq('approval_status', 'draft')
                .select('*')
                .single()
            if (result.error) throw new Error(result.error.message)
            setPlans(current =>
                current.map(plan =>
                    plan.id === selectedPlan.id
                        ? result.data as RecoveryPlan
                        : plan
                )
            )
            setNotice(`"${candidate.title}" saved as a draft strategy. Validation and approval are still required.`)
        } catch (e) {
            setError(
                e instanceof Error
                    ? e.message
                    : 'Could not save the AI candidate as a draft strategy.'
            )
        } finally {
            setProcessing(false)
        }
    }

    const resetActionForm = () => {
        setActionForm(initialActionForm)
        setEditingActionId(null)
        setShowActionForm(false)
    }

    const startEditingAction = (action: RecoveryAction) => {
        setEditingActionId(action.id)
        setActionForm({
            title: action.title,
            description: action.description ?? '',
            priority: action.priority,
            status: action.status,
            assigned_to: action.assigned_to ?? '',
            due_date: action.due_date ?? '',
        })
        setShowActionForm(true)
        setError('')
        setNotice('')
    }

    const saveAction = async () => {
        if (!workspace?.id || !user?.id || !selectedPlan) {
            setError('Workspace, user or recovery plan information is unavailable.')
            return
        }

        if (!canCreateOrSubmit) {
            setError('Your workspace role cannot manage recovery actions.')
            return
        }

        if (!actionForm.title.trim()) {
            setError('Please enter a title for this recovery action.')
            return
        }

        const existingAction = editingActionId
            ? actions.find((action) => action.id === editingActionId)
            : null

        const selectedAssignee = actionForm.assigned_to.trim()
        const existingAssignee = existingAction?.assigned_to ?? ''

        // Permit an existing assignment to remain even if that member is no longer active.
        if (
            selectedAssignee &&
            selectedAssignee !== existingAssignee &&
            !members.some((member) => member.user_id === selectedAssignee)
        ) {
            setError('Please select an active member of this workspace.')
            return
        }

        if (membersLoading) {
            setError('Please wait until workspace members have loaded.')
            return
        }

        if (membersError && selectedAssignee && selectedAssignee !== existingAssignee) {
            setError('Workspace members could not be loaded. Please try refreshing.')
            return
        }

        setProcessing(true)
        setError('')
        setNotice('')

        try {
            const payload = {
                title: actionForm.title.trim(),
                description: actionForm.description.trim(),
                priority: actionForm.priority,
                status: actionForm.status,
                assigned_to: selectedAssignee || null,
                due_date: actionForm.due_date || null,
                completed_at:
                    actionForm.status === 'completed'
                        ? existingAction?.completed_at ?? new Date().toISOString()
                        : null,
            }

            if (editingActionId) {
                const result = await supabase
                    .from('recovery_actions')
                    .update(payload)
                    .eq('id', editingActionId)
                    .eq('organization_id', workspace.id)
                    .eq('recovery_plan_id', selectedPlan.id)

                if (result.error) throw new Error(result.error.message)
                setNotice('Recovery action updated successfully.')
            } else {
                const result = await supabase.from('recovery_actions').insert({
                    ...payload,
                    organization_id: workspace.id,
                    recovery_plan_id: selectedPlan.id,
                    created_by: user.id,
                })

                if (result.error) throw new Error(result.error.message)
                setNotice('Recovery action created successfully.')
            }

            resetActionForm()
            await loadActions()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not save recovery action.')
        } finally {
            setProcessing(false)
        }
    }

    const deleteAction = async (action: RecoveryAction) => {
        if (!workspace?.id) return

        const confirmed = window.confirm(
            `Delete the recovery action "${action.title}"? This cannot be undone.`,
        )
        if (!confirmed) return

        setProcessing(true)
        setError('')
        setNotice('')

        try {
            const result = await supabase
                .from('recovery_actions')
                .delete()
                .eq('id', action.id)
                .eq('organization_id', workspace.id)
                .eq('recovery_plan_id', action.recovery_plan_id)

            if (result.error) throw new Error(result.error.message)

            setNotice('Recovery action deleted.')
            await loadActions()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not delete recovery action.')
        } finally {
            setProcessing(false)
        }
    }

    const updateActionStatus = async (
        action: RecoveryAction,
        status: ActionStatus,
    ) => {
        if (!workspace?.id) return

        setProcessing(true)
        setError('')
        setNotice('')

        try {
            const result = await supabase
                .from('recovery_actions')
                .update({
                    status,
                    completed_at:
                        status === 'completed'
                            ? action.completed_at ?? new Date().toISOString()
                            : null,
                })
                .eq('id', action.id)
                .eq('organization_id', workspace.id)

            if (result.error) throw new Error(result.error.message)

            setNotice(`Action status changed to ${actionStatusLabels[status]}.`)
            await loadActions()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not update action status.')
        } finally {
            setProcessing(false)
        }
    }

    const updatePlanStatus = async (
        newStatus: 'pending' | 'approved' | 'rejected',
    ) => {
        if (!selectedPlan || !user?.id) {
            setError('Plan or user information is unavailable.')
            return
        }

        setError('')
        setNotice('')

        if (newStatus === 'rejected' && !decisionNote.trim()) {
            setError('Please enter a reason before rejecting this plan.')
            return
        }

        setProcessing(true)

        try {
            const result = await supabase.rpc('transition_recovery_plan', {
                target_plan_id: selectedPlan.id,
                new_status: newStatus,
                decision_note: decisionNote.trim() || null,
            })

            if (result.error) throw new Error(result.error.message)

            const message =
                newStatus === 'pending'
                    ? 'Recovery plan submitted for review.'
                    : newStatus === 'approved'
                        ? 'Recovery plan approved.'
                        : 'Recovery plan rejected.'

            setNotice(message)
            setDecisionNote('')
            await loadPlans()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not update the recovery plan.')
        } finally {
            setProcessing(false)
        }
    }

    const summary: AssessmentSummary = selectedPlan?.estimated_metrics ?? {}
    const affectedAsset: AssessmentAsset = summary.affected_asset ?? {}
    const networkCounts: NetworkCounts = summary.network_counts ?? {}
    const inventorySnapshot = summary.inventory_snapshot ?? {}

    const completedActions = actions.filter((action) => action.status === 'completed').length

    const actionProgress =
        actions.length > 0
            ? Math.round((completedActions / actions.length) * 100)
            : 0

    return (
        <div style={{ display: 'grid', gap: 20 }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
            }}>
                <div>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        marginBottom: 7,
                        color: '#64748b',
                        fontSize: 12,
                        fontWeight: 700,
                        letterSpacing: '.06em',
                    }}>
                        <ShieldCheck size={16} />
                        RECOVERY MANAGEMENT
                    </div>
                    <h2 style={{ margin: 0, fontSize: 21, color: '#172033' }}>
                        Recovery plans
                    </h2>
                    <p style={{ margin: '7px 0 0', color: '#7b8495', fontSize: 13 }}>
                        Coordinate recovery actions, monitor execution and manage approval.
                    </p>
                </div>

                <button
                    type="button"
                    style={buttonStyle}
                    onClick={() => {
                        void loadPlans()
                        void loadActions()
                    }}
                    disabled={loading || actionsLoading}
                >
                    <RefreshCw size={15} />
                    Refresh
                </button>
            </div>

            {error && (
                <div role="alert" style={{
                    ...cardStyle,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    color: '#b42318',
                    background: '#fff7f6',
                    borderColor: '#f3d0cc',
                    fontSize: 13,
                }}>
                    <AlertCircle size={17} />
                    <span>{error}</span>
                </div>
            )}

            {notice && (
                <div role="status" style={{
                    ...cardStyle,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    color: '#16845b',
                    background: '#f0fdf7',
                    borderColor: '#c6ead8',
                    fontSize: 13,
                }}>
                    <CheckCircle2 size={17} />
                    {notice}
                </div>
            )}

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 12,
            }}>
                {([
                    ['Total plans', plans.length, '#3978ed'],
                    ['Draft', plans.filter((p) => p.approval_status === 'draft').length, '#64748b'],
                    ['Pending review', plans.filter((p) => p.approval_status === 'pending').length, '#b7791f'],
                    ['Approved', plans.filter((p) => p.approval_status === 'approved').length, '#16845b'],
                ] as const).map(([label, value, color]) => (
                    <div key={label} style={cardStyle}>
                        <div style={{ color: '#7b8495', fontSize: 12 }}>{label}</div>
                        <div style={{
                            marginTop: 9,
                            color,
                            fontSize: 27,
                            fontWeight: 700,
                        }}>
                            {value}
                        </div>
                    </div>
                ))}
            </div>

            {loading ? (
                <div style={{ ...cardStyle, textAlign: 'center', padding: 45 }}>
                    <Loader2 size={24} className="sim-spin" style={{ color: '#3978ed' }} />
                    <p style={{ color: '#7b8495', fontSize: 13 }}>Loading recovery plans...</p>
                </div>
            ) : plans.length === 0 ? (
                <div style={{ ...cardStyle, textAlign: 'center', padding: '48px 20px' }}>
                    <FileText size={30} style={{ color: '#3978ed' }} />
                    <h3 style={{ margin: '15px 0 0', color: '#253047', fontSize: 17 }}>
                        No recovery plans yet
                    </h3>
                    <p style={{
                        maxWidth: 430,
                        margin: '9px auto 0',
                        color: '#7b8495',
                        fontSize: 13,
                        lineHeight: 1.7,
                    }}>
                        Complete a simulation, open its impact assessment, and select
                        Create Recovery Plan. Your new plan will appear here.
                    </p>
                </div>
            ) : (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(260px, .85fr) minmax(0, 1.5fr)',
                    alignItems: 'start',
                    gap: 16,
                }}>
                    <section style={{ ...cardStyle, padding: 12 }}>
                        <div style={{
                            padding: '7px 8px 13px',
                            color: '#64748b',
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: '.06em',
                        }}>
                            ALL RECOVERY PLANS ({plans.length})
                        </div>

                        <div style={{ display: 'grid', gap: 7 }}>
                            {plans.map((plan) => {
                                const active = plan.id === selectedPlanId

                                return (
                                    <button
                                        type="button"
                                        key={plan.id}
                                        onClick={() => {
                                            setSelectedPlanId(plan.id)
                                            setDecisionNote('')
                                            setError('')
                                            setNotice('')
                                            resetActionForm()
                                        }}
                                        style={{
                                            width: '100%',
                                            textAlign: 'left',
                                            padding: 13,
                                            borderRadius: 10,
                                            border: active ? '1px solid #9dbaf3' : '1px solid transparent',
                                            background: active ? '#f2f6ff' : '#fff',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <strong style={{
                                            display: 'block',
                                            color: '#253047',
                                            fontSize: 13,
                                            lineHeight: 1.5,
                                        }}>
                                            {plan.name}
                                        </strong>
                                        <span style={{
                                            display: 'block',
                                            marginTop: 6,
                                            color: '#8993a5',
                                            fontSize: 11,
                                        }}>
                                            {formatDate(plan.created_at)}
                                        </span>
                                        <span style={{
                                            display: 'inline-block',
                                            marginTop: 9,
                                            padding: '4px 8px',
                                            borderRadius: 20,
                                            background: `${statusColors[plan.approval_status]}15`,
                                            color: statusColors[plan.approval_status],
                                            fontSize: 11,
                                            fontWeight: 700,
                                        }}>
                                            {statusLabels[plan.approval_status]}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    </section>

                    {selectedPlan && (
                        <section style={{ display: 'grid', gap: 14 }}>
                            <div style={cardStyle}>
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'flex-start',
                                    gap: 12,
                                    flexWrap: 'wrap',
                                }}>
                                    <div>
                                        <div style={{
                                            color: '#64748b',
                                            fontSize: 11,
                                            fontWeight: 700,
                                            letterSpacing: '.06em',
                                        }}>
                                            PLAN DETAILS
                                        </div>
                                        <h3 style={{
                                            margin: '9px 0 7px',
                                            color: '#172033',
                                            fontSize: 19,
                                        }}>
                                            {selectedPlan.name}
                                        </h3>
                                        <p style={{ margin: 0, color: '#8993a5', fontSize: 12 }}>
                                            Created {formatDate(selectedPlan.created_at)}
                                        </p>
                                    </div>
                                    <span style={{
                                        padding: '7px 11px',
                                        borderRadius: 20,
                                        background: `${statusColors[selectedPlan.approval_status]}15`,
                                        color: statusColors[selectedPlan.approval_status],
                                        fontSize: 12,
                                        fontWeight: 700,
                                    }}>
                                        {statusLabels[selectedPlan.approval_status]}
                                    </span>
                                </div>

                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                                    gap: 12,
                                    marginTop: 22,
                                }}>
                                    <Info label="Strategy" value={formatLabel(selectedPlan.strategy)} />
                                    <Info label="Feasibility" value={formatLabel(selectedPlan.feasibility_status)} />
                                    <Info label="Simulation" value={summary.scenario_name ?? 'Linked simulation'} />
                                </div>

                                <div style={{ marginTop: 20 }}>
                                    <h4 style={sectionTitle}>Affected asset</h4>
                                    <div style={{
                                        padding: 13,
                                        borderRadius: 9,
                                        background: '#f7f9fc',
                                        color: '#344054',
                                        fontSize: 13,
                                    }}>
                                        <strong>{affectedAsset.name ?? 'Asset unavailable'}</strong>
                                        <div style={{ marginTop: 5, color: '#8993a5', fontSize: 11 }}>
                                            {affectedAsset.type ?? 'Unknown type'}
                                            {affectedAsset.id ? ` Â· ${affectedAsset.id}` : ''}
                                        </div>
                                    </div>
                                </div>
                            </div>


                            <div style={cardStyle}>
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 12,
                                    marginBottom: 12,
                                }}>
                                    <div>
                                        <h4 style={sectionTitle}>AI-Generated Recovery Candidates</h4>
                                        <p style={{
                                            margin: '6px 0 0',
                                            color: '#8993a5',
                                            fontSize: 12,
                                            lineHeight: 1.7,
                                        }}>
                                            Gemini analyzes the saved simulation evidence to suggest
                                            additional recovery approaches. These are suggestions,
                                            not verified or approved recovery plans.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => void generateAICandidates()}
                                        disabled={aiLoading || !selectedPlan?.simulation_run_id}
                                        style={{
                                            ...buttonStyle,
                                            background: '#3978ed',
                                            color: '#fff',
                                            borderColor: '#3978ed',
                                            opacity: aiLoading ? 0.6 : 1,
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 8,
                                        }}
                                    >
                                        {aiLoading ? (
                                            <>
                                                <Loader2 size={15} />
                                                Generating...
                                            </>
                                        ) : (
                                            <>
                                                <RefreshCw size={15} />
                                                {aiCandidatesRunId === selectedPlan?.simulation_run_id
                                                    ? 'Regenerate AI candidates'
                                                    : 'Generate AI candidates'}
                                            </>
                                        )}
                                    </button>
                                </div>

                                {aiError && (
                                    <div style={{
                                        padding: 12,
                                        borderRadius: 8,
                                        background: '#fef3f2',
                                        color: '#b42318',
                                        fontSize: 12,
                                        lineHeight: 1.6,
                                    }}>
                                        {aiError}
                                    </div>
                                )}

                                {aiCandidatesRunId === selectedPlan?.simulation_run_id &&
                                    aiCandidates.length > 0 && (
                                        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
                                            {aiCandidates.map((candidate, index) => (
                                                <div
                                                    key={`${candidate.title}-${index}`}
                                                    style={{
                                                        padding: 15,
                                                        border: '1px solid #dbe5f3',
                                                        borderRadius: 10,
                                                        background: '#fcfdff',
                                                    }}
                                                >
                                                    <div style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        flexWrap: 'wrap',
                                                        gap: 8,
                                                    }}>
                                                        <strong style={{
                                                            color: '#253047',
                                                            fontSize: 14,
                                                        }}>
                                                            {candidate.title}
                                                        </strong>

                                                        <span style={{
                                                            padding: '4px 9px',
                                                            borderRadius: 20,
                                                            background: '#eff6ff',
                                                            color: '#1d4ed8',
                                                            fontSize: 10,
                                                            fontWeight: 700,
                                                            textTransform: 'uppercase',
                                                        }}>
                                                            {candidate.priority} priority
                                                        </span>
                                                    </div>

                                                    <p style={{
                                                        color: '#475467',
                                                        fontSize: 12,
                                                        lineHeight: 1.7,
                                                        margin: '10px 0',
                                                    }}>
                                                        {candidate.action}
                                                    </p>

                                                    <p style={{
                                                        color: '#344054',
                                                        fontSize: 12,
                                                        lineHeight: 1.7,
                                                    }}>
                                                        <strong>Rationale:</strong> {candidate.rationale}
                                                    </p>

                                                    <p style={{
                                                        color: '#344054',
                                                        fontSize: 12,
                                                        lineHeight: 1.7,
                                                    }}>
                                                        <strong>Risk:</strong> {candidate.risk}
                                                    </p>

                                                    {candidate.evidence_used?.length > 0 && (
                                                        <div style={{ marginTop: 12 }}>
                                                            <strong style={{ fontSize: 11, color: '#16845b' }}>
                                                                Evidence used
                                                            </strong>
                                                            <ul style={{
                                                                margin: '6px 0',
                                                                paddingLeft: 19,
                                                                color: '#475467',
                                                                fontSize: 11,
                                                                lineHeight: 1.8,
                                                            }}>
                                                                {candidate.evidence_used.map((item, i) => (
                                                                    <li key={i}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {candidate.evidence_gaps?.length > 0 && (
                                                        <div style={{
                                                            marginTop: 10,
                                                            padding: 10,
                                                            borderRadius: 7,
                                                            background: '#fff7ed',
                                                        }}>
                                                            <strong style={{ fontSize: 11, color: '#9a3412' }}>
                                                                Evidence gaps
                                                            </strong>
                                                            <ul style={{
                                                                margin: '6px 0 0',
                                                                paddingLeft: 19,
                                                                color: '#7c2d12',
                                                                fontSize: 11,
                                                                lineHeight: 1.8,
                                                            }}>
                                                                {candidate.evidence_gaps.map((item, i) => (
                                                                    <li key={i}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {candidate.required_validations?.length > 0 && (
                                                        <div style={{ marginTop: 10 }}>
                                                            <strong style={{ fontSize: 11, color: '#344054' }}>
                                                                Required validations
                                                            </strong>
                                                            <ul style={{
                                                                margin: '6px 0 0',
                                                                paddingLeft: 19,
                                                                color: '#667085',
                                                                fontSize: 11,
                                                                lineHeight: 1.8,
                                                            }}>
                                                                {candidate.required_validations.map((item, i) => (
                                                                    <li key={i}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}
                                                    <button
                                                        type="button"
                                                        disabled={processing || !canCreateOrSubmit || selectedPlan?.approval_status !== 'draft'}
                                                        onClick={() => useAICandidateAsDraft(candidate)}
                                                        style={{
                                                            marginTop: 14,
                                                            padding: '9px 14px',
                                                            border: 'none',
                                                            borderRadius: 7,
                                                            background: processing ? '#98a2b3' : '#2563eb',
                                                            color: '#ffffff',
                                                            fontSize: 12,
                                                            fontWeight: 600,
                                                            cursor: processing ? 'not-allowed' : 'pointer',
                                                        }}
                                                    >
                                                        Use as draft strategy
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                {aiCandidatesRunId !== selectedPlan?.simulation_run_id &&
                                    !aiLoading && !aiError && (
                                        <p style={{
                                            margin: '12px 0 0',
                                            color: '#8993a5',
                                            fontSize: 12,
                                        }}>
                                            Generate candidates to request AI analysis of this simulation.
                                        </p>
                                    )}
                            </div>
                            <div style={cardStyle}>
                                <div style={{ marginBottom: 17 }}>
                                    <h4 style={sectionTitle}>Recovery Strategy Options</h4>
                                    <p style={{
                                        margin: '6px 0 0',
                                        color: '#8993a5',
                                        fontSize: 12,
                                        lineHeight: 1.7,
                                    }}>
                                        RIPPLE generates possible recovery approaches using recorded
                                        simulation evidence. Select one approach after reviewing its
                                        evidence and outstanding validation requirements.
                                    </p>
                                </div>

                                {strategies.length === 0 ? (
                                    <p style={{ color: '#8993a5', fontSize: 13 }}>
                                        No recovery strategies could be generated.
                                    </p>
                                ) : (
                                    <div style={{ display: 'grid', gap: 12 }}>
                                        {strategies.map(strategy => {
                                            const isSelected = selectedPlan.strategy === strategy.title

                                            return (
                                                <div key={strategy.id} style={{
                                                    padding: 15,
                                                    border: `1px solid ${isSelected ? '#3978ed' : '#e6ebf2'}`,
                                                    borderRadius: 10,
                                                    background: isSelected ? '#f5f8ff' : '#fcfdff',
                                                }}>
                                                    <div style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        flexWrap: 'wrap',
                                                        gap: 10,
                                                    }}>
                                                        <strong style={{ color: '#253047', fontSize: 14 }}>
                                                            {strategy.title}
                                                        </strong>

                                                        <span style={{
                                                            padding: '4px 9px',
                                                            borderRadius: 20,
                                                            background: strategy.feasibility === 'needs_validation'
                                                                ? '#fff4e5'
                                                                : '#fef3f2',
                                                            color: strategy.feasibility === 'needs_validation'
                                                                ? '#b45309'
                                                                : '#b42318',
                                                            fontSize: 10,
                                                            fontWeight: 700,
                                                        }}>
                                                            {strategy.feasibility === 'needs_validation'
                                                                ? 'Needs validation'
                                                                : 'Insufficient evidence'}
                                                        </span>
                                                    </div>

                                                    <p style={{
                                                        margin: '10px 0',
                                                        color: '#475467',
                                                        fontSize: 12,
                                                        lineHeight: 1.7,
                                                    }}>
                                                        {strategy.description}
                                                    </p>

                                                    <div style={{
                                                        padding: 11,
                                                        background: '#f1f5f9',
                                                        borderRadius: 7,
                                                        marginBottom: 10,
                                                    }}>
                                                        <p style={{
                                                            margin: 0,
                                                            color: '#344054',
                                                            fontSize: 11,
                                                            lineHeight: 1.7,
                                                        }}>
                                                            <strong>Simulation evidence:</strong> {strategy.evidence}
                                                        </p>
                                                    </div>

                                                    {/* Evidence coverage and ranking */}
                                                    <div style={{
                                                        display: 'grid',
                                                        gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                                                        gap: 10,
                                                        marginBottom: 12,
                                                    }}>
                                                        <div style={{
                                                            padding: 11,
                                                            borderRadius: 8,
                                                            background: '#f1f5f9',
                                                        }}>
                                                            <div style={{
                                                                color: '#667085',
                                                                fontSize: 10,
                                                                fontWeight: 600,
                                                            }}>
                                                                EVIDENCE RANK
                                                            </div>
                                                            <div style={{
                                                                marginTop: 4,
                                                                color: '#253047',
                                                                fontSize: 19,
                                                                fontWeight: 700,
                                                            }}>
                                                                #{strategy.rank}
                                                            </div>
                                                        </div>

                                                        <div style={{
                                                            padding: 11,
                                                            borderRadius: 8,
                                                            background: '#f1f5f9',
                                                        }}>
                                                            <div style={{
                                                                color: '#667085',
                                                                fontSize: 10,
                                                                fontWeight: 600,
                                                            }}>
                                                                EVIDENCE COVERAGE
                                                            </div>
                                                            <div style={{
                                                                marginTop: 4,
                                                                color: '#253047',
                                                                fontSize: 19,
                                                                fontWeight: 700,
                                                            }}>
                                                                {strategy.evidenceScore}%
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div style={{
                                                        padding: 11,
                                                        borderRadius: 7,
                                                        background: '#eff6ff',
                                                        marginBottom: 12,
                                                    }}>
                                                        <p style={{
                                                            margin: 0,
                                                            color: '#344054',
                                                            fontSize: 11,
                                                            lineHeight: 1.7,
                                                        }}>
                                                            <strong>Why this ranking?</strong>{' '}
                                                            {strategy.rankingReason}
                                                        </p>
                                                    </div>

                                                    {strategy.missingEvidence.length > 0 && (
                                                        <div style={{
                                                            padding: 11,
                                                            borderRadius: 7,
                                                            background: '#fff7ed',
                                                            marginBottom: 12,
                                                        }}>
                                                            <p style={{
                                                                margin: '0 0 7px',
                                                                color: '#9a3412',
                                                                fontSize: 11,
                                                                fontWeight: 700,
                                                            }}>
                                                                Missing evidence
                                                            </p>

                                                            <ul style={{
                                                                margin: 0,
                                                                paddingLeft: 19,
                                                                color: '#7c2d12',
                                                                fontSize: 11,
                                                                lineHeight: 1.8,
                                                            }}>
                                                                {strategy.missingEvidence.map((item, index) => (
                                                                    <li key={index}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    <p style={{
                                                        margin: '0 0 7px',
                                                        color: '#475467',
                                                        fontSize: 11,
                                                        fontWeight: 700,
                                                    }}>
                                                        Validation required
                                                    </p>

                                                    <ul style={{
                                                        margin: '0 0 13px',
                                                        paddingLeft: 19,
                                                        color: '#667085',
                                                        fontSize: 11,
                                                        lineHeight: 1.8,
                                                    }}>
                                                        {strategy.requiredChecks.map((check, index) => (
                                                            <li key={index}>{check}</li>
                                                        ))}
                                                    </ul>

                                                    {canCreateOrSubmit &&
                                                        selectedPlan.approval_status === 'draft' &&
                                                        selectedPlan.created_by === user?.id && (
                                                            <button
                                                                type="button"
                                                                disabled={processing}
                                                                onClick={() => void selectRecoveryStrategy(strategy)}
                                                                style={{
                                                                    ...buttonStyle,
                                                                    background: isSelected ? '#16845b' : '#3978ed',
                                                                    color: '#fff',
                                                                    borderColor: isSelected ? '#16845b' : '#3978ed',
                                                                    opacity: processing ? 0.6 : 1,
                                                                }}
                                                            >
                                                                {processing
                                                                    ? 'Saving...'
                                                                    : isSelected
                                                                        ? 'âœ“ Selected strategy'
                                                                        : 'Select this strategy'}
                                                            </button>
                                                        )}

                                                    {isSelected && (
                                                        <p style={{
                                                            margin: '10px 0 0',
                                                            color: '#16845b',
                                                            fontSize: 11,
                                                            fontWeight: 600,
                                                        }}>
                                                            This is the strategy currently saved to this recovery plan.
                                                        </p>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>


                            <div style={cardStyle}>
                                <div style={{ marginBottom: 17 }}>
                                    <h4 style={sectionTitle}>Suggested execution tasks</h4>
                                    <p style={{
                                        margin: '6px 0 0',
                                        color: '#8993a5',
                                        fontSize: 12,
                                        lineHeight: 1.7,
                                    }}>
                                        Suggested operational tasks that can be added to the recovery
                                        action list. These are execution tasks, not separate recovery strategies.
                                    </p>
                                </div>

                                {recommendations.length === 0 ? (
                                    <p style={{ color: '#8993a5', fontSize: 13 }}>
                                        No recommendations are available for this plan.
                                    </p>
                                ) : (
                                    <div style={{ display: 'grid', gap: 12 }}>
                                        {recommendations.map((recommendation) => {
                                            const alreadyExists = actions.some(
                                                (action) =>
                                                    action.title.trim().toLowerCase() ===
                                                    recommendation.title.trim().toLowerCase(),
                                            )

                                            const priorityColor =
                                                recommendation.priority === 'critical' ? '#b42318' :
                                                    recommendation.priority === 'high' ? '#d97706' :
                                                        recommendation.priority === 'medium' ? '#3978ed' :
                                                            '#64748b'

                                            return (
                                                <div key={recommendation.id} style={{
                                                    padding: 15,
                                                    border: '1px solid #e6ebf2',
                                                    borderRadius: 10,
                                                    background: '#fcfdff',
                                                }}>
                                                    <div style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'flex-start',
                                                        flexWrap: 'wrap',
                                                        gap: 10,
                                                    }}>
                                                        <strong style={{ color: '#253047', fontSize: 14 }}>
                                                            {recommendation.title}
                                                        </strong>
                                                        <span style={{
                                                            padding: '4px 9px',
                                                            borderRadius: 20,
                                                            background: `${priorityColor}15`,
                                                            color: priorityColor,
                                                            fontSize: 10,
                                                            fontWeight: 700,
                                                            textTransform: 'uppercase',
                                                        }}>
                                                            {recommendation.priority}
                                                        </span>
                                                    </div>

                                                    <p style={{
                                                        margin: '10px 0',
                                                        color: '#475467',
                                                        fontSize: 12,
                                                        lineHeight: 1.7,
                                                    }}>
                                                        {recommendation.description}
                                                    </p>

                                                    <div style={{
                                                        padding: 11,
                                                        background: '#f1f5f9',
                                                        borderRadius: 7,
                                                        marginBottom: 9,
                                                    }}>
                                                        <p style={{
                                                            margin: 0,
                                                            color: '#344054',
                                                            fontSize: 11,
                                                            lineHeight: 1.7,
                                                        }}>
                                                            <strong>Why recommended:</strong> {recommendation.reason}
                                                        </p>
                                                        <p style={{
                                                            margin: '6px 0 0',
                                                            color: '#475467',
                                                            fontSize: 11,
                                                            lineHeight: 1.7,
                                                        }}>
                                                            <strong>Simulation evidence:</strong> {recommendation.evidence}
                                                        </p>
                                                    </div>

                                                    <p style={{
                                                        margin: '0 0 12px',
                                                        color: '#8a641b',
                                                        fontSize: 11,
                                                        lineHeight: 1.7,
                                                    }}>
                                                        <strong>Verify before acting:</strong> {recommendation.confirmation}
                                                    </p>

                                                    {canCreateOrSubmit && (
                                                        <button
                                                            type="button"
                                                            disabled={alreadyExists || addingRecommendationId !== null}
                                                            onClick={() => void addRecommendedAction(recommendation)}
                                                            style={{
                                                                ...buttonStyle,
                                                                fontSize: 11,
                                                                padding: '8px 12px',
                                                                opacity: alreadyExists || addingRecommendationId !== null ? 0.55 : 1,
                                                                cursor: alreadyExists || addingRecommendationId !== null ? 'not-allowed' : 'pointer',
                                                            }}
                                                        >
                                                            {addingRecommendationId === recommendation.id
                                                                ? 'Adding...'
                                                                : alreadyExists ? 'Already added' : 'Add to plan'}
                                                        </button>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>

                            <div style={cardStyle}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: 12,
                                }}>
                                    <div>
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 8,
                                            color: '#64748b',
                                            fontSize: 11,
                                            fontWeight: 700,
                                            letterSpacing: '.06em',
                                        }}>
                                            <ClipboardList size={15} />
                                            EXECUTION MANAGEMENT
                                        </div>
                                        <h4 style={{
                                            margin: '8px 0 0',
                                            color: '#253047',
                                            fontSize: 16,
                                        }}>
                                            Recovery actions
                                        </h4>
                                        <p style={{
                                            margin: '5px 0 0',
                                            color: '#8993a5',
                                            fontSize: 12,
                                        }}>
                                            Define and track the work required to respond to this disruption.
                                        </p>
                                    </div>

                                    {canCreateOrSubmit && (
                                        <button
                                            type="button"
                                            style={{
                                                ...buttonStyle,
                                                color: '#fff',
                                                background: '#3978ed',
                                                borderColor: '#3978ed',
                                            }}
                                            onClick={() => {
                                                setEditingActionId(null)
                                                setActionForm(initialActionForm)
                                                setShowActionForm(true)
                                                setError('')
                                                setNotice('')
                                            }}
                                        >
                                            <Plus size={15} />
                                            Add action
                                        </button>
                                    )}
                                </div>

                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                                    gap: 10,
                                    marginTop: 20,
                                }}>
                                    <Info label="Total actions" value={actions.length} />
                                    <Info label="Not started" value={actions.filter((a) => a.status === 'pending').length} />
                                    <Info label="In progress" value={actions.filter((a) => a.status === 'in_progress').length} />
                                    <Info label="Blocked" value={actions.filter((a) => a.status === 'blocked').length} />
                                    <Info label="Completed" value={completedActions} />
                                </div>

                                <div style={{ marginTop: 17 }}>
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        color: '#667085',
                                        fontSize: 12,
                                        marginBottom: 8,
                                    }}>
                                        <strong>Action completion</strong>
                                        <strong>{actionProgress}%</strong>
                                    </div>
                                    <div style={{
                                        height: 8,
                                        borderRadius: 20,
                                        background: '#edf1f6',
                                        overflow: 'hidden',
                                    }}>
                                        <div style={{
                                            width: `${actionProgress}%`,
                                            height: '100%',
                                            borderRadius: 20,
                                            background: '#16845b',
                                            transition: 'width .2s ease',
                                        }} />
                                    </div>
                                    <p style={{
                                        margin: '7px 0 0',
                                        color: '#8993a5',
                                        fontSize: 11,
                                    }}>
                                        Based on completed actions only. This is not a prediction of operational recovery.
                                    </p>
                                </div>

                                {showActionForm && (
                                    <div style={{
                                        marginTop: 20,
                                        padding: 16,
                                        border: '1px solid #dce5f2',
                                        borderRadius: 11,
                                        background: '#f9fbff',
                                    }}>
                                        <h4 style={{ ...sectionTitle, marginBottom: 16 }}>
                                            {editingActionId ? 'Edit recovery action' : 'New recovery action'}
                                        </h4>

                                        <div style={{ display: 'grid', gap: 14 }}>
                                            <div>
                                                <label style={fieldLabel} htmlFor="action-title">
                                                    Action title *
                                                </label>
                                                <input
                                                    id="action-title"
                                                    style={inputStyle}
                                                    value={actionForm.title}
                                                    onChange={(event) => setActionForm((current) => ({
                                                        ...current,
                                                        title: event.target.value,
                                                    }))}
                                                    placeholder="e.g. Identify an alternate copper wire supplier"
                                                    maxLength={200}
                                                />
                                            </div>

                                            <div>
                                                <label style={fieldLabel} htmlFor="action-description">
                                                    Description
                                                </label>
                                                <textarea
                                                    id="action-description"
                                                    style={{ ...inputStyle, resize: 'vertical' }}
                                                    rows={3}
                                                    value={actionForm.description}
                                                    onChange={(event) => setActionForm((current) => ({
                                                        ...current,
                                                        description: event.target.value,
                                                    }))}
                                                    placeholder="Describe the work required, verification steps and expected outcome..."
                                                />
                                            </div>

                                            <div style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                                                gap: 12,
                                            }}>
                                                <div>
                                                    <label style={fieldLabel} htmlFor="action-priority">Priority</label>
                                                    <select
                                                        id="action-priority"
                                                        style={inputStyle}
                                                        value={actionForm.priority}
                                                        onChange={(event) => setActionForm((current) => ({
                                                            ...current,
                                                            priority: event.target.value as ActionPriority,
                                                        }))}
                                                    >
                                                        <option value="low">Low</option>
                                                        <option value="medium">Medium</option>
                                                        <option value="high">High</option>
                                                        <option value="critical">Critical</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label style={fieldLabel} htmlFor="action-status">Status</label>
                                                    <select
                                                        id="action-status"
                                                        style={inputStyle}
                                                        value={actionForm.status}
                                                        onChange={(event) => setActionForm((current) => ({
                                                            ...current,
                                                            status: event.target.value as ActionStatus,
                                                        }))}
                                                    >
                                                        <option value="pending">Not started</option>
                                                        <option value="in_progress">In progress</option>
                                                        <option value="blocked">Blocked</option>
                                                        <option value="completed">Completed</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <div style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                                                gap: 12,
                                            }}>
                                                <div>
                                                    <label style={fieldLabel} htmlFor="action-assignee">
                                                        <User size={13} style={{ verticalAlign: 'middle' }} /> Assigned workspace member
                                                    </label>

                                                    <select
                                                        id="action-assignee"
                                                        style={inputStyle}
                                                        value={actionForm.assigned_to}
                                                        disabled={membersLoading}
                                                        onChange={(event) => setActionForm((current) => ({
                                                            ...current,
                                                            assigned_to: event.target.value,
                                                        }))}
                                                    >
                                                        <option value="">
                                                            {membersLoading ? 'Loading members...' : 'Unassigned'}
                                                        </option>

                                                        {editingActionId &&
                                                            actionForm.assigned_to &&
                                                            !members.some((member) => member.user_id === actionForm.assigned_to) && (
                                                                <option value={actionForm.assigned_to}>
                                                                    Previously assigned member
                                                                </option>
                                                            )}

                                                        {members.map((member) => (
                                                            <option key={member.membership_id} value={member.user_id}>
                                                                {member.display_name || member.email || 'Unnamed member'}
                                                                {member.email ? ` (${member.email})` : ''}
                                                                {' Â· '}
                                                                {formatLabel(member.role)}
                                                            </option>
                                                        ))}
                                                    </select>

                                                    <p style={{
                                                        margin: '6px 0 0',
                                                        color: membersError ? '#b42318' : '#8993a5',
                                                        fontSize: 10,
                                                    }}>
                                                        {membersError
                                                            ? 'Could not load workspace members. Use Refresh to try again.'
                                                            : membersLoading
                                                                ? 'Loading active workspace members...'
                                                                : 'Choose an active member of this workspace. Leave unassigned if nobody is responsible yet.'}
                                                    </p>
                                                </div>

                                                <div>
                                                    <label style={fieldLabel} htmlFor="action-deadline">
                                                        <CalendarDays size={13} style={{ verticalAlign: 'middle' }} /> Deadline
                                                    </label>
                                                    <input
                                                        id="action-deadline"
                                                        type="date"
                                                        style={inputStyle}
                                                        value={actionForm.due_date}
                                                        onChange={(event) => setActionForm((current) => ({
                                                            ...current,
                                                            due_date: event.target.value,
                                                        }))}
                                                    />
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9 }}>
                                                <button
                                                    type="button"
                                                    style={{
                                                        ...buttonStyle,
                                                        background: '#3978ed',
                                                        color: '#fff',
                                                        borderColor: '#3978ed',
                                                    }}
                                                    disabled={processing || membersLoading}
                                                    onClick={() => void saveAction()}
                                                >
                                                    {processing ? <Loader2 size={15} /> : <Save size={15} />}
                                                    {editingActionId ? 'Save changes' : 'Create action'}
                                                </button>

                                                <button
                                                    type="button"
                                                    style={buttonStyle}
                                                    disabled={processing}
                                                    onClick={resetActionForm}
                                                >
                                                    <Ban size={15} />
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div style={{ marginTop: 20 }}>
                                    {actionsLoading ? (
                                        <div style={{ padding: 25, textAlign: 'center' }}>
                                            <Loader2 size={22} className="sim-spin" style={{ color: '#3978ed' }} />
                                            <p style={{ color: '#8993a5', fontSize: 12 }}>Loading recovery actions...</p>
                                        </div>
                                    ) : actions.length === 0 ? (
                                        <div style={{
                                            padding: '30px 16px',
                                            textAlign: 'center',
                                            background: '#f7f9fc',
                                            borderRadius: 10,
                                        }}>
                                            <ClipboardList size={27} style={{ color: '#94a3b8' }} />
                                            <h4 style={{
                                                margin: '10px 0 5px',
                                                color: '#344054',
                                                fontSize: 14,
                                            }}>
                                                No recovery actions yet
                                            </h4>
                                            <p style={{
                                                margin: 0,
                                                color: '#8993a5',
                                                fontSize: 12,
                                                lineHeight: 1.7,
                                            }}>
                                                Add the first action to turn this simulation assessment into an actionable recovery plan.
                                            </p>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'grid', gap: 11 }}>
                                            {actions.map((action) => (
                                                <div key={action.id} style={{
                                                    padding: 15,
                                                    border: '1px solid #e6ebf2',
                                                    borderRadius: 11,
                                                    background: '#fff',
                                                }}>
                                                    <div style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'flex-start',
                                                        gap: 12,
                                                        flexWrap: 'wrap',
                                                    }}>
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <strong style={{
                                                                display: 'block',
                                                                color: '#253047',
                                                                fontSize: 13,
                                                                lineHeight: 1.5,
                                                            }}>
                                                                {action.title}
                                                            </strong>

                                                            {action.description && (
                                                                <p style={{
                                                                    margin: '7px 0 0',
                                                                    color: '#667085',
                                                                    fontSize: 12,
                                                                    lineHeight: 1.7,
                                                                    whiteSpace: 'pre-wrap',
                                                                }}>
                                                                    {action.description}
                                                                </p>
                                                            )}

                                                            {getCurrentRecommendation(action) && (
                                                                <div style={{
                                                                    marginTop: 12,
                                                                    padding: 11,
                                                                    borderRadius: 8,
                                                                    background: '#f0f7ff',
                                                                    border: '1px solid #d7e9ff',
                                                                }}>
                                                                    <strong style={{
                                                                        display: 'block',
                                                                        color: '#245b91',
                                                                        fontSize: 11,
                                                                        marginBottom: 7,
                                                                    }}>
                                                                        Latest simulation evidence
                                                                    </strong>

                                                                    <p style={{
                                                                        margin: '0 0 6px',
                                                                        color: '#475467',
                                                                        fontSize: 11,
                                                                        lineHeight: 1.6,
                                                                    }}>
                                                                        <strong>Reason: </strong>
                                                                        {getCurrentRecommendation(action)?.reason}
                                                                    </p>

                                                                    <p style={{
                                                                        margin: '0 0 6px',
                                                                        color: '#475467',
                                                                        fontSize: 11,
                                                                        lineHeight: 1.6,
                                                                    }}>
                                                                        <strong>Evidence: </strong>
                                                                        {getCurrentRecommendation(action)?.evidence}
                                                                    </p>

                                                                    <p style={{
                                                                        margin: 0,
                                                                        color: '#475467',
                                                                        fontSize: 11,
                                                                        lineHeight: 1.6,
                                                                    }}>
                                                                        <strong>Confirmation required: </strong>
                                                                        {getCurrentRecommendation(action)?.confirmation}
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                                            <span style={{
                                                                padding: '4px 8px',
                                                                borderRadius: 20,
                                                                background: `${priorityColors[action.priority]}15`,
                                                                color: priorityColors[action.priority],
                                                                fontSize: 10,
                                                                fontWeight: 700,
                                                                textTransform: 'capitalize',
                                                            }}>
                                                                {action.priority}
                                                            </span>
                                                            <span style={{
                                                                padding: '4px 8px',
                                                                borderRadius: 20,
                                                                background: `${actionStatusColors[action.status]}15`,
                                                                color: actionStatusColors[action.status],
                                                                fontSize: 10,
                                                                fontWeight: 700,
                                                            }}>
                                                                {actionStatusLabels[action.status]}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div style={{
                                                        display: 'flex',
                                                        flexWrap: 'wrap',
                                                        gap: 14,
                                                        marginTop: 13,
                                                        color: '#8993a5',
                                                        fontSize: 11,
                                                    }}>
                                                        <span>
                                                            <CalendarDays size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                                            {formatDateOnly(action.due_date)}
                                                        </span>
                                                        <span>
                                                            <User size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                                            {getMemberLabel(action.assigned_to)}
                                                        </span>
                                                        {action.completed_at && (
                                                            <span>
                                                                <CheckCircle2 size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                                                Completed {formatDate(action.completed_at)}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div style={{
                                                        display: 'flex',
                                                        flexWrap: 'wrap',
                                                        alignItems: 'center',
                                                        gap: 8,
                                                        marginTop: 13,
                                                        paddingTop: 12,
                                                        borderTop: '1px solid #eef1f5',
                                                    }}>
                                                        {canCreateOrSubmit && (
                                                            <>
                                                                <label htmlFor={`status-${action.id}`} style={{
                                                                    color: '#667085',
                                                                    fontSize: 11,
                                                                    fontWeight: 600,
                                                                }}>
                                                                    Update status
                                                                </label>
                                                                <select
                                                                    id={`status-${action.id}`}
                                                                    value={action.status}
                                                                    disabled={processing}
                                                                    onChange={(event) => void updateActionStatus(
                                                                        action,
                                                                        event.target.value as ActionStatus,
                                                                    )}
                                                                    style={{
                                                                        ...inputStyle,
                                                                        width: 'auto',
                                                                        padding: '7px 9px',
                                                                        fontSize: 11,
                                                                    }}
                                                                >
                                                                    <option value="pending">Not started</option>
                                                                    <option value="in_progress">In progress</option>
                                                                    <option value="blocked">Blocked</option>
                                                                    <option value="completed">Completed</option>
                                                                </select>

                                                                <div style={{ flex: 1 }} />

                                                                <button
                                                                    type="button"
                                                                    title="Edit action"
                                                                    style={{ ...buttonStyle, padding: '7px 9px' }}
                                                                    disabled={processing}
                                                                    onClick={() => startEditingAction(action)}
                                                                >
                                                                    <Pencil size={13} />
                                                                    Edit
                                                                </button>
                                                            </>
                                                        )}

                                                        {['owner', 'admin'].includes(role) && (
                                                            <button
                                                                type="button"
                                                                title="Delete action"
                                                                style={{
                                                                    ...buttonStyle,
                                                                    padding: '7px 9px',
                                                                    color: '#c24141',
                                                                }}
                                                                disabled={processing}
                                                                onClick={() => void deleteAction(action)}
                                                            >
                                                                <Trash2 size={13} />
                                                                Delete
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div style={cardStyle}>
                                <h4 style={sectionTitle}>Simulation assessment</h4>
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                                    gap: 12,
                                }}>
                                    <Info label="Suppliers" value={networkCounts.suppliers ?? 'â€”'} />
                                    <Info label="Facilities" value={networkCounts.facilities ?? 'â€”'} />
                                    <Info label="Materials" value={networkCounts.materials ?? 'â€”'} />
                                    <Info label="Routes" value={networkCounts.routes ?? 'â€”'} />
                                    <Info label="Inventory records" value={networkCounts.inventory ?? 'â€”'} />
                                </div>

                                <div style={{ marginTop: 20 }}>
                                    <h4 style={sectionTitle}>Inventory snapshot</h4>
                                    <DataDisplay value={inventorySnapshot} />
                                </div>

                                {Boolean(summary.disruption) && (
                                    <div style={{ marginTop: 20 }}>
                                        <h4 style={sectionTitle}>Disruption details</h4>
                                        <DataDisplay value={summary.disruption} />
                                    </div>
                                )}
                                {Boolean(summary.facility_exposure) && (
                                    <div style={{ marginTop: 20 }}>
                                        <h4 style={sectionTitle}>Facility exposure</h4>
                                        <DataDisplay value={summary.facility_exposure} />
                                    </div>
                                )}
                                {Boolean(summary.supplier_material_dependency) && (
                                    <div style={{ marginTop: 20 }}>
                                        <h4 style={sectionTitle}>Supplier-material dependency</h4>
                                        <DataDisplay value={summary.supplier_material_dependency} />
                                    </div>
                                )}
                                {Boolean(summary.facility_risk_assessment) && (
                                    <div style={{ marginTop: 20 }}>
                                        <h4 style={sectionTitle}>Facility risk assessment</h4>
                                        <DataDisplay value={summary.facility_risk_assessment} />
                                    </div>
                                )}
                                {Array.isArray(summary.directly_affected_assets) &&
                                    summary.directly_affected_assets.length > 0 && (
                                        <div style={{ marginTop: 20 }}>
                                            <h4 style={sectionTitle}>Directly affected assets</h4>
                                            <DataDisplay value={summary.directly_affected_assets} />
                                        </div>
                                    )}
                            </div>

                            <div style={cardStyle}>
                                <h4 style={sectionTitle}>Assumptions and limitations</h4>
                                {selectedPlan.assumptions?.length ? (
                                    <ul style={{
                                        margin: 0,
                                        paddingLeft: 20,
                                        color: '#667085',
                                        fontSize: 12,
                                        lineHeight: 1.9,
                                    }}>
                                        {selectedPlan.assumptions.map((assumption, index) => (
                                            <li key={index}>{assumption}</li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p style={{ color: '#8993a5', fontSize: 12 }}>
                                        No assumptions recorded.
                                    </p>
                                )}
                            </div>

                            {selectedPlan.review_note && (
                                <div style={cardStyle}>
                                    <h4 style={sectionTitle}>Review note</h4>
                                    <p style={{
                                        margin: 0,
                                        color: '#667085',
                                        fontSize: 13,
                                        lineHeight: 1.7,
                                    }}>
                                        {selectedPlan.review_note}
                                    </p>
                                    {selectedPlan.reviewed_at && (
                                        <p style={{
                                            margin: '9px 0 0',
                                            color: '#8993a5',
                                            fontSize: 11,
                                        }}>
                                            Reviewed {formatDate(selectedPlan.reviewed_at)}
                                        </p>
                                    )}
                                </div>
                            )}

                            {selectedPlan.approval_status !== 'approved' &&
                                selectedPlan.approval_status !== 'rejected' && (
                                    <div style={cardStyle}>
                                        <h4 style={sectionTitle}>Review and approval</h4>
                                        <p style={{
                                            margin: '0 0 14px',
                                            color: '#7b8495',
                                            fontSize: 12,
                                            lineHeight: 1.7,
                                        }}>
                                            {selectedPlan.approval_status === 'draft'
                                                ? 'Submit this draft when it is ready for an owner or admin to review.'
                                                : 'An owner or admin can approve or reject this plan. The plan creator cannot approve their own plan.'}
                                        </p>

                                        <label htmlFor="recovery-decision-note" style={fieldLabel}>
                                            Review note
                                        </label>
                                        <textarea
                                            id="recovery-decision-note"
                                            value={decisionNote}
                                            onChange={(event) => setDecisionNote(event.target.value)}
                                            placeholder="Add a review note or rejection reason..."
                                            rows={3}
                                            style={{ ...inputStyle, resize: 'vertical' }}
                                        />

                                        <div style={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            gap: 9,
                                            marginTop: 13,
                                        }}>
                                            {selectedPlan.approval_status === 'draft' &&
                                                canCreateOrSubmit && (
                                                    <button
                                                        type="button"
                                                        style={{
                                                            ...buttonStyle,
                                                            color: '#fff',
                                                            background: '#3978ed',
                                                            borderColor: '#3978ed',
                                                        }}
                                                        disabled={processing}
                                                        onClick={() => void updatePlanStatus('pending')}
                                                    >
                                                        {processing ? <Loader2 size={15} /> : <Clock3 size={15} />}
                                                        Submit for review
                                                    </button>
                                                )}

                                            {selectedPlan.approval_status === 'pending' &&
                                                canApprove &&
                                                selectedPlan.created_by !== user?.id && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            style={{
                                                                ...buttonStyle,
                                                                color: '#fff',
                                                                background: '#16845b',
                                                                borderColor: '#16845b',
                                                            }}
                                                            disabled={processing}
                                                            onClick={() => void updatePlanStatus('approved')}
                                                        >
                                                            {processing ? <Loader2 size={15} /> : <CheckCircle2 size={15} />}
                                                            Approve plan
                                                        </button>
                                                        <button
                                                            type="button"
                                                            style={{
                                                                ...buttonStyle,
                                                                color: '#fff',
                                                                background: '#c24141',
                                                                borderColor: '#c24141',
                                                            }}
                                                            disabled={processing}
                                                            onClick={() => void updatePlanStatus('rejected')}
                                                        >
                                                            {processing ? <Loader2 size={15} /> : <XCircle size={15} />}
                                                            Reject plan
                                                        </button>
                                                    </>
                                                )}
                                        </div>
                                    </div>
                                )}

                            {selectedPlan.approval_status === 'pending' &&
                                canApprove &&
                                selectedPlan.created_by === user?.id && (
                                    <div style={{
                                        ...cardStyle,
                                        color: '#8a641b',
                                        background: '#fffbeb',
                                        borderColor: '#f2dfae',
                                        fontSize: 12,
                                    }}>
                                        You created this plan. A different owner or admin must review it.
                                    </div>
                                )}

                            <div style={{
                                color: '#8993a5',
                                fontSize: 11,
                                lineHeight: 1.7,
                            }}>
                                Recovery actions are operational tasks recorded by your team.
                                Their progress does not automatically represent actual
                                restoration of operations. Owners, deadlines and feasibility
                                must be verified by the workspace team.
                            </div>
                        </section>
                    )}
                </div>
            )}
        </div>
    )
}

function DataDisplay({
    value,
    depth = 0,
}: {
    value: unknown
    depth?: number
}) {
    if (value === null || value === undefined || value === '') {
        return (
            <p style={{ margin: 0, color: '#8993a5', fontSize: 12 }}>
                No information recorded.
            </p>
        )
    }

    if (Array.isArray(value)) {
        if (value.length === 0) {
            return (
                <p style={{ margin: 0, color: '#8993a5', fontSize: 12 }}>
                    No records available.
                </p>
            )
        }

        return (
            <div style={{ display: 'grid', gap: 10 }}>
                {value.map((item, index) => (
                    <div key={index} style={{
                        padding: 12,
                        borderRadius: 9,
                        background: depth === 0 ? '#f7f9fc' : '#fff',
                        border: '1px solid #e8edf4',
                    }}>
                        {typeof item === 'object' && item !== null ? (
                            <>
                                <div style={{
                                    marginBottom: 10,
                                    color: '#344054',
                                    fontSize: 12,
                                    fontWeight: 700,
                                }}>
                                    Record {index + 1}
                                </div>
                                <DataDisplay value={item} depth={depth + 1} />
                            </>
                        ) : (
                            <div style={{ color: '#475467', fontSize: 12, lineHeight: 1.6 }}>
                                {formatReadableValue(item)}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        )
    }

    if (typeof value === 'object' && value !== null) {
        const entries = Object.entries(value)

        if (entries.length === 0) {
            return (
                <p style={{ margin: 0, color: '#8993a5', fontSize: 12 }}>
                    No details recorded.
                </p>
            )
        }

        return (
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 9,
            }}>
                {entries.map(([key, item]) => {
                    const nested = typeof item === 'object' && item !== null

                    return (
                        <div key={key} style={{
                            gridColumn: nested ? '1 / -1' : undefined,
                            minWidth: 0,
                            padding: 11,
                            borderRadius: 8,
                            background: depth === 0 ? '#f7f9fc' : '#fff',
                            border: '1px solid #e8edf4',
                        }}>
                            <div style={{
                                marginBottom: nested ? 9 : 5,
                                color: '#8993a5',
                                fontSize: 10,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '.035em',
                            }}>
                                {formatLabel(key)}
                            </div>

                            {nested ? (
                                <DataDisplay value={item} depth={depth + 1} />
                            ) : (
                                <div style={{
                                    color: '#344054',
                                    fontSize: 12,
                                    lineHeight: 1.6,
                                    overflowWrap: 'anywhere',
                                    whiteSpace: 'pre-wrap',
                                }}>
                                    {formatReadableValue(item)}
                                </div>
                            )}
                        </div>
                    )
                })}
            </div>
        )
    }

    return (
        <div style={{
            color: '#475467',
            fontSize: 12,
            lineHeight: 1.7,
            overflowWrap: 'anywhere',
        }}>
            {formatReadableValue(value)}
        </div>
    )
}

function Info({
    label,
    value,
}: {
    label: string
    value: string | number
}) {
    return (
        <div style={{
            padding: 12,
            borderRadius: 9,
            background: '#f7f9fc',
            minWidth: 0,
        }}>
            <div style={{
                color: '#8993a5',
                fontSize: 11,
                marginBottom: 6,
                textTransform: 'capitalize',
            }}>
                {label}
            </div>
            <strong style={{
                color: '#344054',
                fontSize: 13,
                overflowWrap: 'anywhere',
                textTransform: 'capitalize',
            }}>
                {String(value)}
            </strong>
        </div>
    )
}

const sectionTitle: React.CSSProperties = {
    margin: '0 0 12px',
    color: '#344054',
    fontSize: 13,
    fontWeight: 700,
}


import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
    Building2,
    UserRound,
    Users,
    Save,
    RefreshCw,
    ShieldCheck,
    Clock3,
    AlertCircle,
    CheckCircle2,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import { useRippleAuth } from './auth/AuthContext'
import './settings.css'

type Membership = {
    membership_id: string
    user_id: string
    display_name: string
    email: string | null
    role: string
    is_active: boolean
    created_at: string
}

type ProfileForm = {
    display_name: string
    job_title: string
    timezone: string
}

type WorkspaceForm = {
    name: string
    industry: string
    country_code: string
    default_currency: string
}

type Tab = 'workspace' | 'profile' | 'team'

export default function Settings() {
    const {
        workspace,
        user,
        role,
        displayName,
        refreshWorkspaces,
    } = useRippleAuth()

    const [activeTab, setActiveTab] = useState<Tab>('workspace')

    const [workspaceForm, setWorkspaceForm] = useState<WorkspaceForm>({
        name: workspace.name,
        industry: workspace.industry ?? '',
        country_code: 'IN',
        default_currency: 'INR',
    })

    const [profileForm, setProfileForm] = useState<ProfileForm>({
        display_name: displayName,
        job_title: '',
        timezone: 'Asia/Kolkata',
    })

    const [members, setMembers] = useState<Membership[]>([])
    const [loading, setLoading] = useState(true)
    const [savingWorkspace, setSavingWorkspace] = useState(false)
    const [savingProfile, setSavingProfile] = useState(false)
    const [loadingMembers, setLoadingMembers] = useState(false)
    const [workspaceMessage, setWorkspaceMessage] = useState('')
    const [profileMessage, setProfileMessage] = useState('')
    const [error, setError] = useState('')

    const canManageWorkspace = role === 'owner' || role === 'admin'

    const loadSettings = useCallback(async (showLoading = true) => {
        if (showLoading) setLoading(true)

        const [
            { data: organization, error: organizationError },
            { data: profile, error: profileError },
        ] = await Promise.all([
            supabase
                .from('organizations')
                .select('name, industry, country_code, default_currency')
                .eq('id', workspace.id)
                .single(),
            supabase
                .from('profiles')
                .select('display_name, job_title, timezone')
                .eq('id', user.id)
                .maybeSingle(),
        ])

        setError('')

        if (organizationError) {
            setError(`Workspace settings: ${organizationError.message}`)
            setLoading(false)
            return
        }

        if (profileError) {
            setError(`Profile settings: ${profileError.message}`)
            setLoading(false)
            return
        }

        if (organization) {
            setWorkspaceForm({
                name: organization.name ?? '',
                industry: organization.industry ?? '',
                country_code: organization.country_code?.trim() ?? '',
                default_currency: organization.default_currency?.trim() ?? '',
            })
        }

        setProfileForm({
            display_name: profile?.display_name ?? displayName,
            job_title: profile?.job_title ?? '',
            timezone: profile?.timezone ?? 'Asia/Kolkata',
        })

        setLoading(false)
    }, [workspace.id, user.id, displayName])

    const loadMembers = useCallback(async (showLoading = true) => {
        if (showLoading) setLoadingMembers(true)

        setError('')

        const { data, error: memberError } = await supabase.rpc(
            'get_workspace_members',
            {
                p_organization_id: workspace.id,
            },
        )

        if (memberError) {
            setError(`Team members: ${memberError.message}`)
            setMembers([])
        } else {
            setMembers((data ?? []) as Membership[])
        }

        setLoadingMembers(false)
    }, [workspace.id])

    useEffect(() => {
        void Promise.resolve().then(() => loadSettings(false))
    }, [loadSettings])

    useEffect(() => {
        if (activeTab === 'team') {
            void Promise.resolve().then(() => loadMembers())
        }
    }, [activeTab, loadMembers])

    async function saveWorkspace(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setSavingWorkspace(true)
        setWorkspaceMessage('')
        setError('')

        if (!canManageWorkspace) {
            setError('Only workspace owners and admins can edit workspace settings.')
            setSavingWorkspace(false)
            return
        }

        const { error: updateError } = await supabase
            .from('organizations')
            .update({
                name: workspaceForm.name.trim(),
                industry: workspaceForm.industry.trim() || null,
                country_code: workspaceForm.country_code.trim().toUpperCase(),
                default_currency: workspaceForm.default_currency.trim().toUpperCase(),
            })
            .eq('id', workspace.id)

        if (updateError) {
            setError(updateError.message)
            setSavingWorkspace(false)
            return
        }

        await refreshWorkspaces()
        setWorkspaceMessage('Workspace settings saved successfully.')
        setSavingWorkspace(false)
    }

    async function saveProfile(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setSavingProfile(true)
        setProfileMessage('')
        setError('')

        const displayNameValue = profileForm.display_name.trim()

        if (!displayNameValue) {
            setError('Display name cannot be empty.')
            setSavingProfile(false)
            return
        }

        const { error: updateError } = await supabase
            .from('profiles')
            .upsert(
                {
                    id: user.id,
                    display_name: displayNameValue,
                    job_title: profileForm.job_title.trim() || null,
                    timezone: profileForm.timezone.trim() || null,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'id' },
            )

        if (updateError) {
            setError(updateError.message)
            setSavingProfile(false)
            return
        }

        await refreshWorkspaces()

        setProfileMessage('Your profile has been updated.')
        setSavingProfile(false)
    }

    if (loading) {
        return (
            <div className="settings-loading">
                <RefreshCw size={18} className="settings-spin" />
                Loading workspace settings...
            </div>
        )
    }

    return (
        <div className="settings-page">
            <div className="settings-intro">
                <div>
                    <span className="settings-eyebrow">WORKSPACE CONFIGURATION</span>
                    <h2>Manage your workspace</h2>
                    <p>
                        Update organization information, personal details, and review
                        workspace membership.
                    </p>
                </div>

                <div className="settings-role">
                    <ShieldCheck size={16} />
                    {role}
                </div>
            </div>

            <div className="settings-layout">
                <aside className="settings-tabs">
                    <button
                        className={activeTab === 'workspace' ? 'selected' : ''}
                        onClick={() => setActiveTab('workspace')}
                    >
                        <Building2 size={17} />
                        Workspace
                    </button>

                    <button
                        className={activeTab === 'profile' ? 'selected' : ''}
                        onClick={() => setActiveTab('profile')}
                    >
                        <UserRound size={17} />
                        My profile
                    </button>

                    <button
                        className={activeTab === 'team' ? 'selected' : ''}
                        onClick={() => setActiveTab('team')}
                    >
                        <Users size={17} />
                        Team members
                    </button>
                </aside>

                <div className="settings-main">
                    {error && (
                        <div className="settings-alert settings-error">
                            <AlertCircle size={17} />
                            <span>{error}</span>
                        </div>
                    )}

                    {activeTab === 'workspace' && (
                        <section className="settings-card">
                            <div className="settings-card-heading">
                                <div className="settings-card-icon">
                                    <Building2 size={19} />
                                </div>
                                <div>
                                    <h3>Workspace profile</h3>
                                    <p>Organization information and regional defaults.</p>
                                </div>
                            </div>

                            <form onSubmit={saveWorkspace}>
                                <div className="settings-field">
                                    <label htmlFor="workspace-name">Workspace name</label>
                                    <input
                                        id="workspace-name"
                                        value={workspaceForm.name}
                                        onChange={(event) =>
                                            setWorkspaceForm({
                                                ...workspaceForm,
                                                name: event.target.value,
                                            })
                                        }
                                        required
                                        maxLength={100}
                                        disabled={!canManageWorkspace}
                                    />
                                </div>

                                <div className="settings-field">
                                    <label htmlFor="workspace-industry">Industry</label>
                                    <input
                                        id="workspace-industry"
                                        value={workspaceForm.industry}
                                        onChange={(event) =>
                                            setWorkspaceForm({
                                                ...workspaceForm,
                                                industry: event.target.value,
                                            })
                                        }
                                        placeholder="e.g. Manufacturing"
                                        maxLength={100}
                                        disabled={!canManageWorkspace}
                                    />
                                </div>

                                <div className="settings-form-grid">
                                    <div className="settings-field">
                                        <label htmlFor="workspace-country">Country code</label>
                                        <input
                                            id="workspace-country"
                                            value={workspaceForm.country_code}
                                            onChange={(event) =>
                                                setWorkspaceForm({
                                                    ...workspaceForm,
                                                    country_code: event.target.value.toUpperCase(),
                                                })
                                            }
                                            placeholder="IN"
                                            maxLength={2}
                                            disabled={!canManageWorkspace}
                                        />
                                        <small>Use a two-letter country code.</small>
                                    </div>

                                    <div className="settings-field">
                                        <label htmlFor="workspace-currency">Default currency</label>
                                        <input
                                            id="workspace-currency"
                                            value={workspaceForm.default_currency}
                                            onChange={(event) =>
                                                setWorkspaceForm({
                                                    ...workspaceForm,
                                                    default_currency: event.target.value.toUpperCase(),
                                                })
                                            }
                                            placeholder="INR"
                                            maxLength={3}
                                            disabled={!canManageWorkspace}
                                        />
                                        <small>Use a three-letter currency code.</small>
                                    </div>
                                </div>

                                {!canManageWorkspace && (
                                    <p className="settings-note">
                                        Only workspace owners and admins can edit these details.
                                    </p>
                                )}

                                {workspaceMessage && (
                                    <div className="settings-success">
                                        <CheckCircle2 size={16} />
                                        {workspaceMessage}
                                    </div>
                                )}

                                <div className="settings-actions">
                                    <button
                                        type="submit"
                                        className="settings-save"
                                        disabled={!canManageWorkspace || savingWorkspace}
                                    >
                                        <Save size={16} />
                                        {savingWorkspace ? 'Saving...' : 'Save workspace'}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    {activeTab === 'profile' && (
                        <section className="settings-card">
                            <div className="settings-card-heading">
                                <div className="settings-card-icon">
                                    <UserRound size={19} />
                                </div>
                                <div>
                                    <h3>Personal profile</h3>
                                    <p>Manage the information associated with your account.</p>
                                </div>
                            </div>

                            <div className="settings-account">
                                <div className="settings-account-avatar">
                                    {(profileForm.display_name || displayName)
                                        .slice(0, 2)
                                        .toUpperCase()}
                                </div>
                                <div>
                                    <strong>{profileForm.display_name || displayName}</strong>
                                    <span>{user.email}</span>
                                </div>
                            </div>

                            <form onSubmit={saveProfile}>
                                <div className="settings-field">
                                    <label htmlFor="profile-name">Display name</label>
                                    <input
                                        id="profile-name"
                                        value={profileForm.display_name}
                                        onChange={(event) =>
                                            setProfileForm({
                                                ...profileForm,
                                                display_name: event.target.value,
                                            })
                                        }
                                        required
                                        maxLength={100}
                                    />
                                </div>

                                <div className="settings-field">
                                    <label htmlFor="profile-job">Job title</label>
                                    <input
                                        id="profile-job"
                                        value={profileForm.job_title}
                                        onChange={(event) =>
                                            setProfileForm({
                                                ...profileForm,
                                                job_title: event.target.value,
                                            })
                                        }
                                        placeholder="e.g. Supply Chain Analyst"
                                        maxLength={100}
                                    />
                                </div>

                                <div className="settings-field">
                                    <label htmlFor="profile-timezone">
                                        <Clock3 size={14} /> Timezone
                                    </label>
                                    <input
                                        id="profile-timezone"
                                        value={profileForm.timezone}
                                        onChange={(event) =>
                                            setProfileForm({
                                                ...profileForm,
                                                timezone: event.target.value,
                                            })
                                        }
                                        placeholder="e.g. Asia/Kolkata"
                                        maxLength={100}
                                    />
                                    <small>
                                        Enter a valid IANA timezone, such as Asia/Kolkata.
                                    </small>
                                </div>

                                {profileMessage && (
                                    <div className="settings-success">
                                        <CheckCircle2 size={16} />
                                        {profileMessage}
                                    </div>
                                )}

                                <div className="settings-actions">
                                    <button
                                        type="submit"
                                        className="settings-save"
                                        disabled={savingProfile}
                                    >
                                        <Save size={16} />
                                        {savingProfile ? 'Saving...' : 'Save profile'}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    {activeTab === 'team' && (
                        <section className="settings-card">
                            <div className="settings-card-heading">
                                <div className="settings-card-icon">
                                    <Users size={19} />
                                </div>
                                <div>
                                    <h3>Team members</h3>
                                    <p>
                                        Member details and access roles for this workspace.
                                    </p>
                                </div>
                            </div>

                            <div className="settings-team-summary">
                                <div>
                                    <strong>{members.length}</strong>
                                    <span>Visible membership records</span>
                                </div>
                                <div>
                                    <strong>
                                        {members.filter((member) => member.is_active).length}
                                    </strong>
                                    <span>Active memberships</span>
                                </div>
                            </div>

                            {loadingMembers ? (
                                <div className="settings-loading">
                                    <RefreshCw size={17} className="settings-spin" />
                                    Loading team members...
                                </div>
                            ) : members.length === 0 ? (
                                <div className="settings-empty">
                                    No membership records are visible to this account.
                                </div>
                            ) : (
                                <div className="settings-table-wrap">
                                    <table className="settings-table">
                                        <thead>
                                            <tr>
                                                <th>Member</th>
                                                <th>Role</th>
                                                <th>Status</th>
                                                <th>Joined</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {members.map((member) => (
                                                <tr key={member.membership_id}>
                                                    <td>
                                                        <div className="settings-member-info">
                                                            <strong>{member.display_name}</strong>
                                                            <span>
                                                                {member.email || 'Email unavailable'}
                                                            </span>
                                                            {member.user_id === user.id && (
                                                                <small className="settings-you">
                                                                    You
                                                                </small>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className="settings-role-tag">
                                                            {member.role}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span
                                                            className={
                                                                member.is_active
                                                                    ? 'settings-status active'
                                                                    : 'settings-status inactive'
                                                            }
                                                        >
                                                            {member.is_active ? 'Active' : 'Inactive'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        {new Date(member.created_at).toLocaleDateString()}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <div className="settings-permission-note">
                                <ShieldCheck size={17} />
                                <div>
                                    <strong>Role management is currently restricted</strong>
                                    <p>
                                        This directory is read-only. Workspace owners and admins
                                        can view all members, while other members can view their
                                        own membership. Role changes, invitations, and member
                                        removal are not enabled yet.
                                    </p>
                                </div>
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </div>
    )
}

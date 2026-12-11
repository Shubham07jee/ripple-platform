import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Building2, LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './auth.css'

type Props = { onCreated: () => Promise<void>; onSignOut: () => Promise<void> }

export default function WorkspaceSetup({ onCreated, onSignOut }: Props) {
  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('Manufacturing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (name.trim().length < 2) return setError('Workspace name must contain at least 2 characters.')
    setBusy(true)
    const { error: rpcError } = await supabase.rpc('create_organization', {
      organization_name: name.trim(),
      organization_industry: industry || null,
    })
    setBusy(false)
    if (rpcError) return setError(rpcError.message)
    await onCreated()
  }

  return (
    <main className="ripple-onboarding-shell">
      <header className="ripple-onboarding-header"><div className="ripple-auth-brand"><span className="ripple-brand-mark"><Building2 size={21} /></span><span>ripple<span>.</span></span></div><button className="ripple-signout" onClick={onSignOut}><LogOut size={16} /> Sign out</button></header>
      <section className="ripple-onboarding-card">
        <span className="ripple-auth-kicker">WORKSPACE SETUP · STEP 1 OF 1</span>
        <h1>Set up your workspace</h1>
        <p>Create the organization that will own your supply-chain data. You’ll become its first owner.</p>
        <form onSubmit={submit} className="ripple-auth-form">
          <label>Organization / workspace name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Acme Manufacturing" required minLength={2} maxLength={120} /></label>
          <label>Industry<select value={industry} onChange={e => setIndustry(e.target.value)}><option>Manufacturing</option><option>Automotive</option><option>Electronics</option><option>Food & Beverage</option><option>Pharmaceuticals</option><option>Textiles</option><option>Logistics</option><option>Other</option></select></label>
          {error && <div className="ripple-form-message error" role="alert">{error}</div>}
          <button className="ripple-submit" type="submit" disabled={busy}>{busy ? 'Creating workspace…' : 'Create workspace'} <ArrowRight size={17} /></button>
        </form>
        <div className="ripple-onboarding-note">Your organization is isolated from other workspaces. Access is enforced by Supabase Row Level Security.</div>
      </section>
    </main>
  )
}

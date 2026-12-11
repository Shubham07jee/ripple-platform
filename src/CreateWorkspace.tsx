
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Building2 } from 'lucide-react'
import { useRippleAuth } from './auth/AuthContext'

type Props = {
  onClose: () => void
}

const industries = [
  'Manufacturing',
  'Automotive',
  'Electronics',
  'Food & Beverage',
  'Pharmaceuticals',
  'Textiles',
  'Logistics',
  'Other',
]

export default function CreateWorkspace({ onClose }: Props) {
  const { createWorkspace } = useRippleAuth()

  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('Manufacturing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    const trimmedName = name.trim()

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setError('Workspace name must contain between 2 and 120 characters.')
      return
    }

    setBusy(true)

    try {
      await createWorkspace(trimmedName, industry)
      onClose()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create workspace. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main
      style={{
        minHeight: '100%',
        padding: '32px',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: '520px',
          padding: '30px',
          border: '1px solid var(--border, #e5e7eb)',
          borderRadius: '16px',
          background: 'var(--card, #ffffff)',
          boxShadow: '0 12px 35px rgba(0,0,0,0.06)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            fontSize: '12px',
            marginBottom: '28px',
          }}
        >
          <ArrowLeft size={15} />
          Back to overview
        </button>

        <div
          style={{
            width: '46px',
            height: '46px',
            display: 'grid',
            placeItems: 'center',
            borderRadius: '12px',
            background: 'rgba(57, 120, 237, 0.10)',
            color: '#3978ed',
            marginBottom: '20px',
          }}
        >
          <Building2 size={23} />
        </div>

        <span
          style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '1.3px',
            opacity: 0.6,
          }}
        >
          WORKSPACE MANAGEMENT
        </span>

        <h1 style={{ fontSize: '25px', margin: '9px 0' }}>
          Create a new workspace
        </h1>

        <p
          style={{
            fontSize: '13px',
            lineHeight: 1.6,
            opacity: 0.7,
            marginBottom: '26px',
          }}
        >
          Create a separate organization for another supply-chain operation.
          You will automatically become its owner.
        </p>

        <form onSubmit={submit}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 600,
              marginBottom: '8px',
            }}
          >
            Workspace name
          </label>

          <input
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="e.g. Alpha Manufacturing"
            minLength={2}
            maxLength={120}
            required
            disabled={busy}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '12px',
              border: '1px solid var(--border, #d1d5db)',
              borderRadius: '9px',
              background: 'transparent',
              fontSize: '13px',
              marginBottom: '20px',
            }}
          />

          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 600,
              marginBottom: '8px',
            }}
          >
            Industry
          </label>

          <select
            value={industry}
            onChange={event => setIndustry(event.target.value)}
            disabled={busy}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '12px',
              border: '1px solid var(--border, #d1d5db)',
              borderRadius: '9px',
              background: 'var(--card, #ffffff)',
              fontSize: '13px',
              marginBottom: '20px',
            }}
          >
            {industries.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          {error && (
            <div
              role="alert"
              style={{
                padding: '11px',
                borderRadius: '8px',
                background: 'rgba(220, 38, 38, 0.08)',
                color: '#dc2626',
                fontSize: '12px',
                marginBottom: '16px',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '9px',
              padding: '12px',
              border: 'none',
              borderRadius: '9px',
              background: '#3978ed',
              color: '#ffffff',
              cursor: busy ? 'wait' : 'pointer',
              fontSize: '13px',
              fontWeight: 600,
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? 'Creating workspace…' : 'Create workspace'}
            {!busy && <ArrowRight size={16} />}
          </button>
        </form>

        <p
          style={{
            fontSize: '11px',
            lineHeight: 1.6,
            opacity: 0.6,
            marginTop: '18px',
          }}
        >
          Each workspace has separate organization membership and access
          permissions.
        </p>
      </section>
    </main>
  )
}

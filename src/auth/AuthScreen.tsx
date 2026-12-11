import { useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './auth.css'

type Props = {
  recoveryMode: boolean
  onRecoveryComplete: () => void
}

type Mode = 'signin' | 'signup' | 'forgot'

export default function AuthScreen({ recoveryMode, onRecoveryComplete }: Props) {
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const clearMessages = () => { setError(''); setNotice('') }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearMessages()

    if (recoveryMode) {
      if (password.length < 8) return setError('Use at least 8 characters for your new password.')
      if (password !== confirmPassword) return setError('The passwords do not match.')
      setBusy(true)
      const { error: updateError } = await supabase.auth.updateUser({ password })
      setBusy(false)
      if (updateError) return setError(updateError.message)
      setNotice('Your password has been updated. Sign in with your new password.')
      await supabase.auth.signOut()
      onRecoveryComplete()
      return
    }

    if (mode === 'signup' && name.trim().length < 2) return setError('Enter your name (at least 2 characters).')
    if (mode !== 'forgot' && password.length < 8) return setError('Password must contain at least 8 characters.')
    if (mode === 'signup' && password !== confirmPassword) return setError('The passwords do not match.')

    setBusy(true)
    if (mode === 'signup') {
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: name.trim() },
          emailRedirectTo: window.location.origin,
        },
      })
      setBusy(false)
      if (authError) return setError(authError.message)
      if (data.session) setNotice('Account created. Loading your workspace…')
      else setNotice('Account created. Check your email to confirm your address, then sign in.')
      return
    }

    if (mode === 'forgot') {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      })
      setBusy(false)
      if (resetError) return setError(resetError.message)
      setNotice('If an account exists for that email, a password-reset link will be sent.')
      return
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (signInError) setError(signInError.message)
  }

  const title = recoveryMode ? 'Set a new password' : mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Welcome back'
  const description = recoveryMode ? 'Choose a strong password for your RIPPLE account.' : mode === 'signup' ? 'Create an account to set up your supply-chain workspace.' : mode === 'forgot' ? 'Enter your account email. We’ll send a reset link if an account exists.' : 'Sign in to continue to your RIPPLE workspace.'

  return (
    <main className="ripple-auth-shell">
      <section className="ripple-auth-visual">
        <div className="ripple-auth-brand"><span className="ripple-brand-mark"><Activity size={22} /></span><span>ripple<span>.</span></span></div>
        <div className="ripple-auth-visual-copy">
          <span className="ripple-eyebrow">SUPPLY CHAIN RESILIENCE</span>
          <h1>See disruption coming.<br /><em>Stay ahead of it.</em></h1>
          <p>Understand dependencies, quantify operational risk, and make better recovery decisions before disruption spreads.</p>
        </div>
        <div className="ripple-auth-visual-footer"><ShieldCheck size={16} /> Organization-scoped access with database-enforced permissions</div>
      </section>

      <section className="ripple-auth-panel">
        <div className="ripple-auth-form-wrap">
          {mode === 'forgot' && !recoveryMode && <button className="ripple-back-link" onClick={() => { setMode('signin'); clearMessages() }}><ArrowLeft size={15} /> Back to sign in</button>}
          <span className="ripple-auth-kicker">RIPPLE PLATFORM</span>
          <h2>{title}</h2>
          <p className="ripple-auth-description">{description}</p>

          <form onSubmit={submit} className="ripple-auth-form">
            {!recoveryMode && mode === 'signup' && <label>Full name<input autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required minLength={2} /></label>}
            {!recoveryMode && <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" required /></label>}
            {mode !== 'forgot' || recoveryMode ? <label>{recoveryMode ? 'New password' : 'Password'}<span className="ripple-password-wrap"><input type={visible ? 'text' : 'password'} autoComplete={recoveryMode ? 'new-password' : mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label> : null}
            {(recoveryMode || mode === 'signup') && <label>{recoveryMode ? 'Confirm new password' : 'Confirm password'}<input type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Re-enter password" required minLength={8} /></label>}
            {mode === 'signin' && !recoveryMode && <button type="button" className="ripple-forgot-link" onClick={() => { setMode('forgot'); clearMessages() }}>Forgot password?</button>}
            {error && <div className="ripple-form-message error" role="alert">{error}</div>}
            {notice && <div className="ripple-form-message success" role="status">{notice}</div>}
            <button className="ripple-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : recoveryMode ? 'Update password' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'} <ArrowRight size={17} /></button>
          </form>

          {!recoveryMode && mode !== 'forgot' && <div className="ripple-auth-switch">{mode === 'signin' ? 'New to RIPPLE?' : 'Already have an account?'} <button onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); clearMessages() }}>{mode === 'signin' ? 'Create account' : 'Sign in'}</button></div>}
          <div className="ripple-auth-legal">By continuing, you agree to use RIPPLE in accordance with your organization’s access policies.</div>
        </div>
      </section>
    </main>
  )
}

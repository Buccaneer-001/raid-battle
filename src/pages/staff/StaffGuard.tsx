import { useEffect, useState, type FormEvent } from 'react'
import { Outlet } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { errorMessage, supabase } from '../../lib/supabase'
import { Loading } from '../../components/ui'

export function StaffGuard() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <Loading />
  if (!session) return <StaffLogin />
  return (
    <>
      <Outlet />
      <p className="center">
        <button className="btn ghost small" onClick={() => supabase.auth.signOut()}>
          スタッフ画面からログアウト
        </button>
      </p>
    </>
  )
}

function StaffLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setMsg(errorMessage(error))
    setBusy(false)
  }

  return (
    <section className="card">
      <h2>スタッフログイン</h2>
      <form className="form" onSubmit={submit}>
        <label>
          メールアドレス
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        </label>
        <label>
          パスワード
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {msg && <p className="error-text">{msg}</p>}
        <button className="btn" disabled={busy}>
          {busy ? 'ログイン中…' : 'ログイン'}
        </button>
      </form>
    </section>
  )
}

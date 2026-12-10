import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { setToken, usePlayerToken } from '../lib/player'
import { useAsync } from '../lib/useAsync'
import { ElementBadge, ErrorBox, Loading } from '../components/ui'
import { dateLabel, num } from '../lib/format'
import { playReward } from '../lib/rules'
import { errorMessage } from '../lib/supabase'

export function Me() {
  const token = usePlayerToken()
  return token ? <MyPage token={token} /> : <Join />
}

function MyPage({ token }: { token: string }) {
  const { data: me, error, loading, reload } = useAsync(() => api.me(token), [token])
  // スタッフがあいことばを再設定した等でログインが切れたら、登録・ログイン画面に戻す
  useEffect(() => {
    if (me === null) setToken(null)
  }, [me])

  if (loading && !me) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!me) return null
  const m = me

  async function logout() {
    if (!confirm('ログアウトしますか？\nもう一度入るにはプレイヤーネームとあいことばが必要です。')) return
    await api.logout(token).catch(() => {})
    setToken(null)
  }

  return (
    <>
      <section className="card">
        {m.player_no != null && (
          <div className="my-no">
            <span className="my-no-num">{m.player_no}</span>
            <span className="my-no-note">お店ではこの番号を伝えてください</span>
          </div>
        )}
        <p className="muted small">プレイヤー</p>
        <h1 className="player-name">{m.name}</h1>
        <dl className="stats">
          <div>
            <dt>通算ダメージ</dt>
            <dd>{num(m.total_damage)}</dd>
          </div>
          <div>
            <dt>通算順位</dt>
            <dd>{m.overall_rank ? `${m.overall_rank}位` : '—'}</dd>
          </div>
        </dl>
      </section>

      {m.bosses.length > 0 && (
        <section className="card">
          <h2>ボスごとの成績</h2>
          <ul className="list">
            {m.bosses.map((b) => (
              <li key={b.boss_id}>
                <ElementBadge element={b.element} />
                <span className="grow">{b.boss_name}</span>
                <span className="right">
                  <strong>{num(b.total_damage)}</strong>
                  <span className="muted small">
                    {b.rank}位・{b.plays}回
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>自分の記録</h2>
        {m.records.length === 0 ? (
          <p className="muted">まだ記録はありません。お店でプレイすると、スタッフが記録します。</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>日付</th>
                <th>ボス</th>
                <th className="right">ダメージ</th>
              </tr>
            </thead>
            <tbody>
              {m.records.map((r) => (
                <tr key={r.id}>
                  <td>{dateLabel(r.played_on)}</td>
                  <td>{r.boss_name}</td>
                  <td className="right">
                    <strong>{num(r.damage)}</strong>
                    {playReward(r.damage) && <div className="reward-tag">{playReward(r.damage)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <p className="center">
        <button className="btn ghost small" onClick={logout}>
          ログアウト
        </button>
      </p>
    </>
  )
}

function Join() {
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (!/^\d{4}$/.test(pin)) return setMsg('あいことばは4桁の数字で入力してください')
    if (mode === 'register' && pin !== pin2) return setMsg('あいことばが一致しません')
    setBusy(true)
    try {
      const token = mode === 'register' ? await api.register(name, pin) : await api.login(name, pin)
      if (!token) return setMsg('プレイヤーネームかあいことばが違います')
      setToken(token)
    } catch (err) {
      setMsg(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card">
      <div className="segmented">
        <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>
          はじめての方
        </button>
        <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>
          登録済みの方
        </button>
      </div>
      <form onSubmit={submit} className="form">
        <label>
          プレイヤーネーム
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} required autoComplete="username" />
          {mode === 'register' && <span className="muted small">ランキングに表示されます（16文字まで）</span>}
        </label>
        <label>
          あいことば（4桁の数字）
          <input
            className="input"
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            required
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          />
        </label>
        {mode === 'register' && (
          <label>
            あいことば（確認）
            <input
              className="input"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin2}
              onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))}
              required
              autoComplete="new-password"
            />
          </label>
        )}
        {msg && <p className="error-text">{msg}</p>}
        <button className="btn" disabled={busy}>
          {busy ? '送信中…' : mode === 'register' ? '登録する' : 'ログイン'}
        </button>
        {mode === 'register' ? (
          <p className="muted small">
            メールアドレスなどの個人情報は不要です。あいことばは機種変更のときに使うので、忘れないようにしてください。
          </p>
        ) : (
          <p className="muted small">あいことばを忘れた場合は、お店のスタッフに声をかけてください。</p>
        )}
      </form>
    </section>
  )
}

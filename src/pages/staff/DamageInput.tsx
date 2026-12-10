import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { staffApi, type Player } from './staffApi'
import { useAsync } from '../../lib/useAsync'
import { ElementBadge, ErrorBox, HpBar, Loading } from '../../components/ui'
import { api } from '../../lib/api'
import { dateLabel, num, todayTokyo } from '../../lib/format'
import { playReward } from '../../lib/rules'
import { errorMessage } from '../../lib/supabase'

export function DamageInput() {
  const bosses = useAsync(() => staffApi.bosses(), [])
  const active = bosses.data?.find((b) => b.is_active)
  const status = useAsync(async () => (active ? api.bossStatus(active.id) : null), [active?.id])
  const recent = useAsync(async () => (active ? staffApi.records(active.id, 10) : []), [active?.id])

  const [q, setQ] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [player, setPlayer] = useState<Player | null>(null)
  const [damage, setDamage] = useState('')
  const [date, setDate] = useState(todayTokyo())
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (player) return
    const t = setTimeout(() => {
      staffApi.players(q).then(setPlayers).catch(() => setPlayers([]))
    }, 250)
    return () => clearTimeout(t)
  }, [q, player])

  if (bosses.loading && !bosses.data) return <Loading />
  if (bosses.error) return <ErrorBox message={bosses.error} onRetry={bosses.reload} />
  if (!active)
    return (
      <section className="card">
        <p>開催中のボスがありません。</p>
        <Link to="/staff/bosses" className="btn">ボスを設定する</Link>
      </section>
    )

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!player || !active) return
    const d = Number(damage)
    if (!Number.isInteger(d) || d < 1 || d > 9999) return setMsg({ ok: false, text: 'ダメージは1以上の整数で入力してください' })
    if (d > 48 && !confirm(`${d} は通常の最大値（48）を超えています。\n救済キャンペーン中などで正しければ「OK」を押してください。`)) return
    setBusy(true)
    try {
      await staffApi.addRecord({ boss_id: active.id, player_id: player.id, damage: d, played_on: date })
      const reward = playReward(d)
      setMsg({ ok: true, text: `${player.name} さんに ${d} ダメージを記録しました。${reward ? `報酬：${reward}` : ''}` })
      setPlayer(null)
      setDamage('')
      setQ('')
      status.reload()
      recent.reload()
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="card">
        <div className="boss-head">
          <ElementBadge element={active.element} />
          <strong>{active.name}</strong>
        </div>
        {status.data && <HpBar remaining={status.data.remaining_hp} max={status.data.max_hp} />}
        {status.data && status.data.remaining_hp <= 0 && (
          <p className="banner small">
            討伐済み（ラストアタック：{status.data.last_attack_name} さん）
          </p>
        )}
      </section>

      {msg && <p className={msg.ok ? 'success' : 'error-text'}>{msg.text}</p>}

      <section className="card">
        <h2>ダメージ入力</h2>
        {!player ? (
          <>
            <input className="input" inputMode="numeric" placeholder="番号で検索（名前でも探せます）" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="list pick">
              {players.map((p) => (
                <li key={p.id}>
                  <button onClick={() => { setPlayer(p); setMsg(null) }}><span className="pno">{p.player_no}</span>{p.name}</button>
                </li>
              ))}
              {players.length === 0 && <li className="muted">該当するプレイヤーがいません</li>}
            </ul>
          </>
        ) : (
          <form className="form" onSubmit={submit}>
            <div className="picked">
              <span>
                プレイヤー：<span className="pno">{player.player_no}</span><strong>{player.name}</strong>
              </span>
              <button type="button" className="btn ghost small" onClick={() => setPlayer(null)}>
                変更
              </button>
            </div>
            <label>
              最終ダメージ
              <input
                className="input big"
                type="number"
                inputMode="numeric"
                min={1}
                max={9999}
                value={damage}
                onChange={(e) => setDamage(e.target.value)}
                autoFocus
                required
              />
              {damage && playReward(Number(damage)) && <span className="reward-tag">報酬：{playReward(Number(damage))}</span>}
            </label>
            <label>
              日付
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </label>
            <button className="btn" disabled={busy}>
              {busy ? '記録中…' : '記録する'}
            </button>
          </form>
        )}
      </section>

      <section className="card">
        <h2>最近の入力</h2>
        {recent.data && recent.data.length > 0 ? (
          <ul className="list">
            {recent.data.map((r) => (
              <li key={r.id}>
                <span className="muted small">{dateLabel(r.played_on)}</span>
                <span className="grow"><span><span className="pno">{r.players?.player_no}</span>{r.players?.name}</span></span>
                <strong>{num(r.damage)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">まだ入力はありません。</p>
        )}
        <p className="center">
          <Link to="/staff/records">入力ミスを直す →</Link>
        </p>
      </section>
    </>
  )
}

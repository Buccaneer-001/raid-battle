import { useEffect, useState } from 'react'
import { staffApi, type Player } from './staffApi'
import { dateLabel } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { DataExport } from './DataExport'

export function Players() {
  const [q, setQ] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => staffApi.players(q).then(setPlayers).catch((e) => setMsg({ ok: false, text: errorMessage(e) })), 250)
    return () => clearTimeout(t)
  }, [q, tick])

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn()
      setMsg({ ok: true, text: ok })
      setTick((t) => t + 1)
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) })
    }
  }

  function rename(p: Player) {
    const name = prompt(`「${p.name}」の新しいプレイヤーネーム`, p.name)?.trim()
    if (!name || name === p.name) return
    run(() => staffApi.renamePlayer(p.id, name), `「${name}」に変更しました`)
  }
  function resetPin(p: Player) {
    const pin = prompt(`「${p.name}」さんの新しいあいことば（4桁の数字）\nお客さんと一緒に決めて入力してください。`)
    if (pin == null) return
    if (!/^\d{4}$/.test(pin)) return setMsg({ ok: false, text: 'あいことばは4桁の数字です' })
    run(() => staffApi.resetPin(p.id, pin), `${p.name} さんのあいことばを再設定しました。スマホで「登録済みの方」からログインしてもらってください`)
  }
  function remove(p: Player) {
    if (!confirm(`「${p.name}」さんを削除しますか？\nダメージ記録もすべて消え、ランキングからも消えます。元に戻せません。`)) return
    run(() => staffApi.deletePlayer(p.id), `${p.name} さんを削除しました`)
  }

  return (
    <>
    <section className="card">
      <h2>プレイヤー管理</h2>
      <input className="input" inputMode="numeric" placeholder="番号で検索（名前でも探せます）" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p className={msg.ok ? 'success' : 'error-text'}>{msg.text}</p>}
      <ul className="list">
        {players.map((p) => (
          <li key={p.id} className="player-row">
            <span className="pno">{p.player_no}</span>
            <span className="grow">
              <strong>{p.name}</strong>
              <span className="muted small">登録 {dateLabel(p.created_at.slice(0, 10))}</span>
            </span>
            <span className="row-actions">
              <button className="btn ghost small" onClick={() => rename(p)}>名前変更</button>
              <button className="btn ghost small" onClick={() => resetPin(p)}>あいことば</button>
              <button className="btn danger small" onClick={() => remove(p)}>削除</button>
            </span>
          </li>
        ))}
        {players.length === 0 && <li className="muted">該当するプレイヤーがいません</li>}
      </ul>
    </section>
    <DataExport />
    </>
  )
}

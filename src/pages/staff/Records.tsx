import { useState } from 'react'
import { staffApi, type DamageRecord } from './staffApi'
import { useAsync } from '../../lib/useAsync'
import { ErrorBox, Loading } from '../../components/ui'
import { dateLabel, num } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'

export function Records() {
  const bosses = useAsync(() => staffApi.bosses(), [])
  const [bossId, setBossId] = useState<number | null>(null)
  const current = bossId ?? bosses.data?.find((b) => b.is_active)?.id ?? bosses.data?.[0]?.id ?? null
  const records = useAsync(async () => (current ? staffApi.records(current, 500) : []), [current])
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<number | null>(null)

  if (bosses.loading && !bosses.data) return <Loading />
  if (bosses.error) return <ErrorBox message={bosses.error} onRetry={bosses.reload} />

  const f = filter.trim().toLowerCase()
  const rows = (records.data ?? []).filter(
    (r) => !f || r.players?.name.toLowerCase().includes(f) || String(r.players?.player_no) === f.replace(/^(id|#)\s*/, ''),
  )

  return (
    <section className="card">
      <h2>記録の修正</h2>
      <div className="row">
        <select className="input" value={current ?? ''} onChange={(e) => setBossId(Number(e.target.value))}>
          {bosses.data?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
              {b.is_active ? '（開催中）' : ''}
            </option>
          ))}
        </select>
        <input className="input" placeholder="IDか名前で絞り込み" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      {records.error && <ErrorBox message={records.error} onRetry={records.reload} />}
      <ul className="list">
        {rows.map((r) =>
          editing === r.id ? (
            <EditRow key={r.id} record={r} onDone={() => { setEditing(null); records.reload() }} />
          ) : (
            <li key={r.id}>
              <span className="muted small">{dateLabel(r.played_on)}</span>
              <span className="grow"><span><span className="pid">ID {r.players?.player_no}</span>{r.players?.name}</span></span>
              <strong>{num(r.damage)}</strong>
              <button className="btn ghost small" onClick={() => setEditing(r.id)}>
                修正
              </button>
            </li>
          ),
        )}
        {rows.length === 0 && !records.loading && <li className="muted">記録がありません</li>}
      </ul>
    </section>
  )
}

function EditRow({ record, onDone }: { record: DamageRecord; onDone: () => void }) {
  const [damage, setDamage] = useState(String(record.damage))
  const [date, setDate] = useState(record.played_on)
  const [msg, setMsg] = useState<string | null>(null)

  async function save() {
    const d = Number(damage)
    if (!Number.isInteger(d) || d < 1 || d > 9999) return setMsg('ダメージは1以上の整数で入力してください')
    try {
      await staffApi.updateRecord(record.id, { damage: d, played_on: date })
      onDone()
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }
  async function remove() {
    if (!confirm(`${record.players?.name} さんの ${record.damage} ダメージの記録を取り消しますか？`)) return
    try {
      await staffApi.deleteRecord(record.id)
      onDone()
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }

  return (
    <li className="editing">
      <strong>{record.players?.name}</strong>
      <div className="row">
        <input className="input" type="number" inputMode="numeric" value={damage} onChange={(e) => setDamage(e.target.value)} />
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {msg && <p className="error-text">{msg}</p>}
      <div className="row">
        <button className="btn small" onClick={save}>保存</button>
        <button className="btn ghost small" onClick={onDone}>やめる</button>
        <button className="btn danger small" onClick={remove}>取り消し</button>
      </div>
    </li>
  )
}

import { useState } from 'react'
import { staffApi } from './staffApi'
import { errorMessage } from '../../lib/supabase'
import { num, todayTokyo } from '../../lib/format'

type Kind = 'players' | 'records'
type Cell = string | number
const LABEL: Record<Kind, string> = { players: 'プレイヤー一覧', records: 'ダメージ記録' }

// プレイヤー一覧・ダメージ記録を、スマホの画面でそのまま表で見る。CSVでも保存できる。
export function DataExport() {
  const [kind, setKind] = useState<Kind | null>(null)
  const [data, setData] = useState<{ rows: Cell[][]; count: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sort, setSort] = useState<{ col: number; desc: boolean } | null>(null)
  const [q, setQ] = useState('')

  async function show(k: Kind) {
    if (kind === k) {
      setKind(null)
      setData(null)
      return
    }
    setKind(k)
    setData(null)
    setSort(null)
    setQ('')
    setError(null)
    setLoading(true)
    try {
      setData(await build(k))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  const head = data?.rows[0] ?? []
  let body = data?.rows.slice(1) ?? []
  const f = q.trim().toLowerCase()
  if (f) body = body.filter((r) => r.some((c) => String(c).toLowerCase().includes(f)))
  if (sort) {
    body = [...body].sort((a, b) => {
      const x = a[sort.col]
      const y = b[sort.col]
      const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ja')
      return sort.desc ? -d : d
    })
  }
  const tapHead = (i: number) =>
    setSort((s) => (s?.col === i ? (s.desc ? { col: i, desc: false } : null) : { col: i, desc: typeof body[0]?.[i] === 'number' }))

  return (
    <section className="card">
      <h2>データ一覧</h2>
      <div className="export-buttons">
        {(['players', 'records'] as Kind[]).map((k) => (
          <button key={k} className={kind === k ? 'btn' : 'btn ghost'} onClick={() => show(k)}>
            {LABEL[k]}
          </button>
        ))}
      </div>
      {loading && <p className="muted">読み込み中…</p>}
      {error && <p className="error-text">{error}</p>}
      {kind && data && (
        <>
          <div className="data-tools">
            <input className="input" placeholder="この表の中を検索" value={q} onChange={(e) => setQ(e.target.value)} />
            <span className="muted small">{body.length}件</span>
          </div>
          <p className="muted small">見出しを押すと並べ替えできます。表は横にスクロールできます。</p>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {head.map((h, i) => (
                    <th key={i} onClick={() => tapHead(i)}>
                      {h}
                      {sort?.col === i ? (sort.desc ? ' ▼' : ' ▲') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, j) => (
                      <td key={j} className={typeof c === 'number' ? 'num' : ''}>
                        {typeof c === 'number' && !String(head[j]).includes('番号') ? num(c) : c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small export-sub">
            <button className="linklike" onClick={() => download(`${kind === 'players' ? 'players' : 'damage_records'}_${todayTokyo()}.csv`, '\uFEFF' + toCsv(data.rows))}>
              この表をCSVで保存
            </button>
          </p>
        </>
      )}
    </section>
  )
}

async function build(kind: Kind): Promise<{ rows: Cell[][]; count: number }> {
  const [players, records, bosses] = await Promise.all([staffApi.allPlayers(), staffApi.allRecords(), staffApi.bosses()])
  if (kind === 'players') {
    // ボスごとの合計も列にする（古いボスから順に）
    const bossCols = [...bosses].sort((a, b) => (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id))
    const stat = new Map<string, { total: number; plays: number; best: number; last: string; perBoss: Map<number, number> }>()
    for (const r of records) {
      const s = stat.get(r.player_id) ?? { total: 0, plays: 0, best: 0, last: '', perBoss: new Map() }
      s.total += r.damage
      s.plays += 1
      s.best = Math.max(s.best, r.damage)
      if (r.played_on > s.last) s.last = r.played_on
      s.perBoss.set(r.boss_id, (s.perBoss.get(r.boss_id) ?? 0) + r.damage)
      stat.set(r.player_id, s)
    }
    const rows = [
      ['番号', 'プレイヤーネーム', '登録日', '通算ダメージ', 'プレイ回数', '最高ダメージ', '最後にプレイした日', ...bossCols.map((b) => `${b.name}（合計）`)],
      ...players.map((p) => {
        const s = stat.get(p.id)
        return [
          p.player_no,
          p.name,
          tokyoDate(p.created_at),
          s?.total ?? 0,
          s?.plays ?? 0,
          s?.best ?? '',
          s?.last ?? '',
          ...bossCols.map((b) => s?.perBoss.get(b.id) ?? 0),
        ]
      }),
    ]
    return { rows, count: players.length }
  }
  const bossName = new Map(bosses.map((b) => [b.id, b.name]))
  const playerById = new Map(players.map((p) => [p.id, p]))
  const rows = [
    ['記録番号', 'プレイ日', 'ボス', 'プレイヤー番号', 'プレイヤーネーム', 'ダメージ', '入力日時'],
    ...records.map((r) => {
      const p = playerById.get(r.player_id)
      return [r.id, r.played_on, bossName.get(r.boss_id) ?? '', p?.player_no ?? '', p?.name ?? '', r.damage, tokyoDateTime(r.created_at)]
    }),
  ]
  return { rows, count: records.length }
}

const tokyo = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString()
const tokyoDate = (iso: string) => tokyo(iso).slice(0, 10)
const tokyoDateTime = (iso: string) => tokyo(iso).slice(0, 16).replace('T', ' ')

function toCsv(rows: Cell[][]): string {
  const cell = (v: Cell) => {
    const s = String(v)
    // 先頭が = + - @ の文字はスプレッドシートで数式として動かないように ' を付ける
    const safe = typeof v === 'string' && /^[=+\-@]/.test(s) ? `'${s}` : s
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 1000)
}

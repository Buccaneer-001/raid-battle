import { useState } from 'react'
import { staffApi } from './staffApi'
import { errorMessage } from '../../lib/supabase'
import { todayTokyo } from '../../lib/format'

// プレイヤーとダメージ記録を CSV でダウンロードする。
// Googleスプレッドシート（ファイル → インポート）や Excel でそのまま開ける。
export function DataExport() {
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function run(kind: 'players' | 'records') {
    setBusy(kind)
    setMsg(null)
    try {
      const [players, records, bosses] = await Promise.all([staffApi.allPlayers(), staffApi.allRecords(), staffApi.bosses()])
      const bossName = new Map(bosses.map((b) => [b.id, b.name]))
      const playerById = new Map(players.map((p) => [p.id, p]))
      const today = todayTokyo()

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
          ['プレイヤーID', 'プレイヤーネーム', '登録日', '通算ダメージ', 'プレイ回数', '最高ダメージ', '最後にプレイした日', ...bossCols.map((b) => `${b.name}（合計）`)],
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
        download(`players_${today}.csv`, rows)
        setMsg({ ok: true, text: `プレイヤー ${players.length} 人分を出力しました` })
      } else {
        const rows = [
          ['記録番号', 'プレイ日', 'ボス', 'プレイヤーID', 'プレイヤーネーム', 'ダメージ', '入力日時'],
          ...records.map((r) => {
            const p = playerById.get(r.player_id)
            return [r.id, r.played_on, bossName.get(r.boss_id) ?? '', p?.player_no ?? '', p?.name ?? '', r.damage, tokyoDateTime(r.created_at)]
          }),
        ]
        download(`damage_records_${today}.csv`, rows)
        setMsg({ ok: true, text: `ダメージ記録 ${records.length} 件を出力しました` })
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="card">
      <h2>データ出力</h2>
      <p className="muted small">スプレッドシート用のCSVファイルをダウンロードします。Googleスプレッドシートでは「ファイル」→「インポート」→「アップロード」で開けます。Excelならそのまま開けます。</p>
      <div className="export-buttons">
        <button className="btn" disabled={!!busy} onClick={() => run('players')}>
          {busy === 'players' ? '作成中…' : 'プレイヤー一覧'}
        </button>
        <button className="btn" disabled={!!busy} onClick={() => run('records')}>
          {busy === 'records' ? '作成中…' : 'ダメージ記録（全件）'}
        </button>
      </div>
      {msg && <p className={msg.ok ? 'success' : 'error-text'}>{msg.text}</p>}
    </section>
  )
}

const tokyo = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString()
const tokyoDate = (iso: string) => tokyo(iso).slice(0, 10)
const tokyoDateTime = (iso: string) => tokyo(iso).slice(0, 16).replace('T', ' ')

function download(filename: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v)
    // 先頭が = + - @ の文字はスプレッドシートで数式として動かないように ' を付ける
    const safe = typeof v === 'string' && /^[=+\-@]/.test(s) ? `'${s}` : s
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  const csv = '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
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

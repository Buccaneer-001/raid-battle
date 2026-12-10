import { useEffect, useState } from 'react'
import { staffApi } from './staffApi'
import { errorMessage } from '../../lib/supabase'
import { todayTokyo } from '../../lib/format'
import { DRIVE_FOLDER_NAME, driveEnabled, getDriveToken, preloadGoogle, saveCsvAsSheet } from '../../lib/googleDrive'

type Kind = 'players' | 'records'
const LABEL: Record<Kind, string> = { players: 'プレイヤー一覧', records: 'ダメージ記録' }

// プレイヤーとダメージ記録を出力する。
// Googleドライブに保存（スプレッドシートになる）か、CSVファイルをダウンロード。
export function DataExport() {
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string; link?: string } | null>(null)

  useEffect(() => {
    preloadGoogle().catch(() => {})
  }, [])

  async function run(kind: Kind, to: 'drive' | 'download') {
    // ログイン画面はクリック直後に開く必要があるので、データ取得より先に頼んでおく
    const tokenP = to === 'drive' ? getDriveToken() : null
    tokenP?.catch(() => {})
    setBusy(`${kind}-${to}`)
    setMsg(null)
    try {
      const { rows, count } = await build(kind)
      const csv = toCsv(rows)
      if (to === 'drive') {
        const link = await saveCsvAsSheet(await tokenP!, `${LABEL[kind]} ${nowTokyo()}`, csv)
        setMsg({ ok: true, text: `${LABEL[kind]}（${count}件）をGoogleドライブの「${DRIVE_FOLDER_NAME}」フォルダに保存しました`, link })
      } else {
        download(`${kind === 'players' ? 'players' : 'damage_records'}_${todayTokyo()}.csv`, '﻿' + csv)
        setMsg({ ok: true, text: `${LABEL[kind]}（${count}件）をダウンロードしました` })
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) })
    } finally {
      setBusy(null)
    }
  }

  const btn = (kind: Kind, to: 'drive' | 'download', text: string, cls: string) => (
    <button className={cls} disabled={!!busy} onClick={() => run(kind, to)}>
      {busy === `${kind}-${to}` ? '作成中…' : text}
    </button>
  )

  return (
    <section className="card">
      <h2>データ出力</h2>
      {driveEnabled ? (
        <>
          <p className="muted small">
            Googleドライブの「{DRIVE_FOLDER_NAME}」フォルダに、スプレッドシートとして保存します。初回はお店のGoogleアカウントでログインしてください。
          </p>
          <div className="export-buttons">
            {btn('players', 'drive', 'プレイヤー一覧をドライブに保存', 'btn')}
            {btn('records', 'drive', 'ダメージ記録をドライブに保存', 'btn')}
          </div>
          <p className="muted small export-sub">
            CSVファイルでほしい時：{btn('players', 'download', 'プレイヤー一覧', 'linklike')}／{btn('records', 'download', 'ダメージ記録', 'linklike')}
          </p>
        </>
      ) : (
        <>
          <p className="muted small">スプレッドシート用のCSVファイルをダウンロードします。Googleスプレッドシートでは「ファイル」→「インポート」→「アップロード」で開けます。</p>
          <div className="export-buttons">
            {btn('players', 'download', 'プレイヤー一覧', 'btn')}
            {btn('records', 'download', 'ダメージ記録（全件）', 'btn')}
          </div>
        </>
      )}
      {msg && (
        <p className={msg.ok ? 'success' : 'error-text'}>
          {msg.text}
          {msg.link && (
            <>
              {' '}
              <a href={msg.link} target="_blank" rel="noreferrer">
                開く
              </a>
            </>
          )}
        </p>
      )}
    </section>
  )
}

async function build(kind: Kind): Promise<{ rows: (string | number)[][]; count: number }> {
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
const nowTokyo = () => tokyoDateTime(new Date().toISOString())

function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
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

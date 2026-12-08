import { useState } from 'react'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { ErrorBox, Loading } from '../components/ui'
import { num } from '../lib/format'
import { rankReward } from '../lib/rules'
import { RANKING_LIMIT } from '../config'

export function Ranking() {
  const bosses = useAsync(() => api.listBosses(), [])
  const [selected, setSelected] = useState<number | 'all' | null>(null)
  const list = bosses.data ?? []
  const current = selected ?? list.find((b) => b.is_active)?.id ?? list[0]?.id ?? 'all'
  const bossId = current === 'all' ? null : current

  const ranking = useAsync(async () => {
    const [rows, status] = await Promise.all([
      api.ranking(bossId, RANKING_LIMIT),
      bossId ? api.bossStatus(bossId) : Promise.resolve(null),
    ])
    return { rows, status }
  }, [bossId])

  if (bosses.loading && !bosses.data) return <Loading />
  if (bosses.error) return <ErrorBox message={bosses.error} onRetry={bosses.reload} />

  return (
    <>
      <div className="segmented">
        {list.slice(0, 3).map((b) => (
          <button key={b.id} className={current === b.id ? 'on' : ''} onClick={() => setSelected(b.id)}>
            {b.name}
          </button>
        ))}
        <button className={current === 'all' ? 'on' : ''} onClick={() => setSelected('all')}>
          通算
        </button>
      </div>
      {list.length > 3 && (
        <select
          className="input"
          value={String(current)}
          onChange={(e) => setSelected(e.target.value === 'all' ? 'all' : Number(e.target.value))}
        >
          {list.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
          <option value="all">全ボス通算</option>
        </select>
      )}

      <section className="card">
        <h2>{bossId ? '総ダメージランキング' : '全ボス通算ランキング'}</h2>
        <p className="muted small">上位{RANKING_LIMIT}位まで表示。自分の順位はマイページで見られます。</p>
        {ranking.loading && !ranking.data ? (
          <Loading />
        ) : ranking.error ? (
          <ErrorBox message={ranking.error} onRetry={ranking.reload} />
        ) : ranking.data!.rows.length === 0 ? (
          <p className="muted">まだ記録がありません。</p>
        ) : (
          <ol className="ranking">
            {ranking.data!.rows.map((r) => (
              <li key={r.player_name} className={`rank-${r.rank}`}>
                <span className="rank-no">{r.rank}</span>
                <span className="grow">
                  {r.player_name}
                  {bossId && rankReward(r.rank) && <span className="reward-tag">{rankReward(r.rank)}</span>}
                </span>
                <span className="right">
                  <strong>{num(r.total_damage)}</strong>
                  <span className="muted small">{r.plays}回</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {ranking.data?.status?.last_attack_name && (
          <div className="last-attack">
            <span>⚔ ラストアタック</span>
            <strong>{ranking.data.status.last_attack_name}</strong>
          </div>
        )}
      </section>
    </>
  )
}

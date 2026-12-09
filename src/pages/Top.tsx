import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { ElementBadge, ErrorBox, HpBar, Loading } from '../components/ui'
import { dateLabel, daysLeft, num } from '../lib/format'
import { isZorome } from '../lib/rules'

export function Top() {
  const { data, error, loading, reload } = useAsync(async () => {
    const boss = await api.currentBoss()
    const attacks = boss ? await api.recentAttacks(boss.boss_id, 10) : []
    return { boss, attacks }
  }, [])

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  const boss = data?.boss
  if (!boss) return <p className="card center">ボスはまだ出現していません。お楽しみに！</p>

  const defeated = boss.remaining_hp <= 0
  const left = daysLeft(boss.end_date)

  return (
    <>
      {boss.image_url && (
        <div className={`boss-bg ${defeated ? 'defeated' : ''}`} style={{ backgroundImage: `url(${boss.image_url})` }} role="img" aria-label={boss.name} />
      )}
      <section className={`card boss ${boss.image_url ? 'hero' : ''} ${defeated ? 'defeated' : ''}`}>
        <div className="boss-head">
          <ElementBadge element={boss.element} />
          <span className="muted small">
            {dateLabel(boss.start_date)}〜{dateLabel(boss.end_date)}
          </span>
        </div>
        {boss.image_url && <div className="hero-spacer" />}
        <BossName name={boss.name} />
        <HpBar remaining={boss.remaining_hp} max={boss.max_hp} animate />
        {defeated ? (
          <div className="banner">
            <p className="banner-title">討伐成功！</p>
            {boss.last_attack_name && (
              <p>
                ラストアタック：<strong>{boss.last_attack_name}</strong> さん（{num(boss.last_attack_damage)}ダメージ）
              </p>
            )}
          </div>
        ) : (
          <p className="center muted">
            {left > 0 ? `討伐期限まであと ${left} 日` : left === 0 ? '今日が討伐期限です！' : '討伐期間は終了しました'}
          </p>
        )}
        <dl className="stats">
          <div>
            <dt>総ダメージ</dt>
            <dd>
              {num(boss.total_damage)}
              {isZorome(boss.total_damage) && <span className="zorome">ゾロ目！</span>}
            </dd>
          </div>
          <div>
            <dt>参加人数</dt>
            <dd>{num(boss.players_count)}人</dd>
          </div>
        </dl>
      </section>

      <section className="card">
        <h2>最近の攻撃</h2>
        {data.attacks.length === 0 ? (
          <p className="muted">まだ攻撃はありません。最初の一撃を！</p>
        ) : (
          <ul className="list">
            {data.attacks.map((a, i) => (
              <li key={i}>
                <span className="muted small">{dateLabel(a.played_on)}</span>
                <span className="grow">{a.player_name}</span>
                <strong>{num(a.damage)}</strong>
              </li>
            ))}
          </ul>
        )}
        <p className="center">
          <Link to="/ranking">ランキングを見る →</Link>
        </p>
      </section>
    </>
  )
}

// 「地下組織"灰の手"-魔剣の死神-」のようにハイフンで囲んだ部分があれば、
// 前を小さな肩書き、ハイフンの中を大きな名前として2段で表示する
function BossName({ name }: { name: string }) {
  const m = name.match(/^(.+?)\s*[-－‐‑–—―−]\s*(.+?)\s*[-－‐‑–—―−]?\s*$/)
  if (!m) return <h1 className="boss-name">{name}</h1>
  return (
    <h1 className="boss-name">
      <span className="boss-epithet">{m[1]}</span>
      {m[2]}
    </h1>
  )
}

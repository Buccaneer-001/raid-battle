import { LAST_ATTACK_REWARD, PLAY_REWARDS, RANK_REWARDS, ZOROME_NOTE } from '../lib/rules'

export function Rewards() {
  return (
    <>
      <section className="card">
        <h2>1プレイ報酬</h2>
        <p className="muted small">1回のプレイで与えたダメージに応じてもらえます。</p>
        <table className="table">
          <thead>
            <tr>
              <th>与えたダメージ</th>
              <th>報酬</th>
            </tr>
          </thead>
          <tbody>
            {[...PLAY_REWARDS].reverse().map((r) => (
              <tr key={r.min}>
                <td>{r.label}</td>
                <td>{r.reward}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>討伐報酬</h2>
        <p className="muted small">ボスを討伐したとき、総ダメージの上位3名とラストアタックの人がもらえます。</p>
        <table className="table">
          <tbody>
            {RANK_REWARDS.map((r) => (
              <tr key={r.rank}>
                <td>{r.rank}位</td>
                <td>{r.reward}</td>
              </tr>
            ))}
            <tr>
              <td>ラストアタック</td>
              <td>{LAST_ATTACK_REWARD}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>ゾロ目報酬</h2>
        <p>{ZOROME_NOTE}</p>
      </section>
    </>
  )
}

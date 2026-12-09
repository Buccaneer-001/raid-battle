import { useState, type FormEvent } from 'react'
import { staffApi, type Boss } from './staffApi'
import { useAsync } from '../../lib/useAsync'
import { ElementBadge, ErrorBox, Loading } from '../../components/ui'
import { ELEMENTS, type Element } from '../../lib/rules'
import { dateLabel, num, todayTokyo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { FramingEditor } from './FramingEditor'

type Form = { name: string; element: Element; max_hp: string; start_date: string; end_date: string; image_url: string | null }

function plusDays(d: string, n: number) {
  const t = new Date(d + 'T00:00:00')
  t.setDate(t.getDate() + n)
  return new Intl.DateTimeFormat('sv-SE').format(t)
}

const empty = (): Form => ({ name: '', element: '火', max_hp: '12000', start_date: todayTokyo(), end_date: plusDays(todayTokyo(), 30), image_url: null })

export function Bosses() {
  const bosses = useAsync(() => staffApi.bosses(), [])
  const [editing, setEditing] = useState<Boss | 'new' | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  if (bosses.loading && !bosses.data) return <Loading />
  if (bosses.error) return <ErrorBox message={bosses.error} onRetry={bosses.reload} />

  async function activate(b: Boss) {
    if (!confirm(`「${b.name}」を開催中のボスにしますか？\nお客さんのトップ画面がこのボスに切り替わります。`)) return
    try {
      await staffApi.setActive(b.id)
      bosses.reload()
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }

  if (editing)
    return (
      <BossForm
        boss={editing === 'new' ? null : editing}
        onDone={() => {
          setEditing(null)
          bosses.reload()
        }}
      />
    )

  return (
    <section className="card">
      <h2>ボス設定</h2>
      <p className="muted small">HPの目安：1ヶ月 10,000〜15,000 ／ 2ヶ月 20,000〜30,000。光・闇のボスは不利属性がないため高めに。</p>
      {msg && <p className="error-text">{msg}</p>}
      <button className="btn" onClick={() => setEditing('new')}>
        ＋ 新しいボスを作る
      </button>
      <ul className="list">
        {bosses.data!.map((b) => (
          <li key={b.id} className={b.is_active ? 'active-row' : ''}>
            {b.image_url ? <img src={b.image_url} alt="" className="thumb" /> : <ElementBadge element={b.element} />}
            <span className="grow">
              <strong>{b.name}</strong>
              <span className="muted small">
                HP {num(b.max_hp)}・{dateLabel(b.start_date)}〜{dateLabel(b.end_date)}
              </span>
            </span>
            {b.is_active ? (
              <span className="pill">開催中</span>
            ) : (
              <button className="btn ghost small" onClick={() => activate(b)}>
                開催中にする
              </button>
            )}
            <button className="btn ghost small" onClick={() => setEditing(b)}>
              編集
            </button>
          </li>
        ))}
        {bosses.data!.length === 0 && <li className="muted">まだボスがいません</li>}
      </ul>
    </section>
  )
}

function BossForm({ boss, onDone }: { boss: Boss | null; onDone: () => void }) {
  const [f, setF] = useState<Form>(
    boss
      ? { name: boss.name, element: boss.element, max_hp: String(boss.max_hp), start_date: boss.start_date, end_date: boss.end_date, image_url: boss.image_url }
      : empty(),
  )
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  async function pickImage(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setMsg(null)
    try {
      const url = await staffApi.uploadBossImage(file)
      setF((prev) => ({ ...prev, image_url: url }))
    } catch (err) {
      setMsg(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const hp = Number(f.max_hp)
    if (!Number.isInteger(hp) || hp < 1) return setMsg('HPは1以上の整数で入力してください')
    if (f.end_date < f.start_date) return setMsg('終了日は開始日より後にしてください')
    setBusy(true)
    try {
      const data = { name: f.name.trim(), element: f.element, max_hp: hp, start_date: f.start_date, end_date: f.end_date, image_url: f.image_url }
      if (boss) await staffApi.updateBoss(boss.id, data)
      else await staffApi.createBoss(data)
      onDone()
    } catch (err) {
      setMsg(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!boss) return
    if (!confirm(`「${boss.name}」を削除しますか？\nこのボスへのダメージ記録もすべて消えます。元に戻せません。`)) return
    try {
      await staffApi.deleteBoss(boss.id)
      onDone()
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  return (
    <section className="card">
      <h2>{boss ? 'ボスを編集' : '新しいボス'}</h2>
      <form className="form" onSubmit={submit}>
        <label>
          ボスの名前
          <input className="input" value={f.name} onChange={set('name')} required maxLength={30} />
        </label>
        <div className="image-field">
          <span>ボスの画像</span>
          {f.image_url ? (
            <FramingEditor url={f.image_url} onChange={(url) => setF((prev) => ({ ...prev, image_url: url }))} />
          ) : (
            <p className="muted small">画像なし</p>
          )}
          <div className="row">
            <label className="btn ghost small">
              {uploading ? 'アップロード中…' : f.image_url ? '画像を変える' : '画像を選ぶ'}
              <input type="file" accept="image/*" hidden disabled={uploading} onChange={(e) => pickImage(e.target.files?.[0])} />
            </label>
            {f.image_url && (
              <button type="button" className="btn ghost small" onClick={() => setF({ ...f, image_url: null })}>
                画像を外す
              </button>
            )}
          </div>
        </div>
        <label>
          属性
          <select className="input" value={f.element} onChange={set('element')}>
            {ELEMENTS.map((el) => (
              <option key={el} value={el}>
                {el}
              </option>
            ))}
          </select>
        </label>
        <label>
          最大HP
          <input className="input" type="number" inputMode="numeric" min={1} value={f.max_hp} onChange={set('max_hp')} required />
          {boss && <span className="muted small">期間中にHPを増やす場合もここで変更します</span>}
        </label>
        <div className="row">
          <label>
            開始日
            <input className="input" type="date" value={f.start_date} onChange={set('start_date')} required />
          </label>
          <label>
            終了予定日
            <input className="input" type="date" value={f.end_date} onChange={set('end_date')} required />
          </label>
        </div>
        {msg && <p className="error-text">{msg}</p>}
        <div className="row">
          <button className="btn" disabled={busy || uploading}>保存</button>
          <button type="button" className="btn ghost" onClick={onDone}>やめる</button>
        </div>
        {boss && (
          <button type="button" className="btn danger small" onClick={remove}>
            このボスを削除
          </button>
        )}
      </form>
    </section>
  )
}

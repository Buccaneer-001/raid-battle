import { ELEMENT_COLORS, type Element } from '../lib/rules'
import { num } from '../lib/format'

export function ElementBadge({ element }: { element: Element }) {
  return (
    <span className="element" style={{ background: ELEMENT_COLORS[element] }}>
      {element}属性
    </span>
  )
}

export function HpBar({ remaining, max }: { remaining: number; max: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (remaining / max) * 100)) : 0
  const level = pct > 50 ? 'high' : pct > 20 ? 'mid' : 'low'
  return (
    <div className="hp">
      <div className="hp-label">
        <span>HP</span>
        <span>
          <strong>{num(remaining)}</strong> / {num(max)}
        </span>
      </div>
      <div className="hp-track" role="progressbar" aria-valuenow={remaining} aria-valuemin={0} aria-valuemax={max}>
        <div className={`hp-fill ${level}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function Loading() {
  return <p className="muted center">読み込み中…</p>
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error">
      <p>{message}</p>
      {onRetry && (
        <button className="btn small" onClick={onRetry}>
          もう一度読み込む
        </button>
      )}
    </div>
  )
}

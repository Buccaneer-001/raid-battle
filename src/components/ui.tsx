import { useEffect, useState } from 'react'
import { ELEMENT_COLORS, type Element } from '../lib/rules'
import { num } from '../lib/format'
import { Crest, EndCap, OrnamentDefs } from './HpOrnaments'

export function ElementBadge({ element }: { element: Element }) {
  return (
    <span className="element" style={{ background: ELEMENT_COLORS[element] }}>
      {element}属性
    </span>
  )
}

// animate=true のとき、最大HPから現在のHPまで減っていくアニメーションを表示する
export function HpBar({ remaining, max, animate = false }: { remaining: number; max: number; animate?: boolean }) {
  const shown = useCountDown(remaining, max, animate)
  const done = shown === remaining
  const pct = max > 0 ? Math.max(0, Math.min(100, (shown / max) * 100)) : 0
  const level = pct > 50 ? 'high' : pct > 20 ? 'mid' : 'low'
  return (
    <div className={`hp ${animate && done ? 'hit' : ''}`}>
      <div className="hp-label">
        <span className="hp-tag">HP</span>
        <span>
          <strong>{num(shown)}</strong>
          <span className="hp-max"> / {num(max)}</span>
        </span>
      </div>
      <div className="hp-frame">
        <OrnamentDefs />
        <Crest position="top" />
        <Crest position="bottom" />
        <EndCap side="left" />
        <EndCap side="right" />
        <div className="hp-track" role="progressbar" aria-valuenow={remaining} aria-valuemin={0} aria-valuemax={max}>
          <div className={`hp-fill ${level}`} style={{ width: `${pct}%` }}>
            <span className="hp-shine" />
          </div>
          <span className="hp-ticks" />
        </div>
      </div>
      <div className="hp-pct">残り{Math.ceil(pct)}%</div>
    </div>
  )
}

function useCountDown(target: number, from: number, enabled: boolean) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [value, setValue] = useState(enabled && !reduce ? from : target)
  useEffect(() => {
    if (!enabled || reduce) {
      setValue(target)
      return
    }
    const duration = Math.min(2600, 900 + ((from - target) / Math.max(from, 1)) * 2000)
    const delay = 400
    let raf = 0
    const start = performance.now() + delay
    setValue(from)
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / duration))
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(Math.round(from - (from - target) * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, from, enabled, reduce])
  return value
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

import { useRef } from 'react'
import { BossBackdrop } from '../../components/BossBackdrop'
import { clamp, DEFAULT_FRAMING, parseBossImage, withFraming, ZOOM_MAX, ZOOM_MIN, type Framing } from '../../lib/bossImage'
import { APP_NAME } from '../../config'

// ボス画像の拡大・位置合わせ。スマホのトップ画面と同じ縦横比の枠で、
// 指やマウスでドラッグして位置を、スライダーか2本指で拡大率を変える。
export function FramingEditor({ url, onChange }: { url: string; onChange: (url: string) => void }) {
  const { src, framing } = parseBossImage(url)
  const box = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const start = useRef<{ f: Framing; cx: number; cy: number; dist: number } | null>(null)

  const update = (f: Framing) =>
    onChange(withFraming(src, { z: clamp(f.z, ZOOM_MIN, ZOOM_MAX), x: clamp(f.x, -100, 100), y: clamp(f.y, -100, 100) }))

  function snapshot() {
    const pts = [...pointers.current.values()]
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length
    const dist = pts.length >= 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0
    start.current = { f: framing, cx, cy, dist }
  }
  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    snapshot()
  }
  function move(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId) || !start.current || !box.current) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length
    const { width, height } = box.current.getBoundingClientRect()
    const s = start.current
    const z = pts.length >= 2 && s.dist > 0 ? s.f.z * (Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / s.dist) : s.f.z
    update({ z, x: s.f.x + ((cx - s.cx) / width) * 100, y: s.f.y + ((cy - s.cy) / height) * 100 })
  }
  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size) snapshot()
    else start.current = null
  }
  function wheel(e: React.WheelEvent) {
    update({ ...framing, z: framing.z * (e.deltaY < 0 ? 1.06 : 1 / 1.06) })
  }
  // ドラッグ中に再描画されても開始時点を保つため、snapshot は押した時だけ取る
  const nudge = (dx: number, dy: number) => update({ ...framing, x: framing.x + dx, y: framing.y + dy })

  return (
    <div className="framing">
      <div
        ref={box}
        className="framing-phone"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={wheel}
      >
        <BossBackdrop url={url} preview />
        <div className="framing-header">◆ {APP_NAME} ◆</div>
        <div className="framing-text">名前・HPが重なる位置</div>
        <div className="framing-tabs" />
      </div>
      <div className="framing-controls">
        <label className="framing-zoom">
          拡大
          <input
            type="range"
            min={ZOOM_MIN * 100}
            max={ZOOM_MAX * 100}
            step={1}
            value={Math.round(framing.z * 100)}
            onChange={(e) => update({ ...framing, z: Number(e.target.value) / 100 })}
          />
          <span className="num">{Math.round(framing.z * 100)}%</span>
        </label>
        <div className="framing-nudge">
          <button type="button" className="btn ghost small" onClick={() => nudge(0, -2)} aria-label="上へ">▲</button>
          <button type="button" className="btn ghost small" onClick={() => nudge(0, 2)} aria-label="下へ">▼</button>
          <button type="button" className="btn ghost small" onClick={() => nudge(-2, 0)} aria-label="左へ">◀</button>
          <button type="button" className="btn ghost small" onClick={() => nudge(2, 0)} aria-label="右へ">▶</button>
          <button type="button" className="btn ghost small" onClick={() => update(DEFAULT_FRAMING)}>元に戻す</button>
        </div>
        <p className="muted small">写真をドラッグして位置を合わせます。スマホでは2本指で拡大・縮小もできます。「保存」を押すとお客さんの画面に反映されます。</p>
      </div>
    </div>
  )
}

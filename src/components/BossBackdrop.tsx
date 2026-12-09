import { framingTransform, parseBossImage, type Framing } from '../lib/bossImage'

// トップ画面の全画面背景。スタッフ画面の位置合わせのプレビューでも同じものを使う
export function BossBackdrop({
  url,
  defeated = false,
  preview = false,
  framing,
  label,
}: {
  url: string
  defeated?: boolean
  preview?: boolean
  framing?: Framing
  label?: string
}) {
  const parsed = parseBossImage(url)
  const f = framing ?? parsed.framing
  return (
    <div className={`boss-bg ${preview ? 'preview' : ''} ${defeated ? 'defeated' : ''}`} role={label ? 'img' : undefined} aria-label={label}>
      <img src={parsed.src} alt="" draggable={false} style={{ transform: framingTransform(f) }} />
    </div>
  )
}

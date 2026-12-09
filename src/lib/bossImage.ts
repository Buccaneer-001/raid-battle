// ボス画像の「拡大率・位置」は、画像URLの末尾（#z=1.2&x=0&y=-18）に入れて保存する。
// # 以降は画像の読み込みには使われないので、データベースの形を変えずに済む。
//   z: 拡大率（1 = 画面いっぱいにちょうど収まる大きさ）
//   x, y: 画面の幅・高さに対して何%ずらすか（マイナスで左・上）

export type Framing = { z: number; x: number; y: number }
export const DEFAULT_FRAMING: Framing = { z: 1, x: 0, y: 0 }
export const ZOOM_MIN = 1
export const ZOOM_MAX = 3

export function parseBossImage(url: string): { src: string; framing: Framing } {
  const [src, hash = ''] = url.split('#')
  const p = new URLSearchParams(hash)
  const n = (k: keyof Framing, d: number) => {
    const v = Number(p.get(k))
    return p.has(k) && Number.isFinite(v) ? v : d
  }
  return {
    src,
    framing: {
      z: clamp(n('z', DEFAULT_FRAMING.z), ZOOM_MIN, ZOOM_MAX),
      x: clamp(n('x', DEFAULT_FRAMING.x), -100, 100),
      y: clamp(n('y', DEFAULT_FRAMING.y), -100, 100),
    },
  }
}

export function withFraming(src: string, f: Framing): string {
  const r = (v: number) => String(Math.round(v * 100) / 100)
  if (f.z === 1 && f.x === 0 && f.y === 0) return src
  return `${src}#z=${r(f.z)}&x=${r(f.x)}&y=${r(f.y)}`
}

export function framingTransform(f: Framing): string {
  return `translate(${f.x}%, ${f.y}%) scale(${f.z})`
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

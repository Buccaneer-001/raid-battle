export const num = (n: number | null | undefined) => (n ?? 0).toLocaleString('ja-JP')

// 'YYYY-MM-DD' → '1/8(金)'
export function dateLabel(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  const w = '日月火水木金土'[new Date(y, m - 1, day).getDay()]
  return `${m}/${day}(${w})`
}

export function todayTokyo(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date())
}

export function daysLeft(end: string): number {
  const today = new Date(todayTokyo() + 'T00:00:00')
  const e = new Date(end + 'T00:00:00')
  return Math.round((e.getTime() - today.getTime()) / 86400000)
}

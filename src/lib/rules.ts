// ルール資料（確認用ルール資料）にもとづく報酬の設定。
// 内容が変わったらここを書き換えてください。

export type Element = '火' | '水' | '土' | '風' | '光' | '闇'
export const ELEMENTS: Element[] = ['火', '水', '土', '風', '光', '闇']

export const ELEMENT_COLORS: Record<Element, string> = {
  火: '#a8452a',
  水: '#3f6b85',
  土: '#7a5a34',
  風: '#4f7a4f',
  光: '#a8862e',
  闇: '#5d3f72',
}

// 1プレイ報酬（ダメージ報酬）：上から順に判定
export const PLAY_REWARDS: { min: number; label: string; reward: string }[] = [
  { min: 48, label: '48', reward: 'ガチャチケ 2枚' },
  { min: 20, label: '20以上', reward: 'ガチャチケの素 3枚' },
  { min: 12, label: '12以上', reward: 'ガチャチケの素 2枚' },
  { min: 7, label: '7以上', reward: 'ガチャチケの素 1枚' },
]

export function playReward(damage: number): string | null {
  return PLAY_REWARDS.find((r) => damage >= r.min)?.reward ?? null
}

// 討伐報酬
export const RANK_REWARDS = [
  { rank: 1, reward: 'ガチャチケ 5枚 + 称号' },
  { rank: 2, reward: 'ガチャチケ 3枚 + 称号' },
  { rank: 3, reward: 'ガチャチケ 2枚 + 称号' },
]
export const LAST_ATTACK_REWARD = 'ガチャチケ 3枚 + 称号'

export function rankReward(rank: number): string | null {
  return RANK_REWARDS.find((r) => r.rank === rank)?.reward ?? null
}

// ゾロ目報酬（案）
export const ZOROME_NOTE =
  '期間中の総ダメージがゾロ目（例：1111）になったら、その数字の付く日（例：1日・11日・21日・31日）に来店で特典（会計3〜5%OFF・案）'

export function isZorome(n: number): boolean {
  const s = String(n)
  return s.length >= 3 && /^(\d)\1+$/.test(s)
}

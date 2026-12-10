import { supabase } from './supabase'
import type { Element } from './rules'

export type BossStatus = {
  boss_id: number
  name: string
  element: Element
  max_hp: number
  start_date: string
  end_date: string
  is_active: boolean
  total_damage: number
  remaining_hp: number
  players_count: number
  defeated_at: string | null
  last_attack_name: string | null
  last_attack_damage: number | null
  image_url: string | null
}

export type BossListItem = {
  id: number
  name: string
  element: Element
  is_active: boolean
  start_date: string
  end_date: string
}

export type RankingRow = {
  rank: number
  player_name: string
  total_damage: number
  plays: number
  best_damage: number
}

export type Attack = { player_name: string; damage: number; played_on: string; created_at: string }

export type Me = {
  player_no: number
  name: string
  created_at: string
  total_damage: number
  overall_rank: number | null
  bosses: { boss_id: number; boss_name: string; element: Element; total_damage: number; plays: number; rank: number }[]
  records: { id: number; boss_name: string; damage: number; played_on: string }[]
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

export const api = {
  currentBoss: async () => (await rpc<BossStatus[]>('current_boss'))[0] ?? null,
  bossStatus: async (id: number) => (await rpc<BossStatus[]>('boss_status', { p_boss_id: id }))[0] ?? null,
  listBosses: () => rpc<BossListItem[]>('list_bosses'),
  recentAttacks: (bossId: number, limit = 10) => rpc<Attack[]>('recent_attacks', { p_boss_id: bossId, p_limit: limit }),
  ranking: (bossId: number | null, limit: number) => rpc<RankingRow[]>('ranking', { p_boss_id: bossId, p_limit: limit }),
  register: (name: string, pin: string) => rpc<string>('player_register', { p_name: name, p_pin: pin }),
  login: (name: string, pin: string) => rpc<string | null>('player_login', { p_name: name, p_pin: pin }),
  logout: (token: string) => rpc<void>('player_logout', { p_token: token }),
  me: (token: string) => rpc<Me | null>('player_me', { p_token: token }),
}

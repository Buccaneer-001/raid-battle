import { supabase } from '../../lib/supabase'
import type { Element } from '../../lib/rules'

export type Boss = {
  id: number
  name: string
  element: Element
  max_hp: number
  start_date: string
  end_date: string
  is_active: boolean
}
export type Player = { id: string; name: string; created_at: string; locked_until: string | null }
export type DamageRecord = {
  id: number
  boss_id: number
  player_id: string
  damage: number
  played_on: string
  created_at: string
  players: { name: string } | null
}

function check<T>(r: { data: unknown; error: unknown }): T {
  if (r.error) throw r.error
  return r.data as T
}

export const staffApi = {
  bosses: async () =>
    check<Boss[]>(await supabase.from('bosses').select('id,name,element,max_hp,start_date,end_date,is_active').order('start_date', { ascending: false }).order('id', { ascending: false })),
  createBoss: async (b: Omit<Boss, 'id' | 'is_active'>) => check(await supabase.from('bosses').insert(b).select().single()),
  updateBoss: async (id: number, b: Partial<Omit<Boss, 'id' | 'is_active'>>) => check(await supabase.from('bosses').update(b).eq('id', id).select()),
  deleteBoss: async (id: number) => check(await supabase.from('bosses').delete().eq('id', id).select()),
  setActive: async (id: number) => check(await supabase.rpc('staff_set_active_boss', { p_boss_id: id })),

  players: async (q: string) => {
    let query = supabase.from('players').select('id,name,created_at,locked_until').order('name').limit(50)
    if (q.trim()) query = query.ilike('name', `%${q.trim().replace(/[%_]/g, (c) => '\\' + c)}%`)
    return check<Player[]>(await query)
  },
  renamePlayer: async (id: string, name: string) => check(await supabase.from('players').update({ name }).eq('id', id).select()),
  deletePlayer: async (id: string) => check(await supabase.from('players').delete().eq('id', id).select()),
  resetPin: async (id: string, pin: string) => check(await supabase.rpc('staff_reset_pin', { p_player_id: id, p_pin: pin })),

  records: async (bossId: number, limit = 200) =>
    check<DamageRecord[]>(
      await supabase
        .from('damage_records')
        .select('id,boss_id,player_id,damage,played_on,created_at,players(name)')
        .eq('boss_id', bossId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(limit),
    ),
  addRecord: async (r: { boss_id: number; player_id: string; damage: number; played_on: string }) =>
    check(await supabase.from('damage_records').insert(r).select().single()),
  updateRecord: async (id: number, r: { damage?: number; played_on?: string }) =>
    check(await supabase.from('damage_records').update(r).eq('id', id).select()),
  deleteRecord: async (id: number) => check(await supabase.from('damage_records').delete().eq('id', id).select()),
}

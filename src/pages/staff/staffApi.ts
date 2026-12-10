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
  image_url: string | null
}
export type Player = { id: string; player_no: number; name: string; created_at: string; locked_until: string | null }
export type DamageRecord = {
  id: number
  boss_id: number
  player_id: string
  damage: number
  played_on: string
  created_at: string
  players: { name: string; player_no: number } | null
}

async function fetchAll<T>(table: string, columns: string, order: string): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const rows = check<T[]>(await supabase.from(table).select(columns).order(order).range(from, from + 999))
    out.push(...rows)
    if (rows.length < 1000) return out
  }
}

function check<T>(r: { data: unknown; error: unknown }): T {
  if (r.error) throw r.error
  return r.data as T
}

export const staffApi = {
  bosses: async () =>
    check<Boss[]>(await supabase.from('bosses').select('id,name,element,max_hp,start_date,end_date,is_active,image_url').order('start_date', { ascending: false }).order('id', { ascending: false })),
  createBoss: async (b: Omit<Boss, 'id' | 'is_active'>) => check(await supabase.from('bosses').insert(b).select().single()),
  updateBoss: async (id: number, b: Partial<Omit<Boss, 'id' | 'is_active'>>) => check(await supabase.from('bosses').update(b).eq('id', id).select()),
  deleteBoss: async (id: number) => check(await supabase.from('bosses').delete().eq('id', id).select()),
  uploadBossImage: async (file: File) => {
    const blob = await shrinkImage(file)
    const path = `${crypto.randomUUID()}.webp`
    const up = await supabase.storage.from('boss-images').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' })
    if (up.error) throw up.error
    return supabase.storage.from('boss-images').getPublicUrl(path).data.publicUrl
  },
  setActive: async (id: number) => check(await supabase.rpc('staff_set_active_boss', { p_boss_id: id })),

  // 数字だけならプレイヤーIDでも探す（名前に数字が入っている人も一緒に出る）
  players: async (q: string) => {
    const t = q.trim().replace(/^(id|ＩＤ|no\.?|#)\s*/i, '')
    let query = supabase.from('players').select('id,player_no,name,created_at,locked_until').order('player_no').limit(50)
    if (/^[0-9０-９]+$/.test(t)) {
      const n = Number(t.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)))
      query = query.or(`player_no.eq.${n},name.ilike.*${n}*`)
    } else if (t) {
      query = query.ilike('name', `%${t.replace(/[%_\\]/g, (c) => '\\' + c)}%`)
    }
    const rows = check<Player[]>(await query)
    // IDがぴったり一致する人を先頭に
    return /^\d+$/.test(t) ? rows.sort((a, b) => Number(b.player_no === Number(t)) - Number(a.player_no === Number(t))) : rows
  },
  renamePlayer: async (id: string, name: string) => check(await supabase.from('players').update({ name }).eq('id', id).select()),
  deletePlayer: async (id: string) => check(await supabase.from('players').delete().eq('id', id).select()),
  resetPin: async (id: string, pin: string) => check(await supabase.rpc('staff_reset_pin', { p_player_id: id, p_pin: pin })),

  // スプレッドシート出力用：全件を1000件ずつ取ってくる
  allPlayers: () => fetchAll<{ id: string; player_no: number; name: string; created_at: string }>('players', 'id,player_no,name,created_at', 'player_no'),
  allRecords: () =>
    fetchAll<{ id: number; boss_id: number; player_id: string; damage: number; played_on: string; created_at: string }>(
      'damage_records',
      'id,boss_id,player_id,damage,played_on,created_at',
      'id',
    ),

  records: async (bossId: number, limit = 200) =>
    check<DamageRecord[]>(
      await supabase
        .from('damage_records')
        .select('id,boss_id,player_id,damage,played_on,created_at,players(name,player_no)')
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

// スマホで重くならないよう、長辺2000pxのWebPに縮小する（拡大表示しても粗くならない大きさ）
async function shrinkImage(file: File, maxSize = 2000): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('画像を読み込めませんでした'))), 'image/webp', 0.85),
  )
}

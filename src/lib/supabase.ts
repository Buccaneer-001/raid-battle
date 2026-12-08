import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const isConfigured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  auth: { persistSession: true, storageKey: 'raid-staff-auth' },
})

// Postgres の例外のヒント（日本語メッセージ）を取り出す
export function errorMessage(e: unknown): string {
  if (e && typeof e === 'object') {
    const o = e as { hint?: string; message?: string }
    if (o.hint && /[ぁ-んァ-ヶ一-龠]/.test(o.hint)) return o.hint
    if (o.message) {
      if (o.message.includes('Invalid login credentials')) return 'メールアドレスかパスワードが違います'
      if (o.message.includes('duplicate key')) return 'その名前はすでに使われています'
      if (o.message.includes('players_name_len')) return '名前は1〜16文字です'
      if (o.message.includes('permission denied') || o.message.includes('row-level security'))
        return 'スタッフとして登録されていません。管理者に確認してください'
      if (o.message.includes('Failed to fetch')) return '通信できませんでした。電波の良い所でもう一度お試しください'
      return o.message
    }
  }
  return 'エラーが発生しました'
}

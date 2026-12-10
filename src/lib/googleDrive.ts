// Googleドライブへの保存（スタッフ画面のデータ出力用）。
// お店のGoogleアカウントでログインしてもらい、このアプリが作ったファイルだけを扱える権限（drive.file）で
// 「バッカニア・レイドバトル データ」フォルダに CSV を Googleスプレッドシートとして保存する。
// クライアントID（.env.production の VITE_GOOGLE_CLIENT_ID）は公開してよい値。未設定ならこの機能は出さない。

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim()
const SCOPE = 'https://www.googleapis.com/auth/drive.file'
export const DRIVE_FOLDER_NAME = 'バッカニア・レイドバトル データ'
export const driveEnabled = !!CLIENT_ID

type TokenResponse = { access_token?: string; expires_in?: number; error?: string; error_description?: string }
type TokenClient = {
  callback: (r: TokenResponse) => void
  error_callback?: (e: { type?: string; message?: string }) => void
  requestAccessToken: (o?: { prompt?: string }) => void
}
declare global {
  interface Window {
    google?: { accounts: { oauth2: { initTokenClient: (c: Record<string, unknown>) => TokenClient } } }
  }
}

let loading: Promise<void> | null = null
let client: TokenClient | null = null
let token: { value: string; exp: number } | null = null
let folderId: string | null = null

// ボタンを押した瞬間にログイン画面を開けるよう、画面を開いた時点で読み込んでおく
export function preloadGoogle(): Promise<void> {
  if (!driveEnabled) return Promise.resolve()
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      if (window.google?.accounts?.oauth2) return resolve()
      const s = document.createElement('script')
      s.src = 'https://accounts.google.com/gsi/client'
      s.async = true
      s.onload = () => resolve()
      s.onerror = () => {
        loading = null
        reject(new Error('Googleに接続できませんでした。通信状態を確認してください'))
      }
      document.head.appendChild(s)
    })
  }
  return loading
}

// ボタンのクリック処理の中で、await より前に呼ぶこと（ポップアップがブロックされないように）
export function getDriveToken(): Promise<string> {
  if (token && token.exp > Date.now() + 60_000) return Promise.resolve(token.value)
  if (!window.google?.accounts?.oauth2) {
    return preloadGoogle().then(() => getDriveToken())
  }
  return new Promise<string>((resolve, reject) => {
    if (!client) {
      client = window.google!.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, callback: () => {} })
    }
    client.callback = (r) => {
      if (r.error || !r.access_token) return reject(new Error('Googleへのログインができませんでした'))
      token = { value: r.access_token, exp: Date.now() + (r.expires_in ?? 3600) * 1000 }
      resolve(r.access_token)
    }
    client.error_callback = (e) =>
      reject(new Error(e?.type === 'popup_closed' ? 'Googleのログイン画面が閉じられました' : 'Googleのログイン画面を開けませんでした。ポップアップを許可してください'))
    client.requestAccessToken({ prompt: '' })
  })
}

async function driveFetch(url: string, init: RequestInit, accessToken: string) {
  const res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${accessToken}` } })
  if (res.status === 401) {
    token = null
    throw new Error('Googleのログインが切れました。もう一度ボタンを押してください')
  }
  if (!res.ok) throw new Error(`Googleドライブに保存できませんでした（${res.status}）`)
  return res.json()
}

async function ensureFolder(accessToken: string): Promise<string> {
  if (folderId) return folderId
  const q = `name = '${DRIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  const found = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&spaces=drive`,
    {},
    accessToken,
  )
  if (found.files?.[0]?.id) return (folderId = found.files[0].id as string)
  const made = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
    },
    accessToken,
  )
  return (folderId = made.id as string)
}

// CSV を Googleスプレッドシートとして保存し、開くためのURLを返す
export async function saveCsvAsSheet(accessToken: string, title: string, csv: string): Promise<string> {
  try {
    return await upload(accessToken, title, csv)
  } catch (e) {
    if (!folderId) throw e
    folderId = null // フォルダが消されていた場合に備えて、もう一度だけ作り直して試す
    return upload(accessToken, title, csv)
  }
}

async function upload(accessToken: string, title: string, csv: string): Promise<string> {
  const parent = await ensureFolder(accessToken)
  const boundary = 'raid' + Math.random().toString(36).slice(2)
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name: title, mimeType: 'application/vnd.google-apps.spreadsheet', parents: [parent] }) +
    `\r\n--${boundary}\r\nContent-Type: text/csv; charset=UTF-8\r\n\r\n` +
    csv +
    `\r\n--${boundary}--`
  const file = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body },
    accessToken,
  )
  return (file.webViewLink as string) ?? `https://docs.google.com/spreadsheets/d/${file.id}/edit`
}

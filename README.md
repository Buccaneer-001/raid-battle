# レイドバトル集計アプリ（仮名：バッカニア・レイドバトル）

店舗イベント「レイドバトル」のダメージを記録し、ボスの残りHP・ランキング・自分の記録をお客さんと共有するWebアプリです。

- お客さん：スマホのブラウザで開くだけ。プレイヤーネーム＋4桁の「あいことば」で登録（個人情報なし）
- スタッフ：`/#/staff` からログインして、最終ダメージを入力

## 構成

| 役割 | サービス |
| --- | --- |
| 画面 | React + Vite（このリポジトリ） |
| データ保存・スタッフのログイン | Supabase（無料プラン） |
| 公開 | Cloudflare（無料プラン） |

## 画面

| URL | 内容 |
| --- | --- |
| `/#/` | 開催中ボスの残りHP、総ダメージ、最近の攻撃、ラストアタック |
| `/#/ranking` | ボスごと・全ボス通算のランキング（上位30位） |
| `/#/me` | 登録・ログイン、自分の記録（日付つき）と順位 |
| `/#/rewards` | 報酬一覧 |
| `/#/staff` | スタッフ：ダメージ入力 |
| `/#/staff/records` | スタッフ：記録の修正・取り消し |
| `/#/staff/bosses` | スタッフ：ボスの作成・HP変更・開催中の切り替え |
| `/#/staff/players` | スタッフ：名前変更・あいことば再設定・削除 |

## 設定を変える場所

- アプリ名・ランキング人数：`src/config.ts`
- 報酬の内容：`src/lib/rules.ts`

## Supabase の準備

1. SQL Editor に `supabase/schema.sql` を貼り付けて Run
2. Authentication → Sign In / Providers で「Allow new users to sign up」をオフにする
3. Authentication → Users → Add user でスタッフのアカウントを作る（Auto Confirm User にチェック）
4. `supabase/add_staff.sql` のメールアドレスを書き換えて Run

## 開発

```bash
cp .env.example .env.local   # Supabase の URL と publishable key を入れる
npm install
npm run dev
```

## Cloudflare での公開

Cloudflare の「Workers & Pages」→「Create application」→ GitHub からこのリポジトリを選んで作成します（設定は `wrangler.jsonc`）。

- ビルドコマンド：`npm run build`
- デプロイコマンド：`npx wrangler deploy`
- Supabase の URL と publishable key は `.env.production` に入っています（公開してよい値のみ）

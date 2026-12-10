-- =============================================================
-- レイドバトル集計アプリ  データベース設定
-- Supabase の「SQL Editor」に全文を貼り付けて「Run」を押してください。
-- 何度実行しても壊れないように作ってあります。
-- =============================================================

create extension if not exists pgcrypto with schema extensions;

-- -------------------------------------------------------------
-- テーブル
-- -------------------------------------------------------------

-- プレイヤー（個人情報なし：名前とあいことばのみ）
create table if not exists public.players (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  pin_hash        text not null,
  failed_attempts int  not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now(),
  constraint players_name_len check (char_length(name) between 1 and 16)
);
create unique index if not exists players_name_key on public.players (lower(name));

-- プレイヤーID（登録順に 1, 2, 3 …）。既にいるプレイヤーには登録が早い順に番号をふる
alter table public.players add column if not exists player_no bigint;
create sequence if not exists public.players_no_seq owned by public.players.player_no;
update public.players p set player_no = t.no
from (
  select id, (select coalesce(max(player_no), 0) from public.players) + row_number() over (order by created_at, id) as no
  from public.players where player_no is null
) t
where p.id = t.id;
-- 次に発行する番号（削除された人の番号は使い回さない）
select setval('public.players_no_seq', greatest(
  (select coalesce(max(player_no), 0) + 1 from public.players),
  (select last_value + case when is_called then 1 else 0 end from public.players_no_seq)
), false);
alter table public.players alter column player_no set default nextval('public.players_no_seq');
alter table public.players alter column player_no set not null;
create unique index if not exists players_no_key on public.players (player_no);

-- ログイン状態（スマホに保存する合言葉の代わりのトークン）
create table if not exists public.player_sessions (
  token      uuid primary key default gen_random_uuid(),
  player_id  uuid not null references public.players(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ボス
create table if not exists public.bosses (
  id         bigint generated always as identity primary key,
  name       text not null,
  element    text not null check (element in ('火','水','土','風','光','闇')),
  max_hp     int  not null check (max_hp > 0),
  start_date date not null,
  end_date   date not null,
  is_active  boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.bosses add column if not exists image_url text;
-- 同時に「開催中」にできるボスは1体だけ
create unique index if not exists bosses_one_active on public.bosses (is_active) where is_active;

-- ダメージ記録
create table if not exists public.damage_records (
  id         bigint generated always as identity primary key,
  boss_id    bigint not null references public.bosses(id) on delete cascade,
  player_id  uuid   not null references public.players(id) on delete cascade,
  damage     int    not null check (damage between 1 and 9999),
  played_on  date   not null default (now() at time zone 'Asia/Tokyo')::date,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index if not exists damage_records_boss_idx   on public.damage_records (boss_id, created_at, id);
create index if not exists damage_records_player_idx on public.damage_records (player_id);

-- スタッフ名簿（ここに登録されたSupabaseユーザーだけがスタッフ画面を使える）
create table if not exists public.staff_members (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from staff_members where user_id = auth.uid()); $$;

-- -------------------------------------------------------------
-- アクセス権
--   お客さん（anon）は表に直接さわれない。下の関数経由でだけ読み書きする。
--   スタッフ（staff_members に登録されたユーザー）だけが管理操作をできる。
-- -------------------------------------------------------------
alter table public.players         enable row level security;
alter table public.player_sessions enable row level security;
alter table public.bosses          enable row level security;
alter table public.damage_records  enable row level security;
alter table public.staff_members   enable row level security;

revoke all on public.players, public.player_sessions, public.bosses, public.damage_records from anon;
revoke all on public.player_sessions, public.staff_members from authenticated;
revoke all on public.staff_members from anon;
grant select, update, delete on public.players to authenticated;
revoke update on public.players from authenticated;
grant update (name) on public.players to authenticated;
grant select, insert, update, delete on public.bosses, public.damage_records to authenticated;

drop policy if exists staff_all on public.players;
drop policy if exists staff_all on public.bosses;
drop policy if exists staff_all on public.damage_records;
create policy staff_all on public.players        for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy staff_all on public.bosses         for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy staff_all on public.damage_records for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- -------------------------------------------------------------
-- 集計用の内部関数
-- -------------------------------------------------------------

-- ボスの状態（総ダメージ・残りHP・ラストアタック）
drop function if exists public.current_boss();
drop function if exists public.boss_status(bigint);
drop function if exists public._boss_status(bigint);
create or replace function public._boss_status(p_boss_id bigint)
returns table (
  boss_id bigint, name text, element text, max_hp int,
  start_date date, end_date date, is_active boolean,
  total_damage bigint, remaining_hp bigint, players_count bigint,
  defeated_at timestamptz, last_attack_name text, last_attack_damage int,
  image_url text
)
language sql stable security definer set search_path = public
as $$
  with b as (select * from bosses where id = p_boss_id),
  running as (
    select r.*, sum(r.damage) over (order by r.created_at, r.id) as cum
    from damage_records r where r.boss_id = p_boss_id
  ),
  la as (
    select running.*, p.name as pname
    from running join players p on p.id = running.player_id, b
    where running.cum >= b.max_hp
    order by running.cum limit 1
  )
  select b.id, b.name, b.element, b.max_hp, b.start_date, b.end_date, b.is_active,
         coalesce((select sum(damage) from damage_records where boss_id = b.id), 0)::bigint,
         greatest(b.max_hp - coalesce((select sum(damage) from damage_records where boss_id = b.id), 0), 0)::bigint,
         (select count(distinct player_id) from damage_records where boss_id = b.id),
         (select created_at from la), (select pname from la), (select damage from la),
         b.image_url
  from b;
$$;

-- -------------------------------------------------------------
-- 公開関数（誰でも呼べる）
-- -------------------------------------------------------------

-- ボス一覧（新しい順）
create or replace function public.list_bosses()
returns table (id bigint, name text, element text, is_active boolean, start_date date, end_date date)
language sql stable security definer set search_path = public
as $$
  select id, name, element, is_active, start_date, end_date from bosses order by start_date desc, id desc;
$$;

-- 開催中ボス（なければ最新のボス）の状態
create or replace function public.current_boss()
returns table (
  boss_id bigint, name text, element text, max_hp int,
  start_date date, end_date date, is_active boolean,
  total_damage bigint, remaining_hp bigint, players_count bigint,
  defeated_at timestamptz, last_attack_name text, last_attack_damage int,
  image_url text
)
language sql stable security definer set search_path = public
as $$
  select s.* from (
    select id from bosses order by is_active desc, start_date desc, id desc limit 1
  ) x, lateral _boss_status(x.id) s;
$$;

create or replace function public.boss_status(p_boss_id bigint)
returns table (
  boss_id bigint, name text, element text, max_hp int,
  start_date date, end_date date, is_active boolean,
  total_damage bigint, remaining_hp bigint, players_count bigint,
  defeated_at timestamptz, last_attack_name text, last_attack_damage int,
  image_url text
)
language sql stable security definer set search_path = public
as $$ select * from _boss_status(p_boss_id); $$;

-- 最近の攻撃
create or replace function public.recent_attacks(p_boss_id bigint, p_limit int default 10)
returns table (player_name text, damage int, played_on date, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select p.name, r.damage, r.played_on, r.created_at
  from damage_records r join players p on p.id = r.player_id
  where r.boss_id = p_boss_id
  order by r.created_at desc, r.id desc
  limit least(greatest(p_limit, 1), 50);
$$;

-- ランキング（p_boss_id が null なら全ボス通算）
create or replace function public.ranking(p_boss_id bigint default null, p_limit int default 30)
returns table (rank bigint, player_name text, total_damage bigint, plays bigint, best_damage int)
language sql stable security definer set search_path = public
as $$
  select rank() over (order by sum(r.damage) desc), p.name, sum(r.damage)::bigint, count(*), max(r.damage)
  from damage_records r join players p on p.id = r.player_id
  where p_boss_id is null or r.boss_id = p_boss_id
  group by p.id, p.name
  order by 1, p.name
  limit least(greatest(p_limit, 1), 100);
$$;

-- -------------------------------------------------------------
-- プレイヤー登録・ログイン
-- -------------------------------------------------------------

create or replace function public.player_register(p_name text, p_pin text)
returns uuid
language plpgsql volatile security definer set search_path = public, extensions
as $$
declare v_id uuid; v_token uuid; v_name text := btrim(p_name);
begin
  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 16 then
    raise exception 'NAME_INVALID' using hint = 'プレイヤーネームは1〜16文字です';
  end if;
  if p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN_INVALID' using hint = 'あいことばは4桁の数字です';
  end if;
  if exists (select 1 from players where lower(name) = lower(v_name)) then
    raise exception 'NAME_TAKEN' using hint = 'そのプレイヤーネームは使われています';
  end if;
  insert into players (name, pin_hash) values (v_name, crypt(p_pin, gen_salt('bf'))) returning id into v_id;
  insert into player_sessions (player_id) values (v_id) returning token into v_token;
  return v_token;
end;
$$;

-- 5回まちがえると15分ロック
create or replace function public.player_login(p_name text, p_pin text)
returns uuid
language plpgsql volatile security definer set search_path = public, extensions
as $$
declare v_p players%rowtype; v_token uuid;
begin
  select * into v_p from players where lower(name) = lower(btrim(p_name)) for update;
  if not found then
    raise exception 'LOGIN_FAILED' using hint = 'プレイヤーネームかあいことばが違います';
  end if;
  if v_p.locked_until is not null and v_p.locked_until > now() then
    raise exception 'LOCKED' using hint = 'しばらく時間をおいてから試してください';
  end if;
  if v_p.pin_hash <> crypt(coalesce(p_pin, ''), v_p.pin_hash) then
    update players set
      failed_attempts = case when v_p.failed_attempts + 1 >= 5 then 0 else v_p.failed_attempts + 1 end,
      locked_until    = case when v_p.failed_attempts + 1 >= 5 then now() + interval '15 minutes' else null end
    where id = v_p.id;
    return null;  -- 失敗（例外にすると上の更新が取り消されるため null を返す）
  end if;
  update players set failed_attempts = 0, locked_until = null where id = v_p.id;
  insert into player_sessions (player_id) values (v_p.id) returning token into v_token;
  return v_token;
end;
$$;

create or replace function public.player_logout(p_token uuid)
returns void
language sql volatile security definer set search_path = public
as $$ delete from player_sessions where token = p_token; $$;

-- 自分の情報と記録
create or replace function public.player_me(p_token uuid)
returns json
language plpgsql stable security definer set search_path = public
as $$
declare v_pid uuid; v_result json;
begin
  select player_id into v_pid from player_sessions where token = p_token;
  if v_pid is null then return null; end if;
  select json_build_object(
    'player_no', p.player_no,
    'name', p.name,
    'created_at', p.created_at,
    'total_damage', coalesce((select sum(damage) from damage_records where player_id = p.id), 0),
    'overall_rank', (
      select rk from (
        select player_id, rank() over (order by sum(damage) desc) rk from damage_records group by player_id
      ) t where t.player_id = p.id),
    'bosses', coalesce((
      select json_agg(x order by x.start_date desc, x.boss_id desc) from (
        select b.id as boss_id, b.name as boss_name, b.element, b.start_date,
               sum(r.damage) as total_damage, count(*) as plays,
               (select rk from (
                  select player_id, rank() over (order by sum(damage) desc) rk
                  from damage_records where boss_id = b.id group by player_id
                ) t where t.player_id = p.id) as rank
        from damage_records r join bosses b on b.id = r.boss_id
        where r.player_id = p.id
        group by b.id
      ) x), '[]'::json),
    'records', coalesce((
      select json_agg(json_build_object(
        'id', r.id, 'boss_name', b.name, 'damage', r.damage, 'played_on', r.played_on
      ) order by r.played_on desc, r.id desc)
      from damage_records r join bosses b on b.id = r.boss_id
      where r.player_id = p.id), '[]'::json)
  ) into v_result
  from players p where p.id = v_pid;
  return v_result;
end;
$$;

-- -------------------------------------------------------------
-- スタッフ専用関数
-- -------------------------------------------------------------

create or replace function public.staff_reset_pin(p_player_id uuid, p_pin text)
returns void
language plpgsql volatile security definer set search_path = public, extensions
as $$
begin
  if not is_staff() then raise exception 'STAFF_ONLY' using hint = 'スタッフ専用の操作です'; end if;
  if p_pin !~ '^[0-9]{4}$' then raise exception 'PIN_INVALID' using hint = 'あいことばは4桁の数字です'; end if;
  update players set pin_hash = crypt(p_pin, gen_salt('bf')), failed_attempts = 0, locked_until = null
  where id = p_player_id;
  delete from player_sessions where player_id = p_player_id;
end;
$$;

-- 開催中ボスの切り替え
create or replace function public.staff_set_active_boss(p_boss_id bigint)
returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not is_staff() then raise exception 'STAFF_ONLY' using hint = 'スタッフ専用の操作です'; end if;
  update bosses set is_active = false where is_active and id <> p_boss_id;
  update bosses set is_active = true where id = p_boss_id;
end;
$$;

-- -------------------------------------------------------------
-- ボス画像の保存場所（誰でも見られる。アップロードはスタッフだけ）
-- -------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('boss-images', 'boss-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

drop policy if exists boss_images_staff_insert on storage.objects;
drop policy if exists boss_images_staff_update on storage.objects;
drop policy if exists boss_images_staff_delete on storage.objects;
create policy boss_images_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'boss-images' and public.is_staff());
create policy boss_images_staff_update on storage.objects for update to authenticated
  using (bucket_id = 'boss-images' and public.is_staff());
create policy boss_images_staff_delete on storage.objects for delete to authenticated
  using (bucket_id = 'boss-images' and public.is_staff());

-- -------------------------------------------------------------
-- 関数の実行権限
-- -------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.list_bosses(), public.current_boss(), public.boss_status(bigint),
  public.recent_attacks(bigint, int), public.ranking(bigint, int),
  public.player_register(text, text), public.player_login(text, text),
  public.player_logout(uuid), public.player_me(uuid)
to anon, authenticated;
grant execute on function public.staff_reset_pin(uuid, text), public.staff_set_active_boss(bigint), public.is_staff() to authenticated;


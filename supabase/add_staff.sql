-- スタッフを追加するSQL
-- 1. Supabase の「Authentication」→「Users」→「Add user」→「Create new user」で
--    メールアドレスとパスワードを入れ、「Auto Confirm User」にチェックして作成する
-- 2. 下の 'staff@example.com' を、そのメールアドレスに書き換える
-- 3. SQL Editor に貼り付けて「Run」を押す
insert into public.staff_members (user_id)
select id from auth.users where email = 'staff@example.com'
on conflict do nothing;

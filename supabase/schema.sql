-- Dán toàn bộ file này vào Supabase > SQL Editor rồi nhấn Run. Chạy lại nhiều lần cũng không sao.
create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 100000),
  -- Mã của lần ghi gần nhất, để hai máy ghi cùng lúc không đè lên nhau
  write_id uuid not null,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

-- Ai chỉ đọc và ghi được dòng của người đó
revoke all on public.progress from anon, authenticated;
grant select, insert, update on public.progress to authenticated;

drop policy if exists "doc tien do cua minh" on public.progress;
create policy "doc tien do cua minh" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "tao tien do cua minh" on public.progress;
create policy "tao tien do cua minh" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "sua tien do cua minh" on public.progress;
create policy "sua tien do cua minh" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);


-- Game tự làm trong Xưởng, mỗi game một dòng
create table if not exists public.games (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 1000000),
  write_id uuid not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.games enable row level security;

revoke all on public.games from anon, authenticated;
grant select, insert, update, delete on public.games to authenticated;

drop policy if exists "game cua minh" on public.games;
create policy "game cua minh" on public.games
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Mỗi người tối đa 100 game, để một tài khoản không dùng hết dung lượng
create or replace function public.limit_games() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.games where user_id = new.user_id) >= 100 then
    raise exception 'too many games' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists limit_games on public.games;
create trigger limit_games before insert on public.games
  for each row execute function public.limit_games();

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

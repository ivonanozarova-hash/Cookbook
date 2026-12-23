create table if not exists public.recipes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  primary key(user_id,id)
);
alter table public.recipes enable row level security;
create policy "Read own recipes" on public.recipes for select to authenticated using (auth.uid() = user_id);
create policy "Insert own recipes" on public.recipes for insert to authenticated with check (auth.uid() = user_id);
create policy "Update own recipes" on public.recipes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Delete own recipes" on public.recipes for delete to authenticated using (auth.uid() = user_id);
revoke all on public.recipes from anon;
grant select,insert,update,delete on public.recipes to authenticated;

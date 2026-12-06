-- ChineseQuest sync storage. Shares a Supabase project with another app: only adds cq_ objects.
create table public.cq_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('words','sets','attempts','sessions','snapshots','profile')),
  key text not null check (length(key) <= 200),
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);
create index cq_items_user_updated on public.cq_items (user_id, updated_at);

create function public.cq_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger cq_items_touch before insert or update on public.cq_items
  for each row execute function public.cq_touch();

alter table public.cq_items enable row level security;
revoke all on public.cq_items from anon, authenticated;
grant select, insert, update on public.cq_items to authenticated;
create policy "cq: read own" on public.cq_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "cq: insert own" on public.cq_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cq: update own" on public.cq_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

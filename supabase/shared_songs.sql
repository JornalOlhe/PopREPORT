-- Músicas do Spotify indicadas pelo botão "+" (CRUD). Todos os usuários logados leem; cada um altera só as suas.
create table if not exists public.shared_songs (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  spotify_id text not null check (spotify_id ~ '^[A-Za-z0-9]{22}$'),
  shared_by text not null check (char_length(btrim(shared_by)) between 2 and 40),
  genre text not null check (char_length(genre) between 2 and 30),
  created_at timestamptz not null default now(),
  unique (owner_id, spotify_id)
);
create index if not exists shared_songs_owner_idx on public.shared_songs (owner_id);
alter table public.shared_songs enable row level security;
create policy shared_songs_read on public.shared_songs for select to authenticated using (true);
create policy shared_songs_own_insert on public.shared_songs for insert to authenticated with check (owner_id = (select auth.uid()));
create policy shared_songs_own_update on public.shared_songs for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy shared_songs_own_delete on public.shared_songs for delete to authenticated using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.shared_songs to authenticated;

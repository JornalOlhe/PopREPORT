-- ============================================================================
-- POPREPORT - SCHEMA SUPABASE (PostgreSQL)
-- Estado final das migrações aplicadas ao projeto, em um único script que roda
-- num banco Supabase vazio. Ordem de execução: schema.sql → seed.sql → le6_joins.sql
--
-- Entidades: profiles (usuário), playlists, playlist_tracks (N:N), artists,
-- albums, tracks, genres, artist_genres (N:N).
-- Catálogo: todos os usuários logados leem; cada um cria/edita/apaga só o que é seu
-- (owner_id = auth.uid()). Linhas vindas da Deezer/seed não têm dono (somente leitura).
-- Playlists: cada usuário vê e altera só as suas (RLS).
-- ============================================================================

-- ---------- Tabelas ----------
create table public.artists (
  id bigint generated always as identity primary key,
  source text not null default 'manual' constraint artists_source_check check (source in ('deezer','spotify','seed','manual')),
  external_id text not null default replace(gen_random_uuid()::text,'-','') check (external_id ~ '^[A-Za-z0-9]{1,32}$'),
  name text not null check (char_length(name) between 1 and 160),
  image_url text check (image_url is null or image_url ~ '^https://'),
  created_at timestamptz not null default now(),
  owner_id uuid default auth.uid() references auth.users(id) on delete set null,
  unique (source, external_id)
);
create table public.albums (
  id bigint generated always as identity primary key,
  artist_id bigint not null references public.artists(id) on delete cascade,
  source text not null default 'manual' constraint albums_source_check check (source in ('deezer','spotify','seed','manual')),
  external_id text not null default replace(gen_random_uuid()::text,'-','') check (external_id ~ '^[A-Za-z0-9]{1,32}$'),
  title text not null check (char_length(title) between 1 and 200),
  image_url text check (image_url is null or image_url ~ '^https://'),
  release_date text check (release_date is null or release_date ~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$'),
  created_at timestamptz not null default now(),
  owner_id uuid default auth.uid() references auth.users(id) on delete set null,
  unique (source, external_id)
);
create table public.tracks (
  id bigint generated always as identity primary key,
  album_id bigint not null references public.albums(id) on delete cascade,
  source text not null default 'manual' constraint tracks_source_check check (source in ('deezer','spotify','seed','manual')),
  external_id text not null default replace(gen_random_uuid()::text,'-','') check (external_id ~ '^[A-Za-z0-9]{1,32}$'),
  title text not null check (char_length(title) between 1 and 200),
  duration_ms integer not null default 0 check (duration_ms between 0 and 7200000),
  explicit boolean not null default false,
  track_number smallint not null default 1 check (track_number between 0 and 999),
  url text check (url is null or url ~ '^https://'),
  created_at timestamptz not null default now(),
  owner_id uuid default auth.uid() references auth.users(id) on delete set null,
  unique (source, external_id)
);
create table public.genres (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) between 1 and 80),
  owner_id uuid default auth.uid() references auth.users(id) on delete set null
);
create table public.artist_genres (
  artist_id bigint not null references public.artists(id) on delete cascade,
  genre_id bigint not null references public.genres(id) on delete cascade,
  primary key (artist_id, genre_id)
);
create table public.profiles (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null default 'Visitante' check (char_length(display_name) between 1 and 100)
);
create table public.playlists (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text check (description is null or char_length(description) <= 300),
  created_at timestamptz not null default now()
);
create table public.playlist_tracks (
  playlist_id bigint not null references public.playlists(id) on delete cascade,
  track_id bigint not null references public.tracks(id) on delete cascade,
  position integer not null,
  added_at timestamptz not null default now(),
  primary key (playlist_id, track_id)
);

-- ---------- Índices ----------
create unique index playlists_owner_name_uq on public.playlists (owner_id, lower(btrim(name)));
create unique index profiles_display_name_uq on public.profiles (lower(btrim(display_name)));
create index albums_artist_idx on public.albums (artist_id);
create index tracks_album_idx on public.tracks (album_id);
create index playlist_tracks_track_idx on public.playlist_tracks (track_id);
create index artist_genres_genre_idx on public.artist_genres (genre_id);
create index artists_owner_idx on public.artists (owner_id);
create index albums_owner_idx on public.albums (owner_id);
create index tracks_owner_idx on public.tracks (owner_id);
create index genres_owner_idx on public.genres (owner_id);

-- ---------- RLS ----------
alter table public.artists enable row level security;
alter table public.albums enable row level security;
alter table public.tracks enable row level security;
alter table public.genres enable row level security;
alter table public.artist_genres enable row level security;
alter table public.profiles enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;

-- Catálogo: leitura para quem está logado; escrita só nas próprias linhas.
do $$ declare t text; begin
  foreach t in array array['artists','albums','tracks','genres'] loop
    execute format('create policy %I on public.%I for select to authenticated using (true)', 'catalog_read_'||t, t);
    execute format('create policy %I on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t||'_own_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t||'_own_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t||'_own_delete', t);
  end loop;
end $$;
create policy catalog_read_artist_genres on public.artist_genres for select to authenticated using (true);
create policy artist_genres_own_insert on public.artist_genres for insert to authenticated
  with check (exists (select 1 from public.artists a where a.id = artist_id and a.owner_id = (select auth.uid())));
create policy artist_genres_own_delete on public.artist_genres for delete to authenticated
  using (exists (select 1 from public.artists a where a.id = artist_id and a.owner_id = (select auth.uid())));

create policy profiles_own_select on public.profiles for select to authenticated using (owner_id = (select auth.uid()));
create policy profiles_own_insert on public.profiles for insert to authenticated with check (owner_id = (select auth.uid()));
create policy profiles_own_update on public.profiles for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy playlists_own_select on public.playlists for select to authenticated using (owner_id = (select auth.uid()));
create policy playlists_own_insert on public.playlists for insert to authenticated with check (owner_id = (select auth.uid()));
create policy playlists_own_update on public.playlists for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy playlists_own_delete on public.playlists for delete to authenticated using (owner_id = (select auth.uid()));

create policy playlist_tracks_own_select on public.playlist_tracks for select to authenticated
  using (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = (select auth.uid())));
create policy playlist_tracks_own_delete on public.playlist_tracks for delete to authenticated
  using (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = (select auth.uid())));

-- ---------- Permissões mínimas (sem acesso para anon) ----------
revoke all on public.artists, public.albums, public.tracks, public.genres, public.artist_genres, public.playlists, public.playlist_tracks, public.profiles from anon, authenticated;
grant select, insert, update, delete on public.artists, public.albums, public.tracks, public.genres, public.playlists to authenticated;
grant select, insert, delete on public.artist_genres to authenticated;
grant select, delete on public.playlist_tracks to authenticated;
grant select, insert, update on public.profiles to authenticated;

-- ---------- Funções e gatilhos ----------
-- Limite de 100 playlists por usuário (gatilho, para evitar recursão na política de INSERT).
create or replace function public.limit_playlists_per_user() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.playlists where owner_id = new.owner_id) >= 100 then
    raise exception 'playlist_limit' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.limit_playlists_per_user() from public, anon, authenticated;
create trigger playlists_limit_per_user before insert on public.playlists for each row execute function public.limit_playlists_per_user();

-- Perfil criado automaticamente no cadastro (nome de usuário único).
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (owner_id, display_name)
  values (new.id, left(btrim(coalesce(new.raw_user_meta_data->>'name', 'Visitante')), 100))
  on conflict do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Checa se o nome de usuário está livre antes do cadastro.
create or replace function public.username_available(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where lower(btrim(display_name)) = lower(btrim(p_name)));
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Única porta para gravar faixas da Deezer/Spotify: valida dono, tamanho e origem.
-- As linhas de catálogo criadas aqui ficam sem dono (somente leitura para todos).
create or replace function public.add_track_to_playlist(p_playlist_id bigint, p jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_src text := p->>'source';
  v_artist bigint; v_album bigint; v_track bigint; v_pos integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform 1 from public.playlists where id = p_playlist_id and owner_id = uid for update;
  if not found then raise exception 'playlist_not_found' using errcode = 'P0002'; end if;
  if v_src is null or v_src not in ('deezer','spotify') then raise exception 'invalid_source' using errcode = '22023'; end if;
  if (select count(*) from public.playlist_tracks where playlist_id = p_playlist_id) >= 500 then
    raise exception 'playlist_full' using errcode = '54000';
  end if;

  insert into public.artists (source, external_id, name, image_url, owner_id)
  values (v_src, p->>'artistId', left(p->>'artist', 160), nullif(p->>'artistImage', ''), null)
  on conflict (source, external_id) do update set image_url = coalesce(public.artists.image_url, excluded.image_url)
  returning id into v_artist;

  insert into public.albums (artist_id, source, external_id, title, image_url, release_date, owner_id)
  values (v_artist, v_src, p->>'albumId', left(p->>'album', 200), nullif(p->>'image', ''), nullif(p->>'releaseDate', ''), null)
  on conflict (source, external_id) do update set image_url = coalesce(public.albums.image_url, excluded.image_url),
    release_date = coalesce(public.albums.release_date, excluded.release_date)
  returning id into v_album;

  insert into public.tracks (album_id, source, external_id, title, duration_ms, explicit, track_number, url, owner_id)
  values (v_album, v_src, p->>'trackId', left(p->>'track', 200),
          least(greatest(coalesce((p->>'durationMs')::integer, 0), 0), 7200000),
          coalesce((p->>'explicit')::boolean, false),
          least(greatest(coalesce((p->>'trackNumber')::integer, 1), 0), 999),
          nullif(p->>'url', ''), null)
  on conflict (source, external_id) do update set url = coalesce(public.tracks.url, excluded.url)
  returning id into v_track;

  select coalesce(max(position), 0) + 1 into v_pos from public.playlist_tracks where playlist_id = p_playlist_id;
  insert into public.playlist_tracks (playlist_id, track_id, position)
  values (p_playlist_id, v_track, v_pos) on conflict do nothing;
  return v_track;
end;
$$;
revoke all on function public.add_track_to_playlist(bigint, jsonb) from public, anon;
grant execute on function public.add_track_to_playlist(bigint, jsonb) to authenticated;

-- ---------- Músicas indicadas pelo botão + (shared_songs) ----------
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

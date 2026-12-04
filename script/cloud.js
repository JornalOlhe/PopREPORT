// Cliente mínimo do Supabase (Auth por e-mail/senha + PostgREST) para o PopReport online.
// Usa apenas a chave pública (publishable); as regras de acesso ficam no banco (RLS).
(function (root) {
  'use strict';
  const cfg = root.POPREPORT_SUPABASE;
  const SESSION_KEY = 'popreport.sb.session.v1';
  let session = null;
  let readyPromise = null;

  function readSession() {
    try {
      const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (saved?.access_token && saved?.refresh_token && saved?.expires_at) return saved;
    } catch { /* armazenamento indisponível */ }
    return null;
  }
  function keepSession(next) {
    session = { access_token: next.access_token, refresh_token: next.refresh_token, expires_at: next.expires_at || Math.floor(Date.now() / 1000) + Number(next.expires_in || 3600) };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* sessão só desta aba */ }
    return session;
  }
  async function auth(path, body) {
    const response = await fetch(`${cfg.url}/auth/v1/${path}`, {
      method: 'POST',
      headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.msg || data.error_description || 'auth'); error.status = response.status; throw error; }
    return data;
  }
  async function ensureSession() {
    session = session || readSession();
    const now = Math.floor(Date.now() / 1000);
    if (session && session.expires_at - 60 > now) return session;
    if (session) {
      try { return keepSession(await auth('token?grant_type=refresh_token', { refresh_token: session.refresh_token })); }
      catch (error) { if (!error.status || error.status >= 500) throw error; session = null; }
    }
    const error = new Error('Sua sessão expirou. Entre novamente.'); error.status = 401; throw error;
  }
  function authMessage(error) {
    const t = String(error?.message || '');
    if (/already registered|already been registered/i.test(t)) return 'Este e-mail já tem uma conta.';
    if (/invalid login|invalid_credentials/i.test(t)) return 'E-mail ou senha incorretos.';
    if (/email not confirmed/i.test(t)) return 'Confirme seu e-mail antes de entrar.';
    if (/password/i.test(t)) return 'Use uma senha com pelo menos 8 caracteres.';
    if (/valid email|invalid.*email/i.test(t)) return 'E-mail inválido.';
    if (/rate|too many/i.test(t)) return 'Muitas tentativas. Aguarde um pouco.';
    return 'Não foi possível concluir. Tente novamente.';
  }
  const emailOk = v => /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(v) && v.length <= 254;
  async function signUp(name, email, password) {
    name = String(name || '').trim(); email = String(email || '').trim().toLowerCase();
    if (name.length < 2 || name.length > 100) throw new Error('Use um nome de 2 a 100 caracteres.');
    if (!emailOk(email)) throw new Error('E-mail inválido.');
    if (String(password).length < 8 || String(password).length > 72) throw new Error('Use uma senha de 8 a 72 caracteres.');
    const free = await fetch(`${cfg.url}/rest/v1/rpc/username_available`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_name: name }), signal: AbortSignal.timeout(10000) }).then(r => r.ok ? r.json() : true).catch(() => true);
    if (free === false) throw new Error('Este nome de usuário já está em uso.');
    let data;
    try { data = await auth('signup', { email, password, data: { name } }); } catch (error) { throw new Error(authMessage(error)); }
    if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) throw new Error('Este e-mail já tem uma conta.');
    if (data.access_token) { keepSession(data); readyPromise = null; return { loggedIn: true }; }
    return { loggedIn: false };
  }
  async function signIn(email, password) {
    let data;
    try { data = await auth('token?grant_type=password', { email: String(email || '').trim().toLowerCase(), password: String(password || '') }); } catch (error) { throw new Error(authMessage(error)); }
    keepSession(data); readyPromise = null;
  }
  function signOut() {
    session = null; readyPromise = null;
    try { localStorage.removeItem(SESSION_KEY); } catch { /* nada a limpar */ }
  }
  function friendly(data) {
    const text = `${data?.message || ''} ${data?.hint || ''}`;
    if (data?.code === '23505') return /profiles_display_name/.test(text + (data?.details || '')) ? 'Este nome de usuário já está em uso.' : /playlists/.test(text) ? 'Você já tem uma playlist com esse nome.' : 'Já existe um registro igual.';
    if (data?.code === '23505' && /genres/.test(text + (data?.details || ''))) return 'Já existe um gênero com esse nome.';
    if (data?.code === '23505' && /shared_songs/.test(text + (data?.details || ''))) return 'Você já adicionou essa música.';
    if (data?.code === '23503') return 'Este registro está em uso por outro e não pode ser removido.';
    if (data?.code === '23514') return 'Algum campo tem valor inválido (links precisam começar com https://).';
    if (/playlist_full/.test(text)) return 'Esta playlist atingiu o limite de 500 músicas.';
    if (/playlist_not_found/.test(text)) return 'Escolha uma playlist da sua coleção.';
    if (data?.code === '42501') return 'Limite de playlists atingido ou ação não permitida.';
    return 'Não foi possível concluir esta ação. Tente novamente.';
  }
  async function rest(path, { method = 'GET', body, prefer } = {}) {
    const current = await ensureSession();
    const response = await fetch(`${cfg.url}/rest/v1/${path}`, {
      method,
      headers: { apikey: cfg.key, Authorization: `Bearer ${current.access_token}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    if (!response.ok) throw new Error(friendly(data));
    return data;
  }

  const trackKey = row => `${row.source}:${row.external_id}`;

  // LE6 - JOINs: as consultas abaixo leem views do Supabase (supabase/le6_joins.sql) que juntam varias tabelas.
  async function collection() {
    const [profile, playlists, links] = await Promise.all([
      rest('profiles?select=display_name&limit=1'),
      // v_playlist_resumo = playlists JOIN profiles LEFT JOIN playlist_tracks/tracks/albums (totais por playlist)
      rest('v_playlist_resumo?select=playlist_id,name,description,total_faixas,duracao_ms,total_artistas&order=playlist_id.asc&limit=100'),
      // v_playlist_faixas = playlist_tracks JOIN playlists JOIN tracks JOIN albums JOIN artists
      rest('v_playlist_faixas?select=playlist_id,track_id,source,external_id,position&order=position.asc&limit=5000')
    ]);
    return {
      profile: { name: profile?.[0]?.display_name || 'Visitante' },
      playlists: (playlists || []).map(p => {
        const own = (links || []).filter(l => l.playlist_id === p.playlist_id);
        return { id: p.playlist_id, name: p.name, description: p.description || '', songIds: own.map(l => l.track_id), trackKeys: own.map(l => trackKey(l)),
          totalTracks: p.total_faixas, totalArtists: p.total_artistas, durationMs: Number(p.duracao_ms) };
      })
    };
  }
  async function songs() {
    // JOIN de 5 tabelas numa unica consulta (v_playlist_faixas), em vez de embutir tabelas aninhadas.
    const rows = await rest('v_playlist_faixas?select=added_at,track_id,source,external_id,title,duration_ms,url,album_titulo,image_url,artist_external_id,artista_nome&order=added_at.desc&limit=1000');
    const seen = new Set();
    const out = [];
    for (const row of rows || []) {
      if (seen.has(row.track_id)) continue;
      seen.add(row.track_id);
      out.push({
        id: row.track_id, source: row.source, externalId: row.external_id, artistId: row.artist_external_id || '',
        artist: row.artista_nome || '', track: row.title, album: row.album_titulo || '', image: row.image_url || '',
        duration: Math.round(Number(row.duration_ms || 0) / 1000), url: row.url || '', genre: '', createdAt: row.added_at
      });
      if (out.length >= 500) break;
    }
    return out;
  }
  // v_artista_catalogo = artists LEFT JOIN albums LEFT JOIN tracks LEFT JOIN artist_genres LEFT JOIN genres
  async function catalog() {
    const rows = await rest('v_artista_catalogo?select=id,source,external_id,name,image_url,total_albuns,total_faixas,generos&order=name.asc&limit=100');
    return (rows || []).map(r => ({ id: r.external_id, source: r.source, name: r.name, image: r.image_url || '', albums: r.total_albuns, tracks: r.total_faixas, genres: r.generos || '' }));
  }
  const saveProfile = name => rest('profiles?on_conflict=owner_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { display_name: name } });
  const createPlaylist = (name, description) => rest('playlists', { method: 'POST', prefer: 'return=minimal', body: { name, description: description || null } });
  const addTrack = (playlistId, payload) => rest('rpc/add_track_to_playlist', { method: 'POST', body: { p_playlist_id: Number(playlistId), p: payload } });

  const removeTrack = (playlistId, trackId) => rest(`playlist_tracks?playlist_id=eq.${Number(playlistId)}&track_id=eq.${Number(trackId)}`, { method: 'DELETE', prefer: 'return=minimal' });
  const deletePlaylist = playlistId => rest(`playlists?id=eq.${Number(playlistId)}`, { method: 'DELETE', prefer: 'return=minimal' });

  // Editar nome e descrição da playlist (UPDATE; RLS garante que é do próprio usuário).
  const updatePlaylist = (playlistId, name, description) => rest(`playlists?id=eq.${Number(playlistId)}`, { method: 'PATCH', prefer: 'return=minimal', body: { name, description: description || null } });

  // ---------- CRUD do catálogo: artistas, álbuns, músicas e gêneros ----------
  // Leitura de tudo (catálogo público para quem está logado); escrita só nas linhas com owner_id = usuário.
  const CATALOG = {
    artists: { select: 'id,name,image_url,owner_id,created_at,artist_genres(genre_id,genres(name))', order: 'name.asc', fields: ['name', 'image_url'] },
    albums: { select: 'id,title,release_date,image_url,owner_id,artist_id,artists(name)', order: 'title.asc', fields: ['title', 'artist_id', 'release_date', 'image_url'] },
    tracks: { select: 'id,title,duration_ms,track_number,explicit,owner_id,album_id,albums(title,artists(name))', order: 'title.asc', fields: ['title', 'album_id', 'track_number', 'duration_ms', 'explicit'] },
    genres: { select: 'id,name,owner_id', order: 'name.asc', fields: ['name'] }
  };
  const kindOf = kind => { if (!CATALOG[kind]) throw new Error('Tipo de cadastro inválido.'); return CATALOG[kind]; };
  // id do usuário logado, lido do token (JWT) da sessão.
  function userId() {
    try {
      const part = String(session?.access_token || '').split('.')[1];
      const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(json).sub || '';
    } catch { return ''; }
  }
  async function catalogList(kind) {
    const k = kindOf(kind);
    await ensureSession();
    return (await rest(`${kind}?select=${k.select}&order=${k.order}&limit=500`)) || [];
  }
  async function catalogSave(kind, id, data) {
    const k = kindOf(kind), body = {};
    for (const f of k.fields) if (data[f] !== undefined) body[f] = data[f];
    const rows = id
      ? await rest(`${kind}?id=eq.${Number(id)}`, { method: 'PATCH', prefer: 'return=representation', body })
      : await rest(kind, { method: 'POST', prefer: 'return=representation', body });
    if (!rows?.length) throw new Error('Você só pode alterar o que você cadastrou.');
    return rows[0];
  }
  async function catalogDelete(kind, id) {
    kindOf(kind);
    const rows = await rest(`${kind}?id=eq.${Number(id)}`, { method: 'DELETE', prefer: 'return=representation' });
    if (!rows?.length) throw new Error('Você só pode apagar o que você cadastrou.');
  }
  // Troca os gêneros de um artista (tabela N:N artist_genres).
  async function setArtistGenres(artistId, genreIds) {
    const id = Number(artistId);
    await rest(`artist_genres?artist_id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' });
    const list = [...new Set(genreIds.map(Number))].filter(Number.isInteger);
    if (list.length) await rest('artist_genres', { method: 'POST', prefer: 'return=minimal', body: list.map(g => ({ artist_id: id, genre_id: g })) });
  }

  // ---------- CRUD das músicas do botão + (shared_songs) ----------
  const sharedList = async () => (await rest('shared_songs?select=id,owner_id,spotify_id,shared_by,genre,created_at&order=created_at.desc&limit=100')) || [];
  async function sharedSave(id, data) {
    const body = { spotify_id: data.spotify_id, shared_by: data.shared_by, genre: data.genre };
    const rows = id
      ? await rest(`shared_songs?id=eq.${Number(id)}`, { method: 'PATCH', prefer: 'return=representation', body })
      : await rest('shared_songs', { method: 'POST', prefer: 'return=representation', body });
    if (!rows?.length) throw new Error('Você só pode alterar o que você adicionou.');
    return rows[0];
  }
  async function sharedDelete(id) {
    const rows = await rest(`shared_songs?id=eq.${Number(id)}`, { method: 'DELETE', prefer: 'return=representation' });
    if (!rows?.length) throw new Error('Você só pode apagar o que você adicionou.');
  }

  // true quando há configuração pública e o usuário entrou com e-mail e senha.
  function ready() {
    readyPromise ||= (async () => {
      if (!cfg?.url || !cfg?.key) return false;
      try { await ensureSession(); return true; } catch { return false; }
    })();
    return readyPromise;
  }
  root.PopReportCloud = { ready, signUp, signIn, signOut, collection, songs, catalog, saveProfile, createPlaylist, updatePlaylist, addTrack, removeTrack, deletePlaylist, userId, catalogList, catalogSave, catalogDelete, setArtistGenres, sharedList, sharedSave, sharedDelete };
})(globalThis);

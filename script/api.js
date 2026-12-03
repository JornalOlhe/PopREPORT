(function (root) {
  'use strict';
  const storageKey = 'popreport.saved.v1';
  const collectionKey = 'popreport.collection.v1';
  const idPattern = /^[A-Za-z0-9]{1,32}$/;

  // ---------- Armazenamento local (reserva quando o banco online não está ativo) ----------
  function collectionData() {
    try {
      const data = JSON.parse(localStorage.getItem(collectionKey) || 'null');
      if (data && typeof data.profile?.name === 'string' && Array.isArray(data.playlists)) return data;
      return { profile: { name: 'Visitante' }, playlists: [] };
    } catch { throw new Error('Não foi possível acessar sua coleção neste navegador.'); }
  }
  function saveCollection(data) {
    try { localStorage.setItem(collectionKey, JSON.stringify(data)); }
    catch { throw new Error('Não foi possível salvar neste navegador.'); }
  }
  function storedSongs() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(value) ? value.filter(s => s && typeof s.id === 'string' && typeof s.artist === 'string' && typeof s.track === 'string').slice(0, 500) : [];
    } catch { throw new Error('Não foi possível acessar suas músicas neste navegador. Verifique se o armazenamento está permitido.'); }
  }
  const keyOf = id => (String(id).includes(':') ? String(id) : `spotify:${id}`);
  const localKeys = playlist => playlist.songIds.map(keyOf);

  function validTrack(input) {
    const t = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const text = (v, max) => String(v ?? '').trim().slice(0, max);
    const out = {
      source: t.source, trackId: String(t.trackId ?? ''), track: text(t.track, 200), artistId: String(t.artistId ?? ''), artist: text(t.artist, 160),
      albumId: String(t.albumId ?? ''), album: text(t.album, 200), image: text(t.image, 500), artistImage: text(t.artistImage, 500),
      releaseDate: /^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(t.releaseDate || '')) ? String(t.releaseDate) : '', url: text(t.url, 500),
      durationMs: Math.max(0, Math.min(7200000, Math.round(Number(t.durationMs) || 0))), explicit: Boolean(t.explicit),
      trackNumber: Math.max(0, Math.min(999, Math.round(Number(t.trackNumber) || 1)))
    };
    if (!['deezer', 'spotify'].includes(out.source) || !out.track || !out.artist || !out.album) throw new Error('Dados da música incompletos.');
    if (![out.trackId, out.artistId, out.albumId].every(v => idPattern.test(v))) throw new Error('Identificação da música inválida.');
    for (const key of ['image', 'artistImage', 'url']) if (out[key] && !/^https:\/\//.test(out[key])) out[key] = '';
    return out;
  }
  // Apaga do navegador as músicas que não estão em nenhuma playlist.
  function pruneSongs(data) {
    const used = new Set(data.playlists.flatMap(p => p.songIds.map(String)));
    try { localStorage.setItem(storageKey, JSON.stringify(storedSongs().filter(s => used.has(String(s.id))))); } catch { /* mantém como está */ }
  }
  const localStore = {
    async collection() { const data = collectionData(); return { ...data, playlists: data.playlists.map(p => ({ ...p, trackKeys: localKeys(p) })) }; },
    async profile(name) { const data = collectionData(); data.profile.name = name; saveCollection(data); },
    async playlist(name, description) {
      const data = collectionData();
      if (data.playlists.length >= 100) throw new Error('Limite da coleção atingido.');
      if (data.playlists.some(p => p.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error('Você já tem uma playlist com esse nome.');
      data.playlists.push({ id: crypto.randomUUID(), name, description, songIds: [] });
      saveCollection(data);
    },
    async songs() { return storedSongs(); },
    async catalog() { return []; },
    async removeTrack(playlistId, trackId) {
      const data = collectionData();
      const playlist = data.playlists.find(p => String(p.id) === String(playlistId));
      if (!playlist) throw new Error('Escolha uma playlist da sua coleção.');
      playlist.songIds = playlist.songIds.filter(id => String(id) !== String(trackId));
      saveCollection(data);
      pruneSongs(data);
    },
    async updatePlaylist(playlistId, name, description) {
      const data = collectionData();
      const playlist = data.playlists.find(p => String(p.id) === String(playlistId));
      if (!playlist) throw new Error('Escolha uma playlist da sua coleção.');
      if (data.playlists.some(p => p !== playlist && p.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error('Você já tem uma playlist com esse nome.');
      playlist.name = name; playlist.description = description;
      saveCollection(data);
    },
    async deletePlaylist(playlistId) {
      const data = collectionData();
      data.playlists = data.playlists.filter(p => String(p.id) !== String(playlistId));
      saveCollection(data);
      pruneSongs(data);
    },
    async add(playlistId, track) {
      const data = collectionData();
      const playlist = data.playlists.find(p => String(p.id) === String(playlistId));
      if (!playlist) throw new Error('Escolha uma playlist da sua coleção.');
      if (playlist.songIds.length >= 500) throw new Error('Esta playlist atingiu o limite de 500 músicas.');
      const id = track.source === 'spotify' ? track.trackId : `${track.source}:${track.trackId}`;
      const existing = storedSongs().find(s => s.id === id);
      const item = { ...existing, id, source: track.source, externalId: track.trackId, artistId: track.artistId, artist: track.artist, track: track.track, album: track.album, albumId: track.albumId, artistImage: track.artistImage, releaseDate: track.releaseDate, explicit: track.explicit, trackNumber: track.trackNumber, image: track.image, duration: Math.round(track.durationMs / 1000), url: track.url, genre: existing?.genre || '', createdAt: existing?.createdAt || new Date().toISOString() };
      try { localStorage.setItem(storageKey, JSON.stringify([item, ...storedSongs().filter(s => s.id !== id)].slice(0, 500))); }
      catch { throw new Error('Não foi possível salvar neste navegador. Verifique se o armazenamento está permitido.'); }
      if (!playlist.songIds.includes(id)) { playlist.songIds.push(id); saveCollection(data); }
    }
  };
  const cloudStore = {
    collection: () => root.PopReportCloud.collection(),
    profile: name => root.PopReportCloud.saveProfile(name),
    playlist: (name, description) => root.PopReportCloud.createPlaylist(name, description),
    songs: () => root.PopReportCloud.songs(),
    catalog: () => root.PopReportCloud.catalog(),
    add: (playlistId, track) => root.PopReportCloud.addTrack(playlistId, track),
    removeTrack: (playlistId, trackId) => root.PopReportCloud.removeTrack(playlistId, trackId),
    deletePlaylist: playlistId => root.PopReportCloud.deletePlaylist(playlistId),
    updatePlaylist: (playlistId, name, description) => root.PopReportCloud.updatePlaylist(playlistId, name, description)
  };
  let storePromise;
  function store() {
    storePromise ||= (async () => (root.PopReportCloud && await root.PopReportCloud.ready() ? { kind: 'cloud', ...cloudStore } : { kind: 'local', ...localStore }))();
    return storePromise;
  }

  function spotifyLink(raw) {
    try {
      const url = new URL(String(raw || '').trim());
      if (url.protocol !== 'https:' || !['open.spotify.com', 'www.open.spotify.com'].includes(url.hostname)) return null;
      const parts = url.pathname.split('/').filter(Boolean);
      if (/^intl-[a-z-]+$/.test(parts[0])) parts.shift();
      if (parts.length !== 2 || !['artist', 'album', 'track'].includes(parts[0]) || !/^[A-Za-z0-9]{22}$/.test(parts[1])) return null;
      return { type: parts[0], id: parts[1], canonical: `https://open.spotify.com/${parts[0]}/${parts[1]}` };
    } catch { return null; }
  }
  const pageOffset = url => {
    const offset = Number(url.searchParams.get('offset') || 0);
    if (!Number.isInteger(offset) || offset < 0 || offset > 1000) throw new Error('Página inválida.');
    return offset;
  };
  async function staticRequest(raw, options) {
    const url = new URL(raw, location.origin);
    const albums = url.pathname.match(/^\/api\/music\/artist\/(\d{1,16})\/albums$/);
    const match = url.pathname.match(/^\/api\/music\/(artist|album|track)\/(\d{1,16})$/);
    if (url.pathname === '/api/music/search') {
      const q = (url.searchParams.get('q') || '').trim();
      const filter = url.searchParams.get('filter') || 'all';
      const offset = Number(url.searchParams.get('offset') || 0);
      if (q.length < 2 || q.length > 100 || !['all', 'artist', 'album', 'track'].includes(filter) || !Number.isInteger(offset) || offset < 0 || offset > 1000) throw new Error('Digite de 2 a 100 caracteres para buscar.');
      return root.PopReportMusic.search(q, filter, offset);
    }
    if (albums) return { albums: await root.PopReportMusic.discography(albums[1]), source: 'Deezer' };
    if (match) return root.PopReportMusic.detail(match[1], match[2], pageOffset(url));
    if (url.pathname === '/api/embed') {
      const parsed = spotifyLink(url.searchParams.get('url'));
      if (!parsed) throw new Error('Link de artista, álbum ou faixa do Spotify inválido.');
      return { url: `https://open.spotify.com/embed/${parsed.type}/${parsed.id}`, canonical: parsed.canonical };
    }
    if (url.pathname === '/api/collection') {
      const db = await store();
      if (options.method === 'POST') {
        let input;
        try { input = JSON.parse(options.body); } catch { throw new Error('Dados inválidos.'); }
        if (input?.action === 'removeTrack') { await db.removeTrack(input.playlistId, input.trackId); return db.collection(); }
        if (input?.action === 'deletePlaylist') { await db.deletePlaylist(input.playlistId); return db.collection(); }
        if (input?.action === 'updatePlaylist') {
          const name = String(input.name || '').trim(), description = String(input.description || '').trim();
          if (!name || name.length > 120) throw new Error('Use um nome de 1 a 120 caracteres.');
          if (description.length > 300) throw new Error('Use até 300 caracteres na descrição.');
          await db.updatePlaylist(input.playlistId, name, description); return db.collection();
        }
        const name = String(input?.name || '').trim();
        if (!name || name.length > (input?.action === 'profile' ? 100 : 120)) throw new Error('Preencha um nome dentro do limite permitido.');
        if (input.action === 'profile') await db.profile(name);
        else if (input.action === 'playlist') {
          const description = String(input.description || '').trim();
          if (description.length > 300) throw new Error('Use até 300 caracteres na descrição.');
          await db.playlist(name, description);
        } else throw new Error('Ação inválida.');
      }
      return db.collection();
    }
    if (url.pathname === '/api/lista') return (await store()).songs();
    if (url.pathname === '/api/catalogo') return (await store()).catalog();
    if (url.pathname === '/api/playlist-tracks' && options.method === 'POST') {
      let input;
      try { input = JSON.parse(options.body); } catch { throw new Error('Não foi possível ler os dados enviados.'); }
      const track = validTrack(input?.track);
      await (await store()).add(input?.playlistId, track);
      return { ok: true, key: `${track.source}:${track.trackId}` };
    }
    throw new Error('Este conteúdo não está disponível.');
  }
  async function request(url, options = {}) {
    if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return staticRequest(url, options);
  }
  // Ao entrar, leva para a conta as playlists criadas neste navegador (só as músicas que guardaram o álbum).
  async function importLocal() {
    let data;
    try { data = collectionData(); } catch { return { playlists: 0, tracks: 0, skipped: 0 }; }
    if (!data.playlists.length) return { playlists: 0, tracks: 0, skipped: 0 };
    const cloud = root.PopReportCloud;
    const songs = new Map(storedSongs().map(s => [String(s.id), s]));
    const find = async name => (await cloud.collection()).playlists.find(p => p.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    let tracks = 0, skipped = 0, failed = 0;
    for (const playlist of data.playlists) {
      let remote = await find(playlist.name);
      if (!remote) { await cloud.createPlaylist(playlist.name, playlist.description || ''); remote = await find(playlist.name); }
      if (!remote) { failed++; continue; }
      for (const id of playlist.songIds) {
        const s = songs.get(String(id));
        if (!s?.albumId) { skipped++; continue; }
        try {
          const track = validTrack({ source: s.source, trackId: s.externalId, track: s.track, durationMs: Number(s.duration || 0) * 1000, explicit: s.explicit, trackNumber: s.trackNumber, url: s.url, artistId: s.artistId, artist: s.artist, artistImage: s.artistImage, albumId: s.albumId, album: s.album, image: s.image, releaseDate: s.releaseDate });
          await cloud.addTrack(remote.id, track);
          tracks++;
        } catch { failed++; }
      }
    }
    if (!failed) { try { localStorage.removeItem(collectionKey); localStorage.removeItem(storageKey); } catch { /* nada a limpar */ } }
    return { playlists: data.playlists.length, tracks, skipped };
  }
  root.PopReportAPI = { request, importLocal, storage: () => store().then(s => s.kind) };
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', async () => {
    const kind = await root.PopReportAPI.storage();
    for (const note of document.querySelectorAll('[data-online-note]')) {
      note.textContent = kind === 'cloud'
        ? 'Suas playlists ficam salvas na sua conta do PopReport.'
        : 'Você não entrou numa conta: as playlists ficam só neste navegador e vão para a conta quando você entrar.';
      note.hidden = false;
    }
  });
})(globalThis);

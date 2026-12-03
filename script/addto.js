'use strict';
// "+ Adicionar à playlist": menu rápido em qualquer música (busca, artista, playlists). Também cria uma playlist nova na hora.
(function () {
  const post = body => PopReportAPI.request('/api/collection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let menu = null, origem = null;

  function fechar() { menu?.remove(); menu = null; origem?.setAttribute('aria-expanded', 'false'); origem = null; }
  function dados(x) {
    return { source: x.source === 'spotify' ? 'spotify' : 'deezer', trackId: String(x.id), track: x.name, durationMs: x.durationMs || Math.round(Number(x.duration || 0) * 1000), explicit: Boolean(x.explicit), trackNumber: x.trackNumber || 1, url: x.url || x.spotifyUrl || '', artistId: String(x.artistId || ''), artist: x.artist || '', artistImage: '', albumId: String(x.albumId || ''), album: x.album || '', image: x.image || '', releaseDate: x.releaseDate || '' };
  }
  async function adicionar(x, playlist) {
    try {
      await PopReportAPI.request('/api/playlist-tracks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playlistId: playlist.id, track: dados(x) }) });
      toast(`“${x.name}” adicionada a “${playlist.name}”`, 'ok');
      document.dispatchEvent(new CustomEvent('popreport:playlists'));
    } catch (e) { toast(e.message || 'Não foi possível adicionar agora.', 'erro'); }
    fechar();
  }
  async function abrir(botao) {
    const x = items.get(botao.dataset.addto); if (!x) return;
    fechar(); origem = botao; botao.setAttribute('aria-expanded', 'true');
    menu = document.createElement('div'); menu.className = 'addpop'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Adicionar a uma playlist');
    menu.innerHTML = '<p class="label">Adicionar a…</p><div class="addpop-list" aria-busy="true"><p class="hint">Carregando playlists…</p></div>';
    document.body.append(menu);
    const r = botao.getBoundingClientRect(), largura = Math.min(300, innerWidth - 24);
    menu.style.setProperty('--w', largura + 'px');
    menu.style.setProperty('--l', Math.max(12, Math.min(r.right - largura, innerWidth - largura - 12)) + 'px');
    const abaixo = r.bottom + 12 + 300 < innerHeight;
    menu.style.setProperty('--t', (abaixo ? r.bottom + 8 : Math.max(12, r.top - 8 - 300)) + 'px');
    let listas = [];
    try { listas = (await PopReportAPI.request('/api/collection')).playlists || []; } catch (e) { menu.querySelector('.addpop-list').innerHTML = `<p class="error">${esc(e.message)}</p>`; return; }
    if (!menu) return;
    const chave = `${x.source || 'deezer'}:${x.id}`;
    const lista = menu.querySelector('.addpop-list'); lista.removeAttribute('aria-busy');
    lista.innerHTML = listas.map((p, i) => { const ja = (p.trackKeys || []).includes(chave); return `<button type="button" class="addpop-it" data-i="${i}" ${ja ? 'disabled' : ''}><span>${esc(p.name)}</span><small>${ja ? 'já está aqui ✓' : `${(p.songIds || []).length} música${(p.songIds || []).length === 1 ? '' : 's'}`}</small></button>`; }).join('')
      + '<form class="addpop-new"><input maxlength="120" required placeholder="Nova playlist…" aria-label="Nome da nova playlist" autocomplete="off"><button class="primary" type="submit">Criar</button></form>';
    lista.onclick = e => { const b = e.target.closest('[data-i]'); if (b) adicionar(x, listas[Number(b.dataset.i)]); };
    lista.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const nome = e.currentTarget.querySelector('input').value.trim(); if (!nome) return;
      try {
        await post({ action: 'playlist', name: nome, description: '' });
        const nova = ((await PopReportAPI.request('/api/collection')).playlists || []).find(p => p.name.toLocaleLowerCase() === nome.toLocaleLowerCase());
        if (nova) await adicionar(x, nova);
      } catch (err) { toast(err.message, 'erro'); }
    };
    lista.querySelector('input')?.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-addto]');
    if (b) { e.preventDefault(); e.stopPropagation(); menu && origem === b ? fechar() : abrir(b); return; }
    if (menu && !menu.contains(e.target)) fechar();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
  addEventListener('scroll', fechar, { passive: true });
})();

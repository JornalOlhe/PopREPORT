/* Botão "+" : adiciona uma música do Spotify (URL + seu nome + gênero) e abre um player com a prévia. Estilo da skill /frt. */
(() => {
  'use strict';
  const GENRES = ['Pop', 'Rock', 'Hip hop', 'Funk', 'Sertanejo', 'MPB', 'Jazz', 'Lo-fi', 'K-pop', 'Eletrônica', 'Indie', 'Reggae', 'Forró', 'Samba', 'Soul', 'Clássica', 'Outro'];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>'
  };

  /* aceita https://open.spotify.com/track/ID (com ?si=, intl-xx/) e spotify:track:ID */
  function parseTrack(raw) {
    const t = String(raw || '').trim();
    let m = t.match(/^spotify:track:([A-Za-z0-9]{22})$/);
    if (m) return m[1];
    try {
      const u = new URL(t);
      if (u.protocol !== 'https:' || !['open.spotify.com', 'www.open.spotify.com'].includes(u.hostname)) return null;
      m = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?track\/([A-Za-z0-9]{22})\/?$/);
      return m ? m[1] : null;
    } catch { return null; }
  }
  const hue = g => (GENRES.indexOf(g) * 47 + 270) % 360;

  const root = document.createElement('div');
  root.id = 'amRoot';
  root.innerHTML = `
  <dialog class="am-dlg" id="amDlg" aria-labelledby="amTitle"><div class="am-shell" id="amShell"></div></dialog>`;
  document.body.appendChild(root);
  const cloud = window.PopReportCloud;
  const fab = document.createElement('button');
  fab.type = 'button'; fab.id = 'amFab'; fab.className = 'am-fab'; fab.setAttribute('aria-label', 'Adicionar música do Spotify'); fab.setAttribute('aria-haspopup', 'dialog'); fab.title = 'Adicionar música';
  fab.innerHTML = ICON.plus;
  const nav = document.querySelector('header nav'), authBtn = nav && nav.querySelector('.auth-btn');
  if (nav) nav.insertBefore(fab, authBtn || null); else document.body.appendChild(fab);
  const dlg = $('#amDlg'), shell = $('#amShell');

  let rows = [], editing = null, me = '';
  const rowsHtml = () => rows.length ? `<ul>${rows.map(r => `<li data-id="${r.id}"><button type="button" class="am-play" data-play="${r.id}" aria-label="Tocar prévia"><b>${esc(r.genre)}</b><span>por ${esc(r.shared_by)}</span>${ICON.arrow}</button>${r.owner_id === me ? `<span class="am-ops"><button type="button" data-edit="${r.id}">Editar</button><button type="button" data-del="${r.id}">Apagar</button></span>` : ''}</li>`).join('')}</ul>` : '<p class="am-empty">Nenhuma música ainda. Seja o primeiro.</p>';
  const paintList = () => { const box = $('#amList', shell); if (box) box.innerHTML = rowsHtml(); };
  async function refresh() {
    try { rows = await cloud.sharedList(); } catch (e) { const box = $('#amList', shell); if (box) box.innerHTML = `<p class="am-err">${esc(e.message)}</p>`; return; }
    paintList();
  }

  function formView(item = null) {
    editing = item;
    const v = item ? { url: 'https://open.spotify.com/track/' + item.spotify_id, who: item.shared_by, genre: item.genre } : {};
    shell.innerHTML = `
    <div class="am-top"><p class="am-label"><i></i>${item ? '01 / Editar música' : '01 / Nova música'}</p><button type="button" class="am-x" data-close aria-label="Fechar">${ICON.x}</button></div>
    <h2 id="amTitle" class="am-h">${item ? 'Editar.<br><span>Salvar no banco.</span>' : 'Cole o link.<br><span>Ouça a prévia.</span>'}</h2>
    <form class="am-form" id="amForm" novalidate>
      <label class="am-field"><span class="am-label">URL da música (Spotify)</span><span class="am-fc"><input name="url" inputmode="url" autocomplete="off" placeholder="https://open.spotify.com/track/…" value="${esc(v.url || '')}"></span><span class="am-err" role="alert"></span></label>
      <div class="am-row">
        <label class="am-field"><span class="am-label">Seu nome</span><span class="am-fc"><input name="who" autocomplete="name" maxlength="40" placeholder="Quem está indicando" value="${esc(v.who || '')}"></span><span class="am-err" role="alert"></span></label>
        <label class="am-field"><span class="am-label">Gênero</span><span class="am-fc"><select name="genre"><option value="" disabled ${v.genre ? '' : 'selected'}>Selecione</option>${GENRES.map(g => `<option ${g === v.genre ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></span><span class="am-err" role="alert"></span></label>
      </div>
      <p class="am-msg" id="amMsg" role="status"></p>
      <div class="am-act"><small>No Spotify: ⋯ → Compartilhar → Copiar link da música.</small><span class="am-btns">${item ? '<button type="button" class="am-ghost" data-cancel>Cancelar</button>' : ''}<button class="am-btn" type="submit">${item ? 'Salvar' : 'Abrir player'} ${ICON.arrow}</button></span></div>
    </form>
    <div class="am-rec"><p class="am-label">Músicas indicadas</p><div id="amList"><p class="am-empty">Carregando…</p></div></div>`;
    paintList(); if (!item) refresh();
    $('input[name=url]', shell).focus();
  }

  function playerView(item) {
    const h = hue(item.genre);
    shell.innerHTML = `
    <div class="am-top"><p class="am-label"><i></i>02 / Tocando prévia</p><button type="button" class="am-x" data-close aria-label="Fechar">${ICON.x}</button></div>
    <div class="am-stage">
      <div class="am-glow" aria-hidden="true"></div>
      <div class="am-vinyl" aria-hidden="true"><div class="am-disc"><span></span></div><div class="am-eq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
      <div class="am-meta"><p class="am-label am-genre">${esc(item.genre)}</p><h2 id="amTitle" class="am-h am-small">Indicada por <span>${esc(item.shared_by)}</span></h2></div>
    </div>
    <iframe class="am-embed" title="Player Spotify — prévia da música" src="https://open.spotify.com/embed/track/${esc(item.spotify_id)}?utm_source=generator&theme=0" width="100%" height="152" loading="eager" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
    <div class="am-act"><small>Sem login no Spotify, toca 30 segundos. Logado lá, toca inteira.</small><div class="am-btns"><button type="button" class="am-ghost" data-back>${ICON.back} Voltar</button><a class="am-ghost" target="_blank" rel="noopener" href="https://open.spotify.com/track/${esc(item.spotify_id)}">Abrir no Spotify</a></div></div>`;
    $('.am-stage', shell).style.setProperty('--h', h);
  }

  async function open() {
    const logged = cloud ? await cloud.ready() : false;
    if (!logged) { (authBtn || document.querySelector('.auth-btn'))?.click(); return; }
    me = cloud.userId();
    formView(); if (!dlg.open) dlg.showModal(); document.documentElement.classList.add('am-lock');
  }
  fab.addEventListener('click', open);
  dlg.addEventListener('close', () => { shell.innerHTML = ''; document.documentElement.classList.remove('am-lock'); fab.focus(); });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });

  shell.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return;
    const byId = id => rows.find(r => String(r.id) === String(id));
    if (t.matches('[data-back],[data-cancel]')) { formView(); refresh(); return; }
    if (t.dataset.play) { const it = byId(t.dataset.play); if (it) playerView(it); return; }
    if (t.dataset.edit) { const it = byId(t.dataset.edit); if (it) formView(it); return; }
    if (t.dataset.del) {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Confirmar?'; t.classList.add('am-danger'); setTimeout(() => { if (t.isConnected) { delete t.dataset.sure; t.textContent = 'Apagar'; t.classList.remove('am-danger'); } }, 3500); return; }
      try { await cloud.sharedDelete(t.dataset.del); rows = rows.filter(r => String(r.id) !== t.dataset.del); paintList(); } catch (err) { const m = $('#amMsg', shell); if (m) m.textContent = err.message; }
    }
  });
  shell.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target, d = Object.fromEntries(new FormData(form)), msg = $('#amMsg', shell);
    const id = parseTrack(d.url);
    const checks = {
      url: id ? '' : 'Cole o link de uma música do Spotify (open.spotify.com/track/…).',
      who: d.who.trim().length >= 2 ? '' : 'Informe seu nome.',
      genre: d.genre ? '' : 'Escolha o gênero.'
    };
    let first = null;
    Object.keys(checks).forEach(k => { const el = form.elements[k]; el.setAttribute('aria-invalid', !!checks[k]); el.closest('.am-field').querySelector('.am-err').textContent = checks[k]; if (checks[k] && !first) first = el; });
    if (first) return first.focus();
    const btn = $('.am-btn', form); btn.disabled = true; msg.textContent = 'Salvando no banco…';
    try {
      const saved = await cloud.sharedSave(editing?.id, { spotify_id: id, shared_by: d.who.trim().slice(0, 40), genre: d.genre });
      if (editing) { formView(); refresh(); } else playerView(saved);
    } catch (err) { msg.textContent = err.message || 'Não foi possível salvar.'; btn.disabled = false; }
  });
})();

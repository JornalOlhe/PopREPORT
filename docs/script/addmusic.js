/* Botão "+" : adiciona uma música do Spotify (URL + seu nome + gênero) e abre um player com a prévia. Estilo da skill /frt. */
(() => {
  'use strict';
  const GENRES = ['Pop', 'Rock', 'Hip hop', 'Funk', 'Sertanejo', 'MPB', 'Jazz', 'Lo-fi', 'K-pop', 'Eletrônica', 'Indie', 'Reggae', 'Forró', 'Samba', 'Soul', 'Clássica', 'Outro'];
  const KEY = 'popreport.minhas-musicas';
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
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(x => x && parseTrack('spotify:track:' + x.id)); } catch { return []; } };
  const save = list => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 8))); } catch {} };
  const hue = g => (GENRES.indexOf(g) * 47 + 270) % 360;

  const root = document.createElement('div');
  root.id = 'amRoot';
  root.innerHTML = `
  <button type="button" class="am-fab" id="amFab" aria-label="Adicionar música do Spotify" aria-haspopup="dialog">${ICON.plus}<span class="am-tip" aria-hidden="true">Adicionar música</span></button>
  <dialog class="am-dlg" id="amDlg" aria-labelledby="amTitle"><div class="am-shell" id="amShell"></div></dialog>`;
  document.body.appendChild(root);
  const fab = $('#amFab'), dlg = $('#amDlg'), shell = $('#amShell');

  function formView(prefill = {}) {
    const recents = load();
    shell.innerHTML = `
    <div class="am-top"><p class="am-label"><i></i>01 / Nova música</p><button type="button" class="am-x" data-close aria-label="Fechar">${ICON.x}</button></div>
    <h2 id="amTitle" class="am-h">Cole o link.<br><span>Ouça a prévia.</span></h2>
    <form class="am-form" id="amForm" novalidate>
      <label class="am-field"><span class="am-label">URL da música (Spotify)</span><span class="am-fc"><input name="url" inputmode="url" autocomplete="off" placeholder="https://open.spotify.com/track/…" value="${esc(prefill.url || '')}"></span><span class="am-err" role="alert"></span></label>
      <div class="am-row">
        <label class="am-field"><span class="am-label">Seu nome</span><span class="am-fc"><input name="who" autocomplete="name" maxlength="40" placeholder="Quem está indicando" value="${esc(prefill.who || '')}"></span><span class="am-err" role="alert"></span></label>
        <label class="am-field"><span class="am-label">Gênero</span><span class="am-fc"><select name="genre"><option value="" disabled ${prefill.genre ? '' : 'selected'}>Selecione</option>${GENRES.map(g => `<option ${g === prefill.genre ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></span><span class="am-err" role="alert"></span></label>
      </div>
      <div class="am-act"><small>No Spotify: ⋯ → Compartilhar → Copiar link da música.</small><button class="am-btn" type="submit">Abrir player ${ICON.arrow}</button></div>
    </form>
    ${recents.length ? `<div class="am-rec"><p class="am-label">Adicionadas por você</p><ul>${recents.map((r, i) => `<li><button type="button" data-rec="${i}"><b>${esc(r.genre)}</b><span>por ${esc(r.who)}</span>${ICON.arrow}</button></li>`).join('')}</ul></div>` : ''}`;
    $('input[name=url]', shell).focus();
  }

  function playerView(item) {
    const h = hue(item.genre);
    shell.innerHTML = `
    <div class="am-top"><p class="am-label"><i></i>02 / Tocando prévia</p><button type="button" class="am-x" data-close aria-label="Fechar">${ICON.x}</button></div>
    <div class="am-stage">
      <div class="am-glow" aria-hidden="true"></div>
      <div class="am-vinyl" aria-hidden="true"><div class="am-disc"><span></span></div><div class="am-eq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
      <div class="am-meta"><p class="am-label am-genre">${esc(item.genre)}</p><h2 id="amTitle" class="am-h am-small">Indicada por <span>${esc(item.who)}</span></h2></div>
    </div>
    <iframe class="am-embed" title="Player Spotify — prévia da música" src="https://open.spotify.com/embed/track/${esc(item.id)}?utm_source=generator&theme=0" width="100%" height="152" loading="eager" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
    <div class="am-act"><small>Sem login, o Spotify toca 30 segundos. Entrando na conta dele, toca a música inteira.</small><div class="am-btns"><button type="button" class="am-ghost" data-back>${ICON.back} Outra música</button><a class="am-ghost" target="_blank" rel="noopener" href="https://open.spotify.com/track/${esc(item.id)}">Abrir no Spotify</a></div></div>`;
    $('.am-stage', shell).style.setProperty('--h', h);
  }

  const open = () => { formView(); if (!dlg.open) dlg.showModal(); document.documentElement.classList.add('am-lock'); };
  fab.addEventListener('click', open);
  dlg.addEventListener('close', () => { shell.innerHTML = ''; document.documentElement.classList.remove('am-lock'); fab.focus(); });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });

  shell.addEventListener('click', e => {
    if (e.target.closest('[data-back]')) return formView();
    const r = e.target.closest('[data-rec]');
    if (r) { const it = load()[Number(r.dataset.rec)]; if (it) playerView(it); }
  });
  shell.addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target, d = Object.fromEntries(new FormData(form));
    const id = parseTrack(d.url);
    const checks = {
      url: id ? '' : 'Cole o link de uma música do Spotify (open.spotify.com/track/…).',
      who: d.who.trim().length >= 2 ? '' : 'Informe seu nome.',
      genre: d.genre ? '' : 'Escolha o gênero.'
    };
    let first = null;
    Object.keys(checks).forEach(k => { const el = form.elements[k]; el.setAttribute('aria-invalid', !!checks[k]); el.closest('.am-field').querySelector('.am-err').textContent = checks[k]; if (checks[k] && !first) first = el; });
    if (first) return first.focus();
    const item = { id, who: d.who.trim().slice(0, 40), genre: d.genre };
    save([item, ...load().filter(x => x.id !== id)]);
    playerView(item);
  });
})();

// Tela Catálogo: CRUD (cadastrar, ver, editar, apagar) de artistas, álbuns, músicas e gêneros no Supabase.
// O banco (RLS) garante que cada usuário só altera o que cadastrou; aqui os botões aparecem só nesses casos.
(function (root) {
  'use strict';
  const q = s => document.querySelector(s);
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const httpsOk = v => !v || /^https:\/\/[^\s]+$/.test(v);
  const msToTime = ms => { const s = Math.round((Number(ms) || 0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const timeToMs = v => { const m = String(v || '').trim().match(/^(\d{1,3}):([0-5]\d)$/); return m ? (Number(m[1]) * 60 + Number(m[2])) * 1000 : null; };

  // Configuração de cada entidade: campos do formulário, validação e como aparece na lista.
  const KINDS = {
    artists: {
      one: 'artista', novo: 'Novo artista', fem: false,
      fields: [
        { k: 'name', label: 'Nome do artista ou banda', max: 160, req: true, ph: 'Ex.: Pikachu e os Raios' },
        { k: 'image_url', label: 'Foto (link https, opcional)', max: 500, ph: 'https://…' },
        { k: 'genres', label: 'Gêneros', type: 'genres' }
      ],
      title: r => r.name,
      sub: r => (r.artist_genres || []).map(x => x.genres?.name).filter(Boolean).join(', ') || 'Sem gênero',
      img: r => r.image_url
    },
    albums: {
      one: 'álbum', novo: 'Novo álbum', fem: false,
      fields: [
        { k: 'title', label: 'Título do álbum', max: 200, req: true, ph: 'Ex.: Choque do Trovão' },
        { k: 'artist_id', label: 'Artista', type: 'select', from: 'artists', req: true },
        { k: 'release_date', label: 'Lançamento (ano ou data)', max: 10, ph: 'AAAA ou AAAA-MM-DD' },
        { k: 'image_url', label: 'Capa (link https, opcional)', max: 500, ph: 'https://…' }
      ],
      title: r => r.title,
      sub: r => [r.artists?.name, r.release_date].filter(Boolean).join(' · '),
      img: r => r.image_url
    },
    tracks: {
      one: 'música', novo: 'Nova música', fem: true,
      fields: [
        { k: 'title', label: 'Nome da música', max: 200, req: true, ph: 'Ex.: Pika Pika' },
        { k: 'album_id', label: 'Álbum', type: 'select', from: 'albums', req: true },
        { k: 'track_number', label: 'Número da faixa', type: 'number', ph: '1' },
        { k: 'duration', label: 'Duração (min:seg)', max: 6, ph: '3:15' },
        { k: 'explicit', label: 'Conteúdo explícito', type: 'check' }
      ],
      title: r => r.title,
      sub: r => [r.albums?.artists?.name, r.albums?.title, msToTime(r.duration_ms), r.explicit ? 'Explícita' : ''].filter(Boolean).join(' · ')
    },
    genres: {
      one: 'gênero', novo: 'Novo gênero', fem: false,
      fields: [{ k: 'name', label: 'Nome do gênero', max: 80, req: true, ph: 'Ex.: Anime' }],
      title: r => r.name,
      sub: () => 'Gênero musical'
    }
  };

  let kind = 'artists', rows = [], editing = null, uid = '', cache = {}, started = false, version = 0;
  const cloud = () => root.PopReportCloud;
  const cfg = () => KINDS[kind];

  async function list(k, force) {
    if (!force && cache[k]) return cache[k];
    cache[k] = await cloud().catalogList(k);
    return cache[k];
  }
  function status(text, error) { const s = q('#catStatus'); s.textContent = text; s.classList.toggle('error', Boolean(error)); }
  function message(text, type) { const m = q('#catMsg'); m.textContent = text; m.className = 'form-message' + (type ? ' ' + type : ''); }

  function moverPilula() {
    const ativo = q('.cat-tabs [aria-selected="true"]'), pill = q('.cat-pill');
    if (!ativo || !ativo.offsetWidth) return;
    pill.style.width = ativo.offsetWidth + 'px';
    pill.style.transform = `translateX(${ativo.offsetLeft}px)`;
  }

  async function renderForm() {
    const c = cfg(), r = editing;
    q('#catFormEyebrow').textContent = r ? `Editando ${c.one}` : 'Novo cadastro';
    q('#catFormTitle').textContent = r ? c.title(r) : c.novo;
    q('#catSave').textContent = r ? 'Salvar alterações' : 'Cadastrar';
    q('#catCancel').hidden = !r;
    const html = [];
    for (const f of c.fields) {
      const id = `cat_${f.k}`;
      if (f.type === 'select') {
        const opts = await list(f.from).catch(() => []);
        const label = f.from === 'albums' ? o => `${o.title}${o.artists?.name ? ' — ' + o.artists.name : ''}` : o => o.name;
        const cur = r ? r[f.k] : '';
        html.push(`<label for="${id}">${e(f.label)}</label><select id="${id}" data-k="${f.k}"><option value="">Selecione…</option>${opts.map(o => `<option value="${o.id}"${String(o.id) === String(cur) ? ' selected' : ''}>${e(label(o))}</option>`).join('')}</select>`);
      } else if (f.type === 'genres') {
        const gs = await list('genres').catch(() => []);
        const on = new Set((r?.artist_genres || []).map(x => String(x.genre_id)));
        html.push(`<fieldset class="cat-genres"><legend>${e(f.label)}</legend>${gs.length ? gs.map(g => `<label class="cat-chip"><input type="checkbox" value="${g.id}"${on.has(String(g.id)) ? ' checked' : ''}><span>${e(g.name)}</span></label>`).join('') : '<p class="hint">Cadastre gêneros na aba Gêneros.</p>'}</fieldset>`);
      } else if (f.type === 'check') {
        html.push(`<label class="cat-check"><input type="checkbox" id="${id}" data-k="${f.k}"${r?.[f.k] ? ' checked' : ''}> ${e(f.label)}</label>`);
      } else {
        const val = r ? (f.k === 'duration' ? msToTime(r.duration_ms) : r[f.k] ?? '') : '';
        html.push(`<label for="${id}">${e(f.label)}${f.req ? '' : ''}</label><input id="${id}" data-k="${f.k}" ${f.type === 'number' ? 'type="number" min="0" max="999" inputmode="numeric"' : 'type="text"'} ${f.max ? `maxlength="${f.max}"` : ''} placeholder="${e(f.ph || '')}" value="${e(val)}">`);
      }
    }
    q('#catFields').innerHTML = html.join('');
  }

  function renderRows() {
    const c = cfg(), termo = q('#catFilter').value.trim().toLocaleLowerCase(), mine = q('#catMine').checked;
    const visiveis = rows.filter(r => (!mine || r.owner_id === uid) && (!termo || (c.title(r) + ' ' + c.sub(r)).toLocaleLowerCase().includes(termo)));
    const meus = rows.filter(r => r.owner_id === uid).length;
    status(`${visiveis.length} de ${rows.length} registro${rows.length === 1 ? '' : 's'} · ${meus} cadastrado${meus === 1 ? '' : 's'} por você`);
    q('#catRows').innerHTML = visiveis.map(r => {
      const own = r.owner_id === uid, img = c.img?.(r);
      const thumb = img && /^https:\/\//.test(img) ? `<img src="${e(img)}" alt="" loading="lazy">` : `<span>${e((c.title(r) || '?').trim().charAt(0).toUpperCase())}</span>`;
      return `<article class="cat-row${own ? ' is-own' : ''}${editing?.id === r.id ? ' is-editing' : ''}"><div class="cat-thumb${kind === 'artists' ? ' round' : ''}">${thumb}</div><div class="cat-info"><strong>${e(c.title(r))}</strong><small>${e(c.sub(r))}</small></div><span class="cat-badge">${own ? 'Seu' : 'Catálogo'}</span>${own ? `<div class="cat-acts"><button type="button" class="pill small" data-edit="${r.id}">Editar</button><button type="button" class="pill small danger" data-del="${r.id}">Apagar</button></div>` : ''}</article>`;
    }).join('') || `<p class="hint cat-empty">${rows.length ? 'Nada encontrado com esse filtro.' : `Nenhum ${c.one} ainda. Use o formulário para cadastrar.`}</p>`;
  }

  async function load(force) {
    const v = ++version;
    status('Carregando…');
    try {
      const data = await list(kind, force);
      if (v !== version) return;
      rows = data; renderRows();
      const tab = q(`.cat-tabs [data-kind="${kind}"] em`); if (tab) tab.textContent = String(rows.length).padStart(2, '0');
    } catch (err) { if (v === version) { rows = []; q('#catRows').innerHTML = ''; status(err.message, true); } }
  }

  function readForm() {
    const c = cfg(), data = {};
    let erro = '';
    for (const f of c.fields) {
      if (f.type === 'genres') continue;
      const el = q(`#cat_${f.k}`); if (!el) continue;
      const v = f.type === 'check' ? el.checked : el.value.trim();
      if (f.req && !v) { erro ||= `Preencha: ${f.label}.`; el.setAttribute('aria-invalid', 'true'); continue; }
      el.removeAttribute('aria-invalid');
      if (f.k === 'image_url') { if (!httpsOk(v)) { erro ||= 'O link da imagem precisa começar com https://'; el.setAttribute('aria-invalid', 'true'); } data[f.k] = v || null; }
      else if (f.k === 'release_date') { if (v && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(v)) { erro ||= 'Lançamento: use AAAA ou AAAA-MM-DD.'; el.setAttribute('aria-invalid', 'true'); } data[f.k] = v || null; }
      else if (f.k === 'duration') { const ms = v ? timeToMs(v) : 0; if (ms === null || ms > 7200000) { erro ||= 'Duração: use min:seg, por exemplo 3:15.'; el.setAttribute('aria-invalid', 'true'); } data.duration_ms = ms || 0; }
      else if (f.k === 'track_number') { const n = v === '' ? 1 : Number(v); if (!Number.isInteger(n) || n < 0 || n > 999) { erro ||= 'Número da faixa: de 0 a 999.'; el.setAttribute('aria-invalid', 'true'); } data[f.k] = n; }
      else if (f.type === 'select') data[f.k] = v ? Number(v) : null;
      else data[f.k] = v;
    }
    return { data, erro };
  }

  async function salvar(ev) {
    ev.preventDefault();
    const c = cfg(), { data, erro } = readForm();
    if (erro) { message(erro, 'error'); q('#catFields [aria-invalid=true]')?.focus(); return; }
    const btn = q('#catSave'); btn.disabled = true; message('Salvando…');
    try {
      const salvo = await cloud().catalogSave(kind, editing?.id, data);
      if (kind === 'artists') {
        const ids = [...document.querySelectorAll('.cat-genres input:checked')].map(i => i.value);
        await cloud().setArtistGenres(salvo.id, ids);
      }
      const nome = c.title({ ...salvo, ...data }) || c.one;
      const era = Boolean(editing);
      cache = {}; editing = null;
      await renderForm(); await load(true);
      message(`${c.fem ? 'Música' : c.one.charAt(0).toUpperCase() + c.one.slice(1)} “${nome}” ${era ? (c.fem ? 'atualizada' : 'atualizado') : (c.fem ? 'cadastrada' : 'cadastrado')}.`, 'success');
    } catch (err) { message(err.message, 'error'); }
    finally { btn.disabled = false; }
  }

  async function apagar(id) {
    const c = cfg(), r = rows.find(x => String(x.id) === String(id)); if (!r) return;
    const aviso = { artists: ' Os álbuns e músicas dele também serão apagados.', albums: ' As músicas dele também serão apagadas.', tracks: '', genres: '' }[kind];
    if (!confirm(`Apagar ${c.fem ? 'a' : 'o'} ${c.one} “${c.title(r)}”?${aviso}`)) return;
    try {
      await cloud().catalogDelete(kind, id);
      cache = {}; if (editing?.id === r.id) { editing = null; await renderForm(); }
      message(`“${c.title(r)}” foi apagado.`, 'success'); await load(true);
    } catch (err) { message(err.message, 'error'); }
  }

  async function trocar(k) {
    kind = k; editing = null; message('');
    document.querySelectorAll('.cat-tabs [role=tab]').forEach(b => { const on = b.dataset.kind === k; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    requestAnimationFrame(moverPilula);
    await renderForm(); await load();
  }

  function ligar() {
    document.querySelectorAll('.cat-tabs [role=tab]').forEach(b => { b.onclick = () => trocar(b.dataset.kind); });
    q('.cat-tabs').addEventListener('keydown', ev => {
      const ks = Object.keys(KINDS), i = ks.indexOf(kind);
      const n = ev.key === 'ArrowRight' ? (i + 1) % ks.length : ev.key === 'ArrowLeft' ? (i + ks.length - 1) % ks.length : -1;
      if (n < 0) return; ev.preventDefault(); trocar(ks[n]).then(() => q('.cat-tabs [aria-selected="true"]').focus());
    });
    addEventListener('resize', moverPilula);
    q('#catForm').onsubmit = salvar;
    q('#catCancel').onclick = async () => { editing = null; message(''); await renderForm(); renderRows(); };
    q('#catFilter').oninput = renderRows;
    q('#catMine').onchange = renderRows;
    q('#catLoginBtn').onclick = () => document.querySelector('.auth-btn')?.click();
    q('#catRows').onclick = async ev => {
      const ed = ev.target.closest('[data-edit]'), del = ev.target.closest('[data-del]');
      if (del) return apagar(del.dataset.del);
      if (ed) {
        editing = rows.find(x => String(x.id) === ed.dataset.edit) || null;
        message(''); await renderForm(); renderRows();
        q('#catForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
        q('#catFields input, #catFields select')?.focus({ preventScroll: true });
      }
    };
  }

  async function open() {
    if (!started) { started = true; ligar(); }
    const on = Boolean(cloud() && root.POPREPORT_SUPABASE && await cloud().ready());
    q('#catLogin').hidden = on; q('#catGrid').hidden = !on;
    requestAnimationFrame(moverPilula);
    if (!on) return;
    uid = cloud().userId(); cache = {};
    await trocar(kind);
    // Contagem das outras abas
    for (const k of Object.keys(KINDS)) if (k !== kind) list(k).then(d => { const t = q(`.cat-tabs [data-kind="${k}"] em`); if (t) t.textContent = String(d.length).padStart(2, '0'); }).catch(() => {});
  }
  root.PopReportCatalog = { open };
})(globalThis);

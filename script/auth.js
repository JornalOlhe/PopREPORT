// Entrar / criar conta (nome, e-mail e senha) via Supabase Auth. Sem Google e sem recuperação de senha.
// Visual no estilo /frt: painel dividido, abas com pílula deslizante, campos com linha animada.
(function (root) {
  'use strict';
  const cloud = root.PopReportCloud;
  if (!cloud || !root.POPREPORT_SUPABASE || !document.querySelector('nav')) return;
  const nav = document.querySelector('nav');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'pill auth-btn'; btn.textContent = 'Entrar';
  nav.append(btn);

  const olho = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const olhoFechado = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  const seta = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';

  const dlg = document.createElement('dialog');
  dlg.className = 'auth-dialog';
  dlg.setAttribute('aria-labelledby', 'authTitle');
  dlg.innerHTML = `
    <div class="au-shell">
      <aside class="au-side" aria-hidden="true">
        <p class="au-brand">PopReport</p>
        <p class="au-kicker"><i></i>Sua conta</p>
        <p class="au-big">Sua música.<br><span>Suas playlists.</span></p>
        <ol class="au-list">
          <li><b>01</b><span>Playlists salvas na nuvem, em qualquer navegador.</span></li>
          <li><b>02</b><span>Artista → álbum → faixas, com o botão +.</span></li>
          <li><b>03</b><span>Só você vê e edita o que criou.</span></li>
        </ol>
      </aside>
      <div class="au-main">
        <button class="au-close" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
        <div id="authPanel">
          <div class="au-tabs" role="tablist" aria-label="Acesso">
            <span class="au-pill" aria-hidden="true"></span>
            <button type="button" role="tab" data-mode="signin" aria-selected="true">Entrar</button>
            <button type="button" role="tab" data-mode="signup" aria-selected="false">Criar conta</button>
          </div>
          <p class="au-label" id="authEyebrow">Bem-vindo de volta</p>
          <h2 id="authTitle">Entrar</h2>
          <form id="authForm" novalidate>
            <label class="au-field" data-only="signup"><span class="au-label">Nome de usuário</span>
              <span class="au-fc"><input id="authName" name="name" maxlength="100" autocomplete="username" placeholder="Como você quer aparecer"></span>
              <span class="au-err" role="alert"></span></label>
            <label class="au-field"><span class="au-label">E-mail</span>
              <span class="au-fc"><input id="authEmail" name="email" type="email" maxlength="254" autocomplete="email" inputmode="email" placeholder="voce@exemplo.com"></span>
              <span class="au-err" role="alert"></span></label>
            <label class="au-field"><span class="au-label">Senha</span>
              <span class="au-fc au-pass"><input id="authPass" name="password" type="password" minlength="8" maxlength="72" autocomplete="current-password" placeholder="Mínimo de 8 caracteres">
                <button type="button" class="au-eye" id="authEye" aria-label="Mostrar senha" aria-pressed="false">${olho}</button></span>
              <span class="au-meter" data-only="signup" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
              <span class="au-err" role="alert"></span></label>
            <p class="au-hint" data-only="signup">Não há recuperação de senha por enquanto: guarde a sua.</p>
            <p id="authMsg" class="au-msg" role="status"></p>
            <button class="au-btn" id="authSubmit" type="submit"><span>Entrar</span>${seta}</button>
          </form>
        </div>
        <div id="authUser" hidden>
          <p class="au-label">Conectado</p>
          <div class="au-me"><span class="au-avatar" id="authAvatar">?</span><div><h2 id="authWho">Sua conta</h2><p class="au-hint">Suas playlists ficam salvas nesta conta.</p></div></div>
          <a class="au-btn" href="library.html"><span>Minhas playlists</span>${seta}</a>
          <button type="button" class="au-ghost" id="authOut">Sair da conta</button>
        </div>
      </div>
    </div>`;
  document.body.append(dlg);
  const $ = s => dlg.querySelector(s);
  const $$ = s => [...dlg.querySelectorAll(s)];
  let mode = 'signin';

  const textos = {
    signin: { eyebrow: 'Bem-vindo de volta', title: 'Entrar', submit: 'Entrar', auto: 'current-password' },
    signup: { eyebrow: 'Leva menos de 1 minuto', title: 'Criar conta', submit: 'Criar conta', auto: 'new-password' }
  };
  function moverPilula() {
    const ativo = $('.au-tabs [aria-selected="true"]'), pill = $('.au-pill');
    if (!ativo || !ativo.offsetWidth) return;
    pill.style.width = ativo.offsetWidth + 'px';
    pill.style.transform = `translateX(${ativo.offsetLeft}px)`;
  }
  function limparErros() { $$('.au-err').forEach(e => { e.textContent = ''; }); $$('.au-fc input').forEach(i => i.removeAttribute('aria-invalid')); }
  function render() {
    const t = textos[mode], signup = mode === 'signup';
    $$('.au-tabs [role=tab]').forEach(b => { const on = b.dataset.mode === mode; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    $('#authEyebrow').textContent = t.eyebrow; $('#authTitle').textContent = t.title;
    $('#authSubmit span').textContent = t.submit; $('#authPass').autocomplete = t.auto;
    $$('[data-only=signup]').forEach(el => { el.hidden = !signup; });
    $('#authMsg').textContent = ''; $('#authMsg').className = 'au-msg';
    limparErros(); forca(); requestAnimationFrame(moverPilula);
  }
  function forca() {
    const v = $('#authPass').value; let n = 0;
    if (v.length >= 8) n++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) n++; if (/\d/.test(v)) n++; if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) n++;
    $('.au-meter').dataset.n = v ? n : 0;
  }
  function erro(id, texto) {
    const input = $(id), err = input.closest('.au-field').querySelector('.au-err');
    err.textContent = texto; input.setAttribute('aria-invalid', 'true');
  }
  function validar() {
    limparErros(); let ok = true;
    const nome = $('#authName').value.trim(), email = $('#authEmail').value.trim(), senha = $('#authPass').value;
    if (mode === 'signup' && (nome.length < 2 || nome.length > 100)) { erro('#authName', 'Use um nome de 2 a 100 caracteres.'); ok = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { erro('#authEmail', 'Informe um e-mail válido.'); ok = false; }
    if (senha.length < 8) { erro('#authPass', 'A senha precisa ter pelo menos 8 caracteres.'); ok = false; }
    if (!ok) dlg.querySelector('[aria-invalid=true]')?.focus();
    return ok;
  }
  async function refresh() {
    const on = await cloud.ready();
    btn.textContent = on ? 'Minha conta' : 'Entrar';
    $('#authPanel').hidden = on; $('#authUser').hidden = !on;
    if (on) {
      let nome = '';
      try { nome = (await cloud.collection()).profile.name; } catch { /* mostra genérico */ }
      $('#authWho').textContent = nome || 'Sua conta';
      $('#authAvatar').textContent = (nome || '?').trim().charAt(0).toUpperCase();
    }
  }

  btn.onclick = async () => { await refresh(); render(); dlg.showModal(); requestAnimationFrame(moverPilula); };
  $('.au-close').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $$('.au-tabs [role=tab]').forEach(b => { b.onclick = () => { mode = b.dataset.mode; render(); }; });
  $('.au-tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); mode = mode === 'signin' ? 'signup' : 'signin'; render(); $('.au-tabs [aria-selected="true"]').focus();
  });
  addEventListener('resize', moverPilula);
  $('#authEye').onclick = () => {
    const input = $('#authPass'), mostrar = input.type === 'password';
    input.type = mostrar ? 'text' : 'password';
    $('#authEye').setAttribute('aria-pressed', mostrar);
    $('#authEye').setAttribute('aria-label', mostrar ? 'Esconder senha' : 'Mostrar senha');
    $('#authEye').innerHTML = mostrar ? olhoFechado : olho;
  };
  $('#authPass').addEventListener('input', forca);
  $$('.au-fc input').forEach(i => i.addEventListener('input', () => { i.removeAttribute('aria-invalid'); i.closest('.au-field').querySelector('.au-err').textContent = ''; }));
  $('#authOut').onclick = () => { cloud.signOut(); location.reload(); };
  $('#authForm').onsubmit = async e => {
    e.preventDefault();
    const msg = $('#authMsg'), submit = $('#authSubmit');
    msg.className = 'au-msg'; msg.textContent = '';
    if (!validar()) return;
    submit.disabled = true; submit.classList.add('is-busy');
    try {
      if (mode === 'signup') {
        const r = await cloud.signUp($('#authName').value, $('#authEmail').value, $('#authPass').value);
        if (!r.loggedIn) { mode = 'signin'; render(); msg.className = 'au-msg success'; msg.textContent = 'Conta criada. Confirme o e-mail enviado e depois entre.'; return; }
      } else await cloud.signIn($('#authEmail').value, $('#authPass').value);
      const moved = await root.PopReportAPI.importLocal().catch(() => null);
      msg.className = 'au-msg success';
      msg.textContent = moved?.tracks
        ? `${moved.tracks} música${moved.tracks === 1 ? '' : 's'} deste navegador ${moved.tracks === 1 ? 'foi levada' : 'foram levadas'} para a sua conta.`
        : 'Pronto! Entrando…';
      await new Promise(r => setTimeout(r, moved?.tracks ? 2000 : 600));
      location.reload();
    } catch (error) { msg.className = 'au-msg error'; msg.textContent = error.message; }
    finally { submit.disabled = false; submit.classList.remove('is-busy'); }
  };
  render(); refresh();
})(globalThis);

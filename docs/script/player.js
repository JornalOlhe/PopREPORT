'use strict';
// Player do PopReport: barra fixa na base da tela. Toca a prévia da faixa (Deezer) e, sem prévia, mostra o player oficial do Spotify.
// Tem fila (anterior/próxima), barra de progresso, volume, equalizador animado e atalhos de teclado (espaço, ← →).
const iconePlay = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const iconePausa = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
const iconeAnterior = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>';
const iconeShuf = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 4h5v5l-1.8-1.8L5.4 21 4 19.6 17.8 5.8zM4 4.6 9.4 10 8 11.4 2.6 6zM15 14.5l1.4-1.4 3 3L21 14.5V20h-5.5l1.8-1.8z"/></svg>';
const iconeRep = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z"/></svg>';
const iconeProxima = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5l11 7L4 19z"/></svg>';

$('#playerRoot').innerHTML = `<section class="dock" id="dock" aria-label="Player" hidden>
  <div class="dock-in">
    <div class="dk-now"><img class="dk-art" id="dkArt" src="Imagens/fallback.svg" alt="" width="56" height="56"><div class="dk-txt"><strong id="playerTitle">Ouvir no PopReport</strong><small id="dkArtist"></small></div><span class="eq" id="dkEq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
    <input class="dk-seek" id="dkSeek" type="range" min="0" max="1000" value="0" aria-label="Posição da faixa">
    <div class="dk-ctl"><button type="button" class="dk-btn dk-mode" id="dkShuf" aria-pressed="false" aria-label="Ordem aleatória">${iconeShuf}</button><button type="button" class="dk-btn" id="dkPrev" aria-label="Faixa anterior">${iconeAnterior}</button><button type="button" class="dk-btn dk-main" id="dkToggle" aria-label="Tocar ou pausar">${iconePlay}</button><button type="button" class="dk-btn" id="dkNext" aria-label="Próxima faixa">${iconeProxima}</button><button type="button" class="dk-btn dk-mode" id="dkRep" aria-pressed="false" aria-label="Repetir: desligado">${iconeRep}</button></div>
    <div class="dk-time"><span id="dkCur">0:00</span><span>/</span><span id="dkDur">0:30</span></div>
    <div class="dk-right"><input class="dk-vol" id="dkVol" type="range" min="0" max="100" value="80" aria-label="Volume"><a id="spotifySearch" class="source" target="_blank" rel="noopener">Abrir no Spotify</a><button type="button" class="dk-btn dk-expand" id="dkExpand" aria-expanded="false" aria-label="Abrir tela cheia do player"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 14 5-5 5 5z"/></svg></button><button type="button" class="dk-close" id="dkClose" aria-label="Fechar player">×</button></div>
  </div>
  <div id="embed" class="dk-embed"></div>
  <p id="playerMessage" role="status"></p>
</section>`;

const dock = $('#dock'), audio = new Audio(), seek = $('#dkSeek'), toggle = $('#dkToggle');
audio.preload = 'metadata'; audio.volume = 0.8;
let playerVersion = 0, fila = [], posicao = -1, atual = null, arrastando = false, aleatorio = false, repetir = 0; // repetir: 0 desligado, 1 fila, 2 faixa

const tempo = s => { s = Math.max(0, Math.floor(Number(s) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function progresso(p) { dock.style.setProperty('--p', `${Math.max(0, Math.min(100, p))}%`); }
function marcarBotoes() {
  document.querySelectorAll('[data-play].is-on').forEach(b => b.classList.remove('is-on'));
  if (!atual) return;
  const tocando = !audio.paused && !audio.ended;
  document.querySelectorAll(`[data-play="${CSS.escape(atual)}"]`).forEach(b => { b.classList.toggle('is-on', tocando); });
}
function estado(tocando) {
  dock.classList.toggle('tocando', tocando);
  toggle.innerHTML = tocando ? iconePausa : iconePlay;
  toggle.setAttribute('aria-label', tocando ? 'Pausar' : 'Tocar');
  marcarBotoes();
}
function pararMidia() { audio.pause(); audio.removeAttribute('src'); audio.load(); $('#embed').replaceChildren(); dock.classList.remove('com-embed'); estado(false); progresso(0); seek.value = 0; $('#dkCur').textContent = '0:00'; }

audio.addEventListener('timeupdate', () => {
  if (arrastando || !audio.duration) return;
  seek.value = Math.round(audio.currentTime / audio.duration * 1000);
  progresso(audio.currentTime / audio.duration * 100);
  $('#dkCur').textContent = tempo(audio.currentTime);
});
audio.addEventListener('loadedmetadata', () => { $('#dkDur').textContent = tempo(audio.duration); });
audio.addEventListener('play', () => estado(true));
audio.addEventListener('pause', () => estado(false));
audio.addEventListener('ended', () => {
  estado(false);
  if (repetir === 2) { audio.currentTime = 0; audio.play().catch(() => {}); return; }
  if (aleatorio || posicao < fila.length - 1 || repetir === 1) ir(1); else { progresso(0); seek.value = 0; }
});
audio.addEventListener('error', () => { if (audio.getAttribute('src')) $('#playerMessage').textContent = 'A prévia desta faixa não pôde ser carregada. Abra no Spotify para ouvir.'; });
seek.addEventListener('input', () => { arrastando = true; progresso(seek.value / 10); if (audio.duration) $('#dkCur').textContent = tempo(audio.duration * seek.value / 1000); });
seek.addEventListener('change', () => { if (audio.duration) audio.currentTime = audio.duration * seek.value / 1000; arrastando = false; });
$('#dkVol').addEventListener('input', e => { audio.volume = Number(e.target.value) / 100; });
toggle.onclick = () => { if (audio.getAttribute('src')) (audio.paused ? audio.play() : audio.pause()); };
$('#dkPrev').onclick = () => { if (audio.currentTime > 3) audio.currentTime = 0; else ir(-1); };
$('#dkNext').onclick = () => ir(1);
$('#dkClose').onclick = fecharPlayer;
function fecharPlayer() { expandir(false); playerVersion++; pararMidia(); dock.hidden = true; document.body.classList.remove('com-dock'); atual = null; marcarBotoes(); }
document.addEventListener('keydown', e => {
  if (dock.hidden || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY)$/.test(document.activeElement?.tagName || '')) return;
  if (e.code === 'Space') { e.preventDefault(); toggle.click(); }
  else if (e.key === 'ArrowRight') ir(1);
  else if (e.key === 'ArrowLeft') ir(-1);
});

// Fila: todas as faixas tocáveis do mesmo bloco (lista ou grade) em que o botão foi clicado.
function montarFila(botao) {
  const bloco = botao.closest('.tracks, .grid, #results') || document;
  const chaves = [...bloco.querySelectorAll('[data-play]')].map(b => b.dataset.play).filter(k => items.get(k)?.kind === 'track' || k === botao.dataset.play);
  return [...new Set(chaves)];
}
function ir(passo) {
  if (!fila.length) return;
  let alvo = posicao + passo;
  if (aleatorio && fila.length > 1 && passo > 0) { do { alvo = Math.floor(Math.random() * fila.length); } while (alvo === posicao); }
  else if (alvo >= fila.length) { if (repetir === 1) alvo = 0; else return; }
  else if (alvo < 0) { if (repetir === 1) alvo = fila.length - 1; else return; }
  abrir(fila[alvo], fila, alvo);
}
$('#dkShuf').onclick = () => { aleatorio = !aleatorio; $('#dkShuf').setAttribute('aria-pressed', aleatorio); $('#dkShuf').classList.toggle('on', aleatorio); toast(aleatorio ? 'Ordem aleatória ligada' : 'Ordem aleatória desligada'); };
$('#dkRep').onclick = () => { repetir = (repetir + 1) % 3; const t = ['desligado', 'toda a fila', 'esta faixa'][repetir]; $('#dkRep').setAttribute('aria-pressed', repetir > 0); $('#dkRep').classList.toggle('on', repetir > 0); $('#dkRep').dataset.mode = repetir; $('#dkRep').setAttribute('aria-label', 'Repetir: ' + t); toast('Repetir: ' + t); };
function expandir(abrirTela) { dock.classList.toggle('aberto', abrirTela); $('#dkExpand').setAttribute('aria-expanded', abrirTela); document.body.classList.toggle('player-aberto', abrirTela); }
$('#dkExpand').onclick = () => expandir(!dock.classList.contains('aberto'));
$('#dkArt').onclick = () => expandir(!dock.classList.contains('aberto'));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && dock.classList.contains('aberto')) expandir(false); });
// Tocar uma lista inteira (ex.: botões da playlist), opcionalmente embaralhada.
window.PopReportPlayer = {
  tocarLista(chaves, embaralhar = false) {
    const lista = chaves.filter(k => items.get(k));
    if (!lista.length) { toast('Esta playlist ainda não tem músicas para tocar.'); return; }
    aleatorio = embaralhar; $('#dkShuf').classList.toggle('on', embaralhar); $('#dkShuf').setAttribute('aria-pressed', embaralhar);
    const inicio = embaralhar ? Math.floor(Math.random() * lista.length) : 0;
    abrir(lista[inicio], lista, inicio);
  }
};
document.addEventListener('click', e => {
  const botao = e.target.closest('[data-play]'); if (!botao) return;
  const chave = botao.dataset.play;
  if (chave === atual && audio.getAttribute('src')) { toggle.click(); return; }
  const lista = montarFila(botao);
  abrir(chave, lista, Math.max(0, lista.indexOf(chave)));
});

function mostrarFaixa(item) {
  $('#playerTitle').textContent = item?.name || 'Ouvir no PopReport';
  $('#dkArtist').textContent = [item?.artist, item?.album].filter(Boolean).join(' · ');
  const capa = safeUrl(item?.image) || 'Imagens/fallback.svg';
  $('#dkArt').src = capa; $('#dkArt').alt = item?.name ? 'Capa de ' + item.name : '';
  dock.style.setProperty('--art', `url("${capa}")`);
  $('#spotifySearch').href = item?.spotifyUrl || ('https://open.spotify.com/search/' + encodeURIComponent(`${item?.name || ''} ${item?.artist || ''}`.trim()));
  $('#spotifySearch').textContent = item?.spotifyUrl ? 'Abrir no Spotify' : 'Buscar no Spotify';
  $('#dkDur').textContent = item?.duration ? tempo(Math.min(item.duration, 30)) : '0:30';
  $('#dkPrev').disabled = posicao <= 0; $('#dkNext').disabled = posicao >= fila.length - 1;
  if ('mediaSession' in navigator && window.MediaMetadata) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: item?.name || '', artist: item?.artist || '', album: item?.album || '', artwork: safeUrl(item?.image) ? [{ src: safeUrl(item.image) }] : [] });
    navigator.mediaSession.setActionHandler('previoustrack', () => ir(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => ir(1));
  }
}

async function embedLink(link, version) {
  const data = await api('/api/embed?url=' + encodeURIComponent(link));
  if (version !== playerVersion) return;
  const frame = document.createElement('iframe');
  frame.title = 'Player oficial do Spotify';
  frame.src = data.url;
  frame.loading = 'lazy';
  frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  $('#embed').replaceChildren(frame);
  dock.classList.add('com-embed');
  $('#spotifySearch').href = data.canonical;
  $('#playerMessage').textContent = 'Player oficial do Spotify.';
}

async function abrir(chave, lista = [chave], indice = 0) {
  const item = items.get(chave);
  const version = ++playerVersion;
  fila = lista; posicao = indice; atual = chave;
  pararMidia();
  dock.hidden = false; document.body.classList.add('com-dock');
  $('#playerMessage').textContent = '';
  mostrarFaixa(item);
  if (!item) { $('#playerMessage').textContent = 'Escolha uma música do catálogo para ouvir a prévia.'; return; }
  dock.classList.add('carregando');

  // Prévias da Deezer expiram: busca o link atualizado antes de tocar.
  if (item.source === 'deezer' && item.kind === 'track' && !item.previewUrl) {
    try { item.previewUrl = (await api('/api/music/track/' + encodeURIComponent(item.id))).previewUrl || ''; } catch { item.previewUrl = ''; }
  }
  if (version !== playerVersion) return;
  dock.classList.remove('carregando');

  // Álbum ou artista: busca as faixas e toca a primeira prévia, com as demais na fila.
  if ((item.kind === 'album' || item.kind === 'artist') && item.source !== 'spotify') {
    try {
      const data = await api((item.kind === 'album' ? '/api/music/album/' : '/api/music/artist/') + encodeURIComponent(item.id));
      if (version !== playerVersion) return;
      const faixas = (data.tracks || []).filter(t => t.previewUrl).map(t => remember({ ...t, kind: 'track', source: t.source || 'deezer', artist: t.artist || data.artist || item.artist || item.name, artistId: t.artistId || data.artistId || item.artistId || '', album: t.album || (item.kind === 'album' ? item.name : ''), albumId: t.albumId || (item.kind === 'album' ? item.id : ''), image: t.image || data.image || item.image }));
      if (faixas.length) { abrir(faixas[0], faixas, 0); return; }
    } catch { /* cai na mensagem abaixo */ }
  }
  const src = safeUrl(item.previewUrl);
  if (src) {
    audio.src = src;
    $('#playerMessage').textContent = 'Tocando a prévia disponível desta faixa.';
    try { await audio.play(); } catch { /* o navegador pode pedir um toque para iniciar */ }
    marcarBotoes();
    return;
  }
  if (item.spotifyUrl) {
    try { await embedLink(item.spotifyUrl, version); }
    catch (e) { if (version === playerVersion) $('#playerMessage').textContent = e.message; }
    return;
  }
  $('#playerMessage').textContent = item.kind === 'track' ? 'Prévia indisponível para esta faixa. Você pode abri-la no Spotify.' : 'Abra este conteúdo no Spotify.';
}

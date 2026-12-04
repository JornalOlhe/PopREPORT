// Rolagens e animações do layout de apresentação (skill /frt): parallax do hero, texto que acende,
// contadores, carrossel com abas e lightbox, método com trilho e marca gigante do rodapé.
'use strict';

const limitar = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const reduzirMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escapar = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dois = n => String(n).padStart(2, '0');
// O CSP do site bloqueia atributos style inline: variáveis CSS entram pelo CSSOM, a partir de data-*.
const aplicarVariaveis = raiz => raiz.querySelectorAll('[data-i],[data-dir]').forEach(el => {
  if (el.dataset.i !== undefined) el.style.setProperty('--i', el.dataset.i);
  if (el.dataset.dir !== undefined) el.style.setProperty('--dir', el.dataset.dir);
  if (el.dataset.z !== undefined) el.style.zIndex = el.dataset.z;
});
const icone = {
  esq: '<path d="M19 12H5M12 19l-7-7 7-7"/>', dir: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  fechar: '<path d="M18 6 6 18M6 6l12 12"/>', ampliar: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'
};
const svg = nome => `<svg viewBox="0 0 24 24" aria-hidden="true">${icone[nome]}</svg>`;

// Agendador: um único requestAnimationFrame por quadro para todas as animações ligadas à rolagem.
class Agendador {
  constructor() {
    this.ouvintes = new Set(); this.na_fila = false;
    addEventListener('scroll', () => this.pedir(), { passive: true });
    addEventListener('resize', () => this.pedir());
  }
  pedir() {
    if (this.na_fila) return;
    this.na_fila = true;
    requestAnimationFrame(() => { this.na_fila = false; this.ouvintes.forEach(f => f()); });
  }
  ligar(fn) { this.ouvintes.add(fn); this.pedir(); return () => this.ouvintes.delete(fn); }
  // Escreve uma variável CSS (0 a 1) calculada a partir do retângulo do elemento.
  variavel(el, nome, calculo) {
    let ultimo = '';
    return this.ligar(() => {
      const v = limitar(calculo(el.getBoundingClientRect(), innerHeight)).toFixed(3);
      if (v !== ultimo) { ultimo = v; el.style.setProperty(nome, v); }
    });
  }
}
const agenda = new Agendador();

// Revelar ao rolar: marca .rev como .visto e divide os títulos [data-split] palavra por palavra.
class Revelador {
  constructor() { this.elementos = document.querySelectorAll('.rev'); }
  dividirTitulos() {
    document.querySelectorAll('[data-split]').forEach(t => {
      t.innerHTML = t.textContent.split(' ').map((p, i) => `<span class="split-word"><span data-i="${i}">${escapar(p)}</span></span> `).join('');
      aplicarVariaveis(t);
    });
  }
  iniciar() {
    this.dividirTitulos();
    if (reduzirMovimento || !('IntersectionObserver' in window)) { this.elementos.forEach(el => el.classList.add('visto')); return; }
    const obs = new IntersectionObserver(entradas => entradas.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('visto');
      if (e.target.closest('#nums')) this.contar(e.target);
      obs.unobserve(e.target);
    }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    this.elementos.forEach(el => obs.observe(el));
  }
  contar(bloco) {
    const numero = bloco.querySelector('strong'); if (!numero || reduzirMovimento) return;
    const final = Number(numero.dataset.final); const inicio = performance.now();
    const passo = agora => {
      const p = Math.min((agora - inicio) / 1400, 1);
      numero.textContent = Math.round(final * (1 - Math.pow(1 - p, 4)));
      if (p < 1) requestAnimationFrame(passo);
    };
    numero.textContent = '0'; requestAnimationFrame(passo);
  }
}

// Cena: parallax do hero, texto que acende, método com trilho e marca gigante do rodapé.
class Cena {
  iniciar() {
    const hero = document.getElementById('inicio');
    if (hero) {
      let ultimo = '';
      agenda.ligar(() => {
        const h = hero.offsetHeight; if (!h) return;
        const p = limitar(scrollY / h).toFixed(3);
        if (p === ultimo) return; ultimo = p;
        hero.style.setProperty('--hero-p', p); hero.toggleAttribute('data-away', p === '1.000');
      });
    }
    const texto = document.getElementById('scrub');
    if (texto) {
      texto.innerHTML = texto.textContent.split(' ').map((p, i) => `<span data-i="${i}">${escapar(p)}</span> `).join('');
      aplicarVariaveis(texto);
      texto.style.setProperty('--n', texto.querySelectorAll('span').length);
      agenda.variavel(texto, '--p', (r, v) => (v * .9 - r.top) / (v * .5));
    }
    const lista = document.getElementById('mlist'), rolo = document.getElementById('roller');
    if (lista && rolo) {
      const passos = [...lista.querySelectorAll('li')];
      agenda.ligar(() => {
        const linha = innerHeight * .62, r = lista.getBoundingClientRect(); if (!r.height) return;
        lista.style.setProperty('--p', limitar((linha - r.top) / r.height).toFixed(3));
        let atingido = 0; passos.forEach((li, i) => { if (li.getBoundingClientRect().top < linha) atingido = i; });
        passos.forEach((li, i) => { li.dataset.on = String(i <= atingido); });
        rolo.style.setProperty('--passo', atingido); rolo.style.setProperty('--step', atingido);
      });
    }
    const marca = document.getElementById('mark');
    if (marca) agenda.variavel(marca, '--enter', (r, v) => (v - r.top) / r.height);
  }
}

// Telas mostradas no carrossel (imagens locais em Imagens/).
const CATEGORIAS = [
  { id: 'montar', rotulo: 'Montar', nome: 'Montar uma playlist',
    texto: 'O fluxo guiado: playlist, artista, álbum e faixas, uma etapa por vez.',
    slides: [
      { img: 'Imagens/passo-playlist.svg', area: 'Etapa 1', titulo: 'Crie a playlist', texto: 'Nome e descrição. A busca de artista só abre depois.' },
      { img: 'Imagens/passo-artista.svg', area: 'Etapa 2', titulo: 'Escolha o artista', texto: 'Foto e nome para conferir antes de seguir.' },
      { img: 'Imagens/passo-album.svg', area: 'Etapa 3', titulo: 'Abra o álbum', texto: 'Do lançamento mais recente ao mais antigo.' },
      { img: 'Imagens/passo-faixas.svg', area: 'Etapa 4', titulo: 'Adicione as faixas', texto: 'Toque no + de cada música ou use “Adicionar todas”.' }
    ] },
  { id: 'ouvir', rotulo: 'Ouvir', nome: 'Descobrir e ouvir',
    texto: 'Busque, ouça prévias e volte para a sua coleção quando quiser.',
    nota: 'Ilustrações do PopReport. A reprodução completa depende do Spotify, da conta e da região.',
    slides: [
      { img: 'Imagens/tela-busca.svg', area: 'Descobrir', titulo: 'Busca por artista, álbum e música', texto: 'Resultados filtrados por tipo, com carregamento sob demanda.' },
      { img: 'Imagens/tela-player.svg', area: 'Player', titulo: 'Prévias na hora', texto: 'Ouça sem sair da página, com o Embed oficial do Spotify.' },
      { img: 'Imagens/tela-colecao.svg', area: 'Coleção', titulo: 'Suas playlists', texto: 'Abra, remova faixas ou apague a playlist inteira.' }
    ] }
];

// Carrossel: abas, Ken Burns, barra de progresso, miniaturas, arrastar, teclado e lightbox.
class Carrossel {
  constructor(raiz, categoria) {
    this.raiz = raiz; this.cat = categoria; this.fatias = categoria.slides; this.total = this.fatias.length;
    this.estado = { ativo: 0, anterior: -1, dir: 0 }; this.naTela = false; this.teclado = false; this.ampliado = false; this.arraste = 0; this.ponteiro = null;
    this.auto = !reduzirMovimento; this.limpezas = [];
  }
  montar() {
    const c = this.cat;
    this.raiz.innerHTML = `<div class="fx-run" data-run="false"><div class="fx-wrap" tabindex="0" role="region" aria-roledescription="carrossel" aria-label="${escapar(c.nome)}">
      <div class="fx-stage" id="fxStage"><div class="fx-zoomer"><div class="fx-drag" id="fxDrag"><div id="fxCamadas"></div></div></div><div class="fx-shade"></div><div class="fx-top"><div class="fx-bar" id="fxBar"></div></div>
      <button class="cb fx-zoom" type="button" aria-label="Ampliar imagem" id="fxZoom">${svg('ampliar')}</button>
      <div class="fx-cap"><div id="fxLegenda" class="fx-legenda"></div><div class="fx-ctl"><p class="fx-cnt" id="fxCont"></p><div><button class="cb" type="button" aria-label="Imagem anterior" id="fxAnt">${svg('esq')}</button><button class="cb pri" type="button" aria-label="Próxima imagem" id="fxProx">${svg('dir')}</button></div></div></div></div></div>
      <div class="fx-thumbs" id="fxMini">${this.fatias.map(s => `<button type="button" aria-label="${escapar(s.titulo)}"><img src="${escapar(s.img)}" alt="" loading="lazy" draggable="false"><i></i></button>`).join('')}</div>
      <dialog class="fx-lb" id="fxLb" aria-label="${escapar(c.nome)}"></dialog></div>`;
    const q = s => this.raiz.querySelector(s);
    this.el = { run: q('.fx-run'), palco: q('#fxStage'), camadas: q('#fxCamadas'), arrasto: q('#fxDrag'), mini: q('#fxMini'), lb: q('#fxLb'), cx: q('.fx-wrap') };
    this.el.mini.querySelectorAll('button').forEach((b, i) => { b.onclick = () => this.ir(i); });
    q('#fxAnt').onclick = () => this.voltar(); q('#fxProx').onclick = () => this.proxima(); q('#fxZoom').onclick = () => this.abrirLb();
    this.limpezas.push(agenda.variavel(this.el.palco, '--enter', (r, v) => (v - r.top) / (v * .55)));
    const obs = new IntersectionObserver(([e]) => { this.naTela = !!e?.isIntersecting; this.rodar(); }, { threshold: .2 }); obs.observe(this.el.palco);
    this.limpezas.push(() => obs.disconnect());
    this.eventos(); this.desenhar();
  }
  eventos() {
    const { palco, cx, arrasto, lb } = this.el;
    cx.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); this.proxima(); } if (e.key === 'ArrowLeft') { e.preventDefault(); this.voltar(); } });
    cx.addEventListener('focus', e => { this.teclado = e.target.matches(':focus-visible'); this.rodar(); }, true);
    cx.addEventListener('blur', () => { this.teclado = false; this.rodar(); }, true);
    palco.addEventListener('pointerdown', e => { if (!e.target.closest('button')) this.ponteiro = { x: e.clientX, mexeu: false }; });
    palco.addEventListener('pointermove', e => {
      if (!this.ponteiro) return; const dx = e.clientX - this.ponteiro.x;
      if (Math.abs(dx) > 6) { this.ponteiro.mexeu = true; this.arraste = limitar(dx, -160, 160); arrasto.style.transitionDuration = '0ms'; arrasto.style.transform = `translate3d(${this.arraste * .5}px,0,0)`; this.rodar(); }
    });
    const fim = (e, abrir) => {
      if (!this.ponteiro) return; const p = this.ponteiro; this.ponteiro = null; this.arraste = 0; arrasto.style.transitionDuration = ''; arrasto.style.transform = '';
      const dx = e.clientX - p.x; if (dx < -48) this.proxima(); else if (dx > 48) this.voltar(); else if (abrir && !p.mexeu) this.abrirLb(); this.rodar();
    };
    palco.addEventListener('pointerup', e => fim(e, true)); palco.addEventListener('pointerleave', e => fim(e, false));
    palco.addEventListener('pointercancel', () => { this.ponteiro = null; this.arraste = 0; arrasto.style.transform = ''; });
    lb.addEventListener('close', () => { this.ampliado = false; document.body.style.overflow = ''; lb.innerHTML = ''; this.rodar(); });
    lb.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); this.proxima(); } if (e.key === 'ArrowLeft') { e.preventDefault(); this.voltar(); } });
    this.aoVisivel = () => { if (document.visibilityState !== 'visible') { this.naTela = false; this.rodar(); } };
    document.addEventListener('visibilitychange', this.aoVisivel);
  }
  indice(i) { return (i + this.total) % this.total; }
  proxima() { this.ir(this.estado.ativo + 1, 1); } voltar() { this.ir(this.estado.ativo - 1, -1); }
  ir(i, forcado) {
    const alvo = this.indice(i); if (alvo === this.estado.ativo) return;
    this.estado = { ativo: alvo, anterior: this.estado.ativo, dir: forcado ?? (i > this.estado.ativo ? 1 : -1) }; this.desenhar();
  }
  rodar() { const on = this.auto && this.total > 1 && this.naTela && !this.teclado && !this.ampliado && this.arraste === 0; this.el.run.dataset.run = String(on); return on; }
  desenhar() {
    const { ativo, anterior, dir } = this.estado, s = this.fatias[ativo], q = x => this.raiz.querySelector(x);
    this.el.camadas.innerHTML = (anterior >= 0 && anterior !== ativo ? `<div class="fx-lay fx-out" data-z="1" data-dir="${dir}" aria-hidden="true"><img src="${escapar(this.fatias[anterior].img)}" alt="" width="1600" height="1000" draggable="false"></div>` : '')
      + `<div class="fx-lay ${dir === 0 ? '' : 'fx-in'}" data-z="2" data-dir="${dir}"><img class="fx-kb" src="${escapar(s.img)}" alt="${escapar(s.titulo)}" width="1600" height="1000" decoding="async" draggable="false"></div>`;
    aplicarVariaveis(this.el.camadas);
    const barra = q('#fxBar'), nova = barra.cloneNode(); nova.style.animationDuration = '5000ms'; nova.onanimationend = () => this.proxima(); barra.replaceWith(nova);
    q('#fxLegenda').innerHTML = `<p class="label area"><i></i>${escapar(s.area)}</p><h3>${escapar(s.titulo)}</h3>${s.texto ? `<p class="tx">${escapar(s.texto)}</p>` : ''}`;
    q('#fxCont').innerHTML = `<span class="sr-only">Imagem </span><b>${dois(ativo + 1)}</b> <span aria-hidden="true">/ </span><span class="sr-only">de </span>${dois(this.total)}`;
    [...this.el.mini.children].forEach((b, i) => { b.classList.toggle('on', i === ativo); b.setAttribute('aria-current', String(i === ativo)); });
    const t = this.el.mini.children[ativo]; if (t) this.el.mini.scrollTo({ left: t.offsetLeft - this.el.mini.clientWidth / 2 + t.offsetWidth / 2, behavior: 'smooth' });
    this.rodar(); if (this.ampliado) this.desenharLb();
  }
  desenharLb() {
    const s = this.fatias[this.estado.ativo], lb = this.el.lb;
    lb.innerHTML = `<div class="fx-lbi"><div class="t"><p class="label">${dois(this.estado.ativo + 1)} / ${dois(this.total)} · ${escapar(s.area)}</p><button class="cb" type="button" aria-label="Fechar imagem ampliada" id="lbX">${svg('fechar')}</button></div><div class="m"><img src="${escapar(s.img)}" alt="${escapar(s.titulo)}" draggable="false"></div><div class="b"><p>${escapar(s.titulo)}</p><div><button class="cb" type="button" aria-label="Imagem anterior" id="lbP">${svg('esq')}</button><button class="cb" type="button" aria-label="Próxima imagem" id="lbN">${svg('dir')}</button></div></div></div>`;
    lb.querySelector('#lbX').onclick = () => lb.close(); lb.querySelector('#lbP').onclick = () => this.voltar(); lb.querySelector('#lbN').onclick = () => this.proxima();
  }
  abrirLb() { this.ampliado = true; document.body.style.overflow = 'hidden'; this.desenharLb(); if (!this.el.lb.open) this.el.lb.showModal(); this.rodar(); }
  destruir() { this.limpezas.forEach(f => f()); document.removeEventListener('visibilitychange', this.aoVisivel); if (this.el?.lb?.open) this.el.lb.close(); }
}

// Vitrine: abas (Montar / Ouvir) que trocam o carrossel.
class Vitrine {
  constructor(raiz) { this.raiz = raiz; this.atual = 0; this.carrossel = null; }
  iniciar() {
    if (!this.raiz) return;
    this.raiz.innerHTML = `<div class="rev"><div class="fx-tabs" id="fxTabs" role="tablist" aria-label="Telas do PopReport"><span class="fx-pill" id="fxPill" aria-hidden="true"></span>${CATEGORIAS.map((c, i) => `<button class="label" type="button" role="tab" id="aba-${c.id}" data-i="${i}" aria-selected="${i === 0}" aria-controls="fxPainel" tabindex="${i === 0 ? 0 : -1}">${escapar(c.rotulo)}<em>${dois(c.slides.length)}</em></button>`).join('')}</div></div><div id="fxPainel" role="tabpanel" aria-labelledby="aba-${CATEGORIAS[0].id}"></div>`;
    this.abas = this.raiz.querySelector('#fxTabs'); this.pilula = this.raiz.querySelector('#fxPill'); this.painel = this.raiz.querySelector('#fxPainel');
    this.abas.querySelectorAll('button').forEach((b, i) => { b.onclick = () => this.mostrar(i); });
    this.abas.addEventListener('keydown', e => {
      const ult = CATEGORIAS.length - 1;
      const alvo = e.key === 'ArrowRight' ? (this.atual === ult ? 0 : this.atual + 1) : e.key === 'ArrowLeft' ? (this.atual === 0 ? ult : this.atual - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? ult : -1;
      if (alvo < 0) return; e.preventDefault(); this.mostrar(alvo); this.abas.querySelectorAll('button')[alvo].focus();
    });
    new ResizeObserver(() => this.medir()).observe(this.abas); document.fonts?.ready.then(() => this.medir());
    this.mostrar(0);
  }
  medir() { const t = this.abas.querySelector('[aria-selected="true"]'); if (!t) return; this.pilula.style.width = t.offsetWidth + 'px'; this.pilula.style.transform = `translate3d(${t.offsetLeft}px,0,0)`; this.pilula.style.opacity = 1; }
  mostrar(i) {
    this.atual = i; const c = CATEGORIAS[i]; this.carrossel?.destruir();
    this.abas.querySelectorAll('button').forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    this.painel.setAttribute('aria-labelledby', 'aba-' + c.id);
    this.painel.innerHTML = `<div class="fx-head"><p>${escapar(c.texto)}</p></div><div id="fxCar"></div><div class="fx-foot">${c.nota ? `<small>${escapar(c.nota)}</small>` : '<span></span>'}<a class="lp-link" href="./" data-screen="form">Montar a minha playlist ${svg('dir')}</a></div>`;
    this.carrossel = new Carrossel(this.painel.querySelector('#fxCar'), c); this.carrossel.montar(); this.medir();
  }
}

// 3D em qualquer tela (menor no celular), só fora de economia de dados e aparelhos muito fracos, depois que a página terminou de carregar (deixa o site leve).
function carregar3D() {
  const c = navigator.connection || {};
  const fraco = c.saveData || /2g/.test(c.effectiveType || '') || (navigator.deviceMemory && navigator.deviceMemory < 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  if (fraco || reduzirMovimento || !document.getElementById('scene3d')) return;
  const s = document.createElement('script'); s.src = 'script/scene3d.js'; s.defer = true; document.head.append(s);
}
function agendar3D() { ('requestIdleCallback' in window) ? requestIdleCallback(carregar3D, { timeout: 2500 }) : setTimeout(carregar3D, 1200); }

// Cards de clima: preenchem a busca e mostram os resultados.
function ligarClimas() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mood]'); if (!b) return;
    const campo = document.getElementById('query'), form = document.getElementById('searchForm'); if (!campo || !form) return;
    campo.value = b.dataset.mood; form.requestSubmit();
    setTimeout(() => { const r = document.getElementById('resultsSection'); if (r && !r.hidden) r.scrollIntoView({ behavior: reduzirMovimento ? 'auto' : 'smooth', block: 'start' }); }, 700);
  });
}

// "Em alta agora": top 10 MUNDIAL (Deezer "Top Worldwide") com tocar, embaralhar e +.
// Atualiza sozinho a cada 15 minutos e quando a aba volta a ficar visível.
let topCarregadoEm = 0;
async function carregarTop() {
  const lista = document.getElementById('topLista'); if (!lista || !window.PopReportMusic?.chart) return;
  const status = document.getElementById('topStatus');
  try {
    const faixas = await PopReportMusic.chart(10);
    if (!faixas.length) throw new Error('vazio');
    lista.innerHTML = faixas.map((x, i) => row(x, i)).join('');
    const chaves = () => faixas.map(x => remember(x));
    document.getElementById('topPlay').onclick = () => window.PopReportPlayer?.tocarLista(chaves(), false);
    document.getElementById('topShuffle').onclick = () => window.PopReportPlayer?.tocarLista(chaves(), true);
    topCarregadoEm = Date.now();
    const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    status.textContent = (faixas.scope === 'local' ? 'Ranking da sua região' : 'Ranking mundial') + ` · atualizado às ${hora}`;
  } catch { if (!topCarregadoEm) status.textContent = 'Não foi possível carregar o ranking agora.'; }
}
setInterval(() => { if (document.visibilityState === 'visible') carregarTop(); }, 15 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - topCarregadoEm > 15 * 60 * 1000) carregarTop(); });

// Menu no estilo /frt: fica transparente no topo, ganha fundo ao rolar e mostra o progresso da página.
function ligarMenu() {
  const cab = document.querySelector('header'); if (!cab) return;
  const barra = document.createElement('span'); barra.className = 'hdr-prog'; barra.setAttribute('aria-hidden', 'true'); cab.append(barra);
  let pedido = false;
  const atualizar = () => {
    pedido = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    cab.classList.toggle('on', scrollY > 30);
    document.documentElement.style.setProperty('--hdr-h', cab.offsetHeight + 'px');
    barra.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  };
  addEventListener('scroll', () => { if (!pedido) { pedido = true; requestAnimationFrame(atualizar); } }, { passive: true });
  addEventListener('resize', atualizar); atualizar();
}

document.documentElement.classList.add('js');
document.addEventListener('DOMContentLoaded', () => {
  new Cena().iniciar();
  if (document.getElementById('fxShow')) new Vitrine(document.getElementById('fxShow')).iniciar();
  new Revelador().iniciar();
  ligarClimas();
  ligarMenu();
  carregarTop();
  document.readyState === 'complete' ? agendar3D() : addEventListener('load', agendar3D, { once: true });
});

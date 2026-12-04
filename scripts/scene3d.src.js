// Disco de vinil 3D que acompanha a rolagem da página (estilo "objeto que viaja entre as seções").
// Fonte do arquivo script/scene3d.js (gerado com: npm run build:scene). Usa three.js empacotado, sem CDN.
//
// O disco é o do projeto Ultra-Realistic Vinyl Player (Lucas Van De Weerd, licença MIT,
// https://github.com/Gitguy268/ultra-realistic-vinyl-player): os sulcos não são geometria,
// são mapas de anisotropia (direção tangente de cada sulco) e de rugosidade (um anel por faixa).
// É isso que cria as duas "cunhas" de luz que ficam paradas enquanto o disco gira, como num disco de verdade.
//
// A cada rolagem o disco procura o maior espaço livre da tela (sem texto, cartão ou botão) e vai até lá,
// diminuindo quando o espaço é pequeno. Assim ele acompanha a página inteira sem cobrir nada.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CircleGeometry, CylinderGeometry, RingGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace,
  LinearMipmapLinearFilter, PMREMGenerator, PointLight, ACESFilmicToneMapping, MathUtils
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const RAIO = 2;

function tela(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
function textura(c, srgb = false) {
  const t = new CanvasTexture(c); t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4;
  if (srgb) t.colorSpace = SRGBColorSpace; return t;
}

// Faixas do lado A: início e fim (fração do raio) e "volume" de cada uma.
const FAIXAS = [[.96, .86, .7], [.855, .77, .45], [.765, .67, .85], [.665, .57, .55], [.565, .47, .75], [.465, .4, .35]];
const ROTULO = .36;
function superficie(r) {
  if (r > .995) return [.22, .15];      // borda prensada
  if (r > .97) return [.1, .05];        // aro liso
  for (const [a, b, v] of FAIXAS) if (r <= a && r >= b) return [.2 + .22 * v, .75 + .25 * v];
  if (r > ROTULO) return [.14, .35];    // espaço liso entre faixas / saída
  return [.12, 0];                      // debaixo do rótulo
}

function mapasDoDisco() {
  const N = 512, ANEIS = 512;
  const rug = new Float32Array(ANEIS), ani = new Float32Array(ANEIS);
  for (let i = 0; i < ANEIS; i++) {
    const [r, a] = superficie((i + .5) / ANEIS);
    rug[i] = r * (1 + .07 * Math.sin(i * 12.9898) * Math.sin(i * .37)); ani[i] = a;
  }
  const [ac, actx] = tela(N), [rc, rctx] = tela(N);
  const A = actx.createImageData(N, N), R = rctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x + .5) / N - .5, dy = (y + .5) / N - .5, r = Math.hypot(dx, dy) * 2;
    const o = (y * N + x) * 4, anel = Math.min(ANEIS - 1, Math.floor(r * ANEIS)), inv = r > 0 ? 1 / (r / 2) : 0;
    A.data[o] = Math.round((-dy * inv * .5 + .5) * 255); A.data[o + 1] = Math.round((dx * inv * .5 + .5) * 255);
    A.data[o + 2] = r <= 1 ? Math.round(ani[anel] * 255) : 0; A.data[o + 3] = 255;
    R.data[o] = 255; R.data[o + 1] = Math.round(Math.min(1, rug[anel]) * 255); R.data[o + 2] = 0; R.data[o + 3] = 255;
  }
  actx.putImageData(A, 0, 0); rctx.putImageData(R, 0, 0);
  // Cor: preto de vinil com poeira fina.
  const [dc, dctx] = tela(1024); dctx.fillStyle = '#0b0b0c'; dctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 420; i++) {
    const r = 512 * Math.sqrt(Math.random()), a = Math.random() * 6.283;
    dctx.fillStyle = `rgba(150,146,140,${.05 + Math.random() * .12})`;
    dctx.beginPath(); dctx.arc(512 + r * Math.cos(a), 512 + r * Math.sin(a), .6 + Math.random() * .9, 0, 6.283); dctx.fill();
  }
  return { anisotropia: textura(ac), rugosidade: textura(rc), cor: textura(dc, true) };
}

// Rótulo do PopReport: degradê roxo/rosa da marca, nome e informações de lado/rotação.
function rotulo() {
  const [c, g] = tela(512);
  const grad = g.createLinearGradient(0, 0, 512, 512); grad.addColorStop(0, '#7c3aed'); grad.addColorStop(1, '#db2777');
  g.fillStyle = grad; g.beginPath(); g.arc(256, 256, 256, 0, 6.283); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(256, 256, 236, 0, 6.283); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '700 62px Syne, sans-serif'; g.fillText('popreport', 256, 190);
  g.font = '500 24px "DM Sans", sans-serif'; g.globalAlpha = .85;
  g.fillText('LADO A  ·  33⅓ RPM', 256, 360); g.fillText('descubra · guarde · ouça', 256, 396);
  g.globalAlpha = 1; g.fillStyle = '#0a0813'; g.beginPath(); g.arc(256, 256, 18, 0, 6.283); g.fill();
  return textura(c, true);
}

function criarDisco() {
  const mapas = mapasDoDisco(), esp = .06;
  const vinil = new MeshPhysicalMaterial({
    map: mapas.cor, roughness: 1, roughnessMap: mapas.rugosidade, metalness: 0,
    anisotropy: 1, anisotropyMap: mapas.anisotropia, clearcoat: .35, clearcoatRoughness: .25, envMapIntensity: 1.15
  });
  const disco = new Group();
  const face = new Mesh(new CircleGeometry(RAIO, 160), vinil); face.position.z = esp / 2;
  const verso = new Mesh(new CircleGeometry(RAIO, 96), vinil); verso.rotation.y = Math.PI; verso.position.z = -esp / 2;
  const borda = new Mesh(new CylinderGeometry(RAIO, RAIO, esp, 160, 1, true), new MeshStandardMaterial({ color: 0x111014, roughness: .35 }));
  borda.rotation.x = Math.PI / 2;
  const matRotulo = new MeshStandardMaterial({ map: rotulo(), roughness: .85 });
  const rot = new Mesh(new CircleGeometry(RAIO * ROTULO * .92, 96), matRotulo); rot.position.z = esp / 2 + .002;
  const rotVerso = rot.clone(); rotVerso.rotation.y = Math.PI; rotVerso.position.z = -esp / 2 - .002;
  const furo = new Mesh(new RingGeometry(0, .045, 32), new MeshBasicMaterial({ color: 0x05040a })); furo.position.z = esp / 2 + .004;
  disco.add(face, verso, borda, rot, rotVerso, furo);
  return disco;
}

function iniciar() {
  const canvas = document.getElementById('scene3d'); if (!canvas) return;
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' }); }
  catch { return; } // sem WebGL: fica o vinil em SVG do hero
  document.body.append(canvas); // sai do hero (que tem transform) para poder ficar fixo na tela
  canvas.classList.add('disco-fixo');
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1 : 1.25));
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

  const cena = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; pmrem.dispose();
  const camera = new PerspectiveCamera(32, 1, .1, 100); camera.position.set(0, 0, 14);
  const luzRoxa = new PointLight(0x8b5cf6, 40, 30); luzRoxa.position.set(-5, 4, 6);
  const luzRosa = new PointLight(0xff5fa8, 30, 30); luzRosa.position.set(6, -3, 5);
  cena.add(luzRoxa, luzRosa);

  const palco = new Group(), inclina = new Group(), disco = criarDisco();
  inclina.add(disco); palco.add(inclina); cena.add(palco);

  // Onde o disco cabe: procura, na tela atual, o maior quadrado livre entre textos, cartões e botões.
  // Ele sempre acompanha a rolagem; se não houver espaço, diminui até caber numa margem.
  const OBSTACULOS = 'header .brand, header nav, .nums, h1, h2, h3, p, label, input, select, textarea, button, a.pill, .search, .card, .mood, .track, .faq-it, .nums > *, .marq, .method-list li, .method-big, .pill-it, .foot-top, .foot-mark, .chips, .steps, .grid, .tracks, .form-card, .album-preview, .picked, .bio, .artist-hero, .dock-in, .pl-bar, .cta-lp > *, .lp-about, .hero-foot, .addpop, .toast.on';
  let candidatos = [], vw = 1, vh = 1, porPx = 1;
  function medir() {
    vw = innerWidth; vh = innerHeight;
    renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix();
    porPx = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.position.z / vh;
    candidatos = [...document.querySelectorAll(OBSTACULOS)].filter(el => !el.closest('[hidden]') && !el.closest('.disco-fixo'));
    precisaLugar = true;
  }
  const destino = { x: 0, y: 0, d: 0 };
  let precisaLugar = true;
  function lugarLivre() {
    const topo = (document.querySelector('header')?.getBoundingClientRect().bottom || 0) + 14;
    const dock = document.getElementById('dock');
    const base = (dock && !dock.hidden ? dock.getBoundingClientRect().top : vh) - 14;
    const obs = [];
    for (const el of candidatos) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < topo || r.top > base) continue;
      if (r.width > vw * .92 && r.height > vh * .7) continue; // fundos que ocupam a tela inteira
      obs.push(r);
    }
    const folga = 18, livre = (cx, cy, d) => {
      const l = cx - d / 2 - folga, t = cy - d / 2 - folga, rr = cx + d / 2 + folga, b = cy + d / 2 + folga;
      if (l < 8 || rr > vw - 8 || t < topo || b > base) return false;
      for (const o of obs) if (l < o.right && rr > o.left && t < o.bottom && b > o.top) return false;
      return true;
    };
    const cel = vw < 700, maximo = Math.min(cel ? 190 : 480, (base - topo) * .9, vw * (cel ? .46 : .36));
    for (let d = maximo; d >= (cel ? 56 : 46); d *= .88) {
      let melhor = null, dist = Infinity;
      const passo = Math.max(14, d / 6);
      for (let cx = vw - d / 2 - 12; cx >= d / 2 + 12; cx -= passo) {
        for (let cy = topo + d / 2 + folga; cy <= base - d / 2 - folga; cy += passo) {
          if (!livre(cx, cy, d)) continue;
          // fica perto de onde já estava (movimento contínuo) e prefere o lado direito
          const custo = Math.hypot(cx - destino.x, cy - destino.y) + (vw - cx) * .25;
          if (custo < dist) { dist = custo; melhor = [cx, cy]; }
        }
      }
      if (melhor) { destino.x = melhor[0]; destino.y = melhor[1]; destino.d = d; return; }
    }
    destino.x = cel ? 36 : vw - 40; destino.y = base - 40; destino.d = cel ? 56 : 46; // último recurso: bem pequeno no canto (à esquerda no celular, longe do botão +)
  }

  const atual = { x: vw * .75, y: vh * .5, d: 0 };
  let mx = 0, my = 0, giro = 0, ultimoScroll = scrollY, velocidade = 0, rodando = false, visivel = true, quadros = 0, primeiro = true;
  addEventListener('pointermove', e => { mx = e.clientX / vw * 2 - 1; my = e.clientY / vh * 2 - 1; }, { passive: true });
  addEventListener('scroll', () => { velocidade += (scrollY - ultimoScroll) * .0009; ultimoScroll = scrollY; precisaLugar = true; pedir(); }, { passive: true });

  let ultimoQuadro = 0;
  function quadro(agora) {
    rodando = false;
    if (!visivel) return;
    if (agora - ultimoQuadro < 33) { pedir(); return; }
    ultimoQuadro = agora;
    if (precisaLugar || ++quadros % 20 === 0) { lugarLivre(); precisaLugar = false; }
    if (primeiro) { Object.assign(atual, destino); primeiro = false; }
    const k = reduzir ? 1 : .12;
    atual.x += (destino.x - atual.x) * k; atual.y += (destino.y - atual.y) * k; atual.d += (destino.d - atual.d) * k;
    // pixels da tela -> mundo 3D no plano do disco
    palco.position.set((atual.x - vw / 2) * porPx, -(atual.y - vh / 2) * porPx, 0);
    palco.scale.setScalar(Math.max(.01, atual.d * porPx / (2 * RAIO) * .92));
    const t = .55 + .2 * Math.sin(scrollY / 900);
    inclina.rotation.x = -.95 * t + my * .08;
    inclina.rotation.y = .35 * t - mx * .12;
    velocidade *= .92; giro += (reduzir ? 0 : .006) + velocidade;
    disco.rotation.z = -giro;
    renderer.render(cena, camera);
    if (!reduzir) pedir();
  }
  function pedir() { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } }

  addEventListener('resize', () => { medir(); pedir(); });
  new ResizeObserver(() => { medir(); pedir(); }).observe(document.body);
  new MutationObserver(() => { clearTimeout(medir.t); medir.t = setTimeout(() => { medir(); pedir(); }, 120); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'open'] });
  document.addEventListener('visibilitychange', () => { visivel = !document.hidden; pedir(); });
  addEventListener('popstate', () => setTimeout(() => { medir(); pedir(); }, 60));
  document.addEventListener('click', () => setTimeout(() => { medir(); pedir(); }, 80));
  medir(); document.documentElement.classList.add('tem-3d'); pedir();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

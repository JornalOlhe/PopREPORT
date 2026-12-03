// Disco de vinil 3D que acompanha a rolagem da página (estilo "objeto que viaja entre as seções").
// Fonte do arquivo script/scene3d.js (gerado com: npm run build:scene). Usa three.js empacotado, sem CDN.
//
// O disco é o do projeto Ultra-Realistic Vinyl Player (Lucas Van De Weerd, licença MIT,
// https://github.com/Gitguy268/ultra-realistic-vinyl-player): os sulcos não são geometria,
// são mapas de anisotropia (direção tangente de cada sulco) e de rugosidade (um anel por faixa).
// É isso que cria as duas "cunhas" de luz que ficam paradas enquanto o disco gira, como num disco de verdade.
//
// Cada seção da página diz onde o disco deve ficar com data-disco="x y escala inclinação opacidade"
// (x e y de -1 a 1 na tela). O disco sempre fica na faixa lateral sem texto e some sobre grades e cartões.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CircleGeometry, CylinderGeometry, RingGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace,
  LinearMipmapLinearFilter, PMREMGenerator, PointLight, ACESFilmicToneMapping, MathUtils
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const RAIO = 2;

function tela(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
function textura(c, srgb = false) {
  const t = new CanvasTexture(c); t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8;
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
  const N = 1024, ANEIS = 1024;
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
  const home = document.getElementById('screen-discover');
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
  catch { return; } // sem WebGL: fica o vinil em SVG do hero
  document.body.append(canvas); // sai do hero (que tem transform) para poder ficar fixo na tela
  canvas.classList.add('disco-fixo');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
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

  // Pontos de parada lidos das seções.
  let paradas = [], vw = 1, vh = 1;
  function medir() {
    vw = innerWidth; vh = innerHeight;
    renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix();
    paradas = [...document.querySelectorAll('[data-disco]')].filter(el => el.offsetParent !== null).map(el => {
      const [x, y, s, t, o] = el.dataset.disco.split(/\s+/).map(Number);
      const r = el.getBoundingClientRect();
      return { em: r.top + scrollY + r.height / 2 - vh / 2, x, y, s, t, o };
    }).sort((a, b) => a.em - b.em);
  }
  const suave = k => k * k * (3 - 2 * k);
  function alvo() {
    if (!paradas.length) return { x: 0, y: 0, s: 1, t: .5, o: 0 };
    const y = scrollY;
    if (y <= paradas[0].em) return paradas[0];
    for (let i = 0; i < paradas.length - 1; i++) {
      const a = paradas[i], b = paradas[i + 1];
      if (y <= b.em) { const k = suave((y - a.em) / Math.max(1, b.em - a.em)); const m = (p, q) => p + (q - p) * k; return { x: m(a.x, b.x), y: m(a.y, b.y), s: m(a.s, b.s), t: m(a.t, b.t), o: m(a.o, b.o) }; }
    }
    return paradas[paradas.length - 1];
  }

  // Estado atual (amortecido) e entrada do mouse.
  const atual = { x: .55, y: 0, s: 1, t: .5, o: 0 };
  let mx = 0, my = 0, giro = 0, ultimoScroll = scrollY, velocidade = 0, rodando = false, visivel = true;
  addEventListener('pointermove', e => { mx = e.clientX / vw * 2 - 1; my = e.clientY / vh * 2 - 1; }, { passive: true });
  addEventListener('scroll', () => { velocidade += (scrollY - ultimoScroll) * .0009; ultimoScroll = scrollY; pedir(); }, { passive: true });

  function quadro(agora) {
    rodando = false;
    if (!visivel || home.hidden) { canvas.classList.add('oculto'); return; }
    const a = alvo(), k = reduzir ? 1 : .085;
    for (const c of ['x', 'y', 's', 't', 'o']) atual[c] += (a[c] - atual[c]) * k;
    canvas.classList.toggle('oculto', atual.o < .02);
    canvas.style.setProperty('--o', atual.o.toFixed(3));
    // Converte x/y da tela (-1..1) para o mundo na distância da câmera.
    const altura = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.position.z, largura = altura * camera.aspect;
    palco.position.set(atual.x * largura / 2, -atual.y * altura / 2, 0);
    palco.scale.setScalar(atual.s * Math.min(1, largura / 16));
    inclina.rotation.x = -.95 * atual.t + my * .08;
    inclina.rotation.y = .35 * atual.t - mx * .12;
    velocidade *= .92; giro += (reduzir ? 0 : .006) + velocidade;
    disco.rotation.z = -giro;
    renderer.render(cena, camera);
    if (!reduzir && (Math.abs(a.o - atual.o) > .002 || atual.o > .02)) pedir();
  }
  function pedir() { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } }

  addEventListener('resize', () => { medir(); pedir(); });
  new ResizeObserver(() => { medir(); pedir(); }).observe(document.body);
  document.addEventListener('visibilitychange', () => { visivel = !document.hidden; pedir(); });
  addEventListener('popstate', () => setTimeout(() => { medir(); pedir(); }, 60));
  document.addEventListener('click', () => setTimeout(() => { medir(); pedir(); }, 80));
  medir(); document.documentElement.classList.add('tem-3d'); pedir();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

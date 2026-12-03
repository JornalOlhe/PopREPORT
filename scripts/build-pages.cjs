const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'docs');
const files = [
  'index.html', 'artist.html', 'library.html', 'form.html', 'app.css',
  ...fs.readdirSync(path.join(root, 'script')).filter(name => name.endsWith('.js') && name !== 'runtime-config.js').sort().map(name => `script/${name}`)
];
const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.ico']);
// Chave pública (publishable) + URL do projeto: seguras no navegador; o acesso é protegido por RLS no banco.
const supabase = JSON.parse(fs.readFileSync(path.join(root, 'supabase.public.json'), 'utf8'));
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(supabase.url) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(supabase.publishableKey)) throw new Error('supabase.public.json inválido: use a URL do projeto e a chave publishable.');
const csp = `default-src 'self'; script-src 'self' https://api.deezer.com; connect-src 'self' https://pt.wikipedia.org ${supabase.url}; img-src 'self' https:; frame-src https://open.spotify.com; media-src 'self' blob: https:; object-src 'none'; base-uri 'self'`;

function copyImageTree(source, target) {
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) copyImageTree(from, to);
    else if (imageExtensions.has(path.extname(entry.name).toLowerCase())) fs.copyFileSync(from, to);
  }
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

for (const file of files) {
  const source = path.join(root, file);
  const target = path.join(output, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (file.endsWith('.html')) {
    const html = fs.readFileSync(source, 'utf8').replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`);
    fs.writeFileSync(target, html);
  } else {
    fs.copyFileSync(source, target);
  }
}

copyImageTree(path.join(root, 'Imagens'), path.join(output, 'Imagens'));
// Fontes locais (.woff2): o CSP do site só aceita arquivos do próprio domínio.
const fontsDir = path.join(root, 'fonts');
if (fs.existsSync(fontsDir)) {
  fs.mkdirSync(path.join(output, 'fonts'), { recursive: true });
  for (const name of fs.readdirSync(fontsDir).filter(n => n.endsWith('.woff2'))) fs.copyFileSync(path.join(fontsDir, name), path.join(output, 'fonts', name));
}
fs.mkdirSync(path.join(output, 'script'), { recursive: true });
fs.writeFileSync(path.join(output, 'script/runtime-config.js'), `window.POPREPORT_MODE = 'static';\nwindow.POPREPORT_SUPABASE = ${JSON.stringify({ url: supabase.url, key: supabase.publishableKey })};\n`);
fs.writeFileSync(path.join(output, '.nojekyll'), '');

console.log('GitHub Pages regenerado em docs/ apenas com arquivos públicos e imagens permitidas.');

// Verificador de SEO do site publico (sem dependencias). Uso:
//   node scripts/verificar-seo.mjs [--saida <pasta>]           confere arquivos publicos
//   node scripts/verificar-seo.mjs --base http://host:porta --host valor   confere cabecalhos por Host
// Sai com codigo 1 se algum item falhar. Grava o resultado em --saida (padrao: pasta de evidencias).
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const saida = arg('--saida') ?? 'C:\\Users\\olafe\\Documents\\nexo-31-evidencias\\seo';
const DOMINIO = 'https://www.nexo-gestao-escolar.com.br';
const linhas = [];
let falhas = 0;
const checar = (nome, ok, detalhe = '') => {
  if (!ok) falhas++;
  linhas.push(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${detalhe ? ' - ' + detalhe : ''}`);
};
const ler = (...p) => readFileSync(join(raiz, ...p), 'utf8');

function arquivos(pasta) {
  return readdirSync(pasta).flatMap((n) => {
    const c = join(pasta, n);
    return statSync(c).isDirectory() ? arquivos(c) : [c];
  });
}

function cabecalhosPorHost(base, host) {
  return new Promise((resolve, reject) => {
    const u = new URL(base);
    const req = http.request({ hostname: u.hostname, port: u.port, path: '/login', headers: { Host: host } }, (res) => {
      res.resume();
      resolve(res.headers);
    });
    req.on('error', reject);
    req.end();
  });
}

if (arg('--base')) {
  const host = arg('--host') ?? '';
  const h = await cabecalhosPorHost(arg('--base'), host);
  const producao = /^(www\.)?nexo-gestao-escolar\.com\.br(:\d+)?$/i.test(host);
  checar(`Host ${host}: X-Robots-Tag`, producao ? !h['x-robots-tag'] : h['x-robots-tag'] === 'noindex, nofollow', String(h['x-robots-tag']));
  checar(`Host ${host}: Strict-Transport-Security`, producao ? !!h['strict-transport-security'] : !h['strict-transport-security'], String(h['strict-transport-security']));
} else {
  // sitemap
  const sitemap = ler('public', 'sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  checar('sitemap: XML com urlset', /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/.test(sitemap) && /<\/urlset>\s*$/.test(sitemap));
  checar('sitemap: so /login e /esqueci-senha no dominio www', JSON.stringify(locs) === JSON.stringify([`${DOMINIO}/login`, `${DOMINIO}/esqueci-senha`]), locs.join(' '));
  checar('sitemap: URLs limpas (sem query, fragmento, extensao ou barra final)', locs.every((l) => !/[?#]|\.\w+$|\/$/.test(l.replace(DOMINIO, ''))));
  // robots
  const robots = ler('public', 'robots.txt');
  checar('robots: Disallow / e Sitemap do dominio www', /^Disallow: \/$/m.test(robots) && robots.includes(`Sitemap: ${DOMINIO}/sitemap.xml`));
  checar('robots: Allow das publicas e recursos', ['/login$', '/esqueci-senha$', '/*.js$', '/*.css$', '/assets/', '/fonts/', '/media/'].every((a) => robots.includes(`Allow: ${a}`)));
  const privadas = [...ler('src', 'app', 'app.routes.ts').matchAll(/path: '([^'*:]+)'/g)].map((m) => m[1].split('/')[0]).filter((p) => !['', 'login', 'esqueci-senha', 'redefinir-senha'].includes(p));
  const vazou = [...new Set(privadas)].filter((p) => robots.includes(p));
  checar('robots: nao cita rotas internas', vazou.length === 0, vazou.join(','));
  checar('robots: nao cita h2-console, /api nem /ws', !/h2-console|\/api|\/ws/.test(robots));
  // index.html
  const html = ler('src', 'index.html');
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
  checar('index.html: title <= 60', title.length > 0 && title.length <= 60, `${title.length} caracteres`);
  checar('index.html: description 70..160', desc.length >= 70 && desc.length <= 160, `${desc.length} caracteres`);
  checar('index.html: canonical /login no dominio www', html.includes(`<link rel="canonical" href="${DOMINIO}/login">`));
  const og = /property="og:image" content="([^"]*)"/.exec(html)?.[1] ?? '';
  checar('index.html: og:image existe no repositorio', og.startsWith(DOMINIO) && existsSync(join(raiz, 'src', og.replace(DOMINIO + '/', ''))), og);
  checar('index.html: sem og-capa nem TODO', !/og-capa|TODO/.test(html));
  let ld = null;
  try { ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]); } catch { /* checar abaixo */ }
  const tipos = (ld?.['@graph'] ?? []).map((n) => n['@type']);
  checar('JSON-LD: JSON valido com Organization e SoftwareApplication', tipos.includes('Organization') && tipos.includes('SoftwareApplication'), tipos.join(','));
  checar('JSON-LD: sem offers, aggregateRating nem review', !/offers|aggregateRating|review/.test(JSON.stringify(ld ?? {})));
  // mixed content
  const http_ = [];
  for (const f of [...arquivos(join(raiz, 'src')), ...arquivos(join(raiz, 'public'))]) {
    if (!/\.(ts|html|scss|xml|txt|webmanifest)$/.test(f) || f.endsWith('.spec.ts')) continue;
    for (const m of readFileSync(f, 'utf8').matchAll(/http:\/\/[^\s'"`)]+/g)) {
      if (!/w3\.org|sitemaps\.org|localhost|127\.0\.0\.1|schemas\./.test(m[0])) http_.push(m[0]);
    }
  }
  checar('mixed content: nenhum http:// fora namespaces e localhost', http_.length === 0, http_.join(' '));
}

const texto = linhas.join('\n') + `\n\n${falhas === 0 ? 'TUDO OK' : falhas + ' FALHA(S)'}\n`;
console.log(texto);
mkdirSync(saida, { recursive: true });
writeFileSync(join(saida, arg('--base') ? `verificador-host-${(arg('--host') ?? 'vazio').replace(/[^\w.-]/g, '_')}.txt` : 'verificador-arquivos.txt'), texto);
process.exit(falhas === 0 ? 0 : 1);

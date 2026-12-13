import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { caminhoCanonico, gerarSitemap, montarMetaSeo } from './seo';
import { ConfigSeo, DOMINIO_CANONICO, IMAGEM_OG, ROTAS_INDEXAVEIS, ROTAS_SEO } from './seo.config';

/*
 * Propriedades com gerador pseudoaleatório de semente fixa (mulberry32), 200 iterações cada.
 * O projeto não tem fast-check e a regra é não adicionar dependência sem pedido: ver
 * DOCUMENTACAO-PROJETO-APLICADO.md, secao de SEO.
 */
const ITERACOES = 200;
function gerador(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ALFABETO = 'abcdefghijklmnopqrstuvwxyz0123456789-_';
function segmento(r: () => number): string {
  const n = 1 + Math.floor(r() * 10);
  return Array.from({ length: n }, () => ALFABETO[Math.floor(r() * ALFABETO.length)]).join('');
}
function urlAleatoria(r: () => number): string {
  const partes = Array.from({ length: Math.floor(r() * 4) }, () => segmento(r));
  let url = '/' + partes.join('/');
  if (r() < 0.4) url += '/';
  if (r() < 0.4) url += '?q=' + segmento(r) + '&x=' + segmento(r);
  if (r() < 0.3) url += '#' + segmento(r);
  return url;
}

const RAIZ = process.cwd();
const ler = (...p: string[]) => readFileSync(join(RAIZ, ...p), 'utf8');
const entradas = Object.entries(ROTAS_SEO) as [string, ConfigSeo][];

describe('SEO: montarMetaSeo', () => {
  // Feature: nexo-seo-publico, Property 1: Meta de rota indexável
  it('Property 1: rota indexável gera index, follow e canonical limpo', () => {
    const r = gerador(1);
    for (let i = 0; i < ITERACOES; i++) {
      const config: ConfigSeo = { title: segmento(r), description: segmento(r), indexavel: true };
      const m = montarMetaSeo(config, urlAleatoria(r));
      expect(m.robots).toBe('index, follow');
      expect(m.canonical!.startsWith(DOMINIO_CANONICO)).toBe(true);
      expect(m.canonical).not.toMatch(/[?#]/);
      expect(m.canonical!.length).toBeGreaterThan(DOMINIO_CANONICO.length);
      expect(m.canonical!.endsWith('/') && m.canonical !== DOMINIO_CANONICO + '/').toBe(false);
      expect(m.ogUrl).toBe(m.canonical);
      expect(m.title).toBe(config.title);
      expect(m.description).toBe(config.description);
    }
  });

  // Feature: nexo-seo-publico, Property 2: Noindex por padrão
  it('Property 2: sem config ou não indexável gera noindex e sem canonical', () => {
    const r = gerador(2);
    for (let i = 0; i < ITERACOES; i++) {
      const url = urlAleatoria(r);
      const config: ConfigSeo | undefined =
        i % 2 ? undefined : { title: segmento(r), description: segmento(r), indexavel: false };
      const m = montarMetaSeo(config, url);
      expect(m.robots).toBe('noindex, nofollow');
      expect(m.canonical).toBeNull();
      expect(m.ogUrl).toBeNull();
    }
  });

  it('caminhoCanonico remove query, fragmento e barra final', () => {
    expect(caminhoCanonico('/login/?a=1#x')).toBe('/login');
    expect(caminhoCanonico('/')).toBe('/');
    expect(caminhoCanonico('')).toBe('/');
  });
});

describe('SEO: tabela ROTAS_SEO', () => {
  // Feature: nexo-seo-publico, Property 4: Limites e unicidade da tabela de SEO
  it('Property 4: title <= 60, description 70..160, valores únicos', () => {
    for (const [, c] of entradas) {
      expect(c.title.length).toBeLessThanOrEqual(60);
      expect(c.description.length).toBeGreaterThanOrEqual(70);
      expect(c.description.length).toBeLessThanOrEqual(160);
    }
    expect(new Set(entradas.map(([, c]) => c.title)).size).toBe(entradas.length);
    expect(new Set(entradas.map(([, c]) => c.description)).size).toBe(entradas.length);
  });
});

describe('SEO: sitemap.xml', () => {
  // Feature: nexo-seo-publico, Property 5: Sitemap igual às rotas indexáveis
  it('Property 5: gerarSitemap lista exatamente o subconjunto indexável', () => {
    const r = gerador(5);
    for (let i = 0; i < ITERACOES; i++) {
      const todas = Object.keys(ROTAS_SEO).map((n) => '/' + n);
      const sub = todas.filter(() => r() < 0.6);
      const locs = [...gerarSitemap(sub).matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]);
      expect(locs).toEqual(sub.map((s) => DOMINIO_CANONICO + s));
      locs.forEach((l) => expect(l.startsWith('https://www.')).toBe(true));
    }
  });

  it('o arquivo versionado é igual a gerarSitemap(rotas indexáveis)', () => {
    expect(ler('public', 'sitemap.xml').replace(/\r\n/g, '\n')).toBe(gerarSitemap(ROTAS_INDEXAVEIS));
    expect([...ROTAS_INDEXAVEIS]).toEqual(['/login', '/esqueci-senha']);
  });

  it('XML bem formado, esquema correto e sem priority, changefreq, lastmod nem comentário', () => {
    const xml = ler('public', 'sitemap.xml');
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.match(/<url>/g)?.length).toBe(xml.match(/<\/url>/g)?.length);
    expect(xml).not.toMatch(/priority|changefreq|lastmod|<!--/);
    expect(xml).not.toMatch(/<loc>[^<]*([?#]|\/<)/);
  });
});

describe('SEO: robots.txt', () => {
  const robots = ler('public', 'robots.txt');

  /** Nomes (primeiro segmento) das rotas protegidas por authGuard em app.routes.ts. */
  function rotasPrivadas(): string[] {
    const fonte = ler('src', 'app', 'app.routes.ts');
    const blocos = fonte.split(/\n\s*\{\s*\n/).filter((b) => /authGuard/.test(b));
    return blocos
      .map((b) => /path:\s*'([^']+)'/.exec(b)?.[1])
      .filter((p): p is string => !!p && p !== '**')
      .map((p) => p.split('/')[0]);
  }

  // Feature: nexo-seo-publico, Property 6: Robots não revela rotas privadas
  it('Property 6: nenhum nome de rota privada, h2-console, /api nem /ws aparece', () => {
    const privadas = rotasPrivadas();
    expect(privadas.length).toBeGreaterThan(20);
    for (const nome of privadas) expect(robots).not.toContain(nome);
    for (const proibido of ['h2-console', '/api', '/ws']) expect(robots).not.toContain(proibido);
  });

  it('bloqueia por padrão, libera as públicas e aponta o sitemap do domínio www', () => {
    const linhas = robots.split(/\r?\n/);
    expect(linhas).toContain('User-agent: *');
    expect(linhas).toContain('Disallow: /');
    for (const a of ['Allow: /login$', 'Allow: /esqueci-senha$', 'Allow: /*.js$', 'Allow: /*.css$', 'Allow: /assets/', 'Allow: /fonts/', 'Allow: /media/']) {
      expect(linhas).toContain(a);
    }
    expect(linhas).toContain(`Sitemap: ${DOMINIO_CANONICO}/sitemap.xml`);
  });
});

describe('SEO: index.html', () => {
  const html = ler('src', 'index.html');
  const meta = (attr: string, nome: string) =>
    new RegExp(`<meta ${attr}="${nome}" content="([^"]*)"`).exec(html)?.[1] ?? '';

  it('title <= 60 e description <= 160', () => {
    const title = /<title>([^<]*)<\/title>/.exec(html)![1];
    expect(title.length).toBeGreaterThan(0);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(meta('name', 'description').length).toBeLessThanOrEqual(160);
    expect(meta('name', 'description').length).toBeGreaterThanOrEqual(70);
  });

  it('canonical e og:url apontam para /login no domínio www', () => {
    expect(html).toContain(`<link rel="canonical" href="${DOMINIO_CANONICO}/login">`);
    expect(meta('property', 'og:url')).toBe(`${DOMINIO_CANONICO}/login`);
  });

  it('Open Graph usa arquivo existente, 512x512, card summary e não cita og-capa nem TODO', () => {
    expect(meta('property', 'og:image')).toBe(IMAGEM_OG);
    expect(meta('name', 'twitter:image')).toBe(IMAGEM_OG);
    expect(meta('property', 'og:image:width')).toBe('512');
    expect(meta('property', 'og:image:height')).toBe('512');
    expect(meta('name', 'twitter:card')).toBe('summary');
    const arquivo = IMAGEM_OG.replace(DOMINIO_CANONICO + '/', '');
    expect(existsSync(join(RAIZ, 'src', arquivo))).toBe(true);
    expect(html).not.toMatch(/og-capa|TODO/);
    // o arquivo precisa ir para o build: não pode estar na lista de ignorados do angular.json
    expect(ler('angular.json')).not.toContain('logo-nexo-v2-mark-512.png');
  });

  it('nenhum arquivo do app cita og-capa', () => {
    const varrer = (p: string): string[] =>
      readdirSync(p).flatMap((n) => {
        const c = join(p, n);
        return statSync(c).isDirectory() ? varrer(c) : [c];
      });
    const citam = [...varrer(join(RAIZ, 'src')), ...varrer(join(RAIZ, 'public'))]
      .filter((f) => /\.(ts|html|scss|json|xml|txt|webmanifest)$/.test(f) && !f.endsWith('seo.spec.ts'))
      .filter((f) => readFileSync(f, 'utf8').includes('og-capa'));
    expect(citam).toEqual([]);
  });

  it('JSON-LD: Organization e SoftwareApplication com campos obrigatórios e sem selo de avaliação', () => {
    const bruto = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1];
    const dados = JSON.parse(bruto);
    expect(dados['@context']).toBe('https://schema.org');
    const grafo: Record<string, unknown>[] = dados['@graph'];
    const org = grafo.find((n) => n['@type'] === 'Organization')!;
    const app = grafo.find((n) => n['@type'] === 'SoftwareApplication')!;
    expect(org['name']).toBe('Nexo');
    expect(String(org['url']).startsWith(DOMINIO_CANONICO)).toBe(true);
    expect(org['logo']).toBe(IMAGEM_OG);
    expect(app['name']).toBeTruthy();
    expect(app['applicationCategory']).toBe('EducationalApplication');
    expect(app['operatingSystem']).toBeTruthy();
    expect(String(app['url']).startsWith(DOMINIO_CANONICO)).toBe(true);
    expect(app['inLanguage']).toBe('pt-BR');
    expect(bruto).not.toMatch(/offers|aggregateRating|review/);
  });

  it('sem http:// no código público (exceto namespaces e localhost)', () => {
    const varrer = (p: string): string[] =>
      readdirSync(p).flatMap((n) => {
        const c = join(p, n);
        return statSync(c).isDirectory() ? varrer(c) : [c];
      });
    const achados: string[] = [];
    for (const f of [...varrer(join(RAIZ, 'src')), ...varrer(join(RAIZ, 'public'))]) {
      if (!/\.(ts|html|scss|xml|txt|webmanifest)$/.test(f) || f.endsWith('.spec.ts')) continue;
      for (const m of readFileSync(f, 'utf8').matchAll(/http:\/\/[^\s'"`)]+/g)) {
        if (/w3\.org|sitemaps\.org|localhost|127\.0\.0\.1|schemas\./.test(m[0])) continue;
        achados.push(f + ' ' + m[0]);
      }
    }
    expect(achados).toEqual([]);
  });
});

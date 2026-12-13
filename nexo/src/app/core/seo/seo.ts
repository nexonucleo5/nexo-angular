import { ConfigSeo, DOMINIO_CANONICO } from './seo.config';

export interface MetaSeo {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  /** Nulo quando a rota não é indexável. */
  canonical: string | null;
  ogUrl: string | null;
}

const TITULO_PADRAO = 'Nexo - Gestão Escolar';
const DESCRICAO_PADRAO = 'Nexo, plataforma de gestão escolar para alunos, professores e direção.';

/** Remove query, fragmento e barra final (a raiz continua "/"). */
export function caminhoCanonico(urlDaRota: string): string {
  const semExtras = urlDaRota.split('#')[0].split('?')[0];
  const comBarra = semExtras.startsWith('/') ? semExtras : '/' + semExtras;
  const limpo = comBarra.replace(/\/+$/, '');
  return limpo === '' ? '/' : limpo;
}

/** Função pura: decide as metas de SEO sem tocar no documento. Padrão seguro: noindex. */
export function montarMetaSeo(config: ConfigSeo | undefined, urlDaRota: string): MetaSeo {
  if (!config?.indexavel) {
    return {
      title: config?.title ?? TITULO_PADRAO,
      description: config?.description ?? DESCRICAO_PADRAO,
      robots: 'noindex, nofollow',
      canonical: null,
      ogUrl: null,
    };
  }
  const canonical = DOMINIO_CANONICO + caminhoCanonico(urlDaRota);
  return {
    title: config.title,
    description: config.description,
    robots: 'index, follow',
    canonical,
    ogUrl: canonical,
  };
}

/** Sitemap só com <loc>: sem priority, changefreq (ignorados) nem lastmod (sem data confiável). */
export function gerarSitemap(rotas: readonly string[]): string {
  const urls = rotas.map((r) => `  <url>\n    <loc>${DOMINIO_CANONICO}${caminhoCanonico(r)}</loc>\n  </url>\n`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`;
}

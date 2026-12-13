/** Domínio de produção: base de canonical, sitemap e Open Graph. */
export const DOMINIO_CANONICO = 'https://www.nexo-gestao-escolar.com.br';

/** Logo quadrada 512x512 (a capa 1200x630 é pendência de arte). */
export const IMAGEM_OG = `${DOMINIO_CANONICO}/assets/imagensProjeto/logo-nexo-v2-mark-512.png`;

export interface ConfigSeo {
  title: string;
  description: string;
  indexavel: boolean;
}

/**
 * Fonte única das rotas públicas. O sitemap.xml e os testes derivam desta tabela.
 * Rota sem entrada aqui (ou com `indexavel: false`) sai como noindex.
 */
export const ROTAS_SEO = {
  login: {
    title: 'Entrar | Nexo - Gestão Escolar',
    description:
      'Acesse o Nexo, plataforma de gestão escolar com notas, frequência, diário de classe e comunicação entre alunos, professores e direção.',
    indexavel: true,
  },
  'esqueci-senha': {
    title: 'Recuperar senha | Nexo - Gestão Escolar',
    description:
      'Esqueceu a senha do Nexo? Informe seus dados para receber o link de redefinição e voltar a acessar a plataforma de gestão escolar.',
    indexavel: true,
  },
  'redefinir-senha': {
    title: 'Nova senha | Nexo - Gestão Escolar',
    description:
      'Defina uma nova senha para acessar o Nexo, a plataforma de gestão escolar de alunos, professores e direção da sua escola.',
    indexavel: false,
  },
  'nao-encontrada': {
    title: 'Página não encontrada | Nexo',
    description:
      'A página que você procura não existe ou foi movida. Volte para o Nexo, a plataforma de gestão escolar, e continue de onde parou.',
    indexavel: false,
  },
} as const satisfies Record<string, ConfigSeo>;

/** Caminhos (sem barra inicial) das rotas indexáveis, na ordem da tabela. */
export const ROTAS_INDEXAVEIS: readonly string[] = Object.entries(ROTAS_SEO)
  .filter(([, c]) => c.indexavel)
  .map(([nome]) => '/' + nome);

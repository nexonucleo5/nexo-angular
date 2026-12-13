/**
 * Animações que podem usar duração e easing literais (SPEC 19, requisito 1.12).
 * São Loading ou estado contínuo: passam de 500 ms, repetem sem parar e não
 * têm equivalente na escala de tokens. O `animacao-tokens.spec.ts` aceita
 * literais só em declarações que citam um destes nomes. Movimento reduzido e
 * `.sem-animacoes` as tornam estáticas (regra global em styles.scss).
 */
export interface ExcecaoDeAnimacao {
  /** Nome do @keyframes. */
  readonly nome: string;
  readonly motivo: string;
}

export const EXCECOES_DE_ANIMACAO: readonly ExcecaoDeAnimacao[] = [
  { nome: 'esqueleto-brilho', motivo: 'Loading: esqueleto de carregamento; anima background-position por 1200 ms (--nx-dur-loading).' },
  { nome: 'catalogo-girando', motivo: 'Loading: spinner do Catálogo, giro contínuo de 900 ms.' },
  { nome: 'desafios-girando', motivo: 'Loading: spinner do catálogo de desafios, giro contínuo de 900 ms.' },
  { nome: 'conta-girando', motivo: 'Loading: spinner da tela de contas, giro contínuo de 900 ms.' },
  { nome: 'girar', motivo: 'Loading: spinner do envio da foto de perfil, giro contínuo de 1 s.' },
  { nome: 'pulsar', motivo: 'Estado contínuo: ponto vermelho de gravação de áudio do chat (1 s).' },
  { nome: 'conn-pulso', motivo: 'Estado contínuo: ponto de "conectando" do chat (1 s).' },
];

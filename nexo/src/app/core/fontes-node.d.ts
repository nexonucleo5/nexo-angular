// Tipos mínimos do Node usados só por fontes.spec.ts (o projeto não tem @types/node).
declare module 'node:fs' {
  export function readdirSync(caminho: string): string[];
  export function readFileSync(caminho: string, codificacao: 'utf8'): string;
  export function existsSync(caminho: string): boolean;
  export function statSync(caminho: string): { isDirectory(): boolean };
}
declare module 'node:path' {
  export function join(...partes: string[]): string;
  export function relative(de: string, para: string): string;
}
declare const process: { cwd(): string };

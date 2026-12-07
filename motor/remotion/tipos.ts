import type {Beat} from './kit/tempo';
import type {SomDoc} from './kit/Trilha';

/** Um clipe ou foto de fundo, já com os tempos em segundos (motor/lib/compilar.mjs). */
export type Plano = {src: string; de: number; ate: number; desde?: number; durClipe?: number; zoom?: [number, number]; veu?: number};

/** Uma peça por cima do fundo: "tipo" é o nome no kit (etiqueta, numero, barras...); o resto são as propriedades dela. */
export type Fx = {tipo: string; [prop: string]: unknown};

/** O vídeo inteiro, pronto para desenhar. Sai de motor/lib/compilar.mjs e entra como inputProps. */
export type Compilado = {
  versao: 1;
  total: number;
  beats: Beat[];
  fundo: Plano[];
  fusao: number;
  fx: Fx[];
  sons: SomDoc[];
  legenda: false | {oculta: [number, number][]; pontuar?: boolean};
  escurecer: {entra: number; sai: [number, number]};
  trilha: null | {arquivo: string; vol: number};
  tema: Tema;
};

/** Identidade do canal no vídeo: cores do kit (base, destaque, vermelho, verde, cinza, branco, creme), fontes do Google Fonts e idioma dos números. */
export type Tema = {cores?: Record<string, string>; fontes?: {titulo?: string; texto?: string}; local?: string};

export type PropsVideo = {compilado: Compilado | null};

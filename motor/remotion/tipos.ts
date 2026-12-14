import type {Beat} from './kit/tempo';
import type {SomDoc} from './kit/Trilha';
import type {EstiloVideo} from './kit/estilos';
import type {Edicao} from './kit/edicao';

/** Um clipe ou foto de fundo, já com os tempos em segundos (motor/lib/compilar.mjs). */
export type Plano = {src: string; de: number; ate: number; desde?: number; durClipe?: number; zoom?: [number, number]; veu?: number; /** começa junto com um bloco (só com `edicao`): leva a transição do canal */ troca?: boolean};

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
  /** Estilo de sobreposição (07/12/2026; kit/estilos.ts). Ausente ou null: o vídeo sai como sempre. */
  estilo?: EstiloVideo | null;
  /** A edição do canal (0.2.14; kit/edicao.ts). Ausente: o vídeo sai como sempre. */
  edicao?: Partial<Edicao> | null;
};

/** Identidade do canal no vídeo: cores do kit (base, destaque, vermelho, verde, cinza, branco, creme), fontes do Google Fonts e idioma dos números. */
export type Tema = {cores?: Record<string, string>; fontes?: {titulo?: string; texto?: string}; local?: string};

export type PropsVideo = {compilado: Compilado | null};

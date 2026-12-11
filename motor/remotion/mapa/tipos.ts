import type {ChaveSat, Facilidade} from './camera';

// Formato do "motor de mapa": cada vídeo é um roteiro (narração com marcadores {id}) + cenas descritas em JSON.

export type Lingua = 'pt' | 'es' | 'en';
/** Texto simples ou por língua ({"pt": "...", "es": "..."}). */
export type Txt = string | Partial<Record<Lingua, string>>;
/** "inicio" | "fim" | "<marcador>" | "<bloco>" | "<bloco>.fim", com deslocamento opcional ("serra+0.5"); número = segundos desde o início do bloco; "+2" = 2 s depois do `em`. */
export type RefTempo = string | number;
/** Id de um lugar do roteiro ou [lon, lat]. */
export type RefLugar = string | [number, number];
export type Lado = 'auto' | 'dir' | 'esq' | 'cima' | 'baixo';

export type Pt2 = [number, number];
export type Caixa = [number, number, number, number]; // lonOeste, latSul, lonLeste, latNorte

export type Lugar = {lon: number; lat: number; nome: string};
export type FormaGeo =
  | {tipo: 'linha'; linhas: Pt2[][]; bbox: Caixa}
  | {tipo: 'poligono'; aneis: Pt2[][]; bbox: Caixa}
  | {tipo: 'img'; arq: string; x0: number; y0: number; x1: number; y1: number; bbox: Caixa; mascara?: string};
export type Geo = {lugares: Record<string, Lugar>; formas: Record<string, FormaGeo>};

export type PalavraTL = {texto: string; inicio: number; fim: number};
export type BeatTL = {id: string; texto: string; arquivo: string; inicio: number; duracao: number; palavras: PalavraTL[]};
export type TimelineMotor = {voz?: string; total: number; beats: BeatTL[]; marcas?: Record<string, number>};

/** Movimento de câmera: começa em `em` (ou termina em `chega`) e vai até o alvo em `dur` segundos. */
export type MovCam = {
  em?: RefTempo;
  chega?: RefTempo;
  dur?: number;
  e?: Facilidade;
  lugar?: RefLugar;
  z?: number;
  dz?: number;
  enquadrar?: string | string[];
  margem?: number;
  /** deslocamento do alvo na tela, em px (positivo = o alvo vai para a direita/baixo) */
  desloc?: Pt2;
  /** zoom por segundo enquanto a câmera fica parada depois deste movimento */
  deriva?: number;
};

export type SomC = {t: number; arq: string; vol: number; dur?: number};

export type TipoFx =
  | 'etiqueta' | 'ponto' | 'forma' | 'foco' | 'seta' | 'rota' | 'regua' | 'circulo' | 'anel' | 'icone'
  | 'numero' | 'nota' | 'legenda' | 'canto' | 'capitulo' | 'cartao' | 'veu' | 'animacao' | 'revela' | 'carimbo' | 'desliza';

export type ItemC = {rotulo: string; valor: string; num?: number; cor?: string; destaque?: boolean; t?: number};

/** Efeito já compilado: tempos absolutos (s) e lugares em [lon, lat]. */
export type FxC = {
  tipo: TipoFx;
  de: number;
  ate: number;
  entra: number;
  sai: number;
  camada: number;
  pos?: Pt2;
  para?: Pt2;
  pts?: Pt2[];
  forma?: string;
  texto?: string;
  sub?: string;
  lado?: Exclude<Lado, 'auto'>;
  variante?: string;
  estilo?: string;
  cor?: string;
  preencher?: string;
  opac?: number;
  desenhar?: number;
  fluxo?: boolean;
  larg?: number;
  ponto?: boolean;
  pulso?: boolean;
  raio?: number;
  km?: number;
  curv?: number;
  esc?: number;
  nome?: string;
  icone?: string;
  espelho?: boolean;
  titulo?: string;
  modo?: string;
  itens?: ItemC[];
  num?: string;
  tam?: number;
  x?: number;
  y?: number;
  dx?: number;
  dy?: number;
  /** revela: nível da ordem no começo e no fim da entrada; como sai ("rios" = volta pela ordem, "funde" = some); rótulos dos anos; facilidade */
  niveis?: [number, number];
  /** revela: níveis seguintes da frente, cada um a partir de um marcador (t), em `dur` segundos */
  passos?: {t: number; nivel: number; dur: number}[];
  /** revela em camadas: uma imagem por etapa (ex.: um ano do PRODES em cada), na ordem da lista */
  formas?: string[];
  saida?: string;
  anos?: string[];
  e?: string;
  frente?: string | false;
  /** carimbo: palavra do carimbo e quando ele bate */
  selo?: string;
  tSelo?: number;
  rot?: number;
  /** desliza: rotação na esfera [w, x, y, z] que leva a forma do lugar dela até o destino, sem mudar de tamanho (ep. do Chile) */
  quat?: [number, number, number, number];
};

export type NarracaoC = {id: string; arquivo: string; inicio: number; duracao: number};

export type Compilado = {
  doc: string;
  lingua: Lingua;
  titulo: string;
  tema: string;
  total: number;
  camera: ChaveSat[];
  fx: FxC[];
  sons: SomC[];
  narracao: NarracaoC[];
  musica: string;
  volMusica: number;
};

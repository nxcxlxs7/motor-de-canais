export const FPS = 30;
export const LARGURA = 1080;
export const ALTURA = 1920;

export type Palavra = {texto: string; inicio: number; fim: number};
export type Beat = {
  id: string;
  texto: string;
  arquivo: string;
  inicio: number;
  duracao: number;
  /** Segundos cortados do começo do áudio ("aparar": true no roteiro ou no canal; motor/py/narrar.py). */
  corte?: number;
  palavras: Palavra[];
  /** Início do bloco seguinte (ou fim do vídeo). */
  fim: number;
};
/** Formato do timeline.json que scripts/narrar_edge.py gera para cada episódio. */
export type DadosTimeline = {total: number; beats: Omit<Beat, 'fim'>[]};

export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

/** Linha do tempo de um episódio: blocos, palavras e os instantes usados para sincronizar as animações. */
export const criarTimeline = (dados: DadosTimeline) => {
  const TOTAL_SEG = dados.total;
  const TOTAL_FRAMES = Math.ceil(TOTAL_SEG * FPS);
  const BEATS: Beat[] = dados.beats.map((b, i) => ({
    ...b,
    fim: i + 1 < dados.beats.length ? dados.beats[i + 1].inicio : TOTAL_SEG,
  }));
  const PALAVRAS: Palavra[] = BEATS.flatMap((b) => b.palavras);

  const beat = (id: string): Beat => {
    const b = BEATS.find((x) => x.id === id);
    if (!b) throw new Error(`Bloco "${id}" não existe no roteiro`);
    return b;
  };

  const achar = (id: string, palavra: string, n: number): Palavra => {
    const alvo = normalizar(palavra);
    const achadas = beat(id).palavras.filter((p) => normalizar(p.texto) === alvo);
    if (!achadas[n]) throw new Error(`Palavra "${palavra}" não encontrada no bloco "${id}"`);
    return achadas[n];
  };

  return {
    TOTAL_SEG,
    TOTAL_FRAMES,
    BEATS,
    PALAVRAS,
    beat,
    /** Instante (s) em que a palavra começa a ser dita no bloco. `n` = n-ésima ocorrência. */
    quando: (id: string, palavra: string, n = 0) => achar(id, palavra, n).inicio,
    /** Instante (s) em que a palavra termina. */
    fimDe: (id: string, palavra: string, n = 0) => achar(id, palavra, n).fim,
    /** Quanto a boca do mascote está aberta no instante t (0 = fechada): abre e fecha enquanto a narração fala. */
    bocaEm: (t: number) => {
      const p = PALAVRAS.find((w) => t >= w.inicio && t < w.fim);
      return p ? 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * 5 * (t - p.inicio))) : 0;
    },
  };
};

export type Timeline = ReturnType<typeof criarTimeline>;

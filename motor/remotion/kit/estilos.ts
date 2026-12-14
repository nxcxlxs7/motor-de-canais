// Estilos de sobreposição (07/12/2026, a partir do estilo "VidRush": gráficos por cima do vídeo, grade semitransparente,
// fonte e cor que mudam juntas). A tabela fica em estilos.json; o compilar (motor/lib/compilar.mjs) resolve a paleta e
// manda o estilo pronto no compilado, e motor/remotion/Video.tsx aplica antes de cada quadro. Vídeo sem estilo: E.ativo
// fica falso e nenhuma peça antiga muda.
import {prog, saida, suave} from './anim';

export type Mov = 'seco' | 'lento' | 'maquina';
export type Grade = null | {cel: number; opac: number};

/** Um estilo já com a paleta aplicada (o que o compilar põe em compilado.estilo.def). */
export type DefEstilo = {
  fontes: {titulo: string; texto: string};
  peso: {titulo: number; texto: number};
  caixaAlta: boolean;
  italicoImpacto: boolean;
  /** Título do conceito sobre uma tarja na cor de destaque (o "Cold Case"). */
  tarjaTitulo: boolean;
  tarja: 'pilula' | 'filete' | 'faixa';
  mov: Mov;
  /** destaque null = o destaque do tema do canal (paleta "canal"). */
  cores: {destaque: string | null; sobreDestaque: string; texto: string; apagado: string; trilho: string; tela: string};
  veu: number;
  grade: Grade;
  gradeTela: Grade;
  sepia: number;
  grao: number;
};

/** O estilo de um vídeo no compilado: nome, paleta, cobertura, a grade (só com as peças ou o vídeo todo) e as janelas do véu. */
export type EstiloVideo = {nome: string; paleta: string; cobertura?: string; grade: 'peca' | 'sempre'; def: DefEstilo; janelas: [number, number][]};

const reserva = (nome: string) => (/Mono|Courier|Elite/i.test(nome) ? 'monospace' : /Playfair|Serif|Lora|Cinzel/i.test(nome) ? 'serif' : 'sans-serif');
const familia = (nome: string) => `"${nome}", ${reserva(nome)}`;

/** O estilo do vídeo que está sendo desenhado (as peças de estilo leem daqui). */
export const E = {
  ativo: false,
  nome: 'grade',
  titulo: familia('Anton'),
  texto: familia('Inter'),
  pesoTitulo: 400,
  pesoTexto: 700,
  caixaAlta: true,
  italicoImpacto: true,
  tarjaTitulo: false,
  tarja: 'pilula' as DefEstilo['tarja'],
  mov: 'seco' as Mov,
  destaque: '#3B82F6',
  sobreDestaque: '#FFFFFF',
  branco: '#FFFFFF',
  apagado: '#D6DCE6',
  trilho: 'rgba(255,255,255,0.14)',
  tela: '#0A0C10',
  veu: 0.42,
  grade: {cel: 48, opac: 0.11} as Grade,
  gradeTela: {cel: 48, opac: 0.08} as Grade,
  sepia: 0,
  grao: 0,
};
const E_PADRAO = {...E};

/** Luminância relativa de uma cor #rgb ou #rrggbb (WCAG); null se não for hex. */
export const luminancia = (cor: string) => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(cor.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * O texto que vai sobre o destaque do canal (paleta "canal", 08/12/2026). O do estilo fica se tiver contraste de 3:1
 * (o mínimo para texto grande, como as tarjas); senão, a cor de tela ou de texto do estilo que contrastar mais.
 * Antes, o do estilo ficava sempre, e um destaque claro (ex.: ciano #5CE1E6) deixava o texto branco ilegível (1,6:1).
 */
export const sobreODestaque = (destaque: string, cores: Pick<DefEstilo['cores'], 'sobreDestaque' | 'tela' | 'texto'>) => {
  const fundo = luminancia(destaque);
  const doEstilo = luminancia(cores.sobreDestaque);
  if (fundo === null || doEstilo === null || contraste(fundo, doEstilo) >= 3) return cores.sobreDestaque;
  let melhor = cores.sobreDestaque;
  let maior = contraste(fundo, doEstilo);
  for (const c of [cores.tela, cores.texto]) {
    const l = luminancia(c);
    if (l !== null && contraste(fundo, l) > maior) [melhor, maior] = [c, contraste(fundo, l)];
  }
  return melhor;
};

/** Troca o estilo atual (Video.tsx, depois do tema do canal: `destaqueCanal` é o destaque do tema, para a paleta "canal"). */
export const aplicarEstilo = (est: EstiloVideo | null | undefined, destaqueCanal: string) => {
  Object.assign(E, E_PADRAO);
  if (!est) return;
  const d = est.def;
  Object.assign(E, {
    ativo: true,
    nome: est.nome,
    titulo: familia(d.fontes.titulo),
    texto: familia(d.fontes.texto),
    pesoTitulo: d.peso.titulo,
    pesoTexto: d.peso.texto,
    caixaAlta: d.caixaAlta,
    italicoImpacto: d.italicoImpacto,
    tarjaTitulo: d.tarjaTitulo,
    tarja: d.tarja,
    mov: d.mov,
    destaque: d.cores.destaque ?? destaqueCanal,
    sobreDestaque: d.cores.destaque === null ? sobreODestaque(destaqueCanal, d.cores) : d.cores.sobreDestaque,
    branco: d.cores.texto,
    apagado: d.cores.apagado,
    trilho: d.cores.trilho,
    tela: d.cores.tela,
    veu: d.veu,
    grade: d.grade,
    gradeTela: d.gradeTela,
    sepia: d.sepia,
    grao: d.grao,
  });
};

/* ------------------------------------------------------------------ movimento */

/** Quanto o véu e as peças levam para entrar e sair, por movimento (s). */
export const FADE: Record<Mov, number> = {seco: 0.15, lento: 0.5, maquina: 0.3};
/** Letras por segundo da máquina de escrever. */
export const LETRAS_S = 30;

/** Opacidade, subida (px) e escala de um elemento que entra em `e` e sai em `ate`, no movimento do estilo. */
export const entra = (t: number, e: number, ate: number) => {
  const fim = 1 - prog(t, ate - FADE[E.mov], ate);
  if (E.mov === 'lento') {
    const k = suave(prog(t, e, e + 0.7));
    return {a: k * fim, dy: (1 - k) * 26, s: 1};
  }
  if (E.mov === 'maquina') return {a: prog(t, e, e + 0.06) * fim, dy: 0, s: 1};
  const k = saida(prog(t, e, e + 0.3));
  return {a: prog(t, e, e + 0.1) * fim, dy: (1 - k) * 18, s: 0.97 + 0.03 * k};
};

/** Quando o 2º elemento entra depois do 1º (na máquina de escrever, depois que `texto` termina de ser batido). */
export const depois = (e: number, texto = '') => (E.mov === 'maquina' ? e + texto.length / LETRAS_S + 0.25 : e + (E.mov === 'lento' ? 0.6 : 0.4));

/** Quantas letras de `texto` já apareceram (só a máquina de escrever esconde letras). */
export const letras = (texto: string, t: number, e: number) => (E.mov === 'maquina' ? Math.max(0, Math.min(texto.length, Math.floor((t - e) * LETRAS_S))) : texto.length);

/** Opacidade do véu (e da grade) no instante t: 1 dentro das janelas das peças, com a entrada e a saída do movimento. */
export const veuEm = (t: number, janelas: [number, number][]) => {
  const f = FADE[E.mov];
  let v = 0;
  for (const [de, ate] of janelas) if (t > de - 0.05 && t < ate + 0.05) v = Math.max(v, Math.min(prog(t, de, de + f), 1 - prog(t, ate - f, ate)));
  return v;
};

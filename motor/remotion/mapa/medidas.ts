import {H, W, type Proj} from './camera';
import type {FxC, Lado} from './tipos';

// Medidas (aproximadas) dos textos e caixas na tela. O desenho usa CSS; a checagem usa estas estimativas.

export type Retangulo = {x0: number; y0: number; x1: number; y1: number};

const MAIUSC_LARGAS = 'MWÆŒ';
const ESTREITAS = 'Iil.,;:!|\'';

/** Largura estimada (px) de um texto em Montserrat. */
export const larguraTexto = (s: string, tam: number, maiusc: boolean, peso = 800, espac = 0.6) => {
  const txt = maiusc ? s.toUpperCase() : s;
  let w = 0;
  for (const ch of txt) {
    if (ch === ' ') w += 0.28;
    else if (ESTREITAS.includes(ch)) w += 0.3;
    else if (/[0-9]/.test(ch)) w += 0.64;
    else if (MAIUSC_LARGAS.includes(ch)) w += 0.94;
    else if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) w += 0.73;
    else if (ch === 'm' || ch === 'w') w += 0.86;
    else if (/[a-zà-ÿ]/.test(ch)) w += 0.58;
    else w += 0.42;
  }
  return w * tam * (peso >= 900 ? 1.05 : 1) + espac * txt.length;
};

export const TAM_ETIQUETA = 23;
export const GAP_ETIQUETA = 20;
export const Y_LEGENDA = 958;
export const TAM_LEGENDA = 40;

/** Tira os asteriscos de destaque (*assim*). */
export const semDestaque = (s: string) => s.replace(/\*/g, '');

export const tamEtiqueta = (texto: string, sub: string | undefined, tam = TAM_ETIQUETA) => ({
  w: larguraTexto(texto, tam, true) + (sub ? larguraTexto(` · ${sub}`, tam, false, 700, 0) : 0) + tam * 1.0 + tam * 0.2,
  h: tam * 1.62,
});

/** Retângulo da etiqueta presa a um ponto da tela (x, y) num dos lados. */
export const caixaEtiqueta = (x: number, y: number, lado: Exclude<Lado, 'auto'>, w: number, h: number, gap = GAP_ETIQUETA): Retangulo => {
  switch (lado) {
    case 'dir':
      return {x0: x + gap, y0: y - h / 2, x1: x + gap + w, y1: y + h / 2};
    case 'esq':
      return {x0: x - gap - w, y0: y - h / 2, x1: x - gap, y1: y + h / 2};
    case 'cima':
      return {x0: x - w / 2, y0: y - gap - h, x1: x + w / 2, y1: y - gap};
    case 'baixo':
      return {x0: x - w / 2, y0: y + gap, x1: x + w / 2, y1: y + gap + h};
  }
};

export const caixaLegenda = (texto: string, tam = TAM_LEGENDA): Retangulo & {linhas: number} => {
  const w0 = larguraTexto(semDestaque(texto), tam, true, 900, 1.5) + tam * 1.2;
  const linhas = w0 > 1700 ? 2 : 1;
  const w = Math.min(w0, 1700);
  const h = tam * 1.2 * linhas + tam * 0.56;
  return {x0: W / 2 - w / 2, y0: Y_LEGENDA - h / 2, x1: W / 2 + w / 2, y1: Y_LEGENDA + h / 2, linhas};
};

export const CAIXA_CANTO = (texto: string, sub?: string): Retangulo => ({
  x0: 80,
  y0: 60,
  x1: 100 + Math.max(larguraTexto(texto, 54, false, 900, 1), sub ? larguraTexto(sub, 24, true, 800, 1) : 0),
  y1: 70 + 54 * 1.15 + (sub ? 34 : 0),
});

/** Retângulo de qualquer efeito com texto/ícone num instante (para checar cortes e sobreposições). */
export const caixaFx = (fx: FxC, P: Proj): Retangulo | null => {
  if ((fx.tipo === 'etiqueta' || fx.tipo === 'regua') && fx.texto) {
    let x: number;
    let y: number;
    if (fx.tipo === 'regua' && fx.pos && fx.para) {
      const a = P(fx.pos[0], fx.pos[1]);
      const b = P(fx.para[0], fx.para[1]);
      x = (a[0] + b[0]) / 2;
      y = (a[1] + b[1]) / 2;
      const {w, h} = tamEtiqueta(fx.texto, undefined, fx.tam);
      return {x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2};
    }
    if (!fx.pos) return null;
    [x, y] = P(fx.pos[0], fx.pos[1]);
    const {w, h} = tamEtiqueta(fx.texto, fx.sub, fx.tam);
    return caixaEtiqueta(x + (fx.dx ?? 0), y + (fx.dy ?? 0), fx.lado ?? 'dir', w, h, fx.ponto === false ? 8 : GAP_ETIQUETA);
  }
  if (fx.tipo === 'numero' || fx.tipo === 'nota') {
    const tam = fx.tam ?? (fx.tipo === 'numero' ? 70 : 28);
    const w = Math.max(larguraTexto(fx.texto ?? '', tam, false, 900, 0), fx.sub ? larguraTexto(fx.sub, tam * 0.36, false, 700, 0) : 0);
    const h = tam * 1.05 + (fx.sub ? tam * 0.5 : 0);
    let x = fx.x ?? W / 2;
    let y = fx.y ?? 300;
    if (fx.pos) [x, y] = P(fx.pos[0], fx.pos[1]);
    x += fx.dx ?? 0;
    y += fx.dy ?? 0;
    return {x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2};
  }
  if (fx.tipo === 'icone' && fx.pos) {
    const [x, y] = P(fx.pos[0], fx.pos[1]);
    const e = (fx.esc ?? 1) * 40;
    return {x0: x + (fx.dx ?? 0) - e, y0: y + (fx.dy ?? 0) - e, x1: x + (fx.dx ?? 0) + e, y1: y + (fx.dy ?? 0) + e * 0.6};
  }
  if (fx.tipo === 'legenda' && fx.texto) return caixaLegenda(fx.texto);
  if (fx.tipo === 'canto' && fx.texto) return CAIXA_CANTO(fx.texto, fx.sub);
  return null;
};

export const area = (r: Retangulo) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
export const intersecao = (a: Retangulo, b: Retangulo) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
/** Área fora da tela (com margem de segurança). */
export const foraDaTela = (r: Retangulo, m = 24) => area(r) - intersecao(r, {x0: m, y0: m, x1: W - m, y1: H - m});

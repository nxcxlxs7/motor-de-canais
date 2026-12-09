// Contraste da marca (08/12/2026; ideia de outro motor de vídeos, código nosso): a razão WCAG de cada par texto × fundo que o kit
// usa com as cores do tema, e o vermelho × verde visto por quem tem daltonismo vermelho-verde.
//
// Por que: em 08/12/2026 a paleta "canal" pôs texto branco sobre o ciano claro de um canal (1,6:1, ilegível). A
// conferência na hora da marca acha isso antes de a cor chegar num vídeo.
//
// Mínimos da WCAG 2.x: texto normal 4,5:1, texto grande (ou negrito grande) 3:1, elemento gráfico 3:1.

/** As cores padrão do kit (o K de motor/remotion/kit/pecas.tsx; um teste confere que continuam iguais). */
export const PADRAO = {base: '#0F1B2D', base2: '#1A2940', destaque: '#F2B233', vermelho: '#E5484D', verde: '#3DBE7A', branco: '#FFFFFF', creme: '#F4EBDD', cinza: '#B8C2D0'};

/** Os pares que o kit desenha: [texto, fundo, mínimo, onde aparece]. */
export const PARES = [
  ['branco', 'base', 4.5, 'texto das caixas, da prancha e do banner'],
  ['branco', 'base2', 4.5, 'cabeçalho das peças'],
  ['cinza', 'base', 4.5, 'slogan e notas'],
  ['destaque', 'base', 3, 'número e título na cor de destaque (texto grande)'],
  ['base', 'destaque', 3, 'botão de inscrição e "próximo vídeo" da tela final (texto grande em negrito)'],
  ['vermelho', 'base', 3, 'barras, marcas e carimbo vermelhos'],
  ['verde', 'base', 3, 'barras e marcas verdes'],
];

const rgb = (cor) => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(cor).trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lumLinear = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Luminância relativa (WCAG); null se a cor não é hex. */
export const luminancia = (cor) => {
  const c = rgb(cor);
  return c ? lumLinear(c.map(linear)) : null;
};

/** Razão de contraste entre duas cores (1 a 21); null se alguma não é hex. */
export const contraste = (a, b) => {
  const [la, lb] = [luminancia(a), luminancia(b)];
  return la === null || lb === null ? null : (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// Daltonismo: matrizes de Machado, Oliveira e Fernandes (2009), severidade 1,0, no RGB linear. Distância no Lab (ΔE 1976).
const MATRIZES = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
const lab = ([r, g, b]) => {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};
const simular = (cor, m) => {
  const c = rgb(cor).map(linear);
  return m.map((l) => Math.min(1, Math.max(0, l[0] * c[0] + l[1] * c[1] + l[2] * c[2])));
};
const deltaE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
/** Abaixo disto, duas cores ficam difíceis de separar (ΔE 1976; ~10 é o limiar comum, com folga). É aproximação: avisa, não bloqueia. */
export const DALTONISMO_MIN = 12;

/**
 * Confere o tema de um canal (as cores que faltam são as do kit). Devolve as linhas do relatório e os problemas.
 * `cores` é o canal.json › tema.cores (ou o marca.json › tema.cores).
 */
export const conferirCores = (cores = {}) => {
  const k = {...PADRAO, ...cores};
  const linhas = [];
  const problemas = [];
  for (const [texto, fundo, min, onde] of PARES) {
    const r = contraste(k[texto], k[fundo]);
    if (r === null) {
      linhas.push(`  ?  ${texto} sobre ${fundo}: cor que não é hex (${k[texto]} / ${k[fundo]}), não medi`);
      continue;
    }
    const ok = r >= min;
    const linha = `${ok ? '  ok' : '  ⚠'} ${texto} ${k[texto]} sobre ${fundo} ${k[fundo]}: ${r.toFixed(1).replace('.', ',')}:1 (mínimo ${String(min).replace('.', ',')}; ${onde})`;
    linhas.push(linha);
    if (!ok) problemas.push(linha.trim());
  }
  if (rgb(k.vermelho) && rgb(k.verde)) {
    for (const [nome, m] of Object.entries(MATRIZES)) {
      const d = deltaE(simular(k.vermelho, m), simular(k.verde, m));
      const ok = d >= DALTONISMO_MIN;
      const linha = `${ok ? '  ok' : '  ⚠'} vermelho × verde para quem tem ${nome}: ΔE ${d.toFixed(0)} (mínimo ${DALTONISMO_MIN}; abaixo disso as duas parecem a mesma cor)`;
      linhas.push(linha);
      if (!ok) problemas.push(linha.trim());
    }
  }
  return {linhas, problemas};
};

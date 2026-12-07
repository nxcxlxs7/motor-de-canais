// Todas as animações são funções puras do tempo (s): o mesmo quadro sempre gera a mesma imagem.

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Progresso 0→1 entre os instantes `a` e `b`. */
export const prog = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(b - a, 1e-6));

export const suave = (x: number) => {
  const k = clamp01(x);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};

export const saida = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

export const elastico = (x: number) => {
  const k = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};

/** 0 antes de `em`; cresce até 1 com um leve "overshoot" em `dur` segundos. */
export const pop = (t: number, em: number, dur = 0.35) => (t < em ? 0 : elastico((t - em) / dur));

/** Visível entre `de` e `ate`, com fade nas pontas. */
export const janela = (t: number, de: number, ate: number, fade = 0.2) =>
  Math.min(prog(t, de, de + fade), 1 - prog(t, ate - fade, ate));

/** Tremida amortecida (ex.: o miolo tentando girar e travando). */
export const tremida = (t: number, em: number, amp = 1, dur = 0.6, freq = 14) => {
  if (t < em || t > em + dur) return 0;
  return amp * Math.sin((t - em) * freq * 2 * Math.PI) * (1 - (t - em) / dur);
};

export const pulso = (t: number, freq = 2) => 0.5 + 0.5 * Math.sin(t * freq * 2 * Math.PI);

/** Gerador pseudoaleatório determinístico (mesma semente → mesma sequência). */
export const aleatorio = (semente: number) => {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

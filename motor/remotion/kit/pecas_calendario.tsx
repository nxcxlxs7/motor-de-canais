// Folha do mês (14/12/2026, de um vídeo de um canal em francês: a vida de um casal de aposentados contada pela folha do
// calendário de parede da cozinha). O mês em grade de 7 colunas, com o nome do mês e os dias da semana no idioma do tema
// (Intl), notas escritas à mão que aparecem letra a letra, risco de caneta, dia circulado, faixa de marca-texto sobre dias
// seguidos e um carimbo. Todo texto é propriedade; os tempos aninhados usam a chave "em" (o compilador resolve em qualquer
// nível). Os dias da faixa vão em "dias" [primeiro, último], porque "de" e "ate" são tempo para o compilador.
import {aleatorio, clamp01, janela, lerp, prog, saida, tremida} from './anim';
import {comAlfa, comFio, emCaixa, emCaixaAlta, letraSobre, legivel, tintas} from './edicao';
import {contraste, luminancia} from './estilos';
import {useFontes} from './fontes';
import {CONF, K} from './pecas';
import {F} from './tela';

type Nota = {dia: number; texto: string; cor?: string; em?: number; risca?: {em: number; cor?: string}; cheia?: boolean};
type Circulo = {dia: number; em?: number; cor?: string};
type Faixa = {dias: [number, number]; texto?: string; cor?: string; em?: number};
type CarimboMes = {texto: string; em?: number; cor?: string; dia?: number; rot?: number; tam?: number; dx?: number; dy?: number};

/* A folha é desenhada com 1200 px de largura e depois escalada (larg × escala). */
const LARG = 1200;
const CAB = 118; // faixa do mês
const SEM = 46; // linha dos dias da semana
const GRADE = 576; // as semanas (5 ou 6 linhas dividem a mesma altura)
const PAD = 24;
const ALT = CAB + SEM + GRADE + PAD;
const CW = (LARG - 2 * PAD) / 7;
const LH = 1.04; // altura da linha da letra à mão (× tamanho)
const CAIXA = 'rgba(12,20,34,0.9)';

const corDe = (c?: string) => (c && c in K ? K[c as keyof typeof K] : c);

const rgb = (cor: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(cor.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
/** `cor` misturada com preto (k de 0 a 1). */
const escura = (cor: string, k: number) => {
  const c = rgb(cor);
  return c ? `#${c.map((v) => Math.round(v * (1 - k)).toString(16).padStart(2, '0')).join('')}` : cor;
};
/** A cor como tinta no papel: escurecida até ter `min` de contraste com ele (a cor muda o mínimo). */
const naTinta = (cor: string, papel: string, min: number) => {
  const lp = luminancia(papel);
  for (let i = 0; i <= 9; i++) {
    const c = i ? escura(cor, i * 0.1) : cor;
    const lc = luminancia(c);
    if (lc === null || lp === null) return cor;
    if (contraste(lc, lp) >= min) return c;
  }
  return letraSobre(papel);
};

/** Largura aproximada de um texto na letra à mão, em "em" (para quebrar a nota e escolher o tamanho sem medir no navegador). */
const largEm = (s: string) =>
  Array.from(s).reduce((a, c) => a + (/\s/.test(c) ? 0.21 : /[.,:;'’!|ilj]/.test(c) ? 0.19 : /[ftr()\-]/.test(c) ? 0.28 : /[mwMW]/.test(c) ? 0.58 : /[A-ZÀ-Ý0-9]/.test(c) ? 0.46 : /[a-zà-ÿ]/.test(c) ? 0.39 : 0.8), 0) * 1.06;
/** Largura aproximada de um texto em caixa alta na fonte de título (o carimbo), em "em", com o espaço entre as letras. */
const largCarimbo = (s: string) => Array.from(s).length * 0.62;

/** Tamanho da letra para as linhas caberem em W × Hd. */
const tamPara = (ls: string[], W: number, Hd: number, max: number) => Math.min(max, Hd / (ls.length * LH), W / Math.max(0.5, ...ls.map(largEm)));

/** As linhas de uma nota: as quebras dadas ("\n") ou a quebra num espaço quando ela deixa a letra maior. */
const linhasDe = (texto: string, W: number, Hd: number, max: number): string[] => {
  const dadas = texto.split('\n').map((s) => s.trim()).filter(Boolean);
  if (dadas.length !== 1) return dadas.slice(0, 3);
  const s = dadas[0];
  let melhor = [s];
  for (const m of s.matchAll(/ /g)) {
    const dois = [s.slice(0, m.index), s.slice(m.index! + 1)];
    if (tamPara(dois, W, Hd, max) > tamPara(melhor, W, Hd, max) + 0.5) melhor = dois;
  }
  return melhor;
};

/** A volta de caneta em torno de um dia: um pouco mais de uma volta, torta, que não fecha no mesmo ponto. */
const volta = (cx: number, cy: number, rx: number, ry: number, semente: number) => {
  const r = aleatorio(semente);
  const fase = r() * 6.28;
  const a0 = -2.3 + r() * 0.5;
  const N = 70;
  const pts: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const a = a0 + f * 1.12 * 2 * Math.PI;
    const k = 0.97 + 0.03 * Math.sin(2 * a + fase) + 0.06 * f;
    pts.push([cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]);
  }
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return {d: `M ${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')}`, len};
};

const nomeDoMes = (local: string, ano: number, mes: number) => {
  try {
    return new Intl.DateTimeFormat(local, {month: 'long', timeZone: 'UTC'}).format(Date.UTC(ano, mes - 1, 1)).toLocaleUpperCase(local);
  } catch {
    return String(mes);
  }
};
/** Nome curto do dia da semana `d` (0 = domingo) no idioma do tema, sem o ponto da abreviação. */
const nomeDoDia = (local: string, d: number) => {
  try {
    return new Intl.DateTimeFormat(local, {weekday: 'short', timeZone: 'UTC'}).format(Date.UTC(2024, 0, 7 + d)).replace(/\.$/, '').toLocaleUpperCase(local);
  } catch {
    return ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][d];
  }
};

/**
 * Folha de calendário de parede: o mês (`ano`, `mes` de 1 a 12) em grade, com cabeçalho, dias da semana e os dias de
 * fora do mês apagados. `notas` aparecem escritas à mão (letra a letra) no seu `em`; sem `em`, já estão na folha quando
 * ela entra. `risca` passa uma linha de caneta na nota, `cheia` pinta a célula de leve. `circulos` circulam um dia,
 * `faixas` passam marca-texto sobre dias seguidos e o `carimbo` bate inclinado (sobre um `dia` ou no meio da grade).
 */
export const Mes: React.FC<{
  t: number; em: number; ate: number; ano: number; mes: number; titulo?: string; sub?: string; primeiroDia?: number; diasSemana?: string[];
  notas?: Nota[]; circulos?: Circulo[]; faixas?: Faixa[]; carimbo?: CarimboMes;
  x?: number; y?: number; escala?: number; rot?: number; larg?: number; papel?: string; cabecalho?: string; letra?: string; tamNota?: number;
  fora?: 'apagado' | 'vazio'; folga?: number[]; vermelhos?: number[]; rotulo?: {texto: string; sub?: string}; rotuloX?: number; rotuloY?: number;
}> = ({
  t, em, ate, ano = 2026, mes = 1, titulo, sub, primeiroDia = 1, diasSemana, notas = [], circulos = [], faixas = [], carimbo,
  x, y = 450, escala = 1, rot = -1.5, larg, papel: papelDado = '#FBF8F2', cabecalho, letra = 'Caveat', tamNota,
  fora = 'apagado', folga = [6, 0], vermelhos = [0], rotulo, rotuloX = 90, rotuloY = 80,
}) => {
  useFontes([letra || undefined]);
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const local = CONF.local;
  const a = janela(t, em, ate, 0.3);
  const cx = x ?? (rotulo ? 1170 : 960);
  const s = ((larg ?? (rotulo ? 1080 : 1200)) / LARG) * escala;

  // o mês
  const nDias = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const nAntes = new Date(Date.UTC(ano, mes - 1, 0)).getUTCDate();
  const p0 = ((primeiroDia % 7) + 7) % 7;
  const desloc = (new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay() - p0 + 7) % 7;
  const semanas = Math.ceil((desloc + nDias) / 7);
  const RH = GRADE / semanas;
  const pos = (dia: number) => {
    const p = desloc + dia - 1;
    return {lin: Math.floor(p / 7), col: p % 7};
  };
  const valido = (dia: number) => Number.isInteger(dia) && dia >= 1 && dia <= nDias;
  /** O primeiro e o último dia da faixa dentro do mês (vazia: o primeiro passa do último). */
  const diasDa = (f: Faixa): [number, number] => {
    const [a = 1, b = a] = Array.isArray(f.dias) ? f.dias : [];
    return [Math.max(1, Math.min(a, b)), Math.min(nDias, Math.max(a, b))];
  };
  const diaDaSemana = (col: number) => (p0 + col) % 7;

  // cores
  const papel = corDe(papelDado) ?? '#FBF8F2';
  const tinta = naTinta(K.base, papel, 7);
  const tintaFraca = naTinta('#6C6458', papel, 4.5);
  const vermelho = naTinta(K.vermelho, papel, 3.2);
  const corCab = corDe(cabecalho) ?? K.base;
  const fam = letra ? `"${letra}", ${F.texto}` : F.texto;
  const sombreado = escura(papel, 0.045);

  // entrada: a folha desce presa no prego e balança; o carimbo dá um tranco
  const dt = t - em;
  const desce = saida(prog(t, em, em + 0.55));
  const balanco = dt > 0 ? 2.4 * Math.sin(dt * 2 * Math.PI * 0.8) * Math.exp(-dt * 2.6) : 0;
  const tranco = carimbo ? tremida(t, (carimbo.em ?? em + 1) + 0.04, 0.45, 0.35, 11) : 0;

  // tamanho da letra das notas
  const nTam = Math.max(20, Math.min(30, RH * 0.22));
  const AX = 10;
  const W = CW - 20;
  const tamMax = tamNota ?? Math.min(58, RH * 0.6);
  const FX_TOP = RH * 0.64;
  const FX_ALT = RH * 0.32;
  const tamRotuloFaixa = (texto: string, celulas: number) => Math.min(FX_ALT * 1.0, (celulas * CW - 24) / Math.max(0.5, largEm(texto)));
  // as notas passam por cima do marca-texto; só as células sob o rótulo de uma faixa deixam a parte de baixo para ele
  const sobRotulo = new Set<number>();
  for (const f of faixas) {
    const [d0, d1] = diasDa(f);
    if (!f.texto || d0 > d1) continue;
    const {lin, col} = pos(d0);
    const fimLinha = Math.min(d1, d0 + 6 - col);
    const celulas = fimLinha - d0 + 1;
    const ocupa = Math.ceil((largEm(f.texto) * tamRotuloFaixa(f.texto, celulas) + 18) / CW);
    for (let d = d0; d < d0 + Math.min(ocupa, celulas); d++) if (pos(d).lin === lin) sobRotulo.add(d);
  }

  const porDia = new Map<number, Nota[]>();
  for (const n of notas) if (valido(n.dia) && n.texto) porDia.set(n.dia, [...(porDia.get(n.dia) ?? []), n]);

  const celulas = Array.from({length: semanas * 7}, (_, p) => {
    const lin = Math.floor(p / 7);
    const col = p % 7;
    const dia = p - desloc + 1;
    const dentro = dia >= 1 && dia <= nDias;
    const numero = dentro ? dia : dia < 1 ? nAntes + dia : dia - nDias;
    const dSem = diaDaSemana(col);
    const cor = !dentro ? '#C9BFAE' : vermelhos.includes(dSem) ? vermelho : tinta;
    return (
      <div key={p} style={{position: 'absolute', left: col * CW, top: lin * RH, width: CW, height: RH, backgroundColor: !dentro && fora === 'vazio' ? escura(papel, 0.08) : folga.includes(dSem) ? sombreado : undefined}}>
        {(dentro || fora === 'apagado') && <div style={{position: 'absolute', left: AX, top: 5, fontFamily: F.titulo, fontWeight: 700, fontSize: nTam, lineHeight: 1, color: cor}}>{numero}</div>}
      </div>
    );
  });

  // células pintadas (nota com "cheia")
  const cheias = notas.filter((n) => n.cheia && valido(n.dia)).map((n, i) => {
    const {lin, col} = pos(n.dia);
    const k = n.em === undefined ? 1 : prog(t, n.em, n.em + 0.4);
    return <div key={`c${i}`} style={{position: 'absolute', left: col * CW + 2, top: lin * RH + 2, width: CW - 4, height: RH - 4, backgroundColor: comAlfa(corDe(n.cor) ?? K.destaque, 0.22), opacity: k}} />;
  });

  // faixas de marca-texto: um trecho por semana, um depois do outro
  const marcas = faixas.flatMap((f, i) => {
    const [d0, d1] = diasDa(f);
    if (d0 > d1) return [];
    const trechos: {lin: number; c0: number; c1: number}[] = [];
    for (let d = d0; d <= d1; d++) {
      const {lin, col} = pos(d);
      const ult = trechos.at(-1);
      if (ult && ult.lin === lin) ult.c1 = col;
      else trechos.push({lin, c0: col, c1: col});
    }
    const cor = corDe(f.cor) ?? '#FFE14A';
    const r = aleatorio(31 + i * 7);
    const el = trechos.map((tr, j) => {
      const e = f.em === undefined ? -Infinity : f.em + j * 0.45;
      const k = f.em === undefined ? 1 : saida(prog(t, e, e + 0.5));
      if (k <= 0) return null;
      const larg = ((tr.c1 - tr.c0 + 1) * CW - 10) * k;
      return (
        <div key={`f${i}-${j}`} style={{position: 'absolute', left: tr.c0 * CW + 5, top: tr.lin * RH + FX_TOP + (r() - 0.5) * 4, width: larg, height: FX_ALT, backgroundColor: comAlfa(cor, 0.78), mixBlendMode: 'multiply', borderRadius: `${FX_ALT * 0.18}px ${FX_ALT * 0.35}px ${FX_ALT * 0.2}px ${FX_ALT * 0.3}px`, transform: `rotate(${((r() - 0.5) * 0.6).toFixed(2)}deg) skewX(-6deg)`, transformOrigin: '0 50%'}} />
      );
    });
    if (f.texto && trechos.length) {
      const tr = trechos[0];
      const tamF = tamRotuloFaixa(f.texto, tr.c1 - tr.c0 + 1);
      el.push(
        <div key={`ft${i}`} style={{position: 'absolute', left: tr.c0 * CW + 14, top: tr.lin * RH + FX_TOP + (FX_ALT - tamF * LH) / 2, fontFamily: fam, fontWeight: 700, fontSize: tamF, lineHeight: LH, color: tinta, whiteSpace: 'nowrap'}}>
          <Escrita texto={f.texto} t={t} em={f.em === undefined ? undefined : f.em + 0.3} />
        </div>,
      );
    }
    return el;
  });

  // notas escritas à mão
  const escritas = [...porDia.entries()].flatMap(([dia, lista]) => {
    const {lin, col} = pos(dia);
    const topo = 5 + nTam + 4;
    const fundo = sobRotulo.has(dia) ? FX_TOP - 2 : RH - 5;
    const Hd = Math.max(10, fundo - topo);
    const quebradas = lista.map((n) => linhasDe(n.texto, W, Hd / lista.length, tamMax));
    const todas = quebradas.flat();
    const tam = tamPara(todas, W, Hd, tamMax);
    let y0 = lin * RH + topo + (Hd - todas.length * tam * LH) / 2;
    return lista.flatMap((n, ni) => {
      const cor = naTinta(corDe(n.cor) ?? K.base, papel, 4.5);
      const corRisca = naTinta(corDe(n.risca?.cor) ?? cor, papel, 3);
      const total = quebradas[ni].reduce((s2, l) => s2 + Array.from(l).length, 0);
      let antes = 0;
      return quebradas[ni].map((l, li) => {
        const top = y0;
        y0 += tam * LH;
        const ini = antes;
        antes += Array.from(l).length;
        const kr = n.risca ? saida(prog(t, n.risca.em + li * 0.22, n.risca.em + li * 0.22 + 0.3)) : 0;
        return (
          <div key={`n${dia}-${ni}-${li}`} style={{position: 'absolute', left: col * CW + AX, top, fontFamily: fam, fontWeight: 700, fontSize: tam, lineHeight: LH, color: cor, whiteSpace: 'nowrap'}}>
            <span style={{position: 'relative', display: 'inline-block'}}>
              <Escrita texto={l} t={t} em={n.em} de={ini} total={total} />
              {kr > 0 && <span style={{position: 'absolute', left: -6, top: '54%', height: Math.max(3, tam * 0.1), width: `calc(${kr * 100}% + ${12 * kr}px)`, backgroundColor: corRisca, borderRadius: 3, transform: 'rotate(-3deg)', transformOrigin: '0 50%'}} />}
            </span>
          </div>
        );
      });
    });
  });

  // dias circulados
  const voltas = circulos.filter((c) => valido(c.dia)).map((c, i) => {
    const {lin, col} = pos(c.dia);
    const v = volta(col * CW + CW / 2, lin * RH + RH / 2, CW * 0.46, RH * 0.44, 53 + c.dia * 3 + i);
    const k = c.em === undefined ? 1 : saida(prog(t, c.em, c.em + 0.6));
    if (k <= 0) return null;
    return <path key={`v${i}`} d={v.d} fill="none" stroke={naTinta(corDe(c.cor) ?? K.vermelho, papel, 3)} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={v.len} strokeDashoffset={v.len * (1 - k)} opacity={0.92} />;
  });

  // carimbo
  let marcaCarimbo: React.ReactNode = null;
  if (carimbo?.texto) {
    const ce = carimbo.em ?? em + 1;
    const kc = clamp01((t - ce) / 0.22);
    if (kc > 0) {
      const noDia = carimbo.dia !== undefined && valido(carimbo.dia);
      const p = noDia ? pos(carimbo.dia!) : null;
      const tam = carimbo.tam ?? (noDia ? 40 : 92);
      const cor = naTinta(corDe(carimbo.cor) ?? K.vermelho, papel, 3);
      // no dia da borda, o carimbo entra para dentro da folha (a folha corta o que passa dela)
      const meia = (largCarimbo(carimbo.texto) * tam + tam * 0.6 + 2 * Math.max(3, tam * 0.09)) / 2 + 8;
      const gx = LARG - 2 * PAD;
      const ccx = (p ? Math.min(gx - meia, Math.max(meia, p.col * CW + CW / 2)) : gx / 2) + (carimbo.dx ?? 0);
      const ccy = (p ? p.lin * RH + RH / 2 : GRADE / 2) + (carimbo.dy ?? 0);
      // a tinta cobre de leve o que está embaixo (a nota riscada continua aparecendo, o carimbo se lê)
      marcaCarimbo = (
        <div style={{position: 'absolute', left: ccx, top: ccy, transform: `translate(-50%, -50%) rotate(${carimbo.rot ?? -12}deg) scale(${lerp(1.8, 1, saida(kc))})`, opacity: Math.min(1, kc * 1.6)}}>
          <div style={{border: `${Math.max(3, tam * 0.09)}px solid ${cor}`, borderRadius: tam * 0.14, padding: `${tam * 0.06}px ${tam * 0.3}px`, fontFamily: F.titulo, fontWeight: 700, fontSize: tam, lineHeight: 1.1, color: cor, letterSpacing: tam * 0.08, whiteSpace: 'nowrap', backgroundColor: comAlfa(papel, 0.62), opacity: 0.94}}>{carimbo.texto}</div>
        </div>
      );
    }
  }

  const nomes = Array.from({length: 7}, (_, c) => diasSemana?.[c] ?? nomeDoDia(local, diaDaSemana(c)));
  const L = tintas('titulo');
  const kr = saida(prog(t, em + 0.3, em + 0.75));
  return (
    <>
      <div style={{position: 'absolute', left: cx - LARG / 2, top: y - ALT / 2, width: LARG, height: ALT, opacity: a, transformOrigin: '50% 0', transform: `translateY(${((1 - s) * ALT) / 2 + (desce - 1) * 80}px) scale(${s}) rotate(${rot + balanco + tranco}deg)`}}>
        {/* as folhas de baixo (os outros meses) */}
        <div style={{position: 'absolute', inset: 0, backgroundColor: escura(papel, 0.12), transform: 'translate(-5px, 12px) rotate(-0.7deg)', boxShadow: '0 30px 70px rgba(0,0,0,0.55)'}} />
        <div style={{position: 'absolute', inset: 0, backgroundColor: escura(papel, 0.07), transform: 'translate(6px, 7px) rotate(0.6deg)'}} />
        {/* a folha do mês */}
        <div style={{position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${papel} 0%, ${escura(papel, 0.035)} 100%)`, boxShadow: '0 6px 16px rgba(0,0,0,0.25)', overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: LARG, height: CAB, backgroundColor: corCab, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `14px ${PAD + 14}px 0`, boxSizing: 'border-box'}}>
            <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 78, lineHeight: 1, color: letraSobre(corCab), letterSpacing: 4, whiteSpace: 'nowrap'}}>{titulo ?? nomeDoMes(local, ano, mes)}</div>
            {(sub ?? String(ano)) && <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 56, lineHeight: 1, color: legivel(K.destaque, corCab), letterSpacing: 2, whiteSpace: 'nowrap'}}>{sub ?? String(ano)}</div>}
          </div>
          {nomes.map((n, c) => (
            <div key={`s${c}`} style={{position: 'absolute', left: PAD + c * CW, top: CAB, width: CW, height: SEM, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.texto, fontWeight: 800, fontSize: 22, letterSpacing: 2, color: vermelhos.includes(diaDaSemana(c)) ? vermelho : tintaFraca}}>
              {n}
            </div>
          ))}
          <div style={{position: 'absolute', left: PAD, top: CAB + SEM, width: LARG - 2 * PAD, height: GRADE}}>
            {celulas}
            {cheias}
            {/* a grade */}
            {Array.from({length: 8}, (_, c) => <div key={`gv${c}`} style={{position: 'absolute', left: c * CW - 1, top: 0, width: 2, height: GRADE, backgroundColor: '#D6CAB5'}} />)}
            {Array.from({length: semanas + 1}, (_, l) => <div key={`gh${l}`} style={{position: 'absolute', left: 0, top: l * RH - 1, width: LARG - 2 * PAD, height: 2, backgroundColor: '#D6CAB5'}} />)}
            {marcas}
            {escritas}
            <svg width={LARG - 2 * PAD} height={GRADE} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
              {voltas}
            </svg>
            {marcaCarimbo}
          </div>
        </div>
        {/* o arame da folha e o prego */}
        {Array.from({length: 30}, (_, i) => 52 + i * 38).filter((rx) => Math.abs(rx - LARG / 2) > 60).map((rx) => (
          <div key={`a${rx}`}>
            <div style={{position: 'absolute', left: rx - 5, top: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.45)'}} />
            <div style={{position: 'absolute', left: rx - 4, top: -16, width: 8, height: 30, borderRadius: 4, border: '3px solid #5A5A5A', borderBottomColor: '#8A8A8A', boxSizing: 'border-box'}} />
          </div>
        ))}
        <svg width={120} height={60} style={{position: 'absolute', left: LARG / 2 - 60, top: -46, overflow: 'visible'}}>
          <path d="M 18 58 L 60 12 L 102 58" fill="none" stroke="#5A5A5A" strokeWidth={3.5} strokeLinejoin="round" />
          <circle cx={60} cy={10} r={8} fill="#7A7A7A" stroke="#3A3A3A" strokeWidth={2} />
        </svg>
      </div>
      {rotulo?.texto && (
        <div style={{position: 'absolute', left: rotuloX, top: rotuloY, maxWidth: 500, opacity: a * kr, transform: `translateX(${(1 - kr) * -40}px)`, display: 'flex'}}>
          {comFio() && <div style={{width: 10, flexShrink: 0, backgroundColor: K.destaque}} />}
          <div style={emCaixa('titulo', {backgroundColor: CAIXA, padding: '14px 26px 14px 22px'})}>
            <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 42, color: L.forte, letterSpacing: 1.5, textTransform: emCaixaAlta(), lineHeight: 1.15}}>{rotulo.texto}</div>
            {rotulo.sub && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 26, color: L.fraca, marginTop: 4}}>{rotulo.sub}</div>}
          </div>
        </div>
      )}
    </>
  );
};

/**
 * Texto que se escreve letra a letra a partir de `em` (sem `em`, já escrito). `de` e `total`: a posição desta linha nas
 * letras da nota inteira (a 2ª linha começa quando a 1ª acaba). As letras que faltam ocupam o lugar, sem mexer no resto.
 */
const Escrita: React.FC<{texto: string; t: number; em?: number; de?: number; total?: number}> = ({texto, t, em, de = 0, total}) => {
  const letras = Array.from(texto);
  if (em === undefined) return <>{texto}</>;
  const n = total ?? letras.length;
  const dur = Math.min(1.1, Math.max(0.35, n * 0.06));
  return (
    <>
      {letras.map((c, i) => (
        <span key={i} style={{opacity: prog(t, em + (dur * (de + i)) / n, em + (dur * (de + i)) / n + 0.08)}}>
          {c}
        </span>
      ))}
    </>
  );
};

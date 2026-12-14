// Cena 2D animada (10/12/2026). Pedido do dono, depois de um vídeo sobre tubarões com mar e costa genéricos onde
// faltou imagem: "quando estiver escasso de imagens/vídeo, substitui pelas suas animações". Serve a qualquer canal:
// o ambiente (mar, abismo, céu ou liso) é desenhado aqui, os bichos e as coisas vêm de midia/ (desenhos do canal,
// crédito "própria") e andam por caminhos, com a cauda que ondula, o corpo que flutua e a câmera que acompanha.
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {aleatorio, janela, lerp, prog, saida, suave} from './anim';
import {F} from './tela';
import {K} from './pecas';
import {comFio, emCaixa, emCaixaAlta, tintas} from './edicao';

const CAIXA = 'rgba(6,16,28,0.88)';
type P = [number, number];

/** Um desenho de midia/ (virado para a direita) que entra, anda pelo caminho e sai. */
export type AtorCena = {
  src: string;
  larg: number;
  em?: number;
  ate?: number;
  /** pontos do caminho, em px do palco de 1920×1080 (podem passar da tela, se a câmera acompanha) */
  caminho?: P[];
  /** parado em x, y quando não há caminho */
  x?: number;
  y?: number;
  /** segundos para ir do primeiro ao último ponto (padrão: o tempo todo na tela) */
  dur?: number;
  /** espelha quando anda para a esquerda (padrão: sim) */
  vira?: boolean;
  /** inclina na direção do caminho, até 30° (padrão: sim) */
  inclina?: boolean;
  /** a parte de trás do desenho balança em volta de um corte (fração da largura); false desliga */
  cauda?: false | {corte?: number; amp?: number; freq?: number};
  /** balanço vertical em px (padrão 8) */
  flutua?: number;
  /** desenha o caminho já percorrido, tracejado (true ou a cor) */
  rastro?: boolean | string;
  escala?: number;
  opac?: number;
  brilho?: string;
  /** rótulo que acompanha o desenho */
  rotulo?: string;
  sub?: string;
  cor?: string;
};

/** Enquadramento da câmera a partir de `em`: centro (x, y) e escala, ou `segue` (o índice de um ator). */
export type CameraCena = {em: number; x?: number; y?: number; escala?: number; segue?: number};

type Ambiente = 'mar' | 'abismo' | 'ceu' | 'liso';

const PALETAS: Record<Ambiente, {topo: string; baixo: string; chao: string; chao2: string}> = {
  mar: {topo: '#1C86B0', baixo: '#062A45', chao: '#2F5E5C', chao2: '#244A4C'},
  abismo: {topo: '#0A2236', baixo: '#010509', chao: '#0E1A22', chao2: '#09121A'},
  ceu: {topo: '#4FA8E0', baixo: '#D4EEF8', chao: '#6E9A5E', chao2: '#577F4A'},
  liso: {topo: '#1A2940', baixo: '#0F1B2D', chao: '#22344F', chao2: '#1A2940'},
};

/* ------------------------------------------------------------------ caminho */

const catmull = (a: number, b: number, c: number, d: number, u: number) =>
  0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);

/** O caminho em curva suave (Catmull-Rom pelos pontos) e o comprimento acumulado de cada pedaço. */
const amostrar = (pts: P[]) => {
  if (pts.length < 2) return {pts, acc: [0]};
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < 40; j++) {
      const u = j / 40;
      out.push([catmull(p0[0], p1[0], p2[0], p3[0], u), catmull(p0[1], p1[1], p2[1], p3[1], u)]);
    }
  }
  out.push(pts[pts.length - 1]);
  const acc = [0];
  for (let i = 1; i < out.length; i++) acc.push(acc[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return {pts: out, acc};
};

/** Posição e direção na fração k (0 a 1) do comprimento do caminho. */
const noCaminho = (c: {pts: P[]; acc: number[]}, k: number) => {
  const total = c.acc[c.acc.length - 1];
  if (!total) return {x: c.pts[0]?.[0] ?? 960, y: c.pts[0]?.[1] ?? 540, dx: 0, dy: 0, i: 0};
  const alvo = Math.min(Math.max(k, 0), 1) * total;
  let i = 0;
  while (i < c.acc.length - 2 && c.acc[i + 1] < alvo) i++;
  const f = (alvo - c.acc[i]) / Math.max(c.acc[i + 1] - c.acc[i], 1e-6);
  const [a, b] = [c.pts[i], c.pts[i + 1]];
  return {x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), dx: b[0] - a[0], dy: b[1] - a[1], i};
};

/** Onde o ator está no instante t (sem o balanço): posição, direção e o pedaço do caminho já percorrido. */
const posAtor = (a: AtorCena, t: number, em: number, ate: number) => {
  const e0 = a.em ?? em;
  const e1 = a.ate ?? ate;
  if (!a.caminho || a.caminho.length < 2) return {x: a.x ?? a.caminho?.[0]?.[0] ?? 960, y: a.y ?? a.caminho?.[0]?.[1] ?? 540, dx: 0, dy: 0, feito: [] as P[]};
  const c = amostrar(a.caminho);
  const k = prog(t, e0, e0 + (a.dur ?? Math.max(e1 - e0, 0.1)));
  const p = noCaminho(c, k);
  return {...p, feito: [...c.pts.slice(0, p.i + 1), [p.x, p.y] as P]};
};

/* ------------------------------------------------------------------ ambiente */

const Palco: React.FC<{t: number; tipo: Ambiente; cx: number; cy: number; topo: string; baixo: string; chao: boolean; semente: number; pal: (typeof PALETAS)['mar']}> = ({
  t, tipo, cx, cy, topo, baixo, chao, semente, pal,
}) => {
  const ox = 960 - cx; // quanto a câmera andou: as camadas de longe andam menos (paralaxe)
  const oy = 540 - cy;
  const rnd = aleatorio(semente);
  const mod = (v: number, m: number) => ((v % m) + m) % m;
  const fundo = tipo === 'liso' ? `radial-gradient(ellipse at 50% 45%, ${topo} 0%, ${baixo} 75%)` : `linear-gradient(180deg, ${topo} 0%, ${baixo} 100%)`;
  const raios = tipo === 'mar' ? Array.from({length: 6}, (_, i) => ({x: 120 + i * 330 + rnd() * 120, w: 70 + rnd() * 110, f: rnd() * 6, o: 0.05 + rnd() * 0.07})) : [];
  const bolhas = tipo === 'mar' ? Array.from({length: 16}, () => ({x: rnd() * 2200 - 140, v: 50 + rnd() * 70, r: 3 + rnd() * 9, f: rnd() * 6, s: rnd() * 1300})) : [];
  const graos = tipo === 'mar' || tipo === 'abismo'
    ? Array.from({length: tipo === 'abismo' ? 80 : 45}, () => ({x: rnd() * 2400, y: rnd() * 1300, r: 0.8 + rnd() * 2.2, v: tipo === 'abismo' ? 6 + rnd() * 14 : -3 + rnd() * 6, o: 0.25 + rnd() * 0.45, f: rnd() * 6}))
    : [];
  const nuvens = tipo === 'ceu' ? Array.from({length: 7}, () => ({x: rnd() * 2600, y: 60 + rnd() * 420, e: 0.6 + rnd() * 0.9, v: 6 + rnd() * 10})) : [];
  return (
    <AbsoluteFill style={{background: fundo, overflow: 'hidden'}}>
      <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
        <defs>
          <linearGradient id="cena-raio" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="cena-vinheta" cx="50%" cy="50%" r="75%">
            <stop offset="0.55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity={tipo === 'ceu' ? 0.12 : 0.45} />
          </radialGradient>
        </defs>
        {raios.map((r, i) => {
          const x = mod(r.x + ox * 0.15 + Math.sin(t * 0.25 + r.f) * 40, 2200) - 140;
          const o = r.o * (0.75 + 0.25 * Math.sin(t * 0.6 + r.f));
          return <polygon key={`r${i}`} points={`${x},-10 ${x + r.w},-10 ${x + r.w * 2.4 + 160},${980} ${x + 160},${980}`} fill="url(#cena-raio)" opacity={o} />;
        })}
        {graos.map((g, i) => {
          const x = mod(g.x + ox * 0.35 + Math.sin(t * 0.3 + g.f) * 14, 2400) - 240;
          const y = mod(g.y + oy * 0.35 + t * g.v, 1300) - 110;
          return <circle key={`g${i}`} cx={x} cy={y} r={g.r} fill="#E8F4FF" opacity={g.o} />;
        })}
        {nuvens.map((n, i) => {
          const x = mod(n.x + ox * 0.25 - t * n.v, 2800) - 440;
          return (
            <g key={`n${i}`} transform={`translate(${x},${n.y + oy * 0.25}) scale(${n.e})`} opacity={0.9}>
              <ellipse cx={0} cy={0} rx={150} ry={46} fill="#FFFFFF" />
              <ellipse cx={-70} cy={-22} rx={80} ry={50} fill="#FFFFFF" />
              <ellipse cx={55} cy={-34} rx={95} ry={62} fill="#FFFFFF" />
            </g>
          );
        })}
        {bolhas.map((b, i) => {
          const y = 1120 - mod(b.s + t * b.v, 1300);
          const x = mod(b.x + ox * 0.6 + Math.sin(t * 1.6 + b.f) * 10, 2200) - 140;
          return <circle key={`b${i}`} cx={x} cy={y + oy * 0.6} r={b.r} fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.55)" strokeWidth={1.6} />;
        })}
        {chao && (
          <g transform={`translate(0,${oy * 0.8})`}>
            <path d={ondas(mod(ox * 0.5, 600), 930, 26, 600, 1)} fill={pal.chao2} />
            <path d={ondas(mod(ox * 0.8, 480), 975, 18, 480, 2)} fill={pal.chao} />
          </g>
        )}
        <rect x={0} y={0} width={1920} height={1080} fill="url(#cena-vinheta)" />
      </svg>
    </AbsoluteFill>
  );
};

/** Faixa de chão ondulada, de y para baixo, deslocada em dx (repete a cada `per` px). */
const ondas = (dx: number, y: number, amp: number, per: number, fase: number) => {
  const pts: string[] = [];
  for (let x = -per; x <= 1920 + per; x += 40) pts.push(`${(x + dx).toFixed(1)},${(y + amp * Math.sin(((x / per) * 2 + fase) * Math.PI)).toFixed(1)}`);
  return `M${-per + dx},1200 L${pts.join(' L')} L${1920 + per + dx},1200 Z`;
};

/* ------------------------------------------------------------------ a peça */

/**
 * Cena: o ambiente desenhado (mar com raios de luz e bolhas, abismo com neve marinha, céu com nuvens ou fundo liso,
 * com chão opcional) e os atores (desenhos de midia/) andando por caminhos, com a cauda que ondula, o corpo que
 * flutua, o rastro do caminho e um rótulo que acompanha. A câmera vai de um enquadramento ao outro ou segue um ator.
 */
export const Cena: React.FC<{
  t: number; em: number; ate: number; atores?: AtorCena[]; ambiente?: Ambiente; chao?: boolean; cores?: {topo?: string; baixo?: string};
  camera?: CameraCena[]; titulo?: string; sub?: string; semente?: number;
}> = ({t, em, ate, atores = [], ambiente = 'mar', chao = false, cores = {}, camera = [], titulo, sub, semente = 7}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.4);
  const pal = PALETAS[ambiente] ?? PALETAS.mar;

  // câmera: o enquadramento i vale de cams[i].em em diante; chega nele em 1,8 s, saindo do anterior
  const cams = camera.length ? camera : [{em, x: 960, y: 540, escala: 1}];
  const alvo = (c: CameraCena) => {
    if (c.segue !== undefined && atores[c.segue]) {
      const p = posAtor(atores[c.segue], t, em, ate);
      return {x: p.x, y: p.y, s: c.escala ?? 1.25};
    }
    return {x: c.x ?? 960, y: c.y ?? 540, s: c.escala ?? 1};
  };
  let i = 0;
  while (i + 1 < cams.length && cams[i + 1].em <= t) i++;
  const atual = alvo(cams[i]);
  const ant = i > 0 ? alvo(cams[i - 1]) : atual;
  const kk = i > 0 ? suave(prog(t, cams[i].em, cams[i].em + 1.8)) : 1;
  const cx = lerp(ant.x, atual.x, kk);
  const cy = lerp(ant.y, atual.y, kk);
  const s = lerp(ant.s, atual.s, kk);
  const inv = 1 / s;

  return (
    <AbsoluteFill style={{opacity: a, overflow: 'hidden', backgroundColor: pal.baixo}}>
      <Palco t={t} tipo={ambiente} cx={cx} cy={cy} topo={cores.topo ?? pal.topo} baixo={cores.baixo ?? pal.baixo} chao={chao} semente={semente} pal={pal} />
      <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transformOrigin: '0 0', transform: `translate(${960 - cx * s}px, ${540 - cy * s}px) scale(${s})`}}>
        <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          {atores.map((at, j) => {
            if (!at.rastro || !at.caminho || t < (at.em ?? em)) return null;
            const p = posAtor(at, t, em, ate);
            const d = p.feito.map((q, n) => `${n ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('');
            const ap = janela(t, at.em ?? em, at.ate ?? ate, 0.35);
            return (
              <g key={j} opacity={ap}>
                <path d={d} stroke="rgba(0,0,0,0.35)" strokeWidth={8 * inv} fill="none" strokeLinecap="round" />
                <path d={d} stroke={typeof at.rastro === 'string' ? at.rastro : at.cor ?? K.destaque} strokeWidth={4.5 * inv} fill="none" strokeLinecap="round" strokeDasharray={`${14 * inv} ${12 * inv}`} />
              </g>
            );
          })}
        </svg>
        {atores.map((at, j) => {
          const e0 = at.em ?? em;
          const e1 = at.ate ?? ate;
          if (t < e0 - 0.05 || t > e1 + 0.35) return null;
          const ap = janela(t, e0, e1, 0.35) * (at.opac ?? 1);
          const p = posAtor(at, t, em, ate);
          const esq = (at.vira ?? true) && p.dx < -0.01;
          const esp = esq ? -1 : 1;
          const incl = at.inclina === false || (!p.dx && !p.dy) ? 0 : esp * Math.max(-30, Math.min(30, (Math.atan2(p.dy, Math.abs(p.dx)) * 180) / Math.PI));
          const bal = (at.flutua ?? 8) * Math.sin(t * 2 * Math.PI * 0.35 + j * 1.7);
          const cauda = at.cauda === false ? null : {corte: 0.4, amp: 9, freq: 1.2, ...(at.cauda ?? {})};
          const giro = cauda ? cauda.amp * Math.sin(t * 2 * Math.PI * cauda.freq + j) : 0;
          const img = (estilo: React.CSSProperties) => <Img src={staticFile(at.src)} style={{width: at.larg, display: 'block', ...estilo}} />;
          return (
            <div key={j} style={{position: 'absolute', left: p.x - at.larg / 2, top: p.y + bal, opacity: ap, transform: `translateY(-50%) rotate(${incl}deg) scale(${(at.escala ?? 1) * esp}, ${at.escala ?? 1})`, transformOrigin: 'center center', filter: at.brilho ? `drop-shadow(0 0 18px ${at.brilho})` : 'drop-shadow(0 10px 18px rgba(0,0,0,0.35))'}}>
              {cauda ? (
                <>
                  {img({position: 'absolute', left: 0, top: 0, zIndex: 1, clipPath: `inset(0 ${(100 - cauda.corte * 100 - 3).toFixed(1)}% 0 0)`, transformOrigin: `${cauda.corte * 100}% 50%`, transform: `rotate(${giro}deg)`})}
                  {img({position: 'relative', zIndex: 2, clipPath: `inset(0 0 0 ${(cauda.corte * 100).toFixed(1)}%)`, transformOrigin: '60% 50%', transform: `rotate(${-giro * 0.18}deg)`})}
                </>
              ) : (
                img({position: 'relative'})
              )}
            </div>
          );
        })}
        {atores.map((at, j) => {
          const e0 = at.em ?? em;
          const e1 = at.ate ?? ate;
          if (!at.rotulo || t < e0 + 0.2 || t > e1 + 0.3) return null;
          const ap = Math.min(saida(prog(t, e0 + 0.2, e0 + 0.7)), 1 - prog(t, e1 - 0.3, e1));
          const p = posAtor(at, t, em, ate);
          return (
            <div key={`r${j}`} style={{position: 'absolute', left: p.x, top: p.y - (at.larg * 0.22 + 28) * (at.escala ?? 1), opacity: ap, transform: `translate(-50%, -100%) scale(${inv})`, transformOrigin: 'center bottom', whiteSpace: 'nowrap', textAlign: 'center', ...emCaixa('rotulo', {backgroundColor: CAIXA, padding: '8px 18px', borderRadius: 4, borderBottom: `5px solid ${at.cor ?? K.destaque}`}, at.cor ?? K.destaque)}}>
              <div style={{fontFamily: F.titulo, fontSize: 38, color: tintas('rotulo', at.cor ?? K.destaque).forte, letterSpacing: 1, textTransform: emCaixaAlta()}}>{at.rotulo}</div>
              {at.sub && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 24, color: tintas('rotulo', at.cor ?? K.destaque).fraca}}>{at.sub}</div>}
            </div>
          );
        })}
      </div>
      {titulo && (
        <div style={{position: 'absolute', left: 80, top: 70, display: 'flex', opacity: saida(prog(t, em + 0.2, em + 0.7))}}>
          {comFio() && <div style={{width: 10, backgroundColor: K.destaque}} />}
          <div style={emCaixa('titulo', {backgroundColor: CAIXA, padding: '12px 24px 12px 20px'})}>
            <div style={{fontFamily: F.titulo, fontSize: 44, color: tintas('titulo').forte, letterSpacing: 1.5, textTransform: emCaixaAlta()}}>{titulo}</div>
            {sub && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 24, color: tintas('titulo').fraca, marginTop: 2}}>{sub}</div>}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

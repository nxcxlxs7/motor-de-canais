import {loadFont as carregarMontserrat} from '@remotion/google-fonts/Montserrat';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {clamp01, elastico, lerp, prog, saida} from '../kit/anim';
import {H, W, type Camera} from './camera';

export {H, W, camEm, camSat, distKm, lonlat, merc, projetor, pxPorKm} from './camera';
export type {Camera, ChaveSat, Facilidade, Proj} from './camera';

// Kit "mapa de satélite" (estilo canal de geografia): imagem de satélite com câmera
// passeando, etiquetas amarelas, frases-resumo embaixo, linhas e realces por cima.
// Tudo que vai por cima do mapa é desenhado em coordenadas de TELA (o tamanho não muda com o zoom).

const montserrat = carregarMontserrat('normal', {weights: ['700', '800', '900'], subsets: ['latin', 'latin-ext']});
export const SAT_FONTE = montserrat.fontFamily;

export const S = {
  amarelo: '#FFC62E',
  amareloEsc: '#E5A800',
  tinta: '#16191D',
  branco: '#FFFFFF',
  vermelho: '#E5372B',
  vermelhoEsc: '#A8231B',
  azulRealce: '#5EC8F2',
  azulRealceEsc: '#2E9BD1',
  verde: '#5FD068',
  laranja: '#FF8A2A',
  navy: '#0D1B2E',
  navy2: '#13263F',
  mar: '#0A2340',
};

// ---------------------------------------------------------------- camadas de imagem

export type Limites = {x0: number; y0: number; x1: number; y1: number};
export type Camada = Limites & {arq: string; w: number; h: number};
export type CamadaZ = Camada & {z: number; id: string};
export type Mapas = Record<string, Record<string, Camada>>;

export const camadasDe = (mapas: Mapas, so?: string[]): CamadaZ[] =>
  Object.entries(mapas)
    .filter(([id]) => !so || so.includes(id))
    .flatMap(([id, niveis]) => Object.entries(niveis).map(([z, c]) => ({...c, z: Number(z), id})))
    .sort((a, b) => a.z - b.z);

export const caixaTela = (cam: Camera, l: Limites) => {
  const s = 256 * Math.pow(2, cam.z);
  const left = (l.x0 - cam.cx) * s + W / 2;
  const top = (l.y0 - cam.cy) * s + H / 2;
  return {left, top, width: (l.x1 - l.x0) * s, height: (l.y1 - l.y0) * s};
};

/**
 * Imagem presa ao mapa com posição e escala exatas (subpixel). Com left/top/width/height o Chrome
 * arredonda a caixa da imagem para o pixel inteiro: na deriva lenta da câmera o mapa andava aos
 * pulinhos (até 0,6 px de um quadro para o outro) e os pontos e linhas (SVG, que não arredondam)
 * tremiam em cima dele. Aqui a caixa local tem tamanho inteiro fixo e só o transform muda.
 */
export const naCaixaGeo = (b: ReturnType<typeof caixaTela>, w: number, h: number): React.CSSProperties => {
  return {
    position: 'absolute',
    left: 0,
    top: 0,
    width: w,
    height: h,
    maxWidth: 'none',
    transformOrigin: '0 0',
    transform: `translate(${b.left}px, ${b.top}px) scale(${b.width / w}, ${b.height / h})`,
  };
};

/** Borda esfumada (as camadas de detalhe se misturam com a de baixo, sem emenda reta). */
const BORDA_SUAVE: React.CSSProperties = {
  WebkitMaskImage:
    'linear-gradient(to right, transparent 0%, #000 4%, #000 96%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 4%, #000 96%, transparent 100%)',
  WebkitMaskComposite: 'source-in',
  maskComposite: 'intersect',
};

/**
 * Desenha a pirâmide de imagens: cada camada entra quando a câmera chega perto do zoom dela
 * (nunca reduzida a menos de ~70%) e as camadas grossas escondidas por uma fina são puladas.
 */
/**
 * `entra`/`rampa`: a camada de zoom zl começa a aparecer em z = zl - entra e fica opaca `rampa` depois.
 * O motor usa entra 0.5 e rampa 0.25, que batem com as caixas que o motor_mapas.py garante cobrir.
 */
export const MapaSat: React.FC<{cam: Camera; camadas: CamadaZ[]; fundo?: string; filtro?: string; suaveDesde?: number; entra?: number; rampa?: number}> = ({
  cam,
  camadas,
  fundo = S.mar,
  filtro,
  suaveDesde = 11,
  entra = 1,
  rampa = 0.5,
}) => {
  const vis = camadas
    .map((c) => {
      const b = caixaTela(cam, c);
      const dentro = b.left < W && b.top < H && b.left + b.width > 0 && b.top + b.height > 0;
      // a borda esfumada (BORDA_SUAVE) apaga 4% de cada lado: só conta como "cobre" se a parte opaca cobrir a tela,
      // senão a borda deixava ver o fundo azul (faixa escura no pé da tela, vista no ep. do Paraguai em 06/11/2026)
      const m = c.z >= suaveDesde ? 0.04 : 0;
      const cobre = b.left + b.width * m <= 0 && b.top + b.height * m <= 0 && b.left + b.width * (1 - m) >= W && b.top + b.height * (1 - m) >= H;
      const alpha = clamp01((cam.z - (c.z - entra)) / rampa);
      return {c, b, dentro, cobre, alpha};
    })
    .filter((v) => v.dentro && v.alpha > 0)
    .sort((a, b) => b.c.z - a.c.z);
  const usar: typeof vis = [];
  for (const v of vis) {
    usar.push(v);
    if (v.cobre && v.alpha >= 1) break;
  }
  usar.reverse();
  return (
    <AbsoluteFill style={{backgroundColor: fundo, overflow: 'hidden', filter: filtro}}>
      {usar.map(({c, b, alpha}) => (
        <Img key={c.arq} src={staticFile(c.arq)} style={{...naCaixaGeo(b, c.w, c.h), opacity: alpha, ...(c.z >= suaveDesde ? BORDA_SUAVE : {})}} />
      ))}
    </AbsoluteFill>
  );
};

/**
 * Imagem (PNG com transparência) presa ao mapa, por exemplo o realce de uma lagoa.
 * `estilo` vale para a tela inteira (filtro; clip-path em coordenadas de tela).
 */
export const ImgGeo: React.FC<{cam: Camera; arq: string; lim: Limites; opacidade?: number; estilo?: React.CSSProperties}> = ({
  cam,
  arq,
  lim,
  opacidade = 1,
  estilo,
}) => {
  if (opacidade <= 0.001) return null;
  // caixa local de 1000 px de largura, na proporção do recorte (não muda com a câmera)
  const h = Math.max(1, Math.round((1000 * (lim.y1 - lim.y0)) / (lim.x1 - lim.x0)));
  return (
    <AbsoluteFill style={{opacity: opacidade, ...estilo}}>
      <Img src={staticFile(arq)} style={naCaixaGeo(caixaTela(cam, lim), 1000, h)} />
    </AbsoluteFill>
  );
};

/**
 * clip-path que mostra só o trecho já "alcançado" ao longo do eixo a→b (em tela):
 * com p = 0.5, aparece a metade do lado de `a`. Serve para encher uma lagoa aos poucos.
 */
export const recorteAvanco = (caixa: {left: number; top: number}, a: Pt, b: Pt, p: number): string => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const ux = dx / L;
  const uy = dy / L;
  const cx = a[0] + dx * p;
  const cy = a[1] + dy * p;
  const nx = -uy;
  const ny = ux;
  const G = 6000;
  const pts: Pt[] = [
    [cx + nx * G, cy + ny * G],
    [cx - nx * G, cy - ny * G],
    [cx - nx * G - ux * G, cy - ny * G - uy * G],
    [cx + nx * G - ux * G, cy + ny * G - uy * G],
  ];
  return 'polygon(' + pts.map(([x, y]) => `${(x - caixa.left).toFixed(1)}px ${(y - caixa.top).toFixed(1)}px`).join(',') + ')';
};

/** Contorno branco fino em volta de um realce (filtro aplicado em tela, não cresce com o zoom). */
export const BORDA_REALCE = 'drop-shadow(0 0 1.2px #FFFFFF) drop-shadow(0 0 1.2px #FFFFFF) drop-shadow(0 0 6px rgba(94,200,242,0.7))';

// ---------------------------------------------------------------- geometria de tela

export type Pt = [number, number];

export const comprimento = (pts: Pt[]) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};

/** Primeiros `p` (0..1) do comprimento de uma polilinha. */
export const cortar = (pts: Pt[], p: number): Pt[] => {
  if (p >= 1) return pts;
  if (p <= 0 || pts.length < 2) return pts.slice(0, 1);
  const alvo = comprimento(pts) * p;
  const out: Pt[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= alvo) {
      const k = (alvo - acc) / Math.max(d, 1e-6);
      out.push([lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]);
      return out;
    }
    acc += d;
    out.push(pts[i]);
  }
  return out;
};

/** Trecho entre as frações a e b (0..1) do comprimento. */
export const trecho = (pts: Pt[], a: number, b: number): Pt[] => {
  const ate = cortar(pts, b);
  if (a <= 0) return ate;
  const L = comprimento(ate);
  const total = comprimento(pts) * a;
  const inv = [...ate].reverse();
  return cortar(inv, Math.max(0, (L - total) / Math.max(L, 1e-6))).reverse();
};

/** Desloca a polilinha `d` pixels para o lado (positivo = esquerda de quem anda nela). */
export const paralela = (pts: Pt[], d: number): Pt[] =>
  pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const n = Math.hypot(dx, dy) || 1;
    return [p[0] + (dy / n) * d, p[1] - (dx / n) * d];
  });

export const caminho = (pts: Pt[], fechar = false) =>
  pts.length ? 'M' + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L') + (fechar ? 'Z' : '') : '';

/** Curva suave (Catmull-Rom) passando pelos pontos. */
export const curva = (pts: Pt[], passos = 10): Pt[] => {
  if (pts.length < 3) return pts;
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < passos; s++) {
      const t = s / passos;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
};

// ---------------------------------------------------------------- elementos por cima do mapa

export const Camadas: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>{children}</AbsoluteFill>
);

export type EstiloLinha = 'costa' | 'branca' | 'tracejada' | 'vermelha' | 'amarela' | 'rio' | 'fronteira';

const LINHAS: Record<EstiloLinha, {cor: string; larg: number; brilho?: string; tracejado?: string; sombra?: boolean}> = {
  costa: {cor: '#FFE066', larg: 4, brilho: 'rgba(255,206,46,0.75)'},
  amarela: {cor: S.amarelo, larg: 5, sombra: true},
  branca: {cor: '#FFFFFF', larg: 3.5, sombra: true},
  tracejada: {cor: '#FFFFFF', larg: 2.6, tracejado: '9 9', sombra: true},
  vermelha: {cor: S.vermelho, larg: 5, sombra: true},
  rio: {cor: '#DDF4FF', larg: 3.2, brilho: 'rgba(120,210,255,0.8)'},
  fronteira: {cor: 'rgba(255,255,255,0.92)', larg: 2.4, sombra: true},
};

/** Polilinha em coordenadas de tela, desenhada até `p` (0..1). */
export const Linha: React.FC<{pts: Pt[]; p?: number; estilo?: EstiloLinha; cor?: string; larg?: number; opacidade?: number; fluxo?: number; fechar?: boolean}> = ({
  pts,
  p = 1,
  estilo = 'branca',
  cor,
  larg,
  opacidade = 1,
  fluxo,
  fechar,
}) => {
  if (p <= 0 || opacidade <= 0 || pts.length < 2) return null;
  const e = LINHAS[estilo];
  const d = caminho(cortar(pts, p), fechar && p >= 1);
  const c = cor ?? e.cor;
  const l = larg ?? e.larg;
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: opacidade, overflow: 'visible'}}>
      {e.brilho && <path d={d} fill="none" stroke={e.brilho} strokeWidth={l * 3.2} strokeLinecap="round" strokeLinejoin="round" style={{filter: 'blur(5px)'}} />}
      {e.sombra && <path d={d} fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth={l + 3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={e.tracejado} transform="translate(0,2)" style={{filter: 'blur(1.5px)'}} />}
      <path
        d={d}
        fill="none"
        stroke={c}
        strokeWidth={l}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={fluxo !== undefined ? '14 16' : e.tracejado}
        strokeDashoffset={fluxo !== undefined ? -fluxo * 60 : undefined}
      />
    </svg>
  );
};

/** Área preenchida (polígono em tela). */
export const Area: React.FC<{pts: Pt[] | Pt[][]; cor: string; opacidade?: number; borda?: string; largBorda?: number}> = ({pts, cor, opacidade = 1, borda, largBorda = 3}) => {
  if (opacidade <= 0) return null;
  const aneis = (Array.isArray(pts[0]?.[0]) ? pts : [pts]) as Pt[][];
  const d = aneis.map((a) => caminho(a, true)).join(' ');
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: opacidade}}>
      <path d={d} fill={cor} fillRule="evenodd" stroke={borda} strokeWidth={largBorda} strokeLinejoin="round" />
    </svg>
  );
};

/** Seta curva (de a para b, com arco `curv` em fração da distância), desenhada até `p`. */
export const Seta: React.FC<{a: Pt; b: Pt; p?: number; curv?: number; cor?: string; larg?: number; opacidade?: number; ponta?: number}> = ({
  a,
  b,
  p = 1,
  curv = 0.25,
  cor = S.branco,
  larg = 5,
  opacidade = 1,
  ponta = 20,
}) => {
  if (p <= 0 || opacidade <= 0) return null;
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const ctrl: Pt = [mx - dy * curv, my + dx * curv];
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * ctrl[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * ctrl[1] + t * t * b[1]]);
  }
  const vis = cortar(pts, p);
  const fim = vis[vis.length - 1];
  const ant = vis[Math.max(0, vis.length - 3)];
  const ang = Math.atan2(fim[1] - ant[1], fim[0] - ant[0]);
  const cab = (s: number): Pt => [fim[0] - Math.cos(ang + s) * ponta, fim[1] - Math.sin(ang + s) * ponta];
  const c1 = cab(0.5);
  const c2 = cab(-0.5);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: opacidade, overflow: 'visible'}}>
      <g style={{filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.5))'}}>
        <path d={caminho(vis)} fill="none" stroke={cor} strokeWidth={larg} strokeLinecap="round" />
        {vis.length > 2 && <path d={`M${c1[0]},${c1[1]}L${fim[0]},${fim[1]}L${c2[0]},${c2[1]}`} fill="none" stroke={cor} strokeWidth={larg} strokeLinecap="round" strokeLinejoin="round" />}
      </g>
    </svg>
  );
};

/** Ponto marcado no mapa; `pulso` desenha a onda vermelha que chama atenção. */
export const Ponto: React.FC<{x: number; y: number; ap?: number; cor?: string; raio?: number; pulso?: number}> = ({x, y, ap = 1, cor = S.amarelo, raio = 8, pulso}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      {pulso !== undefined && (
        <>
          <circle cx={x} cy={y} r={raio * 2 + (pulso % 1) * raio * 6} fill="none" stroke={S.vermelho} strokeWidth={3} opacity={(1 - (pulso % 1)) * ap} />
          <circle cx={x} cy={y} r={raio * 3.2} fill="rgba(229,55,43,0.28)" opacity={ap} />
        </>
      )}
      <circle cx={x} cy={y + 1.5} r={raio * k + 2} fill="rgba(0,0,0,0.45)" />
      <circle cx={x} cy={y} r={raio * k} fill={cor} stroke={S.tinta} strokeWidth={2.5} />
    </svg>
  );
};

export type Ancora = 'centro' | 'esq' | 'dir' | 'cima' | 'baixo';
const TRANSL: Record<Ancora, string> = {
  centro: 'translate(-50%, -50%)',
  esq: 'translate(0, -50%)',
  dir: 'translate(-100%, -50%)',
  cima: 'translate(-50%, 0)',
  baixo: 'translate(-50%, -100%)',
};

/**
 * Põe o conteúdo no ponto (x, y) da tela com precisão de subpixel (o filho fica em `left: 0, top: 0`).
 * Com left/top o Chrome arredonda a caixa e o texto para o pixel inteiro, cada um num momento: na
 * deriva lenta da câmera as etiquetas pulavam e tremiam em cima do mapa (medido em 05/11/2026).
 * - transform em vez de left/top: a caixa anda lisa;
 * - rotate(0.06deg), invisível: com o texto alinhado aos eixos o Skia arredonda a altura das letras
 *   para o pixel inteiro (só o x anda em 1/4 de pixel) e o texto pulava 1 px dentro da caixa. Inclinado,
 *   ele posiciona as letras em 1/4 de pixel nos dois eixos. Abaixo de ~0,03° ele arredonda a inclinação
 *   para zero (passos de 1/1024); 0,06° dá folga até a escala 0,47 da animação de entrada;
 * - sem will-change: numa camada própria o Chrome redesenhava o texto ora 1 px acima, ora abaixo.
 */
export const NaTela: React.FC<{x: number; y: number; children: React.ReactNode}> = ({x, y, children}) => (
  <div style={{position: 'absolute', left: 0, top: 0, transform: `translate(${x}px, ${y}px) rotate(0.06deg)`}}>{children}</div>
);

/** Etiqueta amarela (nome de lugar) com texto escuro; `sub` vai depois do ponto (ex.: "66 mil"). */
export const Etiqueta: React.FC<{
  x: number;
  y: number;
  texto: string;
  sub?: string;
  ap?: number;
  anc?: Ancora;
  tam?: number;
  tipo?: 'amarela' | 'branca' | 'vermelha' | 'escura';
}> = ({x, y, texto, sub, ap = 1, anc = 'esq', tam = 23, tipo = 'amarela'}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  const cores = {
    amarela: {bg: S.amarelo, fg: S.tinta, sub: '#5A4300'},
    branca: {bg: '#FFFFFF', fg: S.tinta, sub: '#555'},
    vermelha: {bg: S.vermelho, fg: '#FFFFFF', sub: '#FFE2DF'},
    escura: {bg: 'rgba(13,27,46,0.92)', fg: '#FFFFFF', sub: S.amarelo},
  }[tipo];
  return (
    <NaTela x={x} y={y}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 'max-content',
          transform: `${TRANSL[anc]} scale(${0.55 + 0.45 * k})`,
          transformOrigin: anc === 'esq' ? 'left center' : anc === 'dir' ? 'right center' : 'center',
          opacity: clamp01(ap * 2.5),
          background: cores.bg,
          color: cores.fg,
          fontFamily: SAT_FONTE,
          fontWeight: 800,
          fontSize: tam,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          padding: `${tam * 0.22}px ${tam * 0.5}px ${tam * 0.18}px`,
          borderRadius: tam * 0.22,
          whiteSpace: 'nowrap',
          boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
          lineHeight: 1.15,
        }}
      >
        {texto}
        {sub && <span style={{fontWeight: 700, color: cores.sub, textTransform: 'none', marginLeft: tam * 0.35}}>· {sub}</span>}
      </div>
    </NaTela>
  );
};

/** Texto solto sobre o mapa (amarelo ou branco, com sombra), ex.: "1,3 milhão de habitantes". */
export const Nota: React.FC<{x: number; y: number; texto: string; ap?: number; anc?: Ancora; tam?: number; cor?: string; peso?: number; maiusc?: boolean}> = ({
  x,
  y,
  texto,
  ap = 1,
  anc = 'esq',
  tam = 26,
  cor = S.amarelo,
  peso = 800,
  maiusc = false,
}) => {
  if (ap <= 0) return null;
  const k = saida(ap);
  return (
    <NaTela x={x} y={y}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 'max-content',
          transform: `${TRANSL[anc]} translateY(${(1 - k) * 10}px)`,
          opacity: k,
          color: cor,
          fontFamily: SAT_FONTE,
          fontWeight: peso,
          fontSize: tam,
          whiteSpace: 'pre',
          textAlign: anc === 'dir' ? 'right' : anc === 'esq' ? 'left' : 'center',
          textTransform: maiusc ? 'uppercase' : 'none',
          textShadow: '0 2px 6px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)',
          lineHeight: 1.15,
        }}
      >
        {texto}
      </div>
    </NaTela>
  );
};

/** Número grande com uma linha pequena embaixo (ex.: "~620 km" / "de praia"). */
export const Numero: React.FC<{x: number; y: number; valor: string; sub?: string; ap?: number; anc?: Ancora; tam?: number; cor?: string}> = ({
  x,
  y,
  valor,
  sub,
  ap = 1,
  anc = 'esq',
  tam = 70,
  cor = S.branco,
}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  return (
    <NaTela x={x} y={y}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 'max-content',
          transform: `${TRANSL[anc]} scale(${0.6 + 0.4 * k})`,
          opacity: clamp01(ap * 2.5),
          fontFamily: SAT_FONTE,
          textAlign: anc === 'dir' ? 'right' : anc === 'esq' ? 'left' : 'center',
          textShadow: '0 3px 10px rgba(0,0,0,0.8), 0 0 3px rgba(0,0,0,0.9)',
          lineHeight: 1,
        }}
      >
        <div style={{fontWeight: 900, fontSize: tam, color: cor}}>{valor}</div>
        {sub && <div style={{fontWeight: 700, fontSize: tam * 0.36, color: '#FFFFFF', marginTop: tam * 0.12}}>{sub}</div>}
      </div>
    </NaTela>
  );
};

/** Frase-resumo embaixo, no centro (branca ou amarela). */
export const Legenda: React.FC<{texto: string; ap?: number; cor?: string; y?: number; tam?: number}> = ({texto, ap = 1, cor = S.branco, y = 960, tam = 40}) => {
  if (ap <= 0) return null;
  const k = saida(Math.min(1, ap * 1.6));
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: y,
        transform: `translateY(${(1 - k) * 18 - 50}%)`,
        opacity: clamp01(ap * 2),
        textAlign: 'center',
        color: cor,
        fontFamily: SAT_FONTE,
        fontWeight: 900,
        fontSize: tam,
        letterSpacing: 1.5,
        textTransform: 'uppercase',
        textShadow: '0 3px 12px rgba(0,0,0,0.9), 0 0 3px rgba(0,0,0,0.95)',
        padding: '0 120px',
      }}
    >
      {texto}
    </div>
  );
};

/** Ano ou título pequeno no canto de cima (amarelo). */
export const Canto: React.FC<{texto: string; ap?: number; sub?: string}> = ({texto, ap = 1, sub}) => {
  if (ap <= 0) return null;
  const k = saida(ap);
  return (
    <div
      style={{
        position: 'absolute',
        left: 90,
        top: 70,
        opacity: k,
        transform: `translateX(${(1 - k) * -24}px)`,
        fontFamily: SAT_FONTE,
        textShadow: '0 3px 10px rgba(0,0,0,0.85)',
      }}
    >
      <div style={{fontWeight: 900, fontSize: 54, color: S.amarelo, letterSpacing: 1}}>{texto}</div>
      {sub && <div style={{fontWeight: 800, fontSize: 24, color: '#FFFFFF', letterSpacing: 1, textTransform: 'uppercase', marginTop: 4}}>{sub}</div>}
    </div>
  );
};

/** Escurece o mapa (para dar destaque ao que vem por cima). */
export const Veu: React.FC<{op: number; cor?: string}> = ({op, cor = '#020a14'}) =>
  op > 0 ? <AbsoluteFill style={{backgroundColor: cor, opacity: op}} /> : null;

/** Cartão azul-marinho de dados, ocupando a tela (ex.: "CENSO 2022"). */
export const Cartao: React.FC<{ap: number; titulo: string; sub?: string; children?: React.ReactNode}> = ({ap, titulo, sub, children}) => {
  if (ap <= 0) return null;
  const k = saida(ap);
  return (
    <AbsoluteFill style={{opacity: clamp01(ap * 1.8)}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 35%, ${S.navy2} 0%, ${S.navy} 70%)`}} />
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: 0.08}}>
        {Array.from({length: 25}, (_, i) => (
          <line key={`v${i}`} x1={i * 80} y1={0} x2={i * 80} y2={H} stroke="#fff" strokeWidth={1} />
        ))}
        {Array.from({length: 14}, (_, i) => (
          <line key={`h${i}`} x1={0} y1={i * 80} x2={W} y2={i * 80} stroke="#fff" strokeWidth={1} />
        ))}
      </svg>
      <div
        style={{
          position: 'absolute',
          top: 110,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: SAT_FONTE,
          transform: `translateY(${(1 - k) * -20}px)`,
        }}
      >
        <div style={{fontWeight: 900, fontSize: 64, color: S.amarelo, letterSpacing: 2}}>{titulo}</div>
        {sub && <div style={{fontWeight: 700, fontSize: 28, color: '#D8E2EE', marginTop: 10}}>{sub}</div>}
      </div>
      {children}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- ícones chapados

/** Navio visto de lado (proa para a direita; `espelho` vira para a esquerda). */
export const Navio: React.FC<{x: number; y: number; esc?: number; ang?: number; ap?: number; cor?: string; espelho?: boolean}> = ({
  x,
  y,
  esc = 1,
  ang = 0,
  ap = 1,
  cor = S.vermelho,
  espelho = false,
}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <g transform={`translate(${x},${y}) rotate(${ang}) scale(${(espelho ? -1 : 1) * esc * k},${esc * k})`} style={{filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.5))'}}>
        <path d="M-34,-2 L34,-2 L24,14 L-28,14 Z" fill={cor} stroke={S.tinta} strokeWidth={2.5} strokeLinejoin="round" />
        <rect x={-18} y={-18} width={26} height={16} rx={2} fill="#FFFFFF" stroke={S.tinta} strokeWidth={2.5} />
        <rect x={12} y={-12} width={12} height={10} rx={1.5} fill="#FFFFFF" stroke={S.tinta} strokeWidth={2.5} />
        <rect x={-13} y={-14} width={5} height={5} fill="#7CC7EA" />
        <rect x={-4} y={-14} width={5} height={5} fill="#7CC7EA" />
      </g>
    </svg>
  );
};

export const Casa: React.FC<{x: number; y: number; esc?: number; ap?: number; fechada?: boolean; cor?: string}> = ({x, y, esc = 1, ap = 1, fechada = false, cor = S.laranja}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <g transform={`translate(${x},${y}) scale(${esc * k})`} style={{filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.5))'}}>
        <path d="M-26,-4 L0,-28 L26,-4 Z" fill={fechada ? '#8B97A6' : cor} stroke={S.tinta} strokeWidth={2.5} strokeLinejoin="round" />
        <rect x={-20} y={-5} width={40} height={30} fill={fechada ? '#C9D1DB' : '#FFF4DE'} stroke={S.tinta} strokeWidth={2.5} />
        <rect x={-5} y={8} width={10} height={17} fill={fechada ? '#6F7A88' : '#8A5A2B'} stroke={S.tinta} strokeWidth={2} />
        <rect x={-16} y={2} width={9} height={8} fill={fechada ? '#6F7A88' : '#FFD45C'} stroke={S.tinta} strokeWidth={2} />
        <rect x={7} y={2} width={9} height={8} fill={fechada ? '#6F7A88' : '#FFD45C'} stroke={S.tinta} strokeWidth={2} />
      </g>
    </svg>
  );
};

/** Ondinhas brancas (mar agitado). */
export const Ondas: React.FC<{x: number; y: number; esc?: number; ap?: number; fase?: number}> = ({x, y, esc = 1, ap = 1, fase = 0}) => {
  if (ap <= 0) return null;
  const k = saida(ap);
  const d = (dx: number, dy: number) => `M${dx - 22},${dy} q5.5,-8 11,0 t11,0 t11,0 t11,0`;
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: k}}>
      <g transform={`translate(${x + Math.sin(fase * 2.2) * 4},${y}) scale(${esc})`} style={{filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.5))'}}>
        <path d={d(0, 0)} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
        <path d={d(9, 12)} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
      </g>
    </svg>
  );
};

/** Turbina eólica com pás girando. */
export const Eolica: React.FC<{x: number; y: number; esc?: number; ap?: number; giro: number}> = ({x, y, esc = 1, ap = 1, giro}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <g transform={`translate(${x},${y}) scale(${esc * k})`} style={{filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.5))'}}>
        <path d="M-3,0 L3,0 L1.6,-62 L-1.6,-62 Z" fill="#F2F5F8" stroke={S.tinta} strokeWidth={2} />
        <g transform={`translate(0,-62) rotate(${giro})`}>
          {[0, 120, 240].map((a) => (
            <path key={a} d="M0,0 C4,-10 4,-26 0,-34 C-2,-24 -3,-10 0,0 Z" fill="#FFFFFF" stroke={S.tinta} strokeWidth={1.8} transform={`rotate(${a})`} />
          ))}
          <circle r={4} fill="#FFFFFF" stroke={S.tinta} strokeWidth={2} />
        </g>
      </g>
    </svg>
  );
};

/** Anel amarelo desenhado em volta de um lugar (abre em sentido horário). */
export const Anel: React.FC<{x: number; y: number; r: number; p?: number; cor?: string; larg?: number; opacidade?: number}> = ({x, y, r, p = 1, cor = S.amarelo, larg = 4.5, opacidade = 1}) => {
  if (p <= 0 || opacidade <= 0) return null;
  const C = 2 * Math.PI * r;
  const k = saida(p);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: opacidade}}>
      <circle cx={x} cy={y + 2} r={r} fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth={larg + 3} strokeDasharray={`${C * k} ${C}`} transform={`rotate(-90 ${x} ${y + 2})`} style={{filter: 'blur(1.5px)'}} />
      <circle cx={x} cy={y} r={r} fill="none" stroke={cor} strokeWidth={larg} strokeLinecap="round" strokeDasharray={`${C * k} ${C}`} transform={`rotate(-90 ${x} ${y})`} />
    </svg>
  );
};

/** Marca vermelha de "não passa". */
export const Xis: React.FC<{x: number; y: number; ap?: number; tam?: number}> = ({x, y, ap = 1, tam = 26}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  const s = (tam / 2) * k;
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <g style={{filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.55))'}}>
        <circle cx={x} cy={y} r={s * 1.25} fill={S.vermelho} stroke="#FFFFFF" strokeWidth={3} />
        <path d={`M${x - s * 0.55},${y - s * 0.55}L${x + s * 0.55},${y + s * 0.55}M${x + s * 0.55},${y - s * 0.55}L${x - s * 0.55},${y + s * 0.55}`} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
      </g>
    </svg>
  );
};

/** Forte (estrela de baluartes) visto de cima. */
export const Forte: React.FC<{x: number; y: number; ap?: number; esc?: number}> = ({x, y, ap = 1, esc = 1}) => {
  if (ap <= 0) return null;
  const k = elastico(ap) * esc;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 26 : 15;
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <g transform={`translate(${x},${y}) scale(${k})`} style={{filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.55))'}}>
        <polygon points={pts.join(' ')} fill="#D9B77A" stroke={S.tinta} strokeWidth={2.5} strokeLinejoin="round" />
        <rect x={-6} y={-6} width={12} height={12} fill="#9C7448" stroke={S.tinta} strokeWidth={2} />
        <path d="M0,-6 L0,-24" stroke={S.tinta} strokeWidth={2} />
        <path d="M0,-24 L12,-20 L0,-16 Z" fill={S.vermelho} stroke={S.tinta} strokeWidth={1.5} />
      </g>
    </svg>
  );
};

/** Chuva caindo (riscos finos inclinados) sobre um retângulo da tela. */
export const Chuva: React.FC<{t: number; op: number; x0?: number; y0?: number; x1?: number; y1?: number; n?: number}> = ({t, op, x0 = 0, y0 = 0, x1 = W, y1 = H, n = 160}) => {
  if (op <= 0) return null;
  const riscos: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const sx = ((i * 7919) % 1000) / 1000;
    const sy = ((i * 104729) % 1000) / 1000;
    const vel = 0.9 + ((i * 31) % 10) / 20;
    const y = y0 + (((sy + t * vel * 1.4) % 1) * (y1 - y0 + 80)) - 40;
    const x = x0 + sx * (x1 - x0) - (y - y0) * 0.25;
    riscos.push(<line key={i} x1={x} y1={y} x2={x - 8} y2={y + 30} stroke="#E4F0FF" strokeWidth={2.2} strokeLinecap="round" opacity={0.6} />);
  }
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: op}}>
      {riscos}
    </svg>
  );
};

/** Banco de areia (mancha bege translúcida). */
export const Banco: React.FC<{x: number; y: number; rx: number; ry: number; ang?: number; op?: number}> = ({x, y, rx, ry, ang = 0, op = 1}) =>
  op > 0 ? (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: op}}>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${ang} ${x} ${y})`} fill="rgba(236,210,150,0.78)" stroke="rgba(255,246,220,0.95)" strokeWidth={2.5} style={{filter: 'blur(1px)'}} />
    </svg>
  ) : null;

/** Barra vertical de nível (ex.: altura do Guaíba). */
export const BarraNivel: React.FC<{x: number; base: number; alturaPx: number; p: number; cor: string; rotulo: string; valor: string; largura?: number}> = ({
  x,
  base,
  alturaPx,
  p,
  cor,
  rotulo,
  valor,
  largura = 70,
}) => {
  if (p <= 0) return null;
  const h = alturaPx * saida(p);
  return (
    <>
      <div style={{position: 'absolute', left: x - largura / 2, top: base - h, width: largura, height: h, background: cor, borderRadius: '6px 6px 0 0', boxShadow: '0 4px 14px rgba(0,0,0,0.5)'}} />
      <Nota x={x} y={base - h - 12} texto={valor} anc="baixo" tam={30} cor="#FFFFFF" ap={prog(p, 0.6, 1)} peso={900} />
      <Nota x={x} y={base + 12} texto={rotulo} anc="cima" tam={22} cor="#FFFFFF" ap={p} peso={800} />
    </>
  );
};

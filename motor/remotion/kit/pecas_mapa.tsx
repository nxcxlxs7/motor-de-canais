// Mapa com pontos e rotas, e diagrama em camadas (02/12/2026, de um vídeo sobre orcas). Servem a qualquer
// canal: o texto vem nas propriedades e as imagens vêm da pasta midia/ do vídeo.
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {janela, lerp, prog, pulso, saida, suave} from './anim';
import {F} from './tela';
import {comFio, emCaixa, emCaixaAlta, tintas} from './edicao';
import {K} from './pecas';

const CAIXA = 'rgba(6,16,28,0.88)';

/* ------------------------------------------------------------------ mapa */

type LonLat = [number, number];
export type PontoMapa = {lon: number; lat: number; rotulo?: string; sub?: string; em?: number; ate?: number; cor?: string; lado?: 'direita' | 'esquerda' | 'cima' | 'baixo'};
export type RotaMapa = {pontos: LonLat[]; em: number; dur?: number; cor?: string; tracejado?: boolean; rotulo?: string; seta?: boolean};
export type CameraMapa = {em: number; lon: number; lat: number; escala?: number};

/**
 * Mapa em tela cheia: a base é um SVG feito por bin/mapa.mjs (Natural Earth, equirretangular) para a `caixa`
 * [lonMin, latMin, lonMax, latMax]. Pontos pulsam com rótulo; rotas se desenham em `dur` segundos; a câmera vai de um
 * enquadramento ao outro (centro em lon/lat e escala, 1 = o mapa inteiro cobrindo a tela).
 */
export const Mapa: React.FC<{
  t: number; em: number; ate: number; src: string; caixa: [number, number, number, number]; largura?: number;
  pontos?: PontoMapa[]; rotas?: RotaMapa[]; camera?: CameraMapa[]; titulo?: string; sub?: string;
}> = ({t, em, ate, src, caixa, largura = 2400, pontos = [], rotas = [], camera = [], titulo, sub}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.5);
  const [lon0, lat0, lon1, lat1] = caixa;
  const W = largura;
  const H = Math.round((W * (lat1 - lat0)) / (lon1 - lon0));
  const ajusta = (lon: number) => (lon1 > 180 && lon < lon0 - 1 ? lon + 360 : lon);
  const px = (lon: number) => ((ajusta(lon) - lon0) / (lon1 - lon0)) * W;
  const py = (lat: number) => ((lat1 - lat) / (lat1 - lat0)) * H;

  // câmera: interpola entre os enquadramentos; sem câmera, o centro da caixa
  const cams = camera.length ? camera : [{em, lon: (lon0 + lon1) / 2, lat: (lat0 + lat1) / 2, escala: 1}];
  // o enquadramento i vale de cams[i].em em diante; a câmera chega nele em 1,8 s, saindo do anterior
  let i = 0;
  while (i + 1 < cams.length && cams[i + 1].em <= t) i++;
  const c0 = cams[i];
  const ant = i > 0 ? cams[i - 1] : c0;
  const kk = i > 0 ? suave(prog(t, c0.em, c0.em + 1.8)) : 1;
  const cx = lerp(px(ant.lon), px(c0.lon), kk);
  const cy = lerp(py(ant.lat), py(c0.lat), kk);
  const esc = lerp(ant.escala ?? 1, c0.escala ?? 1, kk);
  const cobre = Math.max(1920 / W, 1080 / H);
  const s = cobre * esc;
  const tx = 960 - cx * s;
  const ty = 540 - cy * s;
  const inv = 1 / s;

  return (
    <AbsoluteFill style={{opacity: a, overflow: 'hidden', backgroundColor: K.base}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`}}>
        <Img src={staticFile(src)} style={{position: 'absolute', left: 0, top: 0, width: W, height: H}} />
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          {rotas.map((r, j) => {
            if (t < r.em) return null;
            const dur = r.dur ?? 3;
            const kr = saida(prog(t, r.em, r.em + dur));
            const pts = r.pontos.map(([lon, lat]) => [px(lon), py(lat)] as [number, number]);
            // comprimento total e o pedaço já desenhado
            const segs = pts.slice(1).map((p, n) => Math.hypot(p[0] - pts[n][0], p[1] - pts[n][1]));
            const total = segs.reduce((x, y) => x + y, 0);
            let falta = total * kr;
            const vis: [number, number][] = [pts[0]];
            for (let n = 0; n < segs.length && falta > 0; n++) {
              const f = Math.min(1, falta / Math.max(segs[n], 1e-6));
              vis.push([lerp(pts[n][0], pts[n + 1][0], f), lerp(pts[n][1], pts[n + 1][1], f)]);
              falta -= segs[n];
            }
            const d = vis.map((p, n) => `${n ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
            const cor = r.cor ?? K.destaque;
            const ponta = vis[vis.length - 1];
            const antes = vis[Math.max(0, vis.length - 2)];
            const ang = Math.atan2(ponta[1] - antes[1], ponta[0] - antes[0]);
            return (
              <g key={j}>
                <path d={d} stroke="rgba(0,0,0,0.45)" strokeWidth={9 * inv} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <path d={d} stroke={cor} strokeWidth={5 * inv} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={r.tracejado ? `${16 * inv} ${12 * inv}` : undefined} />
                {r.seta !== false && kr > 0.02 && (
                  <path d={`M0 0 L${-22 * inv} ${-11 * inv} L${-22 * inv} ${11 * inv} Z`} fill={cor} transform={`translate(${ponta[0]},${ponta[1]}) rotate(${(ang * 180) / Math.PI})`} />
                )}
              </g>
            );
          })}
          {pontos.map((p, j) => {
            const e0 = p.em ?? em;
            if (t < e0 || (p.ate !== undefined && t > p.ate + 0.3)) return null;
            const ap = p.ate !== undefined ? janela(t, e0, p.ate, 0.3) : prog(t, e0, e0 + 0.3);
            const cor = p.cor ?? K.destaque;
            const r0 = 9 * inv;
            const onda = ((t - e0) % 1.6) / 1.6;
            return (
              <g key={j} opacity={ap} transform={`translate(${px(p.lon)},${py(p.lat)})`}>
                <circle r={r0 + onda * 34 * inv} fill="none" stroke={cor} strokeWidth={3 * inv} opacity={1 - onda} />
                <circle r={r0 * (1 + 0.15 * pulso(t, 1.2))} fill={cor} stroke="#000" strokeOpacity={0.5} strokeWidth={2 * inv} />
              </g>
            );
          })}
        </svg>
        {pontos.map((p, j) => {
          const e0 = p.em ?? em;
          if (!p.rotulo || t < e0 || (p.ate !== undefined && t > p.ate + 0.3)) return null;
          const ap = p.ate !== undefined ? janela(t, e0, p.ate, 0.3) : saida(prog(t, e0 + 0.15, e0 + 0.6));
          const lado = p.lado ?? 'direita';
          const off = 26 * inv;
          const pos: React.CSSProperties =
            lado === 'esquerda' ? {right: W - px(p.lon) + off, top: py(p.lat), transform: `translateY(-50%) scale(${inv})`, transformOrigin: 'right center'}
            : lado === 'cima' ? {left: px(p.lon), bottom: H - py(p.lat) + off, transform: `translateX(-50%) scale(${inv})`, transformOrigin: 'center bottom'}
            : lado === 'baixo' ? {left: px(p.lon), top: py(p.lat) + off, transform: `translateX(-50%) scale(${inv})`, transformOrigin: 'center top'}
            : {left: px(p.lon) + off, top: py(p.lat), transform: `translateY(-50%) scale(${inv})`, transformOrigin: 'left center'};
          return (
            <div key={`r${j}`} style={{position: 'absolute', ...pos, opacity: ap, whiteSpace: 'nowrap', ...emCaixa('rotulo', {backgroundColor: CAIXA, padding: '8px 16px', borderLeft: `6px solid ${p.cor ?? K.destaque}`, borderRadius: 4}, p.cor ?? K.destaque)}}>
              <div style={{fontFamily: F.titulo, fontSize: 38, color: tintas('rotulo', p.cor ?? K.destaque).forte, letterSpacing: 1, textTransform: emCaixaAlta(), lineHeight: 1.1}}>{p.rotulo}</div>
              {p.sub && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 24, color: tintas('rotulo', p.cor ?? K.destaque).fraca}}>{p.sub}</div>}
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

/* ------------------------------------------------------------------ diagrama em camadas */

/** Um instante da camada: posição do centro (px no palco de 1920×1080), giro (graus), escala e opacidade. */
export type QuadroCamada = {em: number; x?: number; y?: number; rot?: number; escala?: number; opac?: number};
export type Camada = {src: string; larg: number; em?: number; ate?: number; x?: number; y?: number; rot?: number; escala?: number; opac?: number; quadros?: QuadroCamada[]; brilho?: string; dur?: number};
export type RotuloDiagrama = {texto: string; sub?: string; x: number; y: number; em: number; ate?: number; seta?: [number, number]; cor?: string};

/** Estado da camada no instante t: parte dos valores dela e passa por cada quadro, com transição suave de `dur` s. */
const estado = (c: Camada, t: number) => {
  let e = {x: c.x ?? 960, y: c.y ?? 540, rot: c.rot ?? 0, escala: c.escala ?? 1, opac: c.opac ?? 1};
  for (const q of c.quadros ?? []) {
    if (t < q.em) break;
    const k = suave(prog(t, q.em, q.em + (c.dur ?? 0.8)));
    e = {x: lerp(e.x, q.x ?? e.x, k), y: lerp(e.y, q.y ?? e.y, k), rot: lerp(e.rot, q.rot ?? e.rot, k), escala: lerp(e.escala, q.escala ?? e.escala, k), opac: lerp(e.opac, q.opac ?? e.opac, k)};
  }
  return e;
};

/**
 * Diagrama: desenhos (SVG ou PNG de midia/) em camadas sobre um palco, cada um com a sua entrada, a sua saída e os
 * seus quadros (mover, girar, crescer, sumir), mais rótulos com seta. Serve para mostrar como um bicho, uma máquina
 * ou um processo funciona, passo a passo na fala.
 */
export const Diagrama: React.FC<{t: number; em: number; ate: number; camadas: Camada[]; rotulos?: RotuloDiagrama[]; fundo?: string; titulo?: string}> = ({
  t, em, ate, camadas, rotulos = [], fundo, titulo,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.4);
  return (
    <AbsoluteFill style={{opacity: a, background: fundo ?? `radial-gradient(ellipse at 50% 45%, ${K.base2 ?? '#0C2A44'} 0%, ${K.base} 75%)`}}>
      {camadas.map((c, j) => {
        const e0 = c.em ?? em;
        const e1 = c.ate ?? ate;
        if (t < e0 - 0.05 || t > e1 + 0.35) return null;
        const ap = janela(t, e0, e1, 0.35);
        const s = estado(c, t);
        return (
          <Img
            key={j}
            src={staticFile(c.src)}
            style={{
              position: 'absolute', left: s.x - c.larg / 2, top: 0, width: c.larg, opacity: ap * s.opac,
              transform: `translateY(${s.y}px) translateY(-50%) rotate(${s.rot}deg) scale(${s.escala})`, transformOrigin: 'center center',
              filter: c.brilho ? `drop-shadow(0 0 18px ${c.brilho})` : undefined,
            }}
          />
        );
      })}
      <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
        {rotulos.map((r, j) => {
          if (!r.seta || t < r.em) return null;
          const ap = r.ate !== undefined ? janela(t, r.em, r.ate, 0.3) : prog(t, r.em, r.em + 0.3);
          const k = saida(prog(t, r.em + 0.1, r.em + 0.6));
          const [sx, sy] = r.seta;
          const ex = lerp(r.x, sx, k);
          const ey = lerp(r.y, sy, k);
          return (
            <g key={j} opacity={ap}>
              <line x1={r.x} y1={r.y} x2={ex} y2={ey} stroke={r.cor ?? K.destaque} strokeWidth={4} strokeLinecap="round" />
              <circle cx={ex} cy={ey} r={9 * k} fill={r.cor ?? K.destaque} />
            </g>
          );
        })}
      </svg>
      {rotulos.map((r, j) => {
        if (t < r.em || (r.ate !== undefined && t > r.ate + 0.3)) return null;
        const ap = r.ate !== undefined ? janela(t, r.em, r.ate, 0.3) : saida(prog(t, r.em, r.em + 0.4));
        return (
          <div key={`t${j}`} style={{position: 'absolute', left: r.x, top: r.y, transform: 'translate(-50%, -50%)', opacity: ap, whiteSpace: 'nowrap', textAlign: 'center', ...emCaixa('rotulo', {backgroundColor: CAIXA, padding: '8px 18px', borderRadius: 4, borderBottom: `5px solid ${r.cor ?? K.destaque}`}, r.cor ?? K.destaque)}}>
            <div style={{fontFamily: F.titulo, fontSize: 40, color: tintas('rotulo', r.cor ?? K.destaque).forte, letterSpacing: 1, textTransform: emCaixaAlta()}}>{r.texto}</div>
            {r.sub && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 24, color: tintas('rotulo', r.cor ?? K.destaque).fraca}}>{r.sub}</div>}
          </div>
        );
      })}
      {titulo && (
        <div style={{position: 'absolute', left: 80, top: 70, display: 'flex', opacity: saida(prog(t, em + 0.2, em + 0.7))}}>
          {comFio() && <div style={{width: 10, backgroundColor: K.destaque}} />}
          <div style={emCaixa('titulo', {backgroundColor: CAIXA, padding: '12px 24px 12px 20px', fontFamily: F.titulo, fontSize: 44, color: tintas('titulo').forte, letterSpacing: 1.5, textTransform: emCaixaAlta()})}>{titulo}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

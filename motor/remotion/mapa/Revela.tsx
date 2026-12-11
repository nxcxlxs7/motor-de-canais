import {AbsoluteFill, Img, staticFile} from 'remotion';
import {clamp01, lerp, prog, saida, suave} from '../kit/anim';
import {caixaTela, Canto, ImgGeo, naCaixaGeo, SAT_FONTE, type Camera} from './Satelite';
import {cor, type Tema} from './tema';
import type {FxC, Geo} from './tipos';

// Efeitos que nasceram num vídeo sobre a Amazônia sem árvores (16/11/2026).
//
// `revela`: imagem presa ao mapa (feita à parte, já em Mercator) que aparece aos poucos pela ordem guardada no alfa:
//   alfa = 1 - r/2 (r = ordem: 0 aparece primeiro, 1 por último); alfa 0 = nunca aparece.
//   Um filtro SVG (feComponentTransfer, tabela de 256 valores) troca o alfa pela máscara da frente, que anda
//   de r = 0 a r = 1 durante a entrada. O filtro e a máscara (borda esfumada da bacia) ficam no quadro de tela
//   inteira, então rodam na resolução da tela, não na da imagem.
// `carimbo`: frase opcional e um carimbo de borracha batendo por cima ("FALSO", "EXAGERO"...).

const LARG = 0.07; // largura da frente, na escala da ordem

const ordemTabela = (nivel: number, brilho: boolean, LARG: number) => {
  const m: string[] = [];
  const b: string[] = [];
  for (let i = 0; i < 256; i++) {
    const a = i / 255;
    if (a < 0.47) {
      m.push('0');
      b.push('0');
      continue;
    }
    const r = Math.min(1, Math.max(0, 2 * (1 - a)));
    const k = clamp01((nivel - r) / LARG + 0.5);
    const s = k * k * (3 - 2 * k);
    m.push(s.toFixed(4));
    b.push(brilho ? (4 * s * (1 - s) * 0.5).toFixed(4) : '0');
  }
  return {m: m.join(' '), b: b.join(' ')};
};

const hex = (c: string): [number, number, number] => {
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
};

export const Revela: React.FC<{fx: FxC; t: number; cam: Camera; geo: Geo; tema: Tema; idx: number}> = ({fx, t, cam, geo, tema, idx}) => {
  const g = geo.formas[fx.forma!];
  if (!g || g.tipo !== 'img') return null;
  const larg = fx.larg ?? LARG;
  const [n0, n1] = fx.niveis ?? [-larg / 2, 1 + larg / 2];
  const linear = fx.e === 'linear';
  const pe = prog(t, fx.de, fx.de + fx.entra);
  let nivel = lerp(n0, n1, linear ? pe : suave(pe));
  // passos: a frente anda para outros níveis em marcadores (ex.: a régua de Muçum indo de 9 a 21 e a 26 m)
  for (const p of fx.passos ?? []) {
    if (t <= p.t) break;
    const q = prog(t, p.t, p.t + p.dur);
    nivel = lerp(nivel, p.nivel, linear ? q : suave(q));
  }
  let op = fx.opac ?? 1;
  // nível fixo já cheio (ex.: close de uma área): entra só pela opacidade
  if (n0 >= 1) op *= suave(pe);
  const tSai = fx.ate - fx.sai;
  if (t >= tSai) {
    const q = prog(t, tSai, fx.ate);
    // "rios": a frente volta pela ordem até não sobrar nada (mesmo quando a entrada foi só pela opacidade)
    if (fx.saida === 'rios') nivel = lerp(nivel, -larg / 2 - 0.01, suave(q));
    else op *= 1 - q;
  }
  if (op <= 0.001 || nivel <= -larg) return null;
  // contador de anos (PRODES): o rótulo do último ano já alcançado pela frente
  const anos = fx.anos;
  let ano: string | null = null;
  if (anos && anos.length > 1 && t >= fx.de + 0.15) {
    const i = Math.max(0, Math.min(anos.length - 1, Math.floor(nivel * (anos.length - 1) + 0.25)));
    ano = anos[i];
  }
  const tSai2 = fx.ate - fx.sai;
  const apAno = prog(t, fx.de, fx.de + 0.5) * (1 - prog(t, tSai2, fx.ate));
  // em camadas: uma imagem por etapa, cada uma entrando quando a frente passa pela ordem dela (sem filtro)
  if (fx.formas && fx.formas.length > 1) {
    const n = fx.formas.length;
    return (
      <>
        {fx.formas.map((id, i) => {
          const gi = geo.formas[id];
          if (!gi || gi.tipo !== 'img') return null;
          const k = clamp01((nivel - i / (n - 1)) / larg + 0.5);
          const s = k * k * (3 - 2 * k);
          return s > 0.001 ? <ImgGeo key={id} cam={cam} arq={gi.arq} lim={gi} opacidade={op * s} /> : null;
        })}
        {ano && <Canto texto={ano} sub={fx.sub} ap={apAno} />}
      </>
    );
  }
  const fid = `rv${idx}`;
  const brilho = fx.frente !== false;
  const tab = ordemTabela(nivel, brilho, larg);
  const [r, gg, bb] = hex(typeof fx.frente === 'string' ? cor(tema, fx.frente, '#FFE2A8') : '#FFE2A8');
  const lim = g;
  const b = caixaTela(cam, lim);
  const h = Math.max(1, Math.round((1000 * (lim.y1 - lim.y0)) / (lim.x1 - lim.x0)));
  const mascara: React.CSSProperties = g.mascara
    ? {
        WebkitMaskImage: `url(${staticFile(g.mascara)})`,
        WebkitMaskSize: `${b.width}px ${b.height}px`,
        WebkitMaskPosition: `${b.left}px ${b.top}px`,
        WebkitMaskRepeat: 'no-repeat',
      }
    : {};
  return (
    <>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <defs>
          <filter id={fid} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
            <feComponentTransfer in="SourceGraphic" result="m">
              <feFuncA type="table" tableValues={tab.m} />
            </feComponentTransfer>
            {brilho && (
              <>
                <feComponentTransfer in="SourceGraphic" result="b">
                  <feFuncR type="linear" slope="0" intercept={r} />
                  <feFuncG type="linear" slope="0" intercept={gg} />
                  <feFuncB type="linear" slope="0" intercept={bb} />
                  <feFuncA type="table" tableValues={tab.b} />
                </feComponentTransfer>
                <feMerge>
                  <feMergeNode in="m" />
                  <feMergeNode in="b" />
                </feMerge>
              </>
            )}
          </filter>
        </defs>
      </svg>
      <AbsoluteFill style={{opacity: op, filter: `url(#${fid})`, ...mascara}}>
        <Img src={staticFile(g.arq)} style={naCaixaGeo(b, 1000, h)} />
      </AbsoluteFill>
    </>
  );
};

/** Carimbo de borracha: frase em cima (opcional) e o selo batendo, inclinado, com textura gasta. */
export const Carimbo: React.FC<{fx: FxC; t: number; tema: Tema; idx: number}> = ({fx, t, tema, idx}) => {
  const v = 1 - prog(t, fx.ate - fx.sai, fx.ate);
  if (v <= 0.001) return null;
  const x = fx.x ?? 960;
  const y = fx.y ?? 470;
  const tamF = fx.tam ?? 50;
  const cc = cor(tema, fx.cor, 'perigo');
  const apF = prog(t, fx.de, fx.de + 0.45);
  const ts = fx.tSelo ?? fx.de;
  const pS = prog(t, ts, ts + 0.22);
  const tremor = t >= ts && t < ts + 0.3 ? Math.sin((t - ts) * 90) * 5 * (1 - prog(t, ts, ts + 0.3)) : 0;
  const selo = fx.selo ?? '';
  const tamS = Math.min(140, Math.max(62, 1150 / Math.max(4, selo.length * 1.15)));
  const wS = selo.length * tamS * 0.68 + tamS * 1.1;
  const hS = tamS * 1.42;
  const rot = fx.rot ?? -8;
  const fid = `cb${idx}`;
  return (
    <AbsoluteFill style={{opacity: v, transform: `translateX(${tremor}px)`}}>
      {fx.texto && apF > 0 && (
        <div
          style={{
            position: 'absolute',
            left: x,
            top: y - (selo ? hS * 0.62 : 0),
            transform: `translate(-50%, -50%) translateY(${(1 - saida(apF)) * 16}px)`,
            opacity: clamp01(apF * 2),
            background: 'rgba(9,19,33,0.9)',
            borderLeft: `10px solid ${tema.acento}`,
            borderRadius: 12,
            padding: `${tamF * 0.32}px ${tamF * 0.62}px`,
            fontFamily: SAT_FONTE,
            fontWeight: 900,
            fontSize: tamF,
            color: '#fff',
            letterSpacing: 1,
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
            boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
          }}
        >
          {fx.texto}
        </div>
      )}
      {selo && pS > 0 && (
        <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <defs>
            <filter id={fid} x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed={idx + 3} result="n" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.55" result="buracos" />
              <feComposite in="SourceGraphic" in2="buracos" operator="in" />
            </filter>
          </defs>
          <g
            transform={`translate(${x} ${y + (fx.texto ? hS * 0.3 : 0)}) rotate(${rot}) scale(${lerp(2.3, 1, saida(pS)) + (pS >= 1 ? 0 : 0)})`}
            opacity={clamp01(pS * 3) * 0.94}
            filter={`url(#${fid})`}
          >
            <rect x={-wS / 2} y={-hS / 2} width={wS} height={hS} rx={18} fill="none" stroke={cc} strokeWidth={12} />
            <rect x={-wS / 2 + 16} y={-hS / 2 + 16} width={wS - 32} height={hS - 32} rx={10} fill="none" stroke={cc} strokeWidth={4} />
            <text x={0} y={tamS * 0.36} textAnchor="middle" fontFamily={SAT_FONTE} fontWeight={900} fontSize={tamS} fill={cc} letterSpacing={4}>
              {selo}
            </text>
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};

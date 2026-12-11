import {AbsoluteFill} from 'remotion';
import {Carimbo, Revela} from './Revela';
import {ANIMACOES_MAPA} from './animacoes';
import {clamp01, elastico, lerp, prog, saida, suave} from '../kit/anim';
import {
  Anel, Area, BORDA_REALCE, caminho, cortar, curva, Etiqueta, H, ImgGeo, Linha, NaTela, Nota, Numero, Ponto, pxPorKm, S, SAT_FONTE, Seta, Veu, W,
  type Camera, type EstiloLinha, type Proj, type Pt,
} from './Satelite';
import {Icone} from './Icones';
import {GAP_ETIQUETA, TAM_ETIQUETA, TAM_LEGENDA, Y_LEGENDA} from './medidas';
import {cor, type Tema} from './tema';
import type {FxC, Geo, ItemC} from './tipos';

// Desenha cada efeito compilado do motor. Tudo em coordenadas de tela (não cresce com o zoom).

type Lado4 = 'dir' | 'esq' | 'cima' | 'baixo' | 'centro';
const TRANSL: Record<Lado4, string> = {
  dir: 'translate(0, -50%)',
  esq: 'translate(-100%, -50%)',
  cima: 'translate(-50%, -100%)',
  baixo: 'translate(-50%, 0)',
  centro: 'translate(-50%, -50%)',
};
const ORIGEM: Record<Lado4, string> = {dir: 'left center', esq: 'right center', cima: 'center bottom', baixo: 'center top', centro: 'center'};
const ANC_KIT = {dir: 'esq', esq: 'dir', cima: 'baixo', baixo: 'cima', centro: 'centro'} as const;

/** Etiqueta do canal: pílula escura com barrinha de acento (ou as variantes destaque, perigo, agua, clara). */
export const Rotulo: React.FC<{x: number; y: number; lado: Lado4; texto: string; sub?: string; ap: number; tam?: number; variante?: string; tema: Tema}> = ({
  x, y, lado, texto, sub, ap, tam = TAM_ETIQUETA, variante = 'normal', tema,
}) => {
  if (ap <= 0) return null;
  if (tema.etiqueta === 'amarela' && variante === 'normal') return <Etiqueta x={x} y={y} texto={texto} sub={sub} ap={ap} anc={ANC_KIT[lado]} tam={tam} />;
  const k = elastico(ap);
  const vs: Record<string, {bg: string; fg: string; sub: string; barra: string}> = {
    normal: {bg: tema.escuro, fg: '#FFFFFF', sub: tema.acento, barra: tema.acento},
    destaque: {bg: tema.acento, fg: tema.tinta, sub: 'rgba(0,0,0,0.62)', barra: ''},
    perigo: {bg: tema.perigo, fg: '#FFFFFF', sub: '#FFE2DF', barra: ''},
    agua: {bg: 'rgba(7,38,64,0.92)', fg: '#FFFFFF', sub: '#8BDCFF', barra: tema.agua},
    clara: {bg: '#FFFFFF', fg: tema.tinta, sub: '#5A6672', barra: tema.acento},
  };
  const v = vs[variante] ?? vs.normal;
  // posição em subpixel (NaTela): com left/top a etiqueta pulava de pixel em pixel e tremia sobre o mapa
  return (
    <NaTela x={x} y={y}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 'max-content',
          transform: `${TRANSL[lado]} scale(${0.55 + 0.45 * k})`,
          transformOrigin: ORIGEM[lado],
          opacity: clamp01(ap * 2.5),
          background: v.bg,
          color: v.fg,
          fontFamily: SAT_FONTE,
          fontWeight: 800,
          fontSize: tam,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          padding: `${tam * 0.22}px ${tam * 0.5}px ${tam * 0.18}px`,
          borderRadius: tam * 0.22,
          borderLeft: v.barra ? `${tam * 0.2}px solid ${v.barra}` : undefined,
          whiteSpace: 'nowrap',
          boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
          lineHeight: 1.15,
        }}
      >
        {texto}
        {sub && <span style={{fontWeight: 700, color: v.sub, textTransform: 'none', marginLeft: tam * 0.35}}>· {sub}</span>}
      </div>
    </NaTela>
  );
};

/** Legenda embaixo, numa faixa escura; trechos entre *asteriscos* saem na cor de acento. */
export const Faixa: React.FC<{texto: string; ap: number; tema: Tema; corTexto?: string; tam?: number}> = ({texto, ap, tema, corTexto = '#FFFFFF', tam = TAM_LEGENDA}) => {
  if (ap <= 0) return null;
  const k = saida(Math.min(1, ap * 1.6));
  const partes = texto.split('*');
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: Y_LEGENDA, transform: `translateY(${(1 - k) * 18 - 50}%)`, opacity: clamp01(ap * 2), textAlign: 'center'}}>
      <span
        style={{
          display: 'inline-block',
          maxWidth: 1700,
          background: tema.faixa || 'transparent',
          padding: tema.faixa ? `${tam * 0.26}px ${tam * 0.6}px` : 0,
          borderRadius: tam * 0.25,
          color: corTexto,
          fontFamily: SAT_FONTE,
          fontWeight: 900,
          fontSize: tam,
          letterSpacing: 1.5,
          textTransform: 'uppercase',
          lineHeight: 1.2,
          textShadow: tema.faixa ? '0 2px 6px rgba(0,0,0,0.45)' : '0 3px 12px rgba(0,0,0,0.9), 0 0 3px rgba(0,0,0,0.95)',
          boxShadow: tema.faixa ? '0 6px 24px rgba(0,0,0,0.35)' : undefined,
        }}
      >
        {partes.map((p, i) => (
          <span key={i} style={i % 2 ? {color: tema.acento} : undefined}>
            {p}
          </span>
        ))}
      </span>
    </div>
  );
};

const CantoM: React.FC<{texto: string; sub?: string; ap: number; tema: Tema}> = ({texto, sub, ap, tema}) => {
  if (ap <= 0) return null;
  const k = saida(ap);
  return (
    <div style={{position: 'absolute', left: 90, top: 70, opacity: k, transform: `translateX(${(1 - k) * -24}px)`, fontFamily: SAT_FONTE, textShadow: '0 3px 10px rgba(0,0,0,0.85)'}}>
      <div style={{fontWeight: 900, fontSize: 54, color: tema.acento, letterSpacing: 1}}>{texto}</div>
      {sub && <div style={{fontWeight: 800, fontSize: 24, color: '#FFFFFF', letterSpacing: 1, textTransform: 'uppercase', marginTop: 4}}>{sub}</div>}
    </div>
  );
};

const Capitulo: React.FC<{num?: string; texto: string; ap: number; tema: Tema}> = ({num, texto, ap, tema}) => {
  const k = saida(ap);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(4,10,20,0.86) 0%, rgba(4,10,20,0.6) 42%, rgba(4,10,20,0) 78%)', opacity: k}} />
      <div style={{position: 'absolute', left: 140, top: 540, transform: `translate(${(1 - k) * -40}px, -50%)`, opacity: k, fontFamily: SAT_FONTE}}>
        {num && <div style={{fontSize: 30, fontWeight: 800, color: tema.acento, letterSpacing: 6}}>CAPÍTULO {num}</div>}
        <div style={{fontSize: 84, fontWeight: 900, color: '#FFFFFF', lineHeight: 1.04, maxWidth: 1150, textTransform: 'uppercase', marginTop: 10, textShadow: '0 4px 18px rgba(0,0,0,0.6)'}}>{texto}</div>
        <div style={{width: 170 * saida(prog(ap, 0.3, 1)), height: 8, background: tema.acento, marginTop: 26, borderRadius: 4}} />
      </div>
    </AbsoluteFill>
  );
};

type Area4 = {x0: number; x1: number; y0: number; y1: number; rotulo: number; fonte: number};

const Barras: React.FC<{itens: ItemC[]; t: number; tema: Tema; a: Area4}> = ({itens, t, tema, a}) => {
  const max = Math.max(...itens.map((i) => i.num ?? 0), 1e-9);
  const h = Math.min(130, (a.y1 - a.y0) / Math.max(1, itens.length));
  const algum = itens.some((i) => i.destaque);
  const wMax = a.x1 - a.x0 - a.rotulo - a.fonte * 5;
  return (
    <>
      {itens.map((it, i) => {
        const p = saida(prog(t, it.t!, it.t! + 0.8));
        const ap = prog(t, it.t! - 0.1, it.t! + 0.25);
        if (ap <= 0) return null;
        const y = a.y0 + i * h + h / 2;
        const w = Math.max(6, ((it.num ?? 0) / max) * wMax * p);
        const c = cor(tema, it.cor, algum ? (it.destaque ? 'acento' : 'cinza') : 'acento');
        const fs = Math.min(a.fonte, h * 0.38);
        return (
          <div key={i} style={{opacity: ap, fontFamily: SAT_FONTE}}>
            <div style={{position: 'absolute', left: a.x0, top: y, transform: 'translateY(-50%)', width: a.rotulo - 28, textAlign: 'right', color: '#FFFFFF', fontWeight: 800, fontSize: fs, lineHeight: 1.05}}>{it.rotulo}</div>
            <div style={{position: 'absolute', left: a.x0 + a.rotulo, top: y - h * 0.27, width: w, height: h * 0.54, background: c, borderRadius: 8, boxShadow: '0 4px 14px rgba(0,0,0,0.4)'}} />
            <div style={{position: 'absolute', left: a.x0 + a.rotulo + w + 18, top: y, transform: 'translateY(-50%)', color: it.destaque || !algum ? tema.acento : '#FFFFFF', fontWeight: 900, fontSize: fs * 1.12, opacity: prog(p, 0.35, 1), whiteSpace: 'nowrap'}}>{it.valor}</div>
          </div>
        );
      })}
    </>
  );
};

const Lista: React.FC<{itens: ItemC[]; t: number; tema: Tema; a: Area4}> = ({itens, t, tema, a}) => {
  const h = Math.min(120, (a.y1 - a.y0) / Math.max(1, itens.length));
  return (
    <>
      {itens.map((it, i) => {
        const ap = saida(prog(t, it.t!, it.t! + 0.4));
        if (ap <= 0) return null;
        const y = a.y0 + i * h + h / 2;
        return (
          <div key={i} style={{opacity: ap, fontFamily: SAT_FONTE, transform: `translateX(${(1 - ap) * 30}px)`}}>
            <div style={{position: 'absolute', left: a.x0, top: y, transform: 'translateY(-50%)', color: '#FFFFFF', fontWeight: 800, fontSize: a.fonte}}>{it.rotulo}</div>
            <div style={{position: 'absolute', right: W - a.x1, top: y, transform: 'translateY(-50%)', color: it.destaque ? tema.acento : '#FFFFFF', fontWeight: 900, fontSize: a.fonte * 1.12}}>{it.valor}</div>
            <div style={{position: 'absolute', left: a.x0, width: a.x1 - a.x0, top: y + h / 2 - 1, height: 2, background: 'rgba(255,255,255,0.12)'}} />
          </div>
        );
      })}
    </>
  );
};

const Tempo: React.FC<{itens: ItemC[]; t: number; tema: Tema}> = ({itens, t, tema}) => {
  const n = itens.length;
  const xa = 230;
  const xb = 1690;
  const y = 600;
  const xs = itens.map((_, i) => (n === 1 ? (xa + xb) / 2 : xa + ((xb - xa) * i) / (n - 1)));
  let fim = xs[0];
  itens.forEach((it, i) => {
    if (i > 0) fim = Math.max(fim, xs[i - 1] + (xs[i] - xs[i - 1]) * saida(prog(t, it.t! - 0.6, it.t!)));
  });
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <line x1={xa - 40} y1={y} x2={xb + 40} y2={y} stroke="rgba(255,255,255,0.16)" strokeWidth={6} strokeLinecap="round" />
        <line x1={xs[0]} y1={y} x2={fim} y2={y} stroke={tema.acento} strokeWidth={6} strokeLinecap="round" />
        {itens.map((it, i) => {
          const k = elastico(prog(t, it.t!, it.t! + 0.45));
          return k > 0 ? <circle key={i} cx={xs[i]} cy={y} r={15 * k} fill={it.destaque ? tema.acento : '#FFFFFF'} stroke={tema.tinta} strokeWidth={3} /> : null;
        })}
      </svg>
      {itens.map((it, i) => {
        const ap = saida(prog(t, it.t!, it.t! + 0.45));
        if (ap <= 0) return null;
        return (
          <div key={i} style={{opacity: ap, fontFamily: SAT_FONTE}}>
            <div style={{position: 'absolute', left: xs[i], top: y - 42, transform: `translate(-50%, -100%) translateY(${(1 - ap) * 12}px)`, color: tema.acento, fontWeight: 900, fontSize: 60, whiteSpace: 'nowrap'}}>{it.valor}</div>
            <div style={{position: 'absolute', left: xs[i], top: y + 42, transform: 'translateX(-50%)', width: 320, textAlign: 'center', color: '#FFFFFF', fontWeight: 800, fontSize: 30, lineHeight: 1.15}}>{it.rotulo}</div>
          </div>
        );
      })}
    </>
  );
};

const CartaoM: React.FC<{fx: FxC; t: number; ap: number; tema: Tema}> = ({fx, t, ap, tema}) => {
  const k = saida(ap);
  const itens = fx.itens ?? [];
  const tela = (fx.estilo ?? 'tela') === 'tela';
  if (!tela) {
    const x0 = fx.estilo === 'esq' ? 70 : W - 70 - 600;
    const a: Area4 = {x0: x0 + 34, x1: x0 + 600 - 34, y0: 290, y1: 820, rotulo: 210, fonte: 30};
    return (
      <AbsoluteFill style={{opacity: clamp01(ap * 1.8)}}>
        <div style={{position: 'absolute', left: x0, top: 150, width: 600, height: 720, background: 'rgba(9,19,33,0.86)', borderRadius: 18, boxShadow: '0 10px 40px rgba(0,0,0,0.5)', transform: `translateY(${(1 - k) * 20}px)`}} />
        <div style={{position: 'absolute', left: x0 + 34, top: 186, width: 532, fontFamily: SAT_FONTE}}>
          <div style={{fontWeight: 900, fontSize: 36, color: tema.acento, letterSpacing: 1, lineHeight: 1.1}}>{fx.titulo}</div>
          {fx.sub && <div style={{fontWeight: 700, fontSize: 22, color: '#C9D5E2', marginTop: 8}}>{fx.sub}</div>}
        </div>
        {fx.modo === 'lista' ? <Lista itens={itens} t={t} tema={tema} a={a} /> : <Barras itens={itens} t={t} tema={tema} a={a} />}
      </AbsoluteFill>
    );
  }
  const a: Area4 = {x0: 250, x1: 1670, y0: 330, y1: 900, rotulo: 430, fonte: 40};
  return (
    <AbsoluteFill style={{opacity: clamp01(ap * 1.8)}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 35%, #13263F 0%, #0B1729 72%)'}} />
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: 0.07}}>
        {Array.from({length: 25}, (_, i) => (
          <line key={`v${i}`} x1={i * 80} y1={0} x2={i * 80} y2={H} stroke="#fff" strokeWidth={1} />
        ))}
        {Array.from({length: 14}, (_, i) => (
          <line key={`h${i}`} x1={0} y1={i * 80} x2={W} y2={i * 80} stroke="#fff" strokeWidth={1} />
        ))}
      </svg>
      <div style={{position: 'absolute', top: 110, left: 0, right: 0, textAlign: 'center', fontFamily: SAT_FONTE, transform: `translateY(${(1 - k) * -20}px)`}}>
        <div style={{fontWeight: 900, fontSize: 64, color: tema.acento, letterSpacing: 2, textTransform: 'uppercase'}}>{fx.titulo}</div>
        {fx.sub && <div style={{fontWeight: 700, fontSize: 28, color: '#D8E2EE', marginTop: 10}}>{fx.sub}</div>}
      </div>
      {fx.modo === 'tempo' ? <Tempo itens={itens} t={t} tema={tema} /> : fx.modo === 'lista' ? <Lista itens={itens} t={t} tema={tema} a={{...a, x0: 420, x1: 1500}} /> : <Barras itens={itens} t={t} tema={tema} a={a} />}
    </AbsoluteFill>
  );
};

const estiloLinha = (tema: Tema, estilo: string | undefined, c: string | undefined): {e: EstiloLinha; cor?: string} => {
  switch (estilo ?? 'destaque') {
    case 'brilho':
      return {e: 'costa', cor: c ? cor(tema, c, '#FFE07A') : undefined};
    case 'branca':
      return {e: 'branca', cor: c ? cor(tema, c, '#FFFFFF') : undefined};
    case 'tracejada':
      return {e: 'tracejada', cor: c ? cor(tema, c, '#FFFFFF') : undefined};
    case 'rio':
      return {e: 'rio', cor: c ? cor(tema, c, '#DDF4FF') : undefined};
    case 'fronteira':
      return {e: 'fronteira', cor: c ? cor(tema, c, '#FFFFFF') : undefined};
    case 'perigo':
    case 'vermelha':
      return {e: 'vermelha', cor: tema.perigo};
    default:
      return {e: 'amarela', cor: cor(tema, c, 'acento')};
  }
};

const encurtar = (a: Pt, b: Pt, d: number): [Pt, Pt] => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const ux = (b[0] - a[0]) / L;
  const uy = (b[1] - a[1]) / L;
  const k = Math.min(d, L / 3);
  return [
    [a[0] + ux * k, a[1] + uy * k],
    [b[0] - ux * k, b[1] - uy * k],
  ];
};

/** Rotação na esfera: fração k (0..1) do giro dado pelo quatérnio q = [w, x, y, z]; devolve (lon, lat) → (lon, lat) girados. */
const girador = (q: [number, number, number, number], k: number) => {
  let [w, x, y, z] = q;
  if (w < 0) [w, x, y, z] = [-w, -x, -y, -z];
  const ang = 2 * Math.acos(Math.min(1, w)) * k;
  const s = Math.sqrt(x * x + y * y + z * z) || 1;
  const [ax, ay, az] = [x / s, y / s, z / s];
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  const R = Math.PI / 180;
  return (lon: number, lat: number): [number, number] => {
    const cl = Math.cos(lat * R);
    const v = [cl * Math.cos(lon * R), cl * Math.sin(lon * R), Math.sin(lat * R)];
    const d = ax * v[0] + ay * v[1] + az * v[2];
    const cx = ay * v[2] - az * v[1];
    const cy = az * v[0] - ax * v[2];
    const cz = ax * v[1] - ay * v[0];
    const r0 = v[0] * c + cx * sn + ax * d * (1 - c);
    const r1 = v[1] * c + cy * sn + ay * d * (1 - c);
    const r2 = v[2] * c + cz * sn + az * d * (1 - c);
    return [Math.atan2(r1, r0) / R, Math.asin(Math.max(-1, Math.min(1, r2))) / R];
  };
};

type Props = {fx: FxC; t: number; cam: Camera; P: Proj; geo: Geo; tema: Tema};

export const Efeito: React.FC<Props> = ({fx, t, cam, P, geo, tema}) => {
  const v = 1 - prog(t, fx.ate - fx.sai, fx.ate);
  const ap = prog(t, fx.de, fx.de + fx.entra);
  if (v <= 0.001 || t < fx.de) return null;
  const pp = (pts: [number, number][]) => pts.map(([lo, la]) => P(lo, la));
  switch (fx.tipo) {
    case 'etiqueta': {
      const [x, y] = P(fx.pos![0], fx.pos![1]);
      const lado = fx.lado ?? 'dir';
      const g = fx.ponto === false ? 8 : GAP_ETIQUETA;
      const ax = x + (fx.dx ?? 0) + (lado === 'dir' ? g : lado === 'esq' ? -g : 0);
      const ay = y + (fx.dy ?? 0) + (lado === 'cima' ? -g : lado === 'baixo' ? g : 0);
      return (
        <AbsoluteFill style={{opacity: v}}>
          {fx.ponto !== false && <Ponto x={x} y={y} ap={ap} cor={fx.variante === 'perigo' ? tema.perigo : fx.variante === 'agua' ? tema.agua : tema.acento} pulso={fx.pulso ? t * 0.9 : undefined} />}
          <Rotulo x={ax} y={ay} lado={lado} texto={fx.texto!} sub={fx.sub} ap={prog(t, fx.de + 0.08, fx.de + fx.entra + 0.08)} tam={fx.tam} variante={fx.variante} tema={tema} />
        </AbsoluteFill>
      );
    }
    case 'ponto': {
      const [x, y] = P(fx.pos![0], fx.pos![1]);
      return (
        <AbsoluteFill style={{opacity: v}}>
          <Ponto x={x} y={y} ap={ap} cor={cor(tema, fx.cor, 'acento')} raio={fx.raio ?? 7} pulso={fx.pulso ? t * 0.9 : undefined} />
        </AbsoluteFill>
      );
    }
    case 'forma': {
      const g = geo.formas[fx.forma!];
      if (!g) return null;
      if (g.tipo === 'img') return <ImgGeo cam={cam} arq={g.arq} lim={g} opacidade={saida(ap) * v * (fx.opac ?? 0.92)} estilo={fx.estilo === 'nenhum' ? undefined : {filter: BORDA_REALCE}} />;
      const e = estiloLinha(tema, fx.estilo, fx.cor);
      const fluxo = fx.fluxo ? t * 1.2 : undefined;
      if (g.tipo === 'linha') {
        return (
          <AbsoluteFill style={{opacity: v}}>
            {g.linhas.map((l, i) => (
              <Linha key={i} pts={pp(l)} p={saida(ap)} estilo={e.e} cor={e.cor} larg={fx.larg} fluxo={fluxo} />
            ))}
          </AbsoluteFill>
        );
      }
      const aneis = g.aneis.map(pp);
      const preench = fx.preencher ? cor(tema, fx.preencher, 'acento') : undefined;
      return (
        <AbsoluteFill style={{opacity: v}}>
          {preench && <Area pts={aneis} cor={preench} opacidade={(fx.opac ?? 0.28) * prog(t, fx.de + fx.entra * 0.5, fx.de + fx.entra + 0.4)} />}
          {fx.estilo !== 'nenhum' && aneis.map((a, i) => <Linha key={i} pts={a} p={saida(ap)} estilo={e.e} cor={e.cor} larg={fx.larg} fechar />)}
        </AbsoluteFill>
      );
    }
    case 'desliza': {
      // gira a forma na esfera, de 0 até `quat`, em `entra` segundos (tamanho real em qualquer latitude)
      const g = geo.formas[fx.forma!];
      if (!g || g.tipo !== 'poligono' || !fx.quat) return null;
      const k = suave(prog(t, fx.de, fx.de + fx.entra));
      const giro = girador(fx.quat, k);
      const aneis = g.aneis.map((a) => a.map(([lo, la]) => {
        const [lo2, la2] = giro(lo, la);
        return P(lo2, la2);
      }));
      const e = estiloLinha(tema, fx.estilo ?? 'branca', fx.cor);
      const preench = cor(tema, fx.preencher ?? 'acento', 'acento');
      const ent = prog(t, fx.de - 0.4, fx.de + 0.2);
      return (
        <AbsoluteFill style={{opacity: v * ent}}>
          <Area pts={aneis} cor={preench} opacidade={fx.opac ?? 0.75} />
          {aneis.map((a, i) => <Linha key={i} pts={a} p={1} estilo={e.e} cor={e.cor} larg={fx.larg ?? 2} fechar />)}
        </AbsoluteFill>
      );
    }
    case 'foco': {
      const g = geo.formas[fx.forma!];
      if (!g || g.tipo !== 'poligono') return null;
      const d = `M-60,-60H${W + 60}V${H + 60}H-60Z ` + g.aneis.map((a) => caminho(pp(a), true)).join(' ');
      return (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: v * saida(ap)}}>
          <path d={d} fill={`rgba(3,9,18,${fx.opac ?? 0.55})`} fillRule="evenodd" />
        </svg>
      );
    }
    case 'seta': {
      const [a, b] = encurtar(P(fx.pos![0], fx.pos![1]), P(fx.para![0], fx.para![1]), 18);
      return <Seta a={a} b={b} p={saida(ap)} curv={fx.curv ?? 0.2} cor={cor(tema, fx.cor, 'branco')} larg={fx.larg ?? 5} opacidade={v} />;
    }
    case 'rota': {
      const pts = curva(pp(fx.pts!), 10);
      const p = saida(ap);
      const e = estiloLinha(tema, fx.estilo, fx.cor);
      const parte = cortar(pts, Math.max(0.002, p));
      const fim = parte[parte.length - 1];
      const ant = parte[Math.max(0, parte.length - 4)];
      return (
        <AbsoluteFill style={{opacity: v}}>
          <Linha pts={pts} p={p} estilo={e.e} cor={e.cor} larg={fx.larg} fluxo={fx.fluxo ? t * 1.2 : undefined} />
          {fx.icone && <Icone nome={fx.icone} x={fim[0]} y={fim[1] - 6} esc={0.75} ap={prog(t, fx.de, fx.de + 0.3)} espelho={fim[0] < ant[0] - 0.5} t={t} />}
        </AbsoluteFill>
      );
    }
    case 'regua': {
      const a = P(fx.pos![0], fx.pos![1]);
      const b = P(fx.para![0], fx.para![1]);
      const [a2, b2] = encurtar(a, b, 12);
      return (
        <AbsoluteFill style={{opacity: v}}>
          <Linha pts={[a2, b2]} p={saida(ap)} estilo="tracejada" larg={3.2} />
          <Rotulo x={(a[0] + b[0]) / 2} y={(a[1] + b[1]) / 2} lado="centro" texto={fx.texto!} ap={prog(t, fx.de + fx.entra * 0.6, fx.de + fx.entra + 0.3)} tema={tema} />
        </AbsoluteFill>
      );
    }
    case 'circulo': {
      const [x, y] = P(fx.pos![0], fx.pos![1]);
      const r = (fx.km ?? 10) * pxPorKm(cam, fx.pos![1]);
      const c = cor(tema, fx.cor, 'acento');
      return (
        <AbsoluteFill style={{opacity: v}}>
          <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
            <circle cx={x} cy={y} r={r} fill={c} opacity={0.12 * saida(ap)} />
          </svg>
          <Anel x={x} y={y} r={r} p={ap} cor={c} larg={4} />
          {fx.texto && <Rotulo x={x} y={y - r - 12} lado="cima" texto={fx.texto} ap={prog(t, fx.de + 0.5, fx.de + 0.95)} tema={tema} />}
        </AbsoluteFill>
      );
    }
    case 'anel': {
      const [x, y] = P(fx.pos![0], fx.pos![1]);
      return <Anel x={x} y={y} r={fx.raio ?? 34} p={ap} cor={cor(tema, fx.cor, 'acento')} opacidade={v} />;
    }
    case 'icone': {
      let x = fx.x ?? W / 2;
      let y = fx.y ?? H / 2;
      let espelho = fx.espelho;
      if (fx.pos) [x, y] = P(fx.pos[0], fx.pos[1]);
      if (fx.pos && fx.para) {
        const [bx, by] = P(fx.para[0], fx.para[1]);
        const u = suave(prog(t, fx.de + 0.3, fx.ate - fx.sai));
        espelho = espelho ?? bx < x;
        x = lerp(x, bx, u);
        y = lerp(y, by, u);
      }
      return (
        <AbsoluteFill style={{opacity: v}}>
          <Icone nome={fx.nome!} x={x + (fx.dx ?? 0)} y={y + (fx.dy ?? 0)} esc={fx.esc ?? 1} ap={ap} espelho={espelho} cor={fx.cor ? cor(tema, fx.cor, '#FFFFFF') : undefined} t={t} />
        </AbsoluteFill>
      );
    }
    case 'numero':
    case 'nota': {
      let x = fx.x ?? W / 2;
      let y = fx.y ?? 300;
      if (fx.pos) [x, y] = P(fx.pos[0], fx.pos[1]);
      x += fx.dx ?? 0;
      y += fx.dy ?? 0;
      return (
        <AbsoluteFill style={{opacity: v}}>
          {fx.tipo === 'numero' ? (
            <Numero x={x} y={y} valor={fx.texto ?? ''} sub={fx.sub} ap={ap} anc="centro" tam={fx.tam ?? 70} cor={cor(tema, fx.cor, 'acento')} />
          ) : (
            <Nota x={x} y={y} texto={fx.texto ?? ''} ap={ap} anc="centro" tam={fx.tam ?? 28} cor={cor(tema, fx.cor, 'branco')} />
          )}
        </AbsoluteFill>
      );
    }
    case 'legenda':
      return (
        <AbsoluteFill style={{opacity: v}}>
          <Faixa texto={fx.texto!} ap={ap} tema={tema} corTexto={fx.cor ? cor(tema, fx.cor, '#FFFFFF') : '#FFFFFF'} />
        </AbsoluteFill>
      );
    case 'canto':
      return (
        <AbsoluteFill style={{opacity: v}}>
          <CantoM texto={fx.texto!} sub={fx.sub} ap={ap} tema={tema} />
        </AbsoluteFill>
      );
    case 'capitulo':
      return (
        <AbsoluteFill style={{opacity: v}}>
          <Capitulo num={fx.num} texto={fx.texto!} ap={ap} tema={tema} />
        </AbsoluteFill>
      );
    case 'cartao':
      return (
        <AbsoluteFill style={{opacity: v}}>
          <CartaoM fx={fx} t={t} ap={ap} tema={tema} />
        </AbsoluteFill>
      );
    case 'veu':
      return <Veu op={(fx.opac ?? 0.3) * saida(ap) * v} />;
    case 'animacao':
      return (
        <AbsoluteFill style={{opacity: v * saida(ap)}}>
          {(() => {
            const A = ANIMACOES_MAPA[fx.nome ?? ''];
            return A ? <A t={t} de={fx.de} itens={fx.itens ?? []} /> : null;
          })()}
        </AbsoluteFill>
      );
    case 'revela':
      return <Revela fx={fx} t={t} cam={cam} geo={geo} tema={tema} idx={Math.round(fx.de * 1000)} />;
    case 'carimbo':
      return <Carimbo fx={fx} t={t} tema={tema} idx={Math.round(fx.de * 1000)} />;
    default:
      return null;
  }
};

// Peças de estilo (07/12/2026, do estilo "VidRush"): gráficos sem painel, por cima da imagem, com a fonte, a cor e o
// movimento do estilo do vídeo (estilos.ts / estilos.json). Também ficam aqui as versões de etiqueta, numero, barras e
// lista que Video.tsx usa no lugar das originais quando o vídeo tem estilo (as originais, em pecas.tsx, não mudam).
import {AbsoluteFill} from 'remotion';
import {elastico, prog, saida, suave} from './anim';
import {depois, E, entra, FADE, letras, veuEm} from './estilos';
import {fmt, K} from './pecas';
import {FPS} from './tempo';

const SOMBRA = '0 3px 18px rgba(0,0,0,0.55), 0 1px 3px rgba(0,0,0,0.45)';

/** Cor com transparência (só para hex #RRGGBB; outra escrita volta como veio). */
const alfa = (cor: string, a: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(cor);
  if (!m) return cor;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

const caixa = () => ({textTransform: E.caixaAlta ? ('uppercase' as const) : ('none' as const), letterSpacing: E.caixaAlta ? 1 : 0});

/**
 * Texto que a máquina de escrever bate letra por letra (nos outros movimentos, aparece inteiro). O que falta bater fica
 * transparente, para a linha não pular enquanto as letras entram.
 */
const Bate: React.FC<{texto: string; t: number; e: number}> = ({texto, t, e}) => {
  const n = letras(texto, t, e);
  if (n >= texto.length) return <>{texto}</>;
  return (
    <>
      <span>{texto.slice(0, n)}</span>
      <span style={{opacity: 0}}>{texto.slice(n)}</span>
    </>
  );
};

/** Linhas da grade quadriculada (células de `cel` px, centradas na tela). */
const linhasGrade = (g: {cel: number; opac: number}) => {
  const c = `rgba(255,255,255,${g.opac})`;
  return {
    backgroundImage: `linear-gradient(to right, ${c} 1.5px, transparent 1.5px), linear-gradient(to bottom, ${c} 1.5px, transparent 1.5px)`,
    backgroundSize: `${g.cel}px ${g.cel}px`,
    backgroundPosition: `${(1920 % g.cel) / 2}px ${(1080 % g.cel) / 2}px`,
  };
};

/** Grão de filme (o "arquivo"): ruído que troca a cada quadro, entre 6 sementes. */
const Grao: React.FC<{t: number; opac: number}> = ({t, opac}) => {
  const s = Math.floor(t * FPS) % 6;
  return (
    <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, opacity: opac, mixBlendMode: 'overlay'}}>
      <filter id={`grao-estilo-${s}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={s} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width={1920} height={1080} filter={`url(#grao-estilo-${s})`} />
    </svg>
  );
};

/**
 * Véu e grade sobre o vídeo, entre o fundo e as peças: entram com as peças de estilo (as janelas que o compilar
 * calcula) e saem com elas. Com "grade": "sempre", a grade fica no vídeo inteiro.
 */
export const VeuEstilo: React.FC<{t: number; janelas: [number, number][]; sempre?: boolean}> = ({t, janelas, sempre = false}) => {
  const v = veuEm(t, janelas);
  const g = sempre ? 1 : v;
  if (v <= 0 && !(sempre && E.grade)) return null;
  return (
    <AbsoluteFill>
      {v > 0 && <AbsoluteFill style={{backgroundColor: `rgba(0,0,0,${E.veu * v})`}} />}
      {v > 0 && <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.45) 100%)', opacity: v}} />}
      {E.grade && g > 0 && <AbsoluteFill style={{...linhasGrade(E.grade), opacity: g}} />}
      {E.grao > 0 && v > 0 && <Grao t={t} opac={E.grao * v * 2.5} />}
    </AbsoluteFill>
  );
};

/** Cartela opaca em tela cheia (a `cifra`, ou qualquer peça de estilo com "tela": true): cor de tela do estilo, grade e grão. */
const FundoTela: React.FC<{t: number; em: number; ate: number}> = ({t, em, ate}) => {
  const a = Math.min(prog(t, em, em + (E.mov === 'lento' ? 0.5 : 0.1)), 1 - prog(t, ate - FADE[E.mov], ate));
  return (
    <AbsoluteFill style={{opacity: a, backgroundColor: E.tela}}>
      {E.gradeTela && <AbsoluteFill style={linhasGrade(E.gradeTela)} />}
      <AbsoluteFill style={{background: `radial-gradient(ellipse at center, ${alfa(E.destaque, 0.13)} 0%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.5) 100%)`}} />
      {E.grao > 0 && <Grao t={t} opac={E.grao * 2.5} />}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ peças novas */

/** Título-conceito: a palavra grande na cor do estilo, com barra e uma frase de explicação ("LARDER", "THERMAL MASS"). */
export const Conceito: React.FC<{t: number; em: number; ate: number; texto: string; sub?: string; lado?: 'esquerda' | 'centro'; x?: number; y?: number; tam?: number; cor?: string; tela?: boolean}> = ({
  t, em, ate, texto, sub, lado = 'esquerda', x, y, tam = 140, cor, tela = false,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const centro = lado === 'centro';
  // no "arquivo", a tarja corre da esquerda e o texto é batido em cima dela
  const eTxt = E.tarjaTitulo ? em + 0.3 : em;
  const kTarja = saida(prog(t, em, em + 0.3));
  const m1 = entra(t, em, ate);
  const e2 = depois(eTxt, texto);
  const m2 = entra(t, e2, ate);
  const barra = E.mov === 'maquina' ? 1 : saida(prog(t, e2, e2 + 0.35));
  const corTitulo = E.tarjaTitulo ? E.sobreDestaque : cor ?? (centro ? E.branco : E.destaque);
  return (
    <>
      {tela && <FundoTela t={t} em={em} ate={ate} />}
      <div
        style={{
          position: 'absolute', left: x ?? (centro ? 960 : 250), top: y ?? (centro ? 650 : 360), transform: centro ? 'translateX(-50%)' : undefined,
          display: 'flex', flexDirection: 'column', alignItems: centro ? 'center' : 'flex-start', width: centro ? 1600 : 1400,
        }}
      >
        <div
          style={{
            opacity: m1.a, transform: `translateY(${m1.dy}px) scale(${m1.s})`, transformOrigin: centro ? '50% 100%' : '0% 100%',
            fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: tam, lineHeight: 1.02, color: corTitulo, ...caixa(), textAlign: centro ? 'center' : 'left',
            textShadow: E.tarjaTitulo ? 'none' : SOMBRA,
            ...(E.tarjaTitulo ? {backgroundColor: E.destaque, padding: `${tam * 0.08}px ${tam * 0.18}px ${tam * 0.02}px`, clipPath: `inset(0 ${(1 - kTarja) * 100}% 0 0)`} : {}),
          }}
        >
          <Bate texto={texto} t={t} e={eTxt} />
        </div>
        {sub &&
          (centro ? (
            <div style={{opacity: m2.a, transform: `translateY(${m2.dy}px)`, marginTop: 16, fontFamily: E.texto, fontWeight: E.pesoTexto, fontSize: 40, lineHeight: 1.25, color: E.apagado, textShadow: SOMBRA, textAlign: 'center', maxWidth: 1400}}>
              <Bate texto={sub} t={t} e={e2} />
            </div>
          ) : (
            <div style={{display: 'flex', marginTop: 18, opacity: m2.a, transform: `translateY(${m2.dy}px)`}}>
              <div style={{flexShrink: 0, width: E.mov === 'lento' ? 3 : 6, backgroundColor: E.destaque, transform: `scaleY(${barra})`, transformOrigin: '50% 0%', boxShadow: E.mov === 'seco' ? `0 0 14px ${alfa(E.destaque, 0.6)}` : undefined}} />
              <div style={{marginLeft: 26, maxWidth: 1150, fontFamily: E.texto, fontWeight: E.pesoTexto, fontSize: 44, lineHeight: 1.24, color: E.branco, textShadow: SOMBRA}}>
                <Bate texto={sub} t={t} e={e2} />
              </div>
            </div>
          ))}
      </div>
    </>
  );
};

/** Linha do tempo sobre o vídeo: título no alto, linha que se desenha e pontos com rótulo e descrição. */
export const LinhaTempo: React.FC<{t: number; em: number; ate: number; titulo?: string; pontos: {rotulo: string; sub?: string; em?: number}[]; y?: number; tela?: boolean}> = ({
  t, em, ate, titulo, pontos, y = 565, tela = false,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const n = pontos.length;
  const x0 = n > 4 ? 190 : 250;
  const xs = pontos.map((_, i) => (n === 1 ? 960 : x0 + (i * (1920 - 2 * x0)) / (n - 1)));
  const larg = n > 1 ? Math.min(340, (1920 - 2 * x0) / (n - 1) - 40) : 600;
  const mt = entra(t, em, ate);
  const eLinha = titulo ? depois(em, titulo) - (E.mov === 'seco' ? 0.2 : 0) : em;
  const kl = (E.mov === 'lento' ? suave : saida)(prog(t, eLinha, eLinha + (E.mov === 'lento' ? 1 : 0.45)));
  const fim = 1 - prog(t, ate - FADE[E.mov], ate);
  const passo = E.mov === 'lento' ? 0.45 : E.mov === 'maquina' ? 0.35 : 0.22;
  return (
    <>
      {tela && <FundoTela t={t} em={em} ate={ate} />}
      {titulo && (
        <div style={{position: 'absolute', left: 160, right: 160, top: 120, textAlign: 'center', opacity: mt.a, transform: `translateY(${mt.dy}px)`, fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: 76, lineHeight: 1.05, color: E.branco, ...caixa(), textShadow: SOMBRA}}>
          <Bate texto={titulo} t={t} e={em} />
        </div>
      )}
      <div style={{position: 'absolute', left: 115, top: y - 2, height: E.mov === 'lento' ? 2 : 4, width: 1690 * kl, backgroundColor: E.destaque, opacity: fim, boxShadow: E.mov === 'seco' ? `0 0 12px ${alfa(E.destaque, 0.7)}` : undefined}} />
      {pontos.map((p, i) => {
        const e = p.em ?? eLinha + 0.3 + i * passo;
        if (t < e) return null;
        const a = prog(t, e, e + (E.mov === 'lento' ? 0.5 : 0.12)) * fim;
        const pulo = E.mov === 'seco' ? elastico(prog(t, e, e + 0.4)) : suave(prog(t, e, e + 0.6));
        const ms = entra(t, e + 0.15, ate);
        return (
          <div key={i} style={{position: 'absolute', left: xs[i] - larg / 2, width: larg, top: 0}}>
            <div
              style={{
                position: 'absolute', left: larg / 2 - 13, top: y - 83, width: 26, height: 26, borderRadius: E.tarja === 'faixa' ? 2 : 13, backgroundColor: E.destaque,
                opacity: a, transform: `translateY(${(1 - pulo) * -24}px) scale(${0.4 + 0.6 * pulo})`, boxShadow: `0 0 18px ${alfa(E.destaque, 0.8)}`,
              }}
            />
            <div style={{position: 'absolute', left: 0, width: larg, top: y - 54, height: 46, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', opacity: a, fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: 44, lineHeight: 1, color: E.branco, ...caixa(), textShadow: SOMBRA, whiteSpace: 'nowrap'}}>
              <Bate texto={p.rotulo} t={t} e={e} />
            </div>
            {p.sub && (
              <div style={{position: 'absolute', left: 0, width: larg, top: y + 22, textAlign: 'center', opacity: ms.a, transform: `translateY(${ms.dy}px)`, fontFamily: E.texto, fontWeight: Math.min(E.pesoTexto, 600), fontSize: 26, lineHeight: 1.22, color: E.apagado, textShadow: SOMBRA}}>
                <Bate texto={p.sub} t={t} e={depois(e, p.rotulo)} />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

/** A frase que resume, centralizada, com marca-texto numa das linhas (a última, se não disser `realce`). */
export const Impacto: React.FC<{t: number; em: number; ate: number; linhas: string[]; realce?: number; tam?: number; y?: number; tela?: boolean}> = ({
  t, em, ate, linhas, realce, tam = 68, y = 540, tela = false,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const r = (realce ?? linhas.length) - 1;
  const es: number[] = [];
  linhas.forEach((_, i) => es.push(i === 0 ? em : E.mov === 'maquina' ? depois(es[i - 1], linhas[i - 1]) - 0.1 : es[i - 1] + (E.mov === 'lento' ? 0.5 : 0.25)));
  return (
    <>
      {tela && <FundoTela t={t} em={em} ate={ate} />}
      <div style={{position: 'absolute', left: 120, right: 120, top: y, transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        {linhas.map((l, i) => {
          const m = entra(t, es[i], ate);
          const k = i !== r ? 0 : E.mov === 'maquina' ? prog(t, es[i] - 0.05, es[i] + 0.25) : saida(prog(t, es[i] + 0.15, es[i] + 0.5));
          const marcado = i === r && k > 0.5;
          return (
            <div
              key={i}
              style={{
                opacity: m.a, transform: `translateY(${m.dy}px) scale(${m.s})`, padding: '2px 22px', textAlign: 'center',
                fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: tam, lineHeight: 1.15, fontStyle: E.italicoImpacto ? 'italic' : 'normal', ...caixa(),
                color: marcado ? E.sobreDestaque : E.branco, textShadow: marcado ? 'none' : SOMBRA,
                background: i === r ? `linear-gradient(90deg, ${E.destaque} ${k * 100}%, rgba(0,0,0,0) ${k * 100}%)` : undefined,
              }}
            >
              <Bate texto={l} t={t} e={es[i]} />
            </div>
          );
        })}
      </div>
    </>
  );
};

/** Número grande em tela cheia sobre a grade escura ("£300-400 / PER SURROUND NOW"); número conta até o valor, texto aparece como está. */
export const Cifra: React.FC<{t: number; em: number; ate: number; valor: number | string; prefixo?: string; sufixo?: string; rotulo?: string; conta?: number; tam?: number; y?: number; tela?: boolean}> = ({
  t, em, ate, valor, prefixo = '', sufixo = '', rotulo, conta = 1.1, tam = 230, y = 520, tela = true,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const e = tela ? em + 0.45 : em;
  const fim = 1 - prog(t, ate - FADE[E.mov], ate);
  const pulo = E.mov === 'seco' ? elastico(prog(t, e, e + 0.45)) : E.mov === 'lento' ? suave(prog(t, e, e + 0.8)) : 1;
  const a = prog(t, e, e + (E.mov === 'lento' ? 0.6 : 0.1)) * fim;
  const ehNumero = typeof valor === 'number';
  const eR = depois(e, ehNumero ? '' : String(valor)) - (E.mov === 'seco' ? 0.15 : 0);
  const mr = entra(t, eR, ate);
  return (
    <>
      {tela && <FundoTela t={t} em={em} ate={ate} />}
      <div style={{position: 'absolute', left: 0, right: 0, top: y, transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <div style={{opacity: a, transform: `scale(${0.85 + 0.15 * pulo})`, fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: tam, lineHeight: 1, color: E.destaque, whiteSpace: 'nowrap', letterSpacing: E.caixaAlta ? 2 : 0, textShadow: E.mov === 'seco' ? `0 0 50px ${alfa(E.destaque, 0.35)}` : SOMBRA}}>
          {ehNumero ? `${prefixo}${fmt((valor as number) * saida(prog(t, e, e + conta)))}${sufixo}` : <Bate texto={String(valor)} t={t} e={e} />}
        </div>
        {rotulo && (
          <div style={{marginTop: Math.round(tam * (E.caixaAlta ? 0.08 : 0.16)), opacity: mr.a, transform: `translateY(${mr.dy}px)`, fontFamily: E.texto, fontWeight: Math.max(E.pesoTexto, 700), fontSize: 38, letterSpacing: 4, textTransform: 'uppercase', color: E.branco, textShadow: SOMBRA, textAlign: 'center', maxWidth: 1500}}>
            <Bate texto={rotulo} t={t} e={eR} />
          </div>
        )}
      </div>
    </>
  );
};

/** Tarja num canto, acima da legenda: pílula (grade), filete (editorial) ou faixa (arquivo); `antes` vai na frente, mais apagado (ex.: "04:52"). */
export const Tarja: React.FC<{t: number; em: number; ate: number; texto: string; antes?: string; canto?: string; tam?: number}> = ({t, em, ate, texto, antes, canto = 'inferior-esquerdo', tam = 40}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const dir = canto.endsWith('direito');
  const cima = canto.startsWith('superior');
  const fim = 1 - prog(t, ate - FADE[E.mov], ate);
  const k = E.mov === 'lento' ? suave(prog(t, em, em + 0.7)) : saida(prog(t, em, em + 0.35));
  const pos = {...(dir ? {right: 90} : {left: 90}), top: cima ? 90 : 770};
  const conteudo = (
    <>
      {antes && <span style={{opacity: 0.78}}>{`${antes}  ·  `}</span>}
      <Bate texto={texto} t={t} e={em + 0.3} />
    </>
  );
  const letra = {fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: tam, lineHeight: 1.1, ...caixa(), whiteSpace: 'pre' as const};
  if (E.tarja === 'filete') {
    return (
      <div style={{position: 'absolute', ...pos, opacity: k * fim, transform: `translateY(${(1 - k) * 14}px)`, display: 'flex', alignItems: 'stretch'}}>
        <div style={{width: 3, backgroundColor: E.destaque}} />
        <div style={{...letra, marginLeft: 18, padding: '6px 0', color: E.branco, fontStyle: 'italic', textShadow: SOMBRA}}>{conteudo}</div>
      </div>
    );
  }
  return (
    <div style={{position: 'absolute', ...pos, opacity: fim, clipPath: dir ? `inset(0 0 0 ${(1 - k) * 100}%)` : `inset(0 ${(1 - k) * 100}% 0 0)`}}>
      <div style={{...letra, backgroundColor: E.destaque, color: E.sobreDestaque, padding: E.tarja === 'faixa' ? '10px 24px 6px' : '12px 28px', borderRadius: E.tarja === 'pilula' ? 14 : 0, boxShadow: '0 10px 30px rgba(0,0,0,0.35)'}}>
        {conteudo}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ peças antigas, no estilo (mesmas propriedades) */

/** `etiqueta` com estilo: barra na cor do estilo e caixa translúcida no lugar da caixa escura. */
export const EtiquetaE: React.FC<{t: number; em: number; ate: number; texto: string; sub?: string; x?: number; y?: number}> = ({t, em, ate, texto, sub, x = 90, y = 80}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const m = entra(t, em, ate);
  const dx = E.mov === 'seco' ? (1 - saida(prog(t, em, em + 0.4))) * -30 : 0;
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: m.a, transform: `translate(${dx}px, ${m.dy}px)`, display: 'flex'}}>
      <div style={{width: E.mov === 'lento' ? 3 : 8, backgroundColor: E.destaque}} />
      <div style={{background: 'linear-gradient(90deg, rgba(6,8,12,0.62), rgba(6,8,12,0.38))', padding: '14px 28px 14px 22px'}}>
        <div style={{fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: 44, lineHeight: 1.1, color: E.branco, ...caixa()}}>
          <Bate texto={texto} t={t} e={em} />
        </div>
        {sub && (
          <div style={{fontFamily: E.texto, fontWeight: E.pesoTexto, fontSize: 26, color: E.apagado, marginTop: 6}}>
            <Bate texto={sub} t={t} e={depois(em, texto)} />
          </div>
        )}
      </div>
    </div>
  );
};

/** `numero` com estilo: sem caixa, número na fonte e na cor do estilo (`caixa` não vale aqui). */
export const NumeroE: React.FC<{t: number; em: number; ate: number; valor: number; sufixo?: string; prefixo?: string; rotulo?: string; nota?: string; cor?: string; x?: number; y?: number; tam?: number; conta?: number}> = ({
  t, em, ate, valor, sufixo = '', prefixo = '', rotulo, nota, cor, x = 960, y = 470, tam = 170, conta = 1.1,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const m = entra(t, em, ate);
  const pulo = E.mov === 'seco' ? 0.85 + 0.15 * elastico(prog(t, em, em + 0.45)) : 1;
  const v = valor * saida(prog(t, em, em + conta));
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${m.dy}px)`, opacity: m.a, textAlign: 'center', whiteSpace: 'nowrap'}}>
      {rotulo && <div style={{fontFamily: E.texto, fontWeight: Math.max(E.pesoTexto, 700), fontSize: 36, color: E.branco, letterSpacing: 3, textTransform: 'uppercase', textShadow: SOMBRA}}>{rotulo}</div>}
      <div style={{fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: tam, lineHeight: 1.05, color: cor ?? E.destaque, transform: `scale(${pulo})`, textShadow: E.mov === 'seco' ? `0 0 40px ${alfa(cor ?? E.destaque, 0.35)}` : SOMBRA}}>
        {prefixo}
        {fmt(v)}
        {sufixo}
      </div>
      {nota && <div style={{fontFamily: E.texto, fontWeight: E.pesoTexto, fontSize: 28, color: E.apagado, textShadow: SOMBRA}}>{nota}</div>}
    </div>
  );
};

/** `barras` com estilo: sem painel, barra sobre um trilho e, com `marcador` ("letra" ou "numero"), A/B/C ou #1 #2 #3 na frente. */
export const BarrasE: React.FC<{t: number; em: number; ate: number; titulo?: string; itens: {rotulo: string; valor: number; texto: string; cor?: string; em?: number}[]; max?: number; x?: number; y?: number; larg?: number; nota?: string; marcador?: 'letra' | 'numero'}> = ({
  t, em, ate, titulo, itens, max, x = 140, y = 200, larg = 900, nota, marcador,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const m = entra(t, em, ate);
  const fim = 1 - prog(t, ate - FADE[E.mov], ate);
  const mx = max ?? Math.max(...itens.map((i) => i.valor));
  const e0 = titulo ? depois(em, titulo) : em + 0.3;
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: fim}}>
      {titulo && (
        <div style={{opacity: m.a, transform: `translateY(${m.dy}px)`, fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: 56, lineHeight: 1.05, color: E.branco, ...caixa(), textShadow: SOMBRA, marginBottom: 30}}>
          <Bate texto={titulo} t={t} e={em} />
        </div>
      )}
      {itens.map((it, i) => {
        const e = it.em ?? e0 + i * 0.4;
        const k = (E.mov === 'lento' ? suave : saida)(prog(t, e, e + (E.mov === 'lento' ? 1.1 : 0.8)));
        const w = (larg * it.valor * k) / Math.max(1e-9, mx);
        const marca = marcador === 'letra' ? String.fromCharCode(65 + i) : marcador === 'numero' ? `#${i + 1}` : null;
        const cor = it.cor ?? E.destaque;
        return (
          <div key={i} style={{marginBottom: 22, opacity: prog(t, e - 0.1, e + 0.2)}}>
            {it.rotulo && <div style={{fontFamily: E.texto, fontWeight: E.pesoTexto, fontSize: 26, color: E.apagado, marginBottom: 8, marginLeft: marca ? 70 : 0, textShadow: SOMBRA}}>{it.rotulo}</div>}
            <div style={{display: 'flex', alignItems: 'center'}}>
              {marca && (
                <div style={{width: 52, height: 52, marginRight: 18, backgroundColor: cor, color: E.sobreDestaque, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: 30, borderRadius: E.tarja === 'pilula' ? 8 : 0}}>
                  {marca}
                </div>
              )}
              <div style={{position: 'relative', width: larg, height: 46, backgroundColor: E.trilho, borderRadius: E.tarja === 'pilula' ? 6 : 0, overflow: 'hidden'}}>
                <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.max(6, w), backgroundColor: cor, boxShadow: E.mov === 'seco' ? `0 0 16px ${alfa(cor, 0.55)}` : undefined}} />
              </div>
              <div style={{fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: 46, color: E.branco, marginLeft: 22, opacity: prog(t, e + 0.4, e + 0.8), whiteSpace: 'nowrap', textShadow: SOMBRA}}>{it.texto}</div>
            </div>
          </div>
        );
      })}
      {nota && <div style={{fontFamily: E.texto, fontWeight: E.pesoTexto, fontSize: 22, color: E.apagado, marginTop: 4, textShadow: SOMBRA}}>{nota}</div>}
    </div>
  );
};

/** `lista` com estilo: título na fonte do estilo, marca vazada e texto direto sobre a imagem. */
export const ListaE: React.FC<{t: number; em: number; ate: number; titulo?: string; itens: {texto: string; em: number; marca?: 'x' | 'ok' | 'ponto' | string}[]; x?: number; y?: number; tam?: number}> = ({
  t, em, ate, titulo, itens, x = 140, y = 200, tam = 42,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const m = entra(t, em, ate);
  return (
    <div style={{position: 'absolute', left: x, top: y}}>
      {titulo && (
        <div style={{opacity: m.a, transform: `translateY(${m.dy}px)`, fontFamily: E.titulo, fontWeight: E.pesoTitulo, fontSize: 58, lineHeight: 1.05, color: E.destaque, ...caixa(), textShadow: SOMBRA, marginBottom: 28}}>
          <Bate texto={titulo} t={t} e={em} />
        </div>
      )}
      {itens.map((it, i) => {
        const mi = entra(t, it.em, ate);
        const k = prog(t, it.em, it.em + 0.35);
        const cor = it.marca === 'x' ? K.vermelho : it.marca === 'ok' ? K.verde : E.destaque;
        const simb = it.marca === 'x' ? '✕' : it.marca === 'ok' ? '✓' : it.marca === 'ponto' || !it.marca ? '●' : it.marca;
        return (
          <div key={i} style={{display: 'flex', alignItems: 'center', marginBottom: 20, opacity: mi.a, transform: `translate(${E.mov === 'seco' ? (1 - saida(k)) * -30 : 0}px, ${mi.dy}px)`}}>
            <div style={{flexShrink: 0, width: 58, height: 58, borderRadius: E.tarja === 'pilula' ? 8 : 0, border: `3px solid ${cor}`, backgroundColor: 'rgba(0,0,0,0.25)', color: cor, fontSize: simb === '●' ? 22 : 34, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: E.texto}}>
              {simb}
            </div>
            <div style={{fontFamily: E.texto, fontWeight: E.pesoTexto, fontSize: tam, color: E.branco, marginLeft: 22, textShadow: SOMBRA}}>
              <Bate texto={it.texto} t={t} e={it.em} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

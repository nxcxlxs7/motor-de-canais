import {janela} from './anim';
import {comAlfa, ED} from './edicao';
import {K} from './pecas';
import type {Palavra} from './tempo';
import {F} from './tela';

type Trecho = {texto: string; de: number; ate: number; palavras: Palavra[]};

const FIM_DE_FRASE = /[.?!…:](?:\s[»›])?$|\.\.\.$/; // "fin. »": a aspa francesa solta vem junto com a palavra (0.2.34)
const MAX_LETRAS = 46;

/**
 * Francês: o "?", o "!", o ":" e o ";" vêm separados por espaço ("prudent ?") e somem do alinhamento das palavras,
 * então a legenda mostraria "prudent" sem o "?". Devolve a pontuação à palavra anterior. Liga com
 * "legenda": {"pontuar": true} no roteiro ou no canal.json. Veio de um piloto em francês (01/12/2026).
 */
export const pontuarSeparada = (beats: {texto: string; palavras: Palavra[]}[]): Palavra[] =>
  beats.flatMap((b) => {
    let cursor = 0;
    return b.palavras.map((p) => {
      const i = b.texto.indexOf(p.texto, cursor);
      if (i < 0) return p;
      cursor = i + p.texto.length;
      const m = /^\s([?!:;])/.exec(b.texto.slice(cursor));
      return m ? {...p, texto: `${p.texto} ${m[1]}`} : p;
    });
  });

/** Junta as palavras da narração em trechos curtos de legenda (quebra em pontuação ou a cada ~46 letras). */
export const trechosDeLegenda = (palavras: Palavra[]): Trecho[] => {
  const grupos: Palavra[][] = [];
  let atual: Palavra[] = [];
  for (const p of palavras) {
    const tam = atual.reduce((s, w) => s + w.texto.length + 1, 0);
    const ultima = atual[atual.length - 1];
    const quebra =
      atual.length > 0 &&
      (FIM_DE_FRASE.test(ultima.texto) || (ultima.texto.endsWith(',') && atual.length >= 4) || tam + p.texto.length > MAX_LETRAS || p.inicio - ultima.fim > 0.9);
    if (quebra) {
      grupos.push(atual);
      atual = [];
    }
    atual.push(p);
  }
  if (atual.length) grupos.push(atual);
  return grupos.map((g, i) => {
    const prox = grupos[i + 1];
    const fim = g[g.length - 1].fim + 0.6;
    return {palavras: g, texto: g.map((w) => w.texto).join(' '), de: g[0].inicio - 0.05, ate: prox ? Math.min(prox[0].inicio - 0.05, fim) : fim};
  });
};

const SOMBRA = [
  '-3px -3px 0 #120D07',
  '3px -3px 0 #120D07',
  '-3px 3px 0 #120D07',
  '3px 3px 0 #120D07',
  '0 -3px 0 #120D07',
  '0 3px 0 #120D07',
  '-3px 0 0 #120D07',
  '3px 0 0 #120D07',
  '0 6px 14px rgba(0,0,0,0.55)',
].join(', ');

const SOMBRA_MACIA = '0 2px 6px rgba(0,0,0,0.75), 0 4px 26px rgba(0,0,0,0.6)';
const linha = {fontSize: 46, lineHeight: 1.18, letterSpacing: 0.3, textAlign: 'center'} as const;

/** A legenda na edição do canal (kit/edicoes.json); "contorno" é a de sempre, desenhada em LegendaDoc. */
const LegendaDaEdicao: React.FC<{t: number; tr: Trecho}> = ({t, tr}) => {
  const texto = {fontFamily: F.texto, color: K.branco};
  switch (ED.legenda) {
    case 'caixa':
      return <div style={{...linha, ...texto, fontWeight: 700, fontSize: 44, backgroundColor: comAlfa(K.base, 0.86), padding: '12px 30px 14px', borderRadius: ED.caixa === 'redondo' || ED.caixa === 'vidro' ? 20 : 4}}>{tr.texto}</div>;
    case 'realce':
      return (
        <div style={{...linha, ...texto, fontWeight: 800, fontSize: 50, textShadow: SOMBRA}}>
          {tr.palavras.map((p, i) => {
            const prox = tr.palavras[i + 1];
            const dita = t >= p.inicio - 0.04 && t < (prox ? prox.inicio - 0.04 : p.fim + 0.3);
            return (
              <span key={i} style={dita ? {color: K.destaque} : undefined}>
                {p.texto}
                {prox ? ' ' : ''}
              </span>
            );
          })}
        </div>
      );
    case 'limpa':
      return <div style={{...linha, ...texto, fontWeight: 600, fontSize: 44, textShadow: SOMBRA_MACIA}}>{tr.texto}</div>;
    case 'marcador':
      return (
        <div style={{...linha, fontFamily: F.texto, fontWeight: 700, fontSize: 44, lineHeight: 1.42}}>
          <span style={{backgroundColor: K.creme, color: K.base, padding: '3px 16px 5px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>{tr.texto}</span>
        </div>
      );
    default: // lateral
      return (
        <div style={{...linha, ...texto, textAlign: 'left', fontWeight: 700, fontSize: 44, textShadow: SOMBRA_MACIA, borderLeft: `8px solid ${K.destaque}`, paddingLeft: 24, width: '100%'}}>{tr.texto}</div>
      );
  }
};

/** Legenda embutida, em trechos, no rodapé (como nos documentários do YouTube). */
export const LegendaDoc: React.FC<{t: number; trechos: Trecho[]; oculta?: (t: number) => boolean}> = ({t, trechos, oculta}) => {
  if (oculta?.(t)) return null;
  const tr = trechos.find((x) => t >= x.de && t < x.ate);
  if (!tr) return null;
  if (ED.legenda !== 'contorno') {
    const lado = ED.legenda === 'lateral';
    return (
      <div style={{position: 'absolute', left: lado ? 110 : 160, right: 160, bottom: ED.legenda === 'caixa' ? 62 : 74, display: 'flex', justifyContent: lado ? 'flex-start' : 'center', opacity: janela(t, tr.de, tr.ate, 0.08)}}>
        <LegendaDaEdicao t={t} tr={tr} />
      </div>
    );
  }
  return (
    <div style={{position: 'absolute', left: 160, right: 160, bottom: 74, display: 'flex', justifyContent: 'center', opacity: janela(t, tr.de, tr.ate, 0.08)}}>
      <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 46, lineHeight: 1.18, color: '#FFFFFF', textAlign: 'center', textShadow: SOMBRA, letterSpacing: 0.3}}>
        {tr.texto}
      </div>
    </div>
  );
};

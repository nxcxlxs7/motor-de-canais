import {janela} from './anim';
import type {Palavra} from './tempo';
import {F} from './tela';

type Trecho = {texto: string; de: number; ate: number};

const FIM_DE_FRASE = /[.?!…:]$|\.\.\.$/;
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
    return {texto: g.map((w) => w.texto).join(' '), de: g[0].inicio - 0.05, ate: prox ? Math.min(prox[0].inicio - 0.05, fim) : fim};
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

/** Legenda embutida, em trechos, no rodapé (como nos documentários do YouTube). */
export const LegendaDoc: React.FC<{t: number; trechos: Trecho[]; oculta?: (t: number) => boolean}> = ({t, trechos, oculta}) => {
  if (oculta?.(t)) return null;
  const tr = trechos.find((x) => t >= x.de && t < x.ate);
  if (!tr) return null;
  return (
    <div style={{position: 'absolute', left: 160, right: 160, bottom: 74, display: 'flex', justifyContent: 'center', opacity: janela(t, tr.de, tr.ate, 0.08)}}>
      <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 46, lineHeight: 1.18, color: '#FFFFFF', textAlign: 'center', textShadow: SOMBRA, letterSpacing: 0.3}}>
        {tr.texto}
      </div>
    </div>
  );
};

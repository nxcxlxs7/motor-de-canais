// O print de uma fonte com marca-texto (0.2.14; pedido do dono, 14/12/2026: "mostra o print da informação passando por um
// marca texto, fica bem legal e mostra que a gente tirou a informação de uma fonte"). A imagem é a da página real
// (motor/lib/print.mjs fotografa o título e o parágrafo e mede as linhas do trecho); aqui ela entra, a câmera chega no
// trecho e o marca-texto passa linha por linha. O nome do site fica na tela o tempo todo. Formato em docs/PRINT.md.
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {aleatorio, janela, lerp, prog, saida, suave} from './anim';
import {comAlfa, corDoVeu, emCaixa, emCaixaAlta, tintas} from './edicao';
import {luminancia} from './estilos';
import {CONF, K} from './pecas';
import {F} from './tela';

type Foto = {arquivo: string; l: number; a: number; x?: number; fundo: [number, number, number]};
export type DadosPrint = {
  fonte: {host: string; tipo: string};
  site?: string | null;
  data?: string | null;
  pagina?: number;
  corpo: Foto;
  topo?: Foto | null;
  linhas: {x: number; y: number; l: number; a: number}[];
};
export type Jeito = 'folha' | 'cheia' | 'recorte';

const L = 1920;
const A = 1080;
/** A legenda fica embaixo: o trecho marcado para antes dela. */
const FIM_UTIL = 880;
const FONTE: Record<string, string> = {pt: 'Fonte', fr: 'Source', de: 'Quelle', it: 'Fonte', es: 'Fuente', en: 'Source', nl: 'Bron'};

const cssDe = (c: [number, number, number]) => `rgb(${c.join(',')})`;
const hexDe = (c: [number, number, number]) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
const dataCurta = (d: string) => {
  const [a, m, dia] = d.split('-').map(Number);
  return new Intl.DateTimeFormat(CONF.local, {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}).format(Date.UTC(a, m - 1, dia));
};

/** Borda de papel rasgado, sempre a mesma para a mesma semente. */
const rasgo = (semente: number) => {
  const r = aleatorio(semente);
  const n = 46;
  const cima = Array.from({length: n + 1}, (_, i) => `${((100 * i) / n).toFixed(2)}% ${(r() * 11).toFixed(1)}px`);
  const baixo = Array.from({length: n + 1}, (_, i) => `${(100 - (100 * i) / n).toFixed(2)}% calc(100% - ${(r() * 13).toFixed(1)}px)`);
  return `polygon(${[...cima, ...baixo].join(', ')})`;
};

/** O traço numa linha: a ponta anda, as bordas são de caneta (tortas) e a tinta é mais forte no começo e no fim. */
const Traco: React.FC<{l: DadosPrint['linhas'][number]; k: number; cor: string; escuro: boolean; i: number}> = ({l, k, cor, escuro, i}) => {
  if (k <= 0) return null;
  const r = aleatorio(97 + i * 13);
  const folga = l.a * 0.1;
  const larg = (l.l + folga * 3) * k;
  return (
    <div
      style={{
        position: 'absolute',
        left: l.x - folga * 1.5,
        top: l.y - folga * 0.4 + (r() - 0.5) * folga,
        width: larg,
        height: l.a + folga * 0.8,
        // página clara: a tinta deixa a letra preta passar; página escura: o fundo vira a cor da caneta, e a letra clara, escura
        background: escuro ? cor : `linear-gradient(90deg, ${cor} 0%, ${comAlfa(cor, 0.82)} 12%, ${comAlfa(cor, 0.86)} 88%, ${cor} 100%)`,
        borderRadius: `${l.a * 0.12}px ${l.a * 0.28}px ${l.a * 0.14}px ${l.a * 0.24}px`,
        transform: `rotate(${((r() - 0.5) * 0.5).toFixed(2)}deg) skewX(-5deg)`,
        transformOrigin: '0 50%',
        mixBlendMode: escuro ? 'difference' : 'multiply',
      }}
    />
  );
};

/**
 * `realce.em` e `realce.ate`: quando o marca-texto passa (padrão: 1,5 s depois de entrar, no ritmo da leitura). `jeito`:
 * folha (a página numa folha sobre o clipe), cheia (a página toma a tela) ou recorte (papel rasgado na cor do canal).
 */
export const Print: React.FC<{t: number; em: number; ate: number; dados: DadosPrint; realce?: {em?: number; ate?: number}; jeito?: Jeito; cor?: string; sem?: number}> = ({t, em, ate, dados, realce, jeito = 'folha', cor = '#FFE14A', sem}) => {
  const vis = janela(t, em, ate, 0.3);
  if (vis <= 0 || !dados) return null;
  const {corpo, topo, linhas} = dados;
  const entra = saida(prog(t, em, em + 0.55));
  const semente = sem ?? Math.round(em * 10);
  const escuro = (luminancia(hexDe(corpo.fundo)) ?? 1) < 0.35;

  // a folha: o título e o parágrafo na coluna em que estão na página (a mesma escala nos dois)
  const x0 = Math.min(corpo.x ?? 0, topo?.x ?? corpo.x ?? 0);
  const x1 = Math.max((corpo.x ?? 0) + corpo.l, topo ? (topo.x ?? 0) + topo.l : 0);
  const cheia = jeito === 'cheia';
  const borda = cheia ? 0 : 46;
  const largFolha = cheia ? L : 1400;
  const esc = (cheia ? 1340 : largFolha - 2 * borda) / (x1 - x0);
  const margem = cheia ? (L - 1340) / 2 : borda;
  const altTopo = topo ? topo.a * esc : 0;
  const yCorpo = borda + altTopo + (topo ? 26 : 0);
  const altFolha = yCorpo + corpo.a * esc + borda;
  // o trecho, em px da folha
  const m = {
    y0: Math.min(...linhas.map((l) => l.y)),
    y1: Math.max(...linhas.map((l) => l.y + l.a)),
  };
  const px = margem + ((corpo.x ?? 0) - x0) * esc;
  const alvo = {y: yCorpo + ((m.y0 + m.y1) / 2) * esc, a: (m.y1 - m.y0) * esc};

  // câmera: começa com a folha à vista (do título) e fecha no trecho; a folha toda nunca sai de quadro por mais de meia tela
  const util = FIM_UTIL - 120;
  const e0 = Math.min(1, cheia ? 1 : Math.max(0.72, util / altFolha));
  const e1 = Math.max(e0, Math.min(cheia ? 1.36 : 1.3, (util * 0.62) / alvo.a)); // até a coluna encher a largura: nenhuma linha sai cortada
  const chega = suave(prog(t, em + 0.7, em + 1.7));
  const deriva = 1 + 0.025 * prog(t, em + 1.7, ate);
  const e = lerp(e0, e1, chega) * deriva;
  const yIni = altFolha * e0 <= util ? 120 + (util - altFolha * e0) / 2 : 120;
  const x = L / 2 - (largFolha / 2) * e;
  // no fim: a folha inteira, se ela cabe; senão, o trecho no meio, e o que sobe some antes do nome do site
  const cabe = altFolha * e1 * 1.025 <= util + 20;
  const y = lerp(yIni, cabe ? 130 + (util - altFolha * e) / 2 : 120 + util * 0.46 - alvo.y * e, chega);
  const topoDaFolha = y < 126 && !cabe ? chega : 0;
  const some = topoDaFolha > 0 ? {maskImage: `linear-gradient(180deg, rgba(0,0,0,${1 - topoDaFolha}) 118px, #000 190px)`} : {};
  const giro = cheia ? 0 : lerp(jeito === 'recorte' ? 2.2 : -1.6, jeito === 'recorte' ? 0.7 : -0.4, chega) * (semente % 2 ? -1 : 1);

  // o marca-texto: cada linha leva o tempo do tamanho dela
  const r0 = realce?.em ?? em + 1.5;
  const soma = linhas.reduce((s, l) => s + l.l, 0);
  const letras = soma / Math.max(1, linhas[0].a * 0.42);
  const r1 = Math.min(ate - 0.6, realce?.ate ?? r0 + Math.min(4, Math.max(0.9, letras / 28)));
  let antes = 0;
  const partes = linhas.map((l) => {
    const a = r0 + ((r1 - r0) * antes) / soma;
    antes += l.l;
    return prog(t, a, r0 + ((r1 - r0) * antes) / soma);
  });

  const c = tintas('titulo');
  const local = (CONF.local ?? 'pt').slice(0, 2);
  const nome = dados.fonte.host;
  const detalhe = [dados.site && !nome.includes(dados.site.toLowerCase()) && dados.site.length <= 46 ? dados.site : null, dados.pagina ? `p. ${dados.pagina}` : null, dados.data ? dataCurta(dados.data) : null].filter(Boolean).join(' · ');

  return (
    <AbsoluteFill style={{opacity: vis}}>
      {jeito === 'recorte' ? (
        <AbsoluteFill style={{background: `radial-gradient(circle at 50% 40%, ${K.base2}, ${K.base})`}} />
      ) : cheia ? (
        <AbsoluteFill style={{backgroundColor: cssDe(corpo.fundo), transform: `translateY(${(1 - entra) * A}px)`}} />
      ) : (
        <AbsoluteFill style={{backgroundColor: `rgba(${corDoVeu()},0.62)`, backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)'}} />
      )}
      <AbsoluteFill style={some}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: largFolha,
            height: altFolha,
            transformOrigin: '0 0',
            transform: `translate(${x}px, ${y + (1 - entra) * (cheia ? A : 420)}px) scale(${e}) rotate(${giro}deg)`,
            ...(cheia ? {} : {filter: 'drop-shadow(0 26px 50px rgba(0,0,0,0.5))'}),
          }}
        >
          {jeito === 'recorte' && <div style={{position: 'absolute', inset: -11, backgroundColor: K.creme, clipPath: rasgo(semente + 31)}} />}
          <div style={{position: 'absolute', inset: 0, backgroundColor: cheia ? undefined : cssDe(corpo.fundo), overflow: 'hidden', ...(jeito === 'recorte' ? {clipPath: rasgo(semente + 7)} : cheia ? {} : {borderRadius: 6})}}>
            {topo && (
              <>
                <div style={{position: 'absolute', left: cheia ? -L : 0, right: cheia ? -L : 0, top: 0, height: borda + altTopo, backgroundColor: cssDe(topo.fundo)}} />
                <Img src={staticFile(`midia/${topo.arquivo}`)} style={{position: 'absolute', left: margem + ((topo.x ?? 0) - x0) * esc, top: borda, width: topo.l * esc, height: altTopo}} />
              </>
            )}
            <div style={{position: 'absolute', left: px, top: yCorpo, width: corpo.l, height: corpo.a, transformOrigin: '0 0', transform: `scale(${esc})`, isolation: 'isolate'}}>
              <Img src={staticFile(`midia/${corpo.arquivo}`)} style={{position: 'absolute', left: 0, top: 0, width: corpo.l, height: corpo.a}} />
              {linhas.map((l, i) => (
                <Traco key={i} l={l} k={partes[i]} cor={cor} escuro={escuro} i={i} />
              ))}
            </div>
          </div>
        </div>
      </AbsoluteFill>
      {cheia && <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(${corDoVeu()},0) ${(100 * (FIM_UTIL - 60)) / A}%, rgba(${corDoVeu()},0.78) 100%)`}} />}
      <div style={{position: 'absolute', left: 64, top: 48, opacity: prog(t, em + 0.35, em + 0.7), transform: `translateX(${-24 * (1 - saida(prog(t, em + 0.35, em + 0.8)))}px)`}}>
        <div style={emCaixa('titulo', {fontSynthesis: 'none', display: 'flex', alignItems: 'baseline', gap: 16, padding: '12px 24px', backgroundColor: K.base, borderLeft: `8px solid ${K.destaque}`, borderRadius: 4, boxShadow: '0 8px 24px rgba(0,0,0,0.35)'})}>
          <span style={{fontFamily: F.texto, fontWeight: 700, fontSize: 25, color: c.fraca, textTransform: emCaixaAlta(), letterSpacing: 1}}>{FONTE[local] ?? FONTE.en}</span>
          <span style={{fontFamily: F.texto, fontWeight: 800, fontSize: 33, color: c.forte}}>{nome}</span>
          {detalhe && <span style={{fontFamily: F.texto, fontWeight: 700, fontSize: 25, color: c.fraca}}>{detalhe}</span>}
        </div>
      </div>
    </AbsoluteFill>
  );
};

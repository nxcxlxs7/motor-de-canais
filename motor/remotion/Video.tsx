// Vídeo do motor geral: desenha um vídeo compilado (motor/lib/compilar.mjs), sem código próprio por vídeo.
// Camadas, de baixo para cima: clipes de fundo (com fusão), véu e grade do estilo (só em vídeo com "estilo"), peças do
// kit na ordem do roteiro, legenda, escurecer no começo e no fim, e o som (narração, trilha e efeitos).
import {useMemo} from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {janela, prog, suave} from './kit/anim';
import {aplicarEdicao, ED, movimento} from './kit/edicao';
import {LegendaDoc, pontuarSeparada, trechosDeLegenda} from './kit/Legenda';
import {Barras, Calendrier, Carimbo, CONF, Etiqueta, Final, Fundo, K, Lettre, Lista, Numero, Registre, Titulo} from './kit/pecas';
import {DeuxColonnes, Jauge, Odometre} from './kit/pecas_carro';
import {Bordkarte, Sitzplan, Zitat} from './kit/pecas_aviacao';
import {Inscricao, TelaFinal} from './kit/cta';
import {Diagrama, Mapa} from './kit/pecas_mapa';
import {Cena} from './kit/pecas_cena';
import {Print} from './kit/pecas_print';
import {Mes} from './kit/pecas_calendario';
import {aplicarEstilo, E, veuEm} from './kit/estilos';
import {BarrasE, Cifra, Conceito, EtiquetaE, Impacto, LinhaTempo, ListaE, NumeroE, Tarja, VeuEstilo} from './kit/pecas_estilo';
import {useFontes} from './kit/fontes';
import {F, FONTES_PADRAO} from './kit/tela';
import {FPS} from './kit/tempo';
import {TrilhaDoc} from './kit/Trilha';
import type {Compilado, PropsVideo} from './tipos';

/** Nome no roteiro → peça do kit. Peça nova entra aqui e no README do kit (motor/remotion/kit/LEIA-ME.md). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const PECAS: Record<string, React.FC<any>> = {
  etiqueta: Etiqueta,
  numero: Numero,
  barras: Barras,
  lista: Lista,
  carimbo: Carimbo,
  titulo: Titulo,
  carta: Lettre,
  registro: Registre,
  calendario: Calendrier,
  final: Final,
  hodometro: Odometre,
  duascolunas: DeuxColonnes,
  medidor: Jauge,
  bordkarte: Bordkarte,
  sitzplan: Sitzplan,
  zitat: Zitat,
  inscricao: Inscricao,
  telafinal: TelaFinal,
  mapa: Mapa,
  diagrama: Diagrama,
  cena: Cena,
  print: Print,
  mes: Mes,
  conceito: Conceito,
  linhatempo: LinhaTempo,
  impacto: Impacto,
  cifra: Cifra,
  tarja: Tarja,
};

/** Com estilo no vídeo (07/12/2026), estas trocam pela versão no estilo (kit/pecas_estilo.tsx); sem estilo, ficam as de sempre. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PECAS_NO_ESTILO: Record<string, React.FC<any>> = {etiqueta: EtiquetaE, numero: NumeroE, barras: BarrasE, lista: ListaE};

const CORES_PADRAO = {...K};
const LOCAL_PADRAO = CONF.local;

/** Nome do Google Fonts → valor de font-family. */
const familia = (nome?: string) => (nome ? `"${nome}", sans-serif` : undefined);

/**
 * As peças leem as cores de K, o idioma dos números de CONF e as fontes de F: o tema do canal troca os três antes
 * de cada quadro (sem tema, ficam os do primeiro canal, de onde o kit veio).
 */
export const aplicarTema = (tema: Compilado['tema']) => {
  Object.assign(K, CORES_PADRAO, tema.cores ?? {});
  CONF.local = tema.local ?? LOCAL_PADRAO;
  Object.assign(F, FONTES_PADRAO);
  if (tema.fontes?.titulo) F.titulo = familia(tema.fontes.titulo)!;
  if (tema.fontes?.texto) F.texto = familia(tema.fontes.texto)!;
};

/**
 * Como o plano `i` entra e sai na edição do canal (kit/edicoes.json › transicao). A transição do canal só entra na troca
 * de assunto (plano com `troca`, marcado pelo compilar no começo de um bloco); nas outras trocas, uma fusão rápida, ou
 * nada com "corte". O plano de baixo fica inteiro até o de cima o cobrir. Na edição de sempre, ninguém chama isto.
 */
const passagem = (c: Compilado, i: number, t: number): {estilo: React.CSSProperties; fio?: number} => {
  const F = c.fusao;
  const p = c.fundo[i];
  const prox = c.fundo[i + 1];
  const k = (x: number) => suave(prog(t, x - F, x + F));
  const entra = p.de < 0.1 ? 1 : k(p.de);
  const colado = prox && prox.de <= p.ate + 0.05;
  const sai = colado ? k(p.ate) : 0;
  const some = colado ? 1 : 1 - prog(t, p.ate - F, p.ate + F);
  const tipo = (x?: {troca?: boolean}) => (ED.transicao === 'corte' ? 'corte' : x?.troca ? ED.transicao : 'fusao');
  const estilo: React.CSSProperties = {opacity: some};
  let fio: number | undefined;
  // a saída: só desliza e zoom mexem no plano de baixo
  if (colado && tipo(prox) === 'desliza' && sai > 0) Object.assign(estilo, {transform: `translateX(${-28 * sai}%)`, filter: `brightness(${1 - 0.45 * sai})`});
  if (colado && tipo(prox) === 'zoom' && sai > 0) estilo.transform = `scale(${1 + 0.22 * sai})`;
  // a entrada
  if (entra < 1) {
    switch (tipo(p)) {
      case 'corte':
        estilo.opacity = t >= p.de ? some : 0;
        break;
      case 'desliza':
        estilo.transform = `translateX(${100 * (1 - entra)}%)`;
        break;
      case 'cortina':
        estilo.clipPath = `inset(0 ${100 * (1 - entra)}% 0 0)`;
        fio = entra;
        break;
      case 'mergulho':
        estilo.opacity = t >= p.de ? some : 0;
        break;
      case 'zoom':
        Object.assign(estilo, {opacity: prog(entra, 0.15, 0.75), transform: `scale(${0.86 + 0.14 * entra})`});
        break;
      default:
        estilo.opacity = (p.troca ? entra : prog(t, p.de - F / 2, p.de + F / 2)) * some;
    }
  }
  return {estilo, fio};
};

/**
 * Valor da hora: {"troca": s, "antes": a, "depois": b} vira a antes de s e b depois (ex.: o subtítulo de uma etiqueta
 * que muda no meio); "cor": "destaque" vira a cor do tema com esse nome.
 */
const resolver = (v: unknown, t: number, chave?: string): unknown => {
  if (Array.isArray(v)) return v.map((x) => resolver(x, t));
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.troca === 'number' && 'antes' in o) return resolver(t < o.troca ? o.antes : o.depois, t, chave);
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, resolver(x, t, k)]));
  }
  if (chave === 'cor' && typeof v === 'string' && v in K) return K[v as keyof typeof K];
  return v;
};

const Quadro: React.FC<{c: Compilado; t: number}> = ({c, t}) => {
  useFontes([c.tema.fontes?.titulo, c.tema.fontes?.texto, c.estilo?.def.fontes.titulo, c.estilo?.def.fontes.texto]);
  aplicarTema(c.tema);
  aplicarEstilo(c.estilo, K.destaque);
  aplicarEdicao(c.edicao);
  const trechos = useMemo(() => trechosDeLegenda(c.legenda && c.legenda.pontuar ? pontuarSeparada(c.beats) : c.beats.flatMap((b) => b.palavras)), [c]);
  const F = c.fusao;
  const oculta = (x: number) => (c.legenda ? c.legenda.oculta.some(([a, b]) => x > a && x < b) : true);
  const escuro = Math.max(1 - prog(t, 0, c.escurecer.entra), prog(t, c.total - c.escurecer.sai[0], c.total - c.escurecer.sai[1]));
  const fundos = c.fundo.map((p, i) => {
    if (t < p.de - F || t > p.ate + F) return null;
    const f0 = Math.max(0, Math.round((p.de - F) * FPS));
    const a = p.de < 0.1 ? 1 - prog(t, p.ate - F, p.ate + F) : janela(t, p.de - F, p.ate + F, 2 * F);
    const {estilo, fio} = ED.ativa ? passagem(c, i, t) : {estilo: {opacity: a}, fio: undefined};
    const mov = ED.ativa && !p.zoom ? movimento(i) : {};
    return (
      <Sequence key={i} from={f0} durationInFrames={Math.ceil((p.ate - p.de + 3 * F) * FPS)} layout="none">
        <AbsoluteFill style={estilo}>
          <Fundo t={t} de={p.de - F} ate={p.ate + F} src={p.src} desde={p.desde} durClipe={p.durClipe} zoom={p.zoom ?? mov.zoom} lado={mov.lado} veu={p.veu} />
        </AbsoluteFill>
        {fio !== undefined && <div style={{position: 'absolute', top: 0, bottom: 0, left: `calc(${100 * fio}% - 7px)`, width: 14, backgroundColor: K.destaque}} />}
      </Sequence>
    );
  });
  // "mergulho": a tela passa pela cor de fundo do canal no meio da troca de assunto
  const mergulho = ED.transicao === 'mergulho' ? Math.max(0, ...c.fundo.map((p) => (p.troca ? 1 - Math.abs(t - p.de) / F : 0))) : 0;
  // estilo com sépia (o "arquivo"): o fundo fica sépia enquanto as peças de estilo estão na tela
  const vSepia = c.estilo && E.sepia > 0 ? veuEm(t, c.estilo.janelas) : 0;
  const filtro = vSepia > 0 ? {filter: `sepia(${E.sepia * vSepia}) contrast(${1 + 0.08 * vSepia}) brightness(${1 - 0.06 * vSepia})`} : undefined;
  return (
    <AbsoluteFill style={{backgroundColor: K.base}}>
      {c.estilo ? <AbsoluteFill style={filtro}>{fundos}</AbsoluteFill> : fundos}
      {mergulho > 0 && <AbsoluteFill style={{backgroundColor: K.base, opacity: suave(mergulho)}} />}
      {c.estilo && <VeuEstilo t={t} janelas={c.estilo.janelas} sempre={c.estilo.grade === 'sempre'} />}
      {c.fx.map((f, i) => {
        const Peca = (c.estilo && PECAS_NO_ESTILO[f.tipo]) || PECAS[f.tipo];
        if (!Peca) return null;
        const {tipo: _tipo, ...props} = resolver(f, t) as Record<string, unknown>;
        return <Peca key={i} t={t} {...props} />;
      })}
      {c.legenda && <LegendaDoc t={t} trechos={trechos} oculta={oculta} />}
      {escuro > 0 && <AbsoluteFill style={{backgroundColor: '#000', opacity: escuro}} />}
      <TrilhaDoc beats={c.beats} sons={c.sons} totalFrames={Math.ceil(c.total * FPS)} musica={c.trilha?.arquivo} volMusica={c.trilha?.vol ?? 0} />
    </AbsoluteFill>
  );
};

const SemRoteiro: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: '#111', color: '#ddd', fontSize: 40, alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif'}}>
    Sem vídeo compilado: rode "node bin/motor.mjs &lt;pasta do vídeo&gt; compilar" e abra com --props.
  </AbsoluteFill>
);

export const Video: React.FC<PropsVideo> = ({compilado}) => {
  const frame = useCurrentFrame();
  return compilado ? <Quadro c={compilado} t={frame / FPS} /> : <SemRoteiro />;
};

/** Só o som do vídeo (para gravar o áudio uma vez, sem abrir as imagens). */
export const SomVideo: React.FC<PropsVideo> = ({compilado}) =>
  compilado ? <TrilhaDoc beats={compilado.beats} sons={compilado.sons} totalFrames={Math.ceil(compilado.total * FPS)} musica={compilado.trilha?.arquivo} volMusica={compilado.trilha?.vol ?? 0} /> : null;

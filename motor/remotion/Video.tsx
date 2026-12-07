// Vídeo do motor geral: desenha um vídeo compilado (motor/lib/compilar.mjs), sem código próprio por vídeo.
// Camadas, de baixo para cima: clipes de fundo (com fusão), peças do kit na ordem do roteiro, legenda, escurecer
// no começo e no fim, e o som (narração, trilha e efeitos).
import {useMemo} from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {janela, prog} from './kit/anim';
import {LegendaDoc, pontuarSeparada, trechosDeLegenda} from './kit/Legenda';
import {Barras, Calendrier, Carimbo, CONF, Etiqueta, Final, Fundo, K, Lettre, Lista, Numero, Registre, Titulo} from './kit/pecas';
import {DeuxColonnes, Jauge, Odometre} from './kit/pecas_carro';
import {Bordkarte, Sitzplan, Zitat} from './kit/pecas_aviacao';
import {Inscricao, TelaFinal} from './kit/cta';
import {Diagrama, Mapa} from './kit/pecas_mapa';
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
};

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
  useFontes([c.tema.fontes?.titulo, c.tema.fontes?.texto]);
  aplicarTema(c.tema);
  const trechos = useMemo(() => trechosDeLegenda(c.legenda && c.legenda.pontuar ? pontuarSeparada(c.beats) : c.beats.flatMap((b) => b.palavras)), [c]);
  const F = c.fusao;
  const oculta = (x: number) => (c.legenda ? c.legenda.oculta.some(([a, b]) => x > a && x < b) : true);
  const escuro = Math.max(1 - prog(t, 0, c.escurecer.entra), prog(t, c.total - c.escurecer.sai[0], c.total - c.escurecer.sai[1]));
  return (
    <AbsoluteFill style={{backgroundColor: K.base}}>
      {c.fundo.map((p, i) => {
        if (t < p.de - F || t > p.ate + F) return null;
        const f0 = Math.max(0, Math.round((p.de - F) * FPS));
        const a = p.de < 0.1 ? 1 - prog(t, p.ate - F, p.ate + F) : janela(t, p.de - F, p.ate + F, 2 * F);
        return (
          <Sequence key={i} from={f0} durationInFrames={Math.ceil((p.ate - p.de + 3 * F) * FPS)} layout="none">
            <AbsoluteFill style={{opacity: a}}>
              <Fundo t={t} de={p.de - F} ate={p.ate + F} src={p.src} desde={p.desde} durClipe={p.durClipe} zoom={p.zoom} veu={p.veu} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
      {c.fx.map((f, i) => {
        const Peca = PECAS[f.tipo];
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

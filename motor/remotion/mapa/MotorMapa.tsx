// Vídeo de mapa (roteiro.json com "tipo": "mapa"): satélite com a câmera do roteiro, efeitos presos ao mapa,
// narração, trilha e sons. Veio do motor de mapa de um canal de geografia (10/12/2026); lá cada vídeo entrava num
// registro gerado no bundle, aqui os dados chegam por inputProps ({compilado, geo, mapas}), como no motor geral.
import {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {prog} from '../kit/anim';
import {TrilhaDoc} from '../kit/Trilha';
import {FPS, type Beat} from '../kit/tempo';
import {camadasDe, camSat, MapaSat, projetor, S, type Mapas} from './Satelite';
import {Efeito} from './Efeitos';
import {TEMAS} from './tema';
import type {Compilado, Geo} from './tipos';

export type PropsMapa = {compilado: Compilado | null; geo: Geo | null; mapas: Mapas | null};

const beatsDe = (c: Compilado): Beat[] =>
  c.narracao.map((n, i) => ({...n, texto: '', palavras: [], fim: i + 1 < c.narracao.length ? c.narracao[i + 1].inicio : c.total}));

/** O vídeo: mapa, efeitos e som. */
export const MotorMapa: React.FC<PropsMapa> = ({compilado: c, geo, mapas}) => {
  const t = useCurrentFrame() / FPS;
  const camadas = useMemo(() => camadasDe(mapas ?? {}), [mapas]);
  const beats = useMemo(() => (c ? beatsDe(c) : []), [c]);
  if (!c || !geo) return <AbsoluteFill style={{backgroundColor: S.mar}} />;
  const tema = TEMAS[c.tema] ?? TEMAS.canal;
  const cam = camSat(t, c.camera);
  const P = projetor(cam);
  const escuro = Math.max(1 - prog(t, 0, 0.9), prog(t, c.total - 2.4, c.total - 0.2));
  return (
    <AbsoluteFill style={{backgroundColor: S.mar}}>
      <MapaSat cam={cam} camadas={camadas} suaveDesde={0} entra={0.5} rampa={0.25} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 50%, rgba(2,8,18,0) 58%, rgba(2,8,18,0.38) 100%)', pointerEvents: 'none'}} />
      {c.fx.map((fx, i) => (t >= fx.de && t < fx.ate ? <Efeito key={i} fx={fx} t={t} cam={cam} P={P} geo={geo} tema={tema} /> : null))}
      {escuro > 0 && <AbsoluteFill style={{backgroundColor: '#000', opacity: escuro}} />}
      <TrilhaDoc beats={beats} sons={c.sons} totalFrames={Math.ceil(c.total * FPS)} musica={c.musica} volMusica={c.volMusica} />
    </AbsoluteFill>
  );
};

/** Só o som do vídeo (narração, trilha e efeitos), sem mapa: para gravar o áudio rápido e sem carregar imagens. */
export const SomMapa: React.FC<PropsMapa> = ({compilado: c}) => {
  const beats = useMemo(() => (c ? beatsDe(c) : []), [c]);
  if (!c) return null;
  return <TrilhaDoc beats={beats} sons={c.sons} totalFrames={Math.ceil(c.total * FPS)} musica={c.musica} volMusica={c.volMusica} />;
};

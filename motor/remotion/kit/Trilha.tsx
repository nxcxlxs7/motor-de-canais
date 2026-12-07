import {Audio, Sequence, staticFile} from 'remotion';
import {FPS, type Beat} from './tempo';

/** Efeito sonoro: arquivo em public/, instante (s), volume e duração (s; padrão 3). */
export type SomDoc = {t: number; arq: string; vol: number; dur?: number};

/** Narração (um áudio por bloco), trilha com fade no fim e efeitos (os longos somem devagar). */
export const TrilhaDoc: React.FC<{beats: Beat[]; sons: SomDoc[]; totalFrames: number; musica?: string; volMusica: number}> = ({beats, sons, totalFrames, musica, volMusica}) => (
  <>
    {beats.map((b) => (
      <Sequence key={b.id} from={Math.round(b.inicio * FPS)} durationInFrames={Math.ceil((b.duracao + 0.3) * FPS)} layout="none">
        <Audio src={staticFile(b.arquivo)} trimBefore={b.corte ? Math.round(b.corte * FPS) : undefined} />
      </Sequence>
    ))}
    {musica && <Audio src={staticFile(musica)} volume={(f) => volMusica * Math.min(1, f / (1.5 * FPS), (totalFrames - f) / (3 * FPS))} />}
    {sons.map((s, i) => {
      const dur = Math.ceil((s.dur ?? 3) * FPS);
      return (
        <Sequence key={i} from={Math.max(0, Math.round(s.t * FPS))} durationInFrames={dur} layout="none">
          <Audio src={staticFile(s.arq)} volume={(f) => s.vol * Math.min(1, f / (0.4 * FPS), (dur - f) / (1.2 * FPS))} />
        </Sequence>
      );
    })}
  </>
);

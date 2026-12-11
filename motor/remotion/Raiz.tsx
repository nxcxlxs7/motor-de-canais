import {Composition, Still, type CalculateMetadataFunction} from 'remotion';
import {FPS} from './kit/tempo';
import {Banner, CtaDemo, EtiquetaCta, Logo, Prancha, TelaFinalCta, type PropsMarca} from './Marca';
import {SomVideo, Video} from './Video';
import {MotorMapa, SomMapa, type PropsMapa} from './mapa/MotorMapa';
import type {PropsVideo} from './tipos';

// Duas composições para qualquer vídeo: o vídeo chega pronto por inputProps ({compilado}), então a duração sai dele.
const duracao: CalculateMetadataFunction<PropsVideo> = ({props}) => ({
  durationInFrames: Math.max(1, Math.ceil((props.compilado?.total ?? 10) * FPS)),
});
const duracaoMapa: CalculateMetadataFunction<PropsMapa> = ({props}) => ({
  durationInFrames: Math.max(1, Math.ceil((props.compilado?.total ?? 10) * FPS)),
});
// demonstração do CTA: 7 s de etiqueta + a tela final do canal
const duracaoCta: CalculateMetadataFunction<PropsMarca> = ({props}) => ({
  durationInFrames: Math.ceil((7 + (props.marca?.cta?.telaFinal || 12)) * FPS),
});

export const Raiz: React.FC = () => (
  <>
    <Composition id="Video" component={Video} fps={FPS} width={1920} height={1080} durationInFrames={300} defaultProps={{compilado: null}} calculateMetadata={duracao} />
    <Composition id="Som" component={SomVideo} fps={FPS} width={1920} height={1080} durationInFrames={300} defaultProps={{compilado: null}} calculateMetadata={duracao} />
    {/* vídeo de mapa (roteiro.json com "tipo": "mapa"): {compilado, geo, mapas} por inputProps */}
    <Composition id="Mapa" component={MotorMapa} fps={FPS} width={1920} height={1080} durationInFrames={300} defaultProps={{compilado: null, geo: null, mapas: null}} calculateMetadata={duracaoMapa} />
    <Composition id="SomMapa" component={SomMapa} fps={FPS} width={1920} height={1080} durationInFrames={300} defaultProps={{compilado: null, geo: null, mapas: null}} calculateMetadata={duracaoMapa} />
    {/* marca do canal (bin/marca.mjs): a marca chega por inputProps ({marca}) */}
    <Still id="Logo" component={Logo} width={800} height={800} defaultProps={{marca: null}} />
    <Still id="Banner" component={Banner} width={2560} height={1440} defaultProps={{marca: null}} />
    <Still id="Prancha" component={Prancha} width={1920} height={1080} defaultProps={{marca: null}} />
    <Still id="EtiquetaCta" component={EtiquetaCta} width={1920} height={1080} defaultProps={{marca: null}} />
    <Still id="TelaFinal" component={TelaFinalCta} width={1920} height={1080} defaultProps={{marca: null}} />
    <Composition id="CtaDemo" component={CtaDemo} fps={FPS} width={1920} height={1080} durationInFrames={19 * FPS} defaultProps={{marca: null}} calculateMetadata={duracaoCta} />
  </>
);

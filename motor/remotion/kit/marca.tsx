// O símbolo e o selo da marca do canal. Servem à marca (motor/remotion/Marca.tsx: logo, banner, prancha) e às peças
// que levam a marca para dentro do vídeo (kit/cta.tsx: etiqueta de inscrição e tela final).
import {K} from './pecas';
import {F} from './tela';

export type Simbolo = {tipo: 'iniciais'; texto: string} | {tipo: 'svg'; svg: string};

/** O símbolo no tamanho pedido: as iniciais na fonte de título, ou o SVG (que usa currentColor) na cor de destaque. */
export const SimboloMarca: React.FC<{s: Simbolo; tam: number; cor?: string}> = ({s, tam, cor}) =>
  s.tipo === 'iniciais' ? (
    <div style={{fontFamily: F.titulo, fontWeight: 900, fontSize: tam * (s.texto.length > 2 ? 0.42 : 0.58), color: cor ?? K.destaque, letterSpacing: -tam * 0.015, lineHeight: 1}}>{s.texto}</div>
  ) : (
    <div className="simbolo" style={{width: tam * 0.72, height: tam * 0.72, color: cor ?? K.destaque}}>
      <style>{'.simbolo svg{width:100%;height:100%;display:block}'}</style>
      <div style={{width: '100%', height: '100%'}} dangerouslySetInnerHTML={{__html: s.svg}} />
    </div>
  );

/** O selo redondo do logo (também é a foto do perfil: o YouTube corta em círculo). */
export const Selo: React.FC<{simbolo: Simbolo; tam: number}> = ({simbolo, tam}) => (
  <div style={{width: tam, height: tam, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${K.base2} 0%, ${K.base} 70%)`, border: `${Math.max(2, tam * 0.025)}px solid ${K.destaque}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', flexShrink: 0}}>
    <SimboloMarca s={simbolo} tam={tam} />
  </div>
);

/** Iniciais a partir do nome do canal (quando a marca não tem símbolo). */
export const iniciais = (nome: string): Simbolo => ({
  tipo: 'iniciais',
  texto: nome.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z]/.test(p)).map((p) => p[0].toUpperCase()).slice(0, 2).join('') || nome.slice(0, 1).toUpperCase(),
});

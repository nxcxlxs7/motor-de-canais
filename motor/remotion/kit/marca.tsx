// O símbolo e o selo da marca do canal. Servem à marca (motor/remotion/Marca.tsx: logo, banner, prancha) e às peças
// que levam a marca para dentro do vídeo (kit/cta.tsx: etiqueta de inscrição e tela final).
import {comAlfa, legivel, letraSobre} from './edicao';
import {K} from './pecas';
import {F} from './tela';

export type Simbolo = {tipo: 'iniciais'; texto: string} | {tipo: 'svg'; svg: string};

/**
 * O molde da marca (0.2.14; canal.json › marca.molde, docs/CARA.md): o desenho do selo, o do banner e o fundo dos dois e
 * da tela final. O que faltar fica no de sempre (anel, selo e escuro). Os nomes moram em kit/marcas.json.
 */
export type MoldeMarca = {selo?: 'anel' | 'cheio' | 'claro' | 'horizonte' | 'quadro'; banner?: 'selo' | 'cartaz' | 'faixa' | 'dividido' | 'padrao'; fundo?: 'escuro' | 'claro' | 'destaque'};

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
export const Selo: React.FC<{simbolo: Simbolo; tam: number; molde?: MoldeMarca}> = ({simbolo, tam, molde}) => {
  const base: React.CSSProperties = {width: tam, height: tam, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', flexShrink: 0};
  const fio = Math.max(2, tam * 0.025);
  switch (molde?.selo) {
    case 'cheio': // cor do canal de ponta a ponta, símbolo escuro
      return (
        <div style={{...base, backgroundColor: K.destaque, border: `${fio}px solid ${K.base}`}}>
          <SimboloMarca s={simbolo} tam={tam * 1.06} cor={letraSobre(K.destaque)} />
        </div>
      );
    case 'claro': // papel claro, símbolo escuro, aro grosso na cor do canal
      return (
        <div style={{...base, backgroundColor: K.creme, border: `${fio * 2}px solid ${K.destaque}`}}>
          <SimboloMarca s={simbolo} tam={tam * 0.92} cor={K.base} />
        </div>
      );
    case 'horizonte': // o símbolo em cima de uma linha de horizonte
      return (
        <div style={{...base, background: `linear-gradient(180deg, ${K.base2} 0 69%, ${K.destaque} 69% 100%)`, overflow: 'hidden', ...(molde.fundo === 'destaque' ? {border: `${fio}px solid ${K.base}`} : {})}}>
          <div style={{transform: 'translateY(-19%)'}}>
            <SimboloMarca s={simbolo} tam={tam * 0.72} cor={K.branco} />
          </div>
        </div>
      );
    case 'quadro': // losango vazado, símbolo branco
      return (
        <div style={{...base, backgroundColor: K.base, position: 'relative'}}>
          <div style={{position: 'absolute', width: tam * 0.66, height: tam * 0.66, border: `${fio * 1.6}px solid ${K.destaque}`, transform: 'rotate(45deg)', boxSizing: 'border-box'}} />
          <SimboloMarca s={simbolo} tam={tam * 0.6} cor={K.branco} />
        </div>
      );
    default:
      return (
        <div style={{...base, background: `radial-gradient(circle at 35% 30%, ${K.base2} 0%, ${K.base} 70%)`, border: `${fio}px solid ${K.destaque}`}}>
          <SimboloMarca s={simbolo} tam={tam} />
        </div>
      );
  }
};

/** O fundo do banner e da tela final, com as cores de letra que se leem nele. */
export const fundoDaMarca = (molde?: MoldeMarca) => {
  if (molde?.fundo === 'claro') return {fundo: K.creme, letra: K.base, fraca: comAlfa(K.base, 0.72), viva: legivel(K.destaque, K.creme), fio: K.destaque, vazio: comAlfa(K.base, 0.08)};
  if (molde?.fundo === 'destaque') {
    const letra = letraSobre(K.destaque);
    return {fundo: K.destaque, letra, fraca: comAlfa(letra, 0.82), viva: letra, fio: letra, vazio: comAlfa(letra, 0.12)};
  }
  return {fundo: `linear-gradient(135deg, ${K.base} 0%, ${K.base2} 55%, ${K.base} 100%)`, letra: K.branco, fraca: K.cinza, viva: K.destaque, fio: K.destaque, vazio: comAlfa(K.base, 0.69)};
};

/** Iniciais a partir do nome do canal (quando a marca não tem símbolo). */
export const iniciais = (nome: string): Simbolo => ({
  tipo: 'iniciais',
  texto: nome.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z]/.test(p)).map((p) => p[0].toUpperCase()).slice(0, 2).join('') || nome.slice(0, 1).toUpperCase(),
});

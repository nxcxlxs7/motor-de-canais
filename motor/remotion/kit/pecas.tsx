// Kit de peças do motor geral. Veio do piloto "copropriété" de um canal em francês (26/11/2026). As cores (K) e o idioma dos
// números (CONF) vêm do tema do canal: motor/remotion/Video.tsx troca os valores antes de desenhar cada quadro.
import {AbsoluteFill, Img, OffthreadVideo, staticFile} from 'remotion';
import {clamp01, elastico, janela, lerp, prog, saida, suave} from './anim';
import {comFio, corDoVeu, emCaixa, emCaixaAlta, tintas, tratamento, vivaNaCaixa} from './edicao';
import {FPS} from './tempo';
import {F} from './tela';

// Piloto "le piège de la copropriété" (França): prédio francês dos anos 70 em corte, um aposentado por andar,
// livro-caixa ("registre") e grafismos. Paleta: azul-marinho de noite com âmbar de luz acesa.
export const K = {
  base: '#0F1B2D',
  base2: '#1A2940',
  destaque: '#F2B233',
  vermelho: '#E5484D',
  verde: '#3DBE7A',
  branco: '#FFFFFF',
  creme: '#F4EBDD',
  cinza: '#B8C2D0',
};

const SOMBRA_TXT = '0 4px 18px rgba(0,0,0,0.55)';
const CAIXA = 'rgba(12,20,34,0.9)';

/* ------------------------------------------------------------------ prédio em corte */

export const SOL = 1000; // linha da rua
export const HN = 118; // altura de um andar (laje incluída)
export const X0 = 460; // fachada esquerda
export const X1 = 1460; // fachada direita
const POCO: [number, number] = [900, 1020]; // poço do elevador
export const ANDARES = 7; // térreo + 6
export const pisoAndar = (i: number) => SOL - i * HN;
export const centroAndar = (i: number) => SOL - i * HN - HN / 2;

export type Cam = {cx: number; cy: number; z: number};

const PAREDE = '#EAD9B8';
const CHAO = '#A07D5B';
const CONCRETO = '#D8CBB4';
const LAJE = '#B9A88E';

/** Pessoa em estilo chapado. y = linha do chão (pés). */
export const Pessoa: React.FC<{x: number; y: number; t: number; cabelo: string; roupa: string; calca?: string; mulher?: boolean; bengala?: boolean; sentado?: boolean; fase?: number; h?: number; segura?: 'carta' | 'calc' | 'caixa' | null; vira?: 1 | -1}> = ({
  x, y, t, cabelo, roupa, calca = '#3B4252', mulher = false, bengala = false, sentado = false, fase = 0, h = 76, segura = null, vira = 1,
}) => {
  const resp = Math.sin(t * 1.6 + fase) * 1.2; // respiração
  const pe = sentado ? y - 20 : y;
  const quadril = sentado ? y - 22 : y - h * 0.42;
  const ombro = y - h * (sentado ? 0.68 : 0.8) + resp;
  const cabeca = ombro - 13;
  return (
    <g transform={`translate(${x},0) scale(${vira},1)`}>
      {/* pernas */}
      {sentado ? (
        <>
          <rect x={-9} y={quadril - 4} width={26} height={10} rx={4} fill={calca} />
          <rect x={12} y={quadril} width={8} height={pe - quadril + 20} rx={3} fill={calca} />
        </>
      ) : (
        <>
          <rect x={-9} y={quadril} width={8} height={pe - quadril} rx={3} fill={calca} />
          <rect x={2} y={quadril} width={8} height={pe - quadril} rx={3} fill={calca} />
        </>
      )}
      {/* tronco */}
      <rect x={-12} y={ombro} width={24} height={quadril - ombro + 4} rx={9} fill={roupa} />
      {mulher && !sentado && <path d={`M -13 ${quadril - 6} L 13 ${quadril - 6} L 16 ${quadril + 14} L -16 ${quadril + 14} Z`} fill={roupa} />}
      {/* braço */}
      {segura ? (
        <>
          <rect x={6} y={ombro + 6} width={20} height={7} rx={3.5} fill={roupa} />
          {segura === 'carta' && <rect x={22} y={ombro - 6} width={15} height={19} fill="#FFFFFF" stroke="#C9C1B2" strokeWidth={1} />}
          {segura === 'calc' && <rect x={22} y={ombro + 2} width={12} height={16} rx={2} fill="#2D3440" />}
          {segura === 'caixa' && <rect x={14} y={ombro - 2} width={26} height={22} fill="#C69C6D" stroke="#9E7647" strokeWidth={1.5} />}
        </>
      ) : (
        <rect x={7} y={ombro + 6} width={7} height={h * 0.34} rx={3.5} fill={roupa} />
      )}
      {bengala && <line x1={20} y1={ombro + 26} x2={26} y2={y} stroke="#5B4636" strokeWidth={3} strokeLinecap="round" />}
      {/* cabeça e cabelo */}
      <circle cx={0} cy={cabeca} r={11} fill="#E9C3A4" />
      {mulher ? (
        <>
          <path d={`M -12 ${cabeca + 2} Q -12 ${cabeca - 14} 0 ${cabeca - 13} Q 12 ${cabeca - 14} 12 ${cabeca + 2} Q 6 ${cabeca - 6} -12 ${cabeca + 2} Z`} fill={cabelo} />
          <circle cx={-8} cy={cabeca - 9} r={5.5} fill={cabelo} />
        </>
      ) : (
        <path d={`M -11 ${cabeca - 1} Q -10 ${cabeca - 13} 1 ${cabeca - 12} Q 11 ${cabeca - 11} 11 ${cabeca - 3} L 8 ${cabeca - 6} Q 0 ${cabeca - 8} -8 ${cabeca - 4} Z`} fill={cabelo} />
      )}
      <circle cx={5} cy={cabeca - 1} r={1.5} fill="#2B2B2B" />
    </g>
  );
};

const Caixa: React.FC<{x: number; y: number; l?: number; a?: number}> = ({x, y, l = 34, a = 26}) => (
  <g>
    <rect x={x} y={y - a} width={l} height={a} fill="#C69C6D" stroke="#9E7647" strokeWidth={1.5} />
    <line x1={x} y1={y - a + 6} x2={x + l} y2={y - a + 6} stroke="#E8D2B0" strokeWidth={3} />
  </g>
);

const Janela: React.FC<{x: number; y: number; l?: number; a?: number; noite?: boolean}> = ({x, y, l = 70, a = 54, noite = true}) => (
  <g>
    <rect x={x} y={y} width={l} height={a} fill={noite ? '#22385A' : '#9CC7E8'} stroke="#F7F1E6" strokeWidth={5} />
    <line x1={x + l / 2} y1={y} x2={x + l / 2} y2={y + a} stroke="#F7F1E6" strokeWidth={3} />
    {noite && <circle cx={x + l * 0.72} cy={y + a * 0.3} r={4} fill="#F6E7B8" opacity={0.8} />}
  </g>
);

const Mesa: React.FC<{x: number; y: number; l?: number}> = ({x, y, l = 70}) => (
  <g>
    <rect x={x} y={y - 34} width={l} height={6} rx={2} fill="#7A5A3E" />
    <rect x={x + 6} y={y - 28} width={5} height={28} fill="#6A4C33" />
    <rect x={x + l - 11} y={y - 28} width={5} height={28} fill="#6A4C33" />
  </g>
);

const Sofa: React.FC<{x: number; y: number; cor?: string; l?: number}> = ({x, y, cor = '#5E7FA8', l = 90}) => (
  <g>
    <rect x={x} y={y - 40} width={l} height={22} rx={8} fill={cor} />
    <rect x={x - 4} y={y - 24} width={l + 8} height={18} rx={6} fill={cor} />
    <rect x={x} y={y - 6} width={6} height={6} fill="#3A2E24" />
    <rect x={x + l - 6} y={y - 6} width={6} height={6} fill="#3A2E24" />
  </g>
);

const Planta: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g>
    <rect x={x - 9} y={y - 18} width={18} height={18} rx={3} fill="#B5643C" />
    <ellipse cx={x - 7} cy={y - 30} rx={8} ry={14} fill="#4E8B57" transform={`rotate(-20 ${x - 7} ${y - 30})`} />
    <ellipse cx={x + 7} cy={y - 32} rx={8} ry={15} fill="#5FA068" transform={`rotate(18 ${x + 7} ${y - 32})`} />
  </g>
);

const Lampada: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g>
    <line x1={x} y1={y - 70} x2={x} y2={y} stroke="#4A3F35" strokeWidth={3} />
    <path d={`M ${x - 14} ${y - 70} L ${x + 14} ${y - 70} L ${x + 9} ${y - 88} L ${x - 9} ${y - 88} Z`} fill="#F2D58A" />
  </g>
);

const Cama: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g>
    <rect x={x} y={y - 26} width={96} height={16} rx={4} fill="#F7F1E6" />
    <rect x={x} y={y - 12} width={96} height={12} fill="#7A5A3E" />
    <rect x={x - 6} y={y - 44} width={8} height={44} fill="#6A4C33" />
    <rect x={x + 4} y={y - 34} width={26} height={9} rx={4} fill="#FFFFFF" />
    <rect x={x + 32} y={y - 28} width={64} height={6} fill="#9DB6D3" />
  </g>
);

const Cachorro: React.FC<{x: number; y: number; t: number}> = ({x, y, t}) => {
  const rabo = Math.sin(t * 9) * 6;
  return (
    <g>
      <ellipse cx={x} cy={y - 13} rx={17} ry={9} fill="#C08A55" />
      <circle cx={x + 17} cy={y - 21} r={8} fill="#C08A55" />
      <ellipse cx={x + 21} cy={y - 26} rx={3} ry={6} fill="#8E5F36" />
      <rect x={x - 12} y={y - 8} width={5} height={8} fill="#A8743F" />
      <rect x={x + 7} y={y - 8} width={5} height={8} fill="#A8743F" />
      <line x1={x - 16} y1={y - 15} x2={x - 26} y2={y - 22 + rabo} stroke="#C08A55" strokeWidth={4} strokeLinecap="round" />
    </g>
  );
};

const Radiador: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g>
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={x + i * 7} y={y - 30} width={5} height={24} rx={2} fill="#E9E4DA" stroke="#BDB6A8" strokeWidth={1} />
    ))}
  </g>
);

const Placa: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g>
    <rect x={x} y={y} width={60} height={26} fill={K.vermelho} />
    <text x={x + 30} y={y + 18} fontSize={12} fontWeight={800} fill="#FFFFFF" textAnchor="middle" fontFamily={F.texto}>
      À VENDRE
    </text>
  </g>
);

/** Conteúdo de cada andar (lado esquerdo; o direito fica com vizinhos de luz apagada). */
const Interior: React.FC<{i: number; t: number}> = ({i, t}) => {
  const y = pisoAndar(i) - 10; // chão (em cima da laje)
  const ax = X0 + 10;
  switch (i) {
    case 0:
      return (
        <g>
          {/* hall com as caixas de correio */}
          {[0, 1, 2].map((l) => [0, 1, 2, 3, 4, 5].map((c) => <rect key={`${l}${c}`} x={ax + 40 + c * 34} y={y - 82 + l * 22} width={30} height={18} rx={2} fill="#7D8794" stroke="#5B6470" strokeWidth={1.5} />))}
          <rect x={ax + 40} y={y - 16} width={204} height={6} fill="#5B6470" />
          <Planta x={ax + 300} y={y} />
          <rect x={ax + 340} y={y - 92} width={70} height={92} fill="#9CB9CF" stroke="#F7F1E6" strokeWidth={5} />
        </g>
      );
    case 1:
      return (
        <g>
          <Janela x={ax + 170} y={y - 86} />
          <Sofa x={ax + 40} y={y} cor="#6F8FB5" />
          <Caixa x={ax + 260} y={y} />
          <Caixa x={ax + 296} y={y} l={30} a={22} />
          <Caixa x={ax + 270} y={y - 26} l={28} a={22} />
          <Pessoa x={ax + 220} y={y} t={t} cabelo="#C9C9C9" roupa="#3F6E9E" segura="caixa" />
          <Pessoa x={ax + 360} y={y} t={t} fase={1} cabelo="#D8D2C8" roupa="#B5536B" mulher vira={-1} />
        </g>
      );
    case 2:
      return (
        <g>
          <Janela x={ax + 260} y={y - 86} />
          <Lampada x={ax + 60} y={y} />
          <rect x={ax + 90} y={y - 44} width={60} height={30} rx={8} fill="#8C5E4A" />
          <rect x={ax + 86} y={y - 60} width={14} height={50} rx={6} fill="#8C5E4A" />
          <Pessoa x={ax + 128} y={y} t={t} cabelo="#E4E4E4" roupa="#5A6B4E" sentado segura="carta" />
          <Planta x={ax + 380} y={y} />
        </g>
      );
    case 3:
      return (
        <g>
          <Janela x={ax + 160} y={y - 86} />
          <Radiador x={ax + 176} y={y} />
          <Mesa x={ax + 230} y={y} l={90} />
          <rect x={ax + 250} y={y - 40} width={16} height={6} fill="#FFFFFF" />
          <rect x={ax + 280} y={y - 40} width={16} height={6} fill="#FFFFFF" />
          <Pessoa x={ax + 215} y={y} t={t} cabelo="#B8B8B8" roupa="#4B5D7A" segura="carta" />
          <Pessoa x={ax + 345} y={y} t={t} fase={2} cabelo="#E8E2D6" roupa="#9A6FA8" mulher vira={-1} segura="carta" />
          <Sofa x={ax + 30} y={y} cor="#7E6B5A" l={80} />
        </g>
      );
    case 4:
      return (
        <g>
          <Janela x={ax + 150} y={y - 86} />
          <Placa x={ax + 155} y={y - 74} />
          <Caixa x={ax + 40} y={y} />
          <Caixa x={ax + 76} y={y} l={30} a={22} />
          <Caixa x={ax + 50} y={y - 26} l={28} a={22} />
          <Caixa x={ax + 330} y={y} />
          <Pessoa x={ax + 250} y={y} t={t} cabelo="#C2C2C2" roupa="#6B4E3D" bengala />
          <Pessoa x={ax + 296} y={y} t={t} fase={1.4} cabelo="#DCD6CC" roupa="#3E7C79" mulher vira={-1} segura="caixa" />
        </g>
      );
    case 5:
      return (
        <g>
          <Janela x={ax + 230} y={y - 86} />
          <Cama x={ax + 30} y={y} />
          <Pessoa x={ax + 190} y={y} t={t} cabelo="#EFEFEF" roupa="#C4734F" mulher />
          <Cachorro x={ax + 250} y={y} t={t} />
          <Planta x={ax + 390} y={y} />
        </g>
      );
    default:
      return (
        <g>
          {/* a melhor vista: janela grande com a cidade */}
          <rect x={ax + 210} y={y - 92} width={190} height={74} fill="#1E3557" stroke="#F7F1E6" strokeWidth={5} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
            <rect key={k} x={ax + 216 + k * 23} y={y - 40 - ((k * 37) % 30)} width={16} height={22 + ((k * 37) % 30)} fill="#2C4870" />
          ))}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
            <rect key={`l${k}`} x={ax + 220 + k * 23} y={y - 34 - ((k * 37) % 30)} width={4} height={4} fill="#F6E7B8" />
          ))}
          <Mesa x={ax + 70} y={y} l={86} />
          <rect x={ax + 96} y={y - 42} width={14} height={8} rx={2} fill="#2D3440" />
          <rect x={ax + 120} y={y - 39} width={22} height={5} fill="#FFFFFF" />
          <Pessoa x={ax + 60} y={y} t={t} cabelo="#F2F2F2" roupa="#6C5B7B" mulher sentado segura="calc" />
        </g>
      );
  }
};

/** Vizinhos do lado direito: móveis em silhueta (luz apagada). */
const Vizinho: React.FC<{i: number}> = ({i}) => {
  const y = pisoAndar(i) - 10;
  const bx = POCO[1] + 20;
  if (i === 0) {
    return (
      <g>
        <rect x={bx + 120} y={y - 96} width={110} height={96} fill="#7FA3BF" stroke="#F7F1E6" strokeWidth={5} />
        <line x1={bx + 175} y1={y - 96} x2={bx + 175} y2={y} stroke="#F7F1E6" strokeWidth={3} />
        <rect x={bx + 300} y={y - 22} width={60} height={22} rx={4} fill="#6B4E3D" />
      </g>
    );
  }
  return (
    <g>
      <Janela x={bx + 150 + (i % 2) * 60} y={y - 86} />
      {i % 2 ? <Sofa x={bx + 40} y={y} cor="#7A8796" /> : <Mesa x={bx + 50} y={y} l={80} />}
      <Planta x={bx + 360} y={y} />
    </g>
  );
};

/**
 * O prédio inteiro em corte, num SVG de 1920×1080 movido pela câmera.
 * luz[i] (0–1) acende o andar i; cabine = andar (fracionário) do elevador; portas 0–1 (aberta);
 * fachada 0–1 cobre o corte com a fachada fechada (abertura do vídeo); brilho[i] faz o andar piscar.
 */
export const Immeuble: React.FC<{t: number; cam: Cam; luz: number[]; cabine: number; portas: number; fachada?: number; brilho?: number[]}> = ({t, cam, luz, cabine, portas, fachada = 0, brilho = []}) => {
  const {cx, cy, z} = cam;
  const tx = 960 - cx * z;
  const ty = 540 - cy * z;
  const topo = pisoAndar(ANDARES);
  const cabY = pisoAndar(cabine) - 10;
  return (
    <AbsoluteFill style={{backgroundColor: K.base}}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        <defs>
          <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0B1526" />
            <stop offset="0.7" stopColor="#24395C" />
            <stop offset="1" stopColor="#3E5378" />
          </linearGradient>
        </defs>
        <g transform={`translate(${tx},${ty}) scale(${z})`}>
          <rect x={-2000} y={-2000} width={6000} height={3000 + SOL} fill="url(#ceu)" />
          {/* cidade ao fundo */}
          {[...Array(14)].map((_, k) => {
            const bx = -300 + k * 190;
            const h = 260 + ((k * 73) % 220);
            return <rect key={k} x={bx} y={SOL - h} width={150} height={h} fill="#1B2A44" />;
          })}
          {[...Array(40)].map((_, k) => (
            <rect key={`j${k}`} x={-280 + ((k * 97) % 2600)} y={SOL - 60 - ((k * 53) % 340)} width={10} height={12} fill="#E8D49A" opacity={0.35} />
          ))}
          {/* árvores */}
          {[240, 330, 1600, 1700].map((x, k) => (
            <g key={x}>
              <rect x={x - 6} y={SOL - 70} width={12} height={70} fill="#3A2C22" />
              <circle cx={x} cy={SOL - 100 - (k % 2) * 14} r={46} fill="#24452F" />
            </g>
          ))}
          {/* rua */}
          <rect x={-2000} y={SOL} width={6000} height={400} fill="#1A1F27" />
          <rect x={-2000} y={SOL} width={6000} height={14} fill="#596273" />

          {/* paredes do fundo e conteúdo dos andares */}
          {[...Array(ANDARES)].map((_, i) => {
            const y0 = pisoAndar(i + 1);
            return (
              <g key={i}>
                <rect x={X0} y={y0} width={POCO[0] - X0} height={HN} fill={PAREDE} />
                <rect x={POCO[1]} y={y0} width={X1 - POCO[1]} height={HN} fill={PAREDE} />
                <rect x={X0} y={pisoAndar(i) - 10} width={X1 - X0} height={10} fill={CHAO} />
                <Interior i={i} t={t} />
                <Vizinho i={i} />
                {/* luz apagada: véu escuro; o lado do vizinho fica sempre mais escuro */}
                <rect x={X0} y={y0} width={POCO[0] - X0} height={HN} fill="#0B1424" opacity={0.74 * (1 - (luz[i] ?? 0))} />
                <rect x={POCO[1]} y={y0} width={X1 - POCO[1]} height={HN} fill="#0B1424" opacity={0.62} />
                {(brilho[i] ?? 0) > 0 && <rect x={X0} y={y0} width={POCO[0] - X0} height={HN} fill="#F2B233" opacity={0.35 * brilho[i]} />}
              </g>
            );
          })}

          {/* poço e cabine do elevador */}
          <rect x={POCO[0]} y={topo} width={POCO[1] - POCO[0]} height={SOL - topo} fill="#18202C" />
          <line x1={POCO[0] + 30} y1={topo} x2={POCO[0] + 30} y2={SOL} stroke="#3A4556" strokeWidth={3} />
          <line x1={POCO[1] - 30} y1={topo} x2={POCO[1] - 30} y2={SOL} stroke="#3A4556" strokeWidth={3} />
          <line x1={960} y1={topo} x2={960} y2={cabY - 96} stroke="#6E7A8C" strokeWidth={2} />
          <g>
            <rect x={POCO[0] + 12} y={cabY - 96} width={POCO[1] - POCO[0] - 24} height={96} fill="#C9CED6" stroke="#8C95A3" strokeWidth={3} />
            <rect x={POCO[0] + 20} y={cabY - 88} width={POCO[1] - POCO[0] - 40} height={80} fill="#F3E7C4" opacity={0.85} />
            {/* portas que abrem para os lados */}
            <rect x={POCO[0] + 20} y={cabY - 88} width={((POCO[1] - POCO[0] - 40) / 2) * (1 - portas)} height={80} fill="#9AA3B0" stroke="#7B8492" strokeWidth={1.5} />
            <rect x={POCO[1] - 20 - ((POCO[1] - POCO[0] - 40) / 2) * (1 - portas)} y={cabY - 88} width={((POCO[1] - POCO[0] - 40) / 2) * (1 - portas)} height={80} fill="#9AA3B0" stroke="#7B8492" strokeWidth={1.5} />
          </g>

          {/* lajes, paredes laterais e telhado */}
          {[...Array(ANDARES + 1)].map((_, i) => (
            <rect key={`l${i}`} x={X0 - 14} y={pisoAndar(i) - 8} width={X1 - X0 + 28} height={14} fill={LAJE} />
          ))}
          <rect x={X0 - 14} y={topo - 6} width={14} height={SOL - topo + 6} fill={CONCRETO} />
          <rect x={X1} y={topo - 6} width={14} height={SOL - topo + 6} fill={CONCRETO} />
          <rect x={X0 - 30} y={topo - 30} width={X1 - X0 + 60} height={24} fill={CONCRETO} />
          <rect x={1180} y={topo - 70} width={90} height={40} fill={LAJE} />
          {/* números dos andares */}
          {[...Array(ANDARES)].map((_, i) => (
            <text key={`n${i}`} x={X0 - 40} y={centroAndar(i) + 10} fontSize={30} fontWeight={800} fill={K.cinza} textAnchor="end" fontFamily={F.titulo} opacity={0.8 * (1 - prog(z, 1.1, 1.3) * (1 - prog(z, 1.8, 2.0)))}>
              {i === 0 ? 'RDC' : `${i}`}
            </text>
          ))}

          {/* fachada fechada (abertura) */}
          {fachada > 0 && (
            <g opacity={fachada}>
              <rect x={X0 - 14} y={topo - 6} width={X1 - X0 + 28} height={SOL - topo + 6} fill={CONCRETO} />
              {[...Array(ANDARES)].map((_, i) =>
                [0, 1, 2, 3, 4, 5].map((c) => (
                  <g key={`f${i}${c}`}>
                    <rect x={X0 + 40 + c * 160} y={pisoAndar(i + 1) + 22} width={90} height={i === 0 ? 96 : 70} fill={(i * 7 + c * 3) % 5 === 0 ? '#F2D58A' : '#2A3D5C'} stroke="#F7F1E6" strokeWidth={4} />
                    {i > 0 && <rect x={X0 + 30 + c * 160} y={pisoAndar(i + 1) + 92} width={110} height={8} fill={LAJE} />}
                  </g>
                )),
              )}
            </g>
          )}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ fundos (vídeo) */

export const Fundo: React.FC<{t: number; de: number; ate: number; src: string; desde?: number; durClipe?: number; zoom?: [number, number]; veu?: number; lado?: [number, number]}> = ({
  t, de, ate, src, desde = 0, durClipe, zoom = [1.04, 1.12], veu = 0.35, lado,
}) => {
  const k = suave(prog(t, de, ate));
  const z = lerp(zoom[0], zoom[1], k);
  const seg = ate - de + 1;
  const taxa = durClipe ? Math.max(0.5, Math.min(1, (durClipe - desde) / seg)) : 1;
  const ehVideo = /\.(mp4|webm|mov)$/i.test(src);
  const cor = tratamento();
  const v = corDoVeu();
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#000'}}>
      <AbsoluteFill style={{transform: lado ? `translateX(${lerp(lado[0], lado[1], k)}%) scale(${z})` : `scale(${z})`, ...(cor.filtro ? {filter: cor.filtro} : {})}}>
        {ehVideo ? (
          <OffthreadVideo src={staticFile(src)} muted startFrom={Math.round(desde * FPS)} playbackRate={taxa} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        ) : (
          <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        )}
      </AbsoluteFill>
      {cor.camadas.map((c, i) => (
        <AbsoluteFill key={i} style={{backgroundColor: c.cor, mixBlendMode: c.modo, opacity: c.a}} />
      ))}
      <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(${v},${veu * 0.6}) 0%, rgba(${v},${veu}) 55%, rgba(${v},${Math.min(0.85, veu + 0.35)}) 100%)`}} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ grafismos */

/** Idioma dos números (separador de milhar): vem do tema do canal (motor/remotion/Video.tsx). */
export const CONF = {local: 'fr-FR'};
export const fmt = (v: number) => Math.round(v).toLocaleString(CONF.local).replace(/ | /g, ' ');

/** Etiqueta do andar ou do personagem: barrinha âmbar + caixa escura. */
export const Etiqueta: React.FC<{t: number; em: number; ate: number; texto: string; sub?: string; x?: number; y?: number}> = ({t, em, ate, texto, sub, x = 90, y = 80}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.3);
  const dx = (1 - saida(prog(t, em, em + 0.45))) * -40;
  const L = tintas('titulo');
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: a, transform: `translateX(${dx}px)`, display: 'flex'}}>
      {comFio() && <div style={{width: 10, backgroundColor: K.destaque}} />}
      <div style={emCaixa('titulo', {backgroundColor: CAIXA, padding: '14px 26px 14px 22px'})}>
        <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 42, color: L.forte, letterSpacing: 1.5, textTransform: emCaixaAlta()}}>{texto}</div>
        {sub && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 26, color: L.fraca, marginTop: 4}}>{sub}</div>}
      </div>
    </div>
  );
};

/** Número grande que conta até o valor. */
export const Numero: React.FC<{t: number; em: number; ate: number; valor: number; sufixo?: string; prefixo?: string; rotulo?: string; nota?: string; cor?: string; x?: number; y?: number; tam?: number; conta?: number; caixa?: boolean}> = ({
  t, em, ate, valor, sufixo = '', prefixo = '', rotulo, nota, cor = K.destaque, x = 960, y = 470, tam = 170, conta = 1.1, caixa = true,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.25);
  const s = 0.8 + 0.2 * elastico(clamp01((t - em) / 0.45));
  const v = valor * saida(prog(t, em, em + conta));
  const L = caixa ? tintas('painel') : {forte: K.branco, fraca: K.cinza, clara: true};
  const sombra = L.clara ? SOMBRA_TXT : 'none';
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${s})`, opacity: a, textAlign: 'center', whiteSpace: 'nowrap', ...(caixa ? emCaixa('painel', {backgroundColor: CAIXA, padding: '22px 48px 24px', borderRadius: 14, boxShadow: '0 24px 60px rgba(0,0,0,0.5)'}) : {})}}>
      {rotulo && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 36, color: L.forte, letterSpacing: 2, textTransform: 'uppercase', textShadow: sombra}}>{rotulo}</div>}
      <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: tam, color: caixa ? vivaNaCaixa(cor) : cor, lineHeight: 1.05, textShadow: sombra}}>
        {prefixo}
        {fmt(v)}
        {sufixo}
      </div>
      {nota && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 28, color: L.fraca, textShadow: sombra}}>{nota}</div>}
    </div>
  );
};

/** Barras horizontais de comparação. */
export const Barras: React.FC<{t: number; em: number; ate: number; titulo?: string; itens: {rotulo: string; valor: number; texto: string; cor?: string; em?: number}[]; max?: number; x?: number; y?: number; larg?: number; nota?: string}> = ({
  t, em, ate, titulo, itens, max, x = 140, y = 200, larg = 900, nota,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.3);
  const m = max ?? Math.max(...itens.map((i) => i.valor));
  const L = tintas('painel');
  return (
    <div style={emCaixa('painel', {position: 'absolute', left: x, top: y, opacity: a, backgroundColor: CAIXA, padding: '28px 40px 14px', borderLeft: `8px solid ${K.destaque}`, boxShadow: '0 24px 60px rgba(0,0,0,0.5)'})}>
      {titulo && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 40, color: L.forte, marginBottom: 26}}>{titulo}</div>}
      {itens.map((it, i) => {
        const e = it.em ?? em + 0.3 + i * 0.4;
        const k = saida(prog(t, e, e + 0.8));
        const w = (larg * it.valor * k) / Math.max(1, m);
        return (
          <div key={i} style={{marginBottom: 18, opacity: prog(t, e - 0.1, e + 0.2)}}>
            <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 26, color: L.fraca, marginBottom: 6, letterSpacing: 1}}>{it.rotulo}</div>
            <div style={{display: 'flex', alignItems: 'center', width: larg + 260}}>
              <div style={{height: 52, width: Math.max(8, w), backgroundColor: it.cor ?? K.destaque, borderRadius: 4}} />
              <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 48, color: L.forte, marginLeft: 22, opacity: prog(t, e + 0.4, e + 0.8), whiteSpace: 'nowrap'}}>{it.texto}</div>
            </div>
          </div>
        );
      })}
      {nota && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 22, color: L.fraca, marginTop: 4, marginBottom: 8}}>{nota}</div>}
    </div>
  );
};

/** O quadradinho da marca na lista, na edição do canal (na de sempre, nada muda). */
const marcaDaLista = (cor: string): React.CSSProperties => {
  if (comFio()) return {};
  const {padding: _p, paddingLeft: _l, paddingRight: _r, ...c} = emCaixa('rotulo', {}, K.creme);
  return {...c, border: `4px solid ${cor}`, borderBottom: `4px solid ${cor}`};
};

/** Lista que entra item por item (número, ✕, ✓ ou bolinha). */
export const Lista: React.FC<{t: number; em: number; ate: number; titulo?: string; itens: {texto: string; em: number; marca?: 'x' | 'ok' | 'ponto' | string}[]; x?: number; y?: number; tam?: number}> = ({t, em, ate, titulo, itens, x = 140, y = 200, tam = 42}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.3);
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: a}}>
      {titulo && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 46, color: K.destaque, marginBottom: 28, textShadow: SOMBRA_TXT, letterSpacing: 1}}>{titulo}</div>}
      {itens.map((it, i) => {
        const k = prog(t, it.em, it.em + 0.35);
        const cor = it.marca === 'x' ? K.vermelho : it.marca === 'ok' ? K.verde : K.destaque;
        const simb = it.marca === 'x' ? '✕' : it.marca === 'ok' ? '✓' : it.marca === 'ponto' || !it.marca ? '●' : it.marca;
        const L = tintas('rotulo', K.creme);
        return (
          <div key={i} style={{display: 'flex', alignItems: 'center', marginBottom: 20, opacity: k, transform: `translateX(${(1 - saida(k)) * -30}px)`}}>
            <div style={{width: 62, height: 62, flexShrink: 0, borderRadius: comFio() ? 8 : 0, backgroundColor: CAIXA, border: `3px solid ${cor}`, ...marcaDaLista(cor), color: cor, fontSize: simb === '●' ? 24 : 36, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.titulo}}>{simb}</div>
            <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: tam, color: L.forte, marginLeft: 22, ...emCaixa('rotulo', {backgroundColor: 'rgba(12,20,34,0.78)', padding: '6px 18px', borderRadius: 6}, K.creme)}}>{it.texto}</div>
          </div>
        );
      })}
    </div>
  );
};

/** Carimbo grande na diagonal. */
export const Carimbo: React.FC<{t: number; em: number; ate: number; texto: string; x?: number; y?: number; cor?: string; rot?: number; tam?: number}> = ({t, em, ate, texto, x = 960, y = 540, cor = K.vermelho, rot = -8, tam = 90}) => {
  if (t < em || t > ate + 0.1) return null;
  const k = clamp01((t - em) / 0.22);
  const s = lerp(1.8, 1, saida(k));
  const a = Math.min(1, k * 1.6) * (1 - prog(t, ate - 0.3, ate));
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${s})`, opacity: a}}>
      <div style={{border: `8px solid ${cor}`, padding: '10px 36px', fontFamily: F.titulo, fontWeight: 700, fontSize: tam, color: cor, letterSpacing: 6, backgroundColor: 'rgba(12,20,34,0.6)', whiteSpace: 'nowrap'}}>{texto}</div>
    </div>
  );
};

/** Título de abertura em duas linhas. */
export const Titulo: React.FC<{t: number; em: number; ate: number; linhas: [string, string]; tam2?: number}> = ({t, em, ate, linhas, tam2 = 150}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.4);
  const k1 = saida(prog(t, em, em + 0.6));
  const k2 = saida(prog(t, em + 0.35, em + 1.0));
  return (
    <AbsoluteFill style={{opacity: a, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,14,26,0.62)'}}>
      <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 84, color: K.branco, opacity: k1, transform: `translateY(${(1 - k1) * 30}px)`, textShadow: SOMBRA_TXT, textAlign: 'center', maxWidth: 1600}}>{linhas[0]}</div>
      <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: tam2, color: K.destaque, opacity: k2, transform: `scale(${0.9 + 0.1 * k2})`, textShadow: SOMBRA_TXT, letterSpacing: 2, lineHeight: 1.1, textAlign: 'center'}}>{linhas[1]}</div>
    </AbsoluteFill>
  );
};

/** Livro-caixa ("registre"): cartão à direita, as linhas entram com o marcador de cada uma. */
export const Registre: React.FC<{t: number; de: number; ate: number; linhas: {rotulo: string; valor: string; em: number; cor?: string}[]; x?: number; y?: number}> = ({t, de, ate, linhas, x = 1440, y = 60}) => {
  if (t < de - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, de, ate, 0.35);
  const vis = linhas.filter((l) => t >= l.em - 0.02);
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 420, opacity: a}}>
      <div style={{backgroundColor: '#F4EBDD', borderTop: `10px solid ${K.destaque}`, padding: '16px 22px 8px', boxShadow: '0 24px 60px rgba(0,0,0,0.55)', borderRadius: 4}}>
        <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 34, color: K.base, letterSpacing: 4}}>LE REGISTRE</div>
        <div style={{height: 2, backgroundColor: '#C9B99C', margin: '8px 0 4px'}} />
        {vis.length === 0 && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 22, color: '#8A7A63', padding: '8px 0 10px'}}>…</div>}
        {vis.map((l, i) => {
          const k = prog(t, l.em, l.em + 0.4);
          const flash = 1 - prog(t, l.em + 0.4, l.em + 1.6);
          return (
            <div key={i} style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '8px 6px', borderTop: i ? '1px dashed #C9B99C' : undefined, opacity: k, backgroundColor: `rgba(242,178,51,${0.35 * flash})`}}>
              <span style={{fontFamily: F.texto, fontWeight: 700, fontSize: 21, color: '#3A3226', maxWidth: 250, lineHeight: 1.15}}>{l.rotulo}</span>
              <span style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 32, color: l.cor ?? K.vermelho, whiteSpace: 'nowrap', marginLeft: 10}}>{l.valor}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Folha de papel (carta, conta, orçamento, pedido), com carimbo opcional no canto (ex.: "EXEMPLE", "MUSTER"). */
export const Lettre: React.FC<{t: number; em: number; ate: number; linhas: {rotulo: string; valor: string; em: number}[]; x?: number; y?: number; cabecalho?: string; titulo?: string; carimbo?: string}> = ({
  t, em, ate, linhas, x = 1000, y = 150, cabecalho, titulo, carimbo,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.3);
  const k = saida(prog(t, em, em + 0.6));
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 760, opacity: a, transform: `translateY(${(1 - k) * 60}px) rotate(${-2 + 2 * k}deg)`}}>
      <div style={{backgroundColor: '#FBF8F2', padding: '34px 42px 26px', boxShadow: '0 30px 80px rgba(0,0,0,0.6)', position: 'relative'}}>
        {cabecalho && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 20, color: '#6C6458', letterSpacing: 2}}>{cabecalho}</div>}
        {titulo && <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 56, color: '#1C2533', marginTop: cabecalho ? 8 : 0}}>{titulo}</div>}
        <div style={{height: 3, backgroundColor: K.destaque, margin: '10px 0 14px', width: 160}} />
        {linhas.map((l, i) => (
          <div key={i} style={{display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderTop: i ? '1px solid #E3DCCF' : undefined, opacity: prog(t, l.em, l.em + 0.3)}}>
            <span style={{fontFamily: F.texto, fontWeight: 700, fontSize: 26, color: '#3D3529'}}>{l.rotulo}</span>
            <span style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 34, color: '#1C2533'}}>{l.valor}</span>
          </div>
        ))}
        {carimbo && <div style={{position: 'absolute', right: 22, top: 24, border: `3px solid ${K.vermelho}`, color: K.vermelho, fontFamily: F.titulo, fontWeight: 700, fontSize: 24, padding: '2px 12px', transform: 'rotate(6deg)', letterSpacing: 3}}>{carimbo}</div>}
      </div>
    </div>
  );
};

/**
 * Régua de prazos: marcos (um quadrado colorido com uma letra ou sigla e o rótulo embaixo, ex.: "F" / "2028") que
 * entram um por um sobre uma linha, com título opcional e um carimbo opcional que bate em `risco`.
 * Ex.: a régua do DPE de um vídeo francês (G 2025, F 2028, E 2034 e "SUPPRIMÉ ? · VOTE DU 17/11/2026").
 */
export const Calendrier: React.FC<{
  t: number; em: number; ate: number; titulo?: string; marcos?: {rotulo: string; letra?: string; cor?: string; em?: number}[]; carimbo?: string; risco?: number; x?: number; y?: number;
}> = ({t, em, ate, titulo, marcos = [], carimbo, risco, x = 160, y = 250}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.3);
  const kl = saida(prog(t, em, em + 1.2));
  const L = tintas('painel');
  // 3 marcos ficam em 140, 700 e 1260 (como na régua do DPE); com outro número, espalhados no mesmo trecho
  const posicao = (i: number) => (marcos.length === 1 ? 750 : 140 + (i * 1120) / (marcos.length - 1));
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 1600, opacity: a}}>
      <div style={emCaixa('painel', {backgroundColor: CAIXA, padding: '28px 44px 34px', borderLeft: `8px solid ${K.destaque}`})}>
        {titulo && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 38, color: L.forte, marginBottom: 40}}>{titulo}</div>}
        <div style={{position: 'relative', height: 150}}>
          <div style={{position: 'absolute', left: 0, top: 60, height: 8, width: 1500 * kl, backgroundColor: L.fraca, borderRadius: 4}} />
          {marcos.map((m, i) => {
            const mEm = m.em ?? em + 0.4 + i * 1.1;
            const k = prog(t, mEm, mEm + 0.4);
            return (
              <div key={i} style={{position: 'absolute', left: posicao(i), top: 0, opacity: k, transform: `translateY(${(1 - saida(k)) * 20}px)`, textAlign: 'center', width: 160, marginLeft: -80}}>
                <div style={{width: 110, height: 110, margin: '0 auto', borderRadius: 12, backgroundColor: m.cor ?? K.destaque, color: '#FFFFFF', fontFamily: F.titulo, fontWeight: 700, fontSize: 80, lineHeight: '110px'}}>{m.letra}</div>
                <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 40, color: L.forte, marginTop: 6}}>{m.rotulo}</div>
              </div>
            );
          })}
        </div>
      </div>
      {carimbo && risco !== undefined && t >= risco && (
        <div style={{position: 'absolute', left: 800, top: 310, transform: `translate(-50%, 0) rotate(-4deg) scale(${lerp(1.6, 1, saida(clamp01((t - risco) / 0.25)))})`, opacity: clamp01((t - risco) / 0.15)}}>
          <div style={{border: `7px solid ${K.vermelho}`, padding: '8px 26px', fontFamily: F.titulo, fontWeight: 700, fontSize: 52, color: K.vermelho, backgroundColor: 'rgba(12,20,34,0.85)', whiteSpace: 'nowrap', letterSpacing: 3}}>{carimbo}</div>
        </div>
      )}
    </div>
  );
};

/** Cartão final. */
export const Final: React.FC<{t: number; em: number; ate: number; texto: string; sub?: string}> = ({t, em, ate, texto, sub}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.4);
  const k = saida(prog(t, em, em + 0.7));
  const L = tintas('painel');
  return (
    <AbsoluteFill style={{opacity: a, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,14,26,0.5)'}}>
      <div style={emCaixa('painel', {backgroundColor: 'rgba(12,20,34,0.94)', borderLeft: `12px solid ${K.destaque}`, padding: '44px 60px', maxWidth: 1400, transform: `translateY(${(1 - k) * 30}px)`})}>
        <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 60, color: L.forte, lineHeight: 1.2}}>{texto}</div>
        {sub && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 46, color: L.viva, marginTop: 22}}>{sub}</div>}
      </div>
    </AbsoluteFill>
  );
};

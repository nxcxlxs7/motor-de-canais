import {elastico} from '../kit/anim';
import {Casa, Eolica, Forte, H, Navio, Ondas, S, W, Xis} from './Satelite';

// Ícones chapados extras do motor (mesmo traço dos ícones do kit: contorno escuro e sombra).

type P = {x: number; y: number; esc?: number; ap?: number; espelho?: boolean; cor?: string; t?: number};

const Svg: React.FC<P & {children: React.ReactNode}> = ({x, y, esc = 1, ap = 1, espelho, children}) => {
  if (ap <= 0) return null;
  const k = elastico(ap);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <g transform={`translate(${x},${y}) scale(${(espelho ? -1 : 1) * esc * k},${esc * k})`} style={{filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.5))'}}>
        {children}
      </g>
    </svg>
  );
};

const T = S.tinta;

export const Submarino: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M-40,0 C-40,-9 -30,-12 -18,-12 L26,-12 C36,-12 42,-6 42,0 C42,6 36,10 26,10 L-18,10 C-30,10 -40,8 -40,0 Z" fill={p.cor ?? '#5B6773'} stroke={T} strokeWidth={2.5} />
    <path d="M-8,-12 L-4,-25 L11,-25 L14,-12 Z" fill="#46515C" stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
    <path d="M3,-25 L3,-34 L10,-34" fill="none" stroke={T} strokeWidth={2.5} strokeLinecap="round" />
    <path d="M-46,-7 L-40,0 L-46,7 Z" fill="#46515C" stroke={T} strokeWidth={2} strokeLinejoin="round" />
    {[-22, -10, 2, 14].map((cx) => (
      <circle key={cx} cx={cx} cy={-1} r={2.6} fill="#9FB0BF" />
    ))}
  </Svg>
);

/** Avião visto de cima, bico para a direita. */
export const Aviao: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M-36,0 C-36,-3 -32,-4 -26,-4 L28,-4 C36,-4 42,-2 42,0 C42,2 36,4 28,4 L-26,4 C-32,4 -36,3 -36,0 Z" fill={p.cor ?? '#F4F6F8'} stroke={T} strokeWidth={2.5} />
    <path d="M8,-4 L-6,-32 L-14,-32 L-6,-4 Z M8,4 L-6,32 L-14,32 L-6,4 Z" fill={p.cor ?? '#F4F6F8'} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
    <path d="M-28,-4 L-36,-15 L-41,-15 L-36,-3 Z M-28,4 L-36,15 L-41,15 L-36,3 Z" fill={p.cor ?? '#F4F6F8'} stroke={T} strokeWidth={2} strokeLinejoin="round" />
  </Svg>
);

export const Predios: React.FC<P> = (p) => (
  <Svg {...p}>
    {[
      [-30, -34, 18, 46],
      [-10, -52, 22, 64],
      [14, -26, 18, 38],
    ].map(([x, y, w, h], i) => (
      <g key={i}>
        <rect x={x} y={y} width={w} height={h} fill={i === 1 ? (p.cor ?? '#DDE6EF') : '#B9C6D3'} stroke={T} strokeWidth={2.5} />
        {Array.from({length: Math.floor(h / 12)}, (_, j) => (
          <rect key={j} x={x + 4} y={y + 5 + j * 12} width={w - 8} height={4} fill="#7CC7EA" />
        ))}
      </g>
    ))}
  </Svg>
);

export const Caminhao: React.FC<P> = (p) => (
  <Svg {...p}>
    <rect x={-38} y={-24} width={46} height={26} rx={2} fill={p.cor ?? '#E9EEF3'} stroke={T} strokeWidth={2.5} />
    <path d="M8,-16 L24,-16 L34,-5 L34,2 L8,2 Z" fill={S.vermelho} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
    <rect x={13} y={-12} width={9} height={7} fill="#7CC7EA" />
    {[-28, -14, 24].map((cx) => (
      <circle key={cx} cx={cx} cy={5} r={6} fill="#2B3138" stroke={T} strokeWidth={2} />
    ))}
  </Svg>
);

/** Brotinho (soja/lavoura). */
export const Planta: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M0,22 L0,-8" stroke="#3E7D2E" strokeWidth={4} strokeLinecap="round" />
    <path d="M0,-4 C-20,-6 -24,-22 -22,-30 C-10,-28 -2,-18 0,-4 Z" fill={p.cor ?? '#5FD068'} stroke={T} strokeWidth={2.2} />
    <path d="M0,4 C18,2 24,-12 22,-22 C10,-20 2,-10 0,4 Z" fill={p.cor ?? '#5FD068'} stroke={T} strokeWidth={2.2} />
    <path d="M-14,22 L14,22" stroke="#8B5A2B" strokeWidth={5} strokeLinecap="round" />
  </Svg>
);

export const Pessoa: React.FC<P> = (p) => (
  <Svg {...p}>
    <circle cx={0} cy={-20} r={9} fill={p.cor ?? '#FFFFFF'} stroke={T} strokeWidth={2.5} />
    <path d="M-15,16 C-15,0 -9,-8 0,-8 C9,-8 15,0 15,16 Z" fill={p.cor ?? '#FFFFFF'} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
  </Svg>
);

/** Caranguejo visto de cima (o "país dos caranguejos"). */
export const Caranguejo: React.FC<P> = (p) => {
  const c = p.cor ?? '#F26B3A';
  const anda = Math.sin((p.t ?? 0) * 9) * 3;
  return (
    <Svg {...p}>
      {[-1, 1].map((l) => (
        <g key={l}>
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${l * 12},${-2 + i * 6} L${l * 26},${-6 + i * 9 + (i % 2 ? anda : -anda)} L${l * 31},${2 + i * 9}`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          <path d={`M${l * 10},${-10} L${l * 20},${-22}`} stroke={T} strokeWidth={3} strokeLinecap="round" />
          <path d={`M${l * 20},${-22} C${l * 30},${-24} ${l * 32},${-36} ${l * 22},${-38} L${l * 22},${-30} L${l * 16},${-33} C${l * 12},${-28} ${l * 14},${-23} ${l * 20},${-22} Z`} fill={c} stroke={T} strokeWidth={2.4} strokeLinejoin="round" />
        </g>
      ))}
      <ellipse cx={0} cy={0} rx={17} ry={13} fill={c} stroke={T} strokeWidth={2.6} />
      <circle cx={-5} cy={-11} r={3} fill="#FFFFFF" stroke={T} strokeWidth={1.6} />
      <circle cx={5} cy={-11} r={3} fill="#FFFFFF" stroke={T} strokeWidth={1.6} />
    </Svg>
  );
};

/** Gota d'água. */
export const Gota: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M0,-22 C8,-10 14,-2 14,7 C14,15 8,20 0,20 C-8,20 -14,15 -14,7 C-14,-2 -8,-10 0,-22 Z" fill={p.cor ?? '#5EC8F2'} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
    <path d="M-6,6 C-6,1 -3,-3 0,-6" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.85} />
  </Svg>
);

/** Sol (calor, seca): os raios giram devagar. */
export const Sol: React.FC<P> = (p) => (
  <Svg {...p}>
    <g transform={`rotate(${(p.t ?? 0) * 18})`}>
      {Array.from({length: 8}, (_, i) => (
        <path key={i} d="M0,-33 L6,-21 L-6,-21 Z" transform={`rotate(${i * 45})`} fill="#FFB020" stroke={T} strokeWidth={2} strokeLinejoin="round" />
      ))}
    </g>
    <circle r={16} fill={p.cor ?? '#FFD23F'} stroke={T} strokeWidth={2.5} />
  </Svg>
);

/** Nuvem com chuva caindo. */
export const Nuvem: React.FC<P> = (p) => {
  const f = ((p.t ?? 0) * 1.4) % 1;
  return (
    <Svg {...p}>
      {[-13, 0, 13].map((x, i) => {
        const k = (f + i * 0.37) % 1;
        return <path key={i} d={`M${x},${10 + k * 16} l-3,8`} stroke="#5EC8F2" strokeWidth={3.5} strokeLinecap="round" opacity={1 - k * 0.8} />;
      })}
      <path d="M-24,8 C-35,8 -35,-9 -23,-10 C-23,-23 -6,-27 0,-17 C6,-27 25,-23 23,-9 C34,-9 34,8 23,8 Z" fill={p.cor ?? '#EEF2F6'} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
    </Svg>
  );
};

/** Boi zebu (o gado branco do sertão), de lado, virado para a direita. */
export const Boi: React.FC<P> = (p) => {
  const c = p.cor ?? '#F1ECE4';
  return (
    <Svg {...p}>
      <path d="M-27,-5 C-33,-1 -34,7 -31,13" fill="none" stroke={T} strokeWidth={2.5} strokeLinecap="round" />
      {[-21, -12, 8, 16].map((x) => (
        <rect key={x} x={x - 3} y={0} width={6} height={20} rx={2} fill={c} stroke={T} strokeWidth={2} />
      ))}
      <path d="M-28,-6 C-28,-13 -23,-15 -15,-15 L1,-15 C4,-24 15,-25 18,-15 C24,-13 26,-8 26,-3 L26,3 C26,7 22,9 18,9 L-22,9 C-26,9 -28,6 -28,2 Z" fill={c} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M21,-14 L33,-15 C39,-15 42,-11 41,-5 L38,6 C37,10 31,10 30,6 L24,-2 Z" fill={c} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M27,-15 C25,-21 28,-24 32,-22 M35,-15 C36,-21 40,-23 43,-20" fill="none" stroke={T} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M22,-11 L15,-8 L21,-6 Z" fill="#D9CFC2" stroke={T} strokeWidth={1.8} strokeLinejoin="round" />
      <circle cx={34} cy={-8} r={1.8} fill={T} />
    </Svg>
  );
};

/** Mandacaru (cacto do sertão). */
export const Cacto: React.FC<P> = (p) => {
  const d = 'M0,20 L0,-24 M0,3 L-13,3 L-13,-12 M0,-6 L13,-6 L13,-19';
  return (
    <Svg {...p}>
      <path d={d} fill="none" stroke={T} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={p.cor ?? '#5DAE5F'} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-15,21 L15,21" stroke="#8B5A2B" strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
};

/** Trem a vapor, de lado, virado para a direita (a fumaça sobe). */
export const Trem: React.FC<P> = (p) => {
  const f = ((p.t ?? 0) * 0.9) % 1;
  return (
    <Svg {...p}>
      {[0, 0.5].map((o) => {
        const k = (f + o) % 1;
        return <circle key={o} cx={14 - k * 10} cy={-32 - k * 20} r={5 + k * 7} fill="#E6EAEE" opacity={0.85 * (1 - k)} />;
      })}
      <rect x={-40} y={-30} width={22} height={34} rx={2} fill="#E9EEF3" stroke={T} strokeWidth={2.5} />
      <rect x={-35} y={-25} width={12} height={10} fill="#7CC7EA" />
      <rect x={-20} y={-16} width={42} height={20} rx={7} fill={p.cor ?? S.vermelho} stroke={T} strokeWidth={2.5} />
      <rect x={9} y={-29} width={9} height={14} fill="#2B3138" stroke={T} strokeWidth={2} />
      <path d="M22,-2 L33,10 L22,10 Z" fill="#2B3138" stroke={T} strokeWidth={2} strokeLinejoin="round" />
      {[-29, -9, 10].map((cx) => (
        <circle key={cx} cx={cx} cy={10} r={7} fill="#2B3138" stroke={T} strokeWidth={2} />
      ))}
    </Svg>
  );
};

/** Cristal (pedra preciosa ou minério: diamante, lítio). */
export const Cristal: React.FC<P> = (p) => {
  const c = p.cor ?? '#E4D9FF';
  return (
    <Svg {...p}>
      <path d="M-20,-8 L-9,-22 L9,-22 L20,-8 L0,22 Z" fill={c} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M-20,-8 L20,-8 M-9,-22 L-6,-8 L0,22 L6,-8 L9,-22" fill="none" stroke={T} strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M-6,-8 L0,22 L-20,-8 Z" fill="#FFFFFF" opacity={0.45} />
      <path d="M-4,-18 L2,-18" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
};

/** Baleia-franca de lado, cabeça para a direita, com o borrifo em V subindo. */
export const Baleia: React.FC<P> = (p) => {
  const f = ((p.t ?? 0) * 0.6) % 1;
  const c = p.cor ?? '#6E8296';
  return (
    <Svg {...p}>
      <g opacity={0.9 * (1 - f)}>
        <path d={`M31,-15 C28,${-22 - f * 6} 25,${-27 - f * 8} 22,${-31 - f * 10} M34,-15 C37,${-22 - f * 6} 40,${-27 - f * 8} 43,${-31 - f * 10}`} fill="none" stroke="#E6F2FA" strokeWidth={3} strokeLinecap="round" />
      </g>
      <path d="M-28,-1 C-34,-2 -38,-3 -41,-4 C-45,-12 -53,-15 -57,-12 C-52,-7 -48,-3 -45,0 C-48,3 -52,8 -57,12 C-52,14 -45,11 -41,4 C-38,3 -34,3 -28,4 Z" fill={c} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M-30,1 C-30,-9 -10,-16 12,-15 C30,-14 42,-6 42,2 C42,9 32,13 14,13 C-6,13 -22,9 -30,5 Z" fill={c} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M6,9 C4,16 0,20 -5,19 C-3,15 -1,11 1,9 Z" fill={c} stroke={T} strokeWidth={2} strokeLinejoin="round" />
      <path d="M18,6 C26,8 34,7 40,3" fill="none" stroke={T} strokeWidth={2} strokeLinecap="round" />
      {[[30, -9], [35, -6], [38.5, -2]].map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r={2.2} fill="#E8E2D8" />
      ))}
      <circle cx={24} cy={1} r={1.8} fill={T} />
    </Svg>
  );
};

/** Ímã em ferradura (terras raras: os ímãs de neodímio). */
export const Ima: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M-26,18 L-26,-4 C-26,-22 -14,-32 0,-32 C14,-32 26,-22 26,-4 L26,18 L12,18 L12,-4 C12,-12 7,-18 0,-18 C-7,-18 -12,-12 -12,-4 L-12,18 Z" fill={p.cor ?? S.vermelho} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
    <rect x={-26} y={10} width={14} height={14} fill="#D9DEE3" stroke={T} strokeWidth={2.5} />
    <rect x={12} y={10} width={14} height={14} fill="#D9DEE3" stroke={T} strokeWidth={2.5} />
    <path d="M-20,-14 C-16,-22 -9,-26 -2,-27" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
  </Svg>
);

/** Carro de lado (carro elétrico), frente para a direita. */
export const Carro: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M-40,8 L-40,-4 C-40,-8 -37,-10 -33,-10 L-22,-10 L-12,-22 C-10,-24 -8,-25 -5,-25 L14,-25 C17,-25 19,-24 21,-22 L31,-10 L36,-9 C40,-8 42,-5 42,-1 L42,8 Z" fill={p.cor ?? '#3FA9F5'} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
    <path d="M-17,-11 L-9,-20 L3,-20 L3,-11 Z M7,-11 L7,-20 L15,-20 L23,-11 Z" fill="#CFEFFF" stroke={T} strokeWidth={2} strokeLinejoin="round" />
    <path d="M-2,-6 L-6,1 L-1,1 L-4,8" fill="none" stroke="#FFE14D" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    {[-24, 26].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy={9} r={8} fill="#2B3138" stroke={T} strokeWidth={2} />
        <circle cx={cx} cy={9} r={3} fill="#AEB7C0" />
      </g>
    ))}
  </Svg>
);

/** Celular. */
export const Celular: React.FC<P> = (p) => (
  <Svg {...p}>
    <rect x={-15} y={-28} width={30} height={56} rx={6} fill={p.cor ?? '#2B3138'} stroke={T} strokeWidth={2.5} />
    <rect x={-11} y={-21} width={22} height={40} rx={2} fill="#7CC7EA" />
    <path d="M-11,-2 L11,-16 L11,-8 L-11,6 Z" fill="#FFFFFF" opacity={0.35} />
    <rect x={-5} y={-25.5} width={10} height={2.4} rx={1.2} fill="#5B6773" />
    <circle cx={0} cy={23.5} r={2.2} fill="#5B6773" />
  </Svg>
);

/** Fábrica com chaminé (a fumaça sobe devagar). */
export const Fabrica: React.FC<P> = (p) => {
  const f = ((p.t ?? 0) * 0.7) % 1;
  return (
    <Svg {...p}>
      {[0, 0.5].map((o) => {
        const k = (f + o) % 1;
        return <circle key={o} cx={24 + k * 8} cy={-40 - k * 22} r={5 + k * 8} fill="#C9CED3" opacity={0.85 * (1 - k)} />;
      })}
      <rect x={18} y={-40} width={12} height={36} fill="#8C96A0" stroke={T} strokeWidth={2.5} />
      <path d="M-38,22 L-38,-8 L-22,-20 L-22,-8 L-6,-20 L-6,-8 L10,-20 L10,-6 L38,-6 L38,22 Z" fill={p.cor ?? '#D9DEE3'} stroke={T} strokeWidth={2.5} strokeLinejoin="round" />
      {[-30, -14, 2, 20].map((x) => (
        <rect key={x} x={x} y={2} width={10} height={9} fill="#FFC62E" stroke={T} strokeWidth={1.6} />
      ))}
    </Svg>
  );
};

/** Televisão antiga, de tubo (a TV em cores dos anos 1960). */
export const Tv: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M-10,-30 L0,-20 L10,-30" fill="none" stroke={T} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    <rect x={-34} y={-20} width={68} height={46} rx={6} fill={p.cor ?? '#A0703C'} stroke={T} strokeWidth={2.5} />
    <rect x={-28} y={-15} width={44} height={36} rx={5} fill="#2B3138" />
    <rect x={-25} y={-12} width={12} height={30} fill="#E5372B" opacity={0.9} />
    <rect x={-13} y={-12} width={13} height={30} fill="#5FD068" opacity={0.9} />
    <rect x={0} y={-12} width={13} height={30} fill="#3FA9F5" opacity={0.9} />
    <circle cx={25} cy={-6} r={3.5} fill="#E8E2D8" stroke={T} strokeWidth={1.5} />
    <circle cx={25} cy={6} r={3.5} fill="#E8E2D8" stroke={T} strokeWidth={1.5} />
    <path d="M-24,26 L-28,32 M24,26 L28,32" stroke={T} strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

/** Lampião a gás com a camisa incandescente acesa (a luz que usava areia monazítica). */
export const Lampiao: React.FC<P> = (p) => {
  const brilho = 0.75 + 0.25 * Math.sin((p.t ?? 0) * 7);
  return (
    <Svg {...p}>
      <circle cx={0} cy={-4} r={24} fill="#FFE59A" opacity={0.35 * brilho} />
      <path d="M-10,-34 L10,-34 L14,-28 L-14,-28 Z" fill="#5B6773" stroke={T} strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M0,-42 L0,-34" stroke={T} strokeWidth={3} strokeLinecap="round" />
      <path d="M-14,-28 C-18,-14 -18,6 -12,16 L12,16 C18,6 18,-14 14,-28 Z" fill="#DDF3FF" fillOpacity={0.55} stroke={T} strokeWidth={2.4} strokeLinejoin="round" />
      <path d="M-6,8 C-9,-2 -8,-14 0,-18 C8,-14 9,-2 6,8 Z" fill="#FFF6D6" stroke="#E5A800" strokeWidth={2} />
      <rect x={-14} y={16} width={28} height={12} rx={3} fill={p.cor ?? '#A8231B'} stroke={T} strokeWidth={2.4} />
    </Svg>
  );
};

/** Ícone por nome (os do kit e os do motor). */
export const Icone: React.FC<P & {nome: string}> = ({nome, ...p}) => {
  switch (nome) {
    case 'navio':
      return <Navio x={p.x} y={p.y} esc={p.esc} ap={p.ap} espelho={p.espelho} cor={p.cor} />;
    case 'casa':
      return <Casa x={p.x} y={p.y} esc={p.esc} ap={p.ap} cor={p.cor} />;
    case 'forte':
      return <Forte x={p.x} y={p.y} esc={p.esc} ap={p.ap} />;
    case 'eolica':
      return <Eolica x={p.x} y={p.y} esc={p.esc} ap={p.ap} giro={(p.t ?? 0) * 120} />;
    case 'ondas':
      return <Ondas x={p.x} y={p.y} esc={p.esc} ap={p.ap} fase={p.t ?? 0} />;
    case 'xis':
      return <Xis x={p.x} y={p.y} ap={p.ap} tam={26 * (p.esc ?? 1)} />;
    case 'submarino':
      return <Submarino {...p} />;
    case 'aviao':
      return <Aviao {...p} />;
    case 'predios':
      return <Predios {...p} />;
    case 'caminhao':
      return <Caminhao {...p} />;
    case 'planta':
      return <Planta {...p} />;
    case 'pessoa':
      return <Pessoa {...p} />;
    case 'caranguejo':
      return <Caranguejo {...p} />;
    case 'gota':
      return <Gota {...p} />;
    case 'sol':
      return <Sol {...p} />;
    case 'nuvem':
      return <Nuvem {...p} />;
    case 'boi':
      return <Boi {...p} />;
    case 'cacto':
      return <Cacto {...p} />;
    case 'trem':
      return <Trem {...p} />;
    case 'cristal':
      return <Cristal {...p} />;
    case 'baleia':
      return <Baleia {...p} />;
    case 'ima':
      return <Ima {...p} />;
    case 'carro':
      return <Carro {...p} />;
    case 'celular':
      return <Celular {...p} />;
    case 'fabrica':
      return <Fabrica {...p} />;
    case 'tv':
      return <Tv {...p} />;
    case 'lampiao':
      return <Lampiao {...p} />;
    default:
      return null;
  }
};

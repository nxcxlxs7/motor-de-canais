// Identidade visual do canal (motor de mapa). "canal" é o padrão; "amarelo" lembra o teste do litoral.

export type Tema = {
  acento: string;
  /** texto em cima do acento */
  tinta: string;
  /** fundo das etiquetas escuras */
  escuro: string;
  /** faixa atrás da legenda ('' = sem faixa, só sombra) */
  faixa: string;
  agua: string;
  perigo: string;
  verde: string;
  branco: string;
  /** etiqueta padrão: escura com barrinha de acento, ou amarela (estilo do teste) */
  etiqueta: 'escura' | 'amarela';
};

export const TEMAS: Record<string, Tema> = {
  canal: {
    acento: '#FFB627',
    tinta: '#13171D',
    escuro: 'rgba(9,19,33,0.9)',
    faixa: 'rgba(9,19,33,0.72)',
    agua: '#5EC8F2',
    perigo: '#FF4B3A',
    verde: '#5FD068',
    branco: '#FFFFFF',
    etiqueta: 'escura',
  },
  amarelo: {
    acento: '#FFC62E',
    tinta: '#16191D',
    escuro: 'rgba(13,27,46,0.92)',
    faixa: '',
    agua: '#5EC8F2',
    perigo: '#E5372B',
    verde: '#5FD068',
    branco: '#FFFFFF',
    etiqueta: 'amarela',
  },
};

/** Cor por nome ("acento", "agua", "perigo", "verde", "branco", "cinza") ou hex. */
export const cor = (tema: Tema, c: string | undefined, padrao: string): string => {
  const v = c ?? padrao;
  switch (v) {
    case 'acento':
      return tema.acento;
    case 'agua':
      return tema.agua;
    case 'perigo':
      return tema.perigo;
    case 'verde':
      return tema.verde;
    case 'branco':
      return tema.branco;
    case 'cinza':
      return '#8A9BAE';
    default:
      return v;
  }
};

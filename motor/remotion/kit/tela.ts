import {loadFont as carregarMontserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as carregarOswald} from '@remotion/google-fonts/Oswald';
import {loadFont as carregarPlayfair} from '@remotion/google-fonts/PlayfairDisplay';

// Documentários: vídeo deitado, ilustração chapada sobre papel envelhecido.
export const LARGURA = 1920;
export const ALTURA = 1080;

const playfair = carregarPlayfair('normal', {weights: ['700', '900'], subsets: ['latin', 'latin-ext']});
carregarPlayfair('italic', {weights: ['700'], subsets: ['latin', 'latin-ext']});
const oswald = carregarOswald('normal', {weights: ['500', '700'], subsets: ['latin', 'latin-ext']});
const montserrat = carregarMontserrat('normal', {weights: ['700', '800'], subsets: ['latin', 'latin-ext']});

/** Títulos e cartelas. */
export const SERIFA = playfair.fontFamily;
/** Rótulos, carimbos e números. */
export const CONDENSADA = oswald.fontFamily;
/** Legenda. */
export const LEGENDA = montserrat.fontFamily;

/**
 * Fontes que as peças usam: títulos, rótulos e números (titulo) e textos e legenda (texto). O tema do canal troca
 * (canal.json › tema.fontes, nomes do Google Fonts); motor/remotion/Video.tsx carrega e aplica antes de desenhar.
 */
export const F = {titulo: CONDENSADA, texto: LEGENDA, serifa: SERIFA};
export const FONTES_PADRAO = {...F};

export const C = {
  papel: '#EFE4CB',
  papelEscuro: '#D9C7A2',
  papelSombra: '#B9A07A',
  tinta: '#2B241B',
  tintaSuave: '#5A4D3C',
  verde1: '#24402C',
  verde2: '#335B3C',
  verde3: '#4C7A4A',
  verde4: '#7FA463',
  verde5: '#A9C27F',
  rio: '#5B8CA6',
  rioClaro: '#8FB8CB',
  terra: '#9C7448',
  terraClara: '#C8A271',
  areia: '#DCC394',
  vermelho: '#A43A2C',
  vermelhoClaro: '#C9614B',
  dourado: '#C69A3A',
  azul: '#2D4B78',
  branco: '#F7F1E3',
  cinza: '#8A8374',
  cinzaClaro: '#B9B2A2',
  ceuTarde: '#E9B97A',
  ceuNoite: '#3A4A5E',
  latex: '#F8F4EA',
  doente: '#9B7B3A',
  morto: '#7A5A35',
};

/** Traço de tinta padrão das ilustrações. */
export const TRACO = {stroke: C.tinta, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};

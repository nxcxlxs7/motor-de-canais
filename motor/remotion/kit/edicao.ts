// A edição do canal (0.2.14, pedido do dono: "para que os canais do motor não fiquem todos com a mesma cara, estilo de
// edição super igual"): legenda, caixas, transição, cor dos clipes, câmera, etiqueta de inscrição e tela final, cada uma
// com várias versões (edicoes.json; docs/CARA.md). O compilar põe a escolha do canal em compilado.edicao e o Video.tsx
// aplica antes de cada quadro, como o tema e o estilo. Sem a chave, ED fica no padrão e nada muda.
import type {CSSProperties} from 'react';
import {lerp} from './anim';
import {contraste, luminancia} from './estilos';
import {K} from './pecas';

export type Edicao = {
  legenda: 'contorno' | 'caixa' | 'realce' | 'limpa' | 'marcador' | 'lateral';
  caixa: 'filete' | 'papel' | 'vidro' | 'bloco' | 'contorno' | 'redondo';
  transicao: 'fusao' | 'corte' | 'desliza' | 'cortina' | 'mergulho' | 'zoom';
  cor: 'natural' | 'quente' | 'fria' | 'filme' | 'viva' | 'cinza';
  camera: 'aproxima' | 'alterna' | 'lateral' | 'parada';
  etiqueta: 'pilula' | 'cartao' | 'barra' | 'minima';
  telafinal: 'dupla' | 'coluna' | 'palco';
};
const PADRAO: Edicao = {legenda: 'contorno', caixa: 'filete', transicao: 'fusao', cor: 'natural', camera: 'aproxima', etiqueta: 'pilula', telafinal: 'dupla'};

/** A edição do vídeo que está sendo desenhado. `ativa`: o canal escolheu a dele. */
export const ED: Edicao & {ativa: boolean} = {...PADRAO, ativa: false};
export const aplicarEdicao = (e?: Partial<Edicao> | null) => void Object.assign(ED, PADRAO, e ?? {}, {ativa: !!e});

/* ------------------------------------------------------------------ cores */

const rgb = (cor: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(cor.trim());
  if (!m) return [12, 20, 34];
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
export const comAlfa = (cor: string, a: number) => `rgba(${rgb(cor).join(',')},${a})`;
const mistura = (a: string, b: string, k: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join('')}`;
};
const razao = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)];
  return x === null || y === null ? 21 : contraste(x, y);
};
/** A cor de letra que se lê sobre `fundo`: a escura ou a branca do canal. */
export const letraSobre = (fundo: string) => (razao(fundo, K.base) >= razao(fundo, K.branco) ? K.base : K.branco);
/** `cor` se ela se lê sobre `fundo` em letra grande (3:1); senão, a letra do canal que se lê. */
export const legivel = (cor: string, fundo: string) => (razao(cor, fundo) >= 3 ? cor : letraSobre(fundo));

/* ------------------------------------------------------------------ caixas */

/** titulo: a tarja com o nome da cena; painel: a caixa com conteúdo (barras, número, citação); rotulo: o nome preso a um ponto. */
type Papel = 'titulo' | 'painel' | 'rotulo';

/** A cor de trás da letra em cada versão (para escolher a letra). */
const fundoDa = (papel: Papel, cor: string) => (ED.caixa === 'papel' ? K.creme : ED.caixa === 'bloco' && papel !== 'painel' ? cor : ED.caixa === 'redondo' ? K.base2 : K.base);

/**
 * O estilo de uma caixa na edição do canal. `antiga` é o de sempre: na versão "filete" ele volta igual. Das outras, só a
 * posição e o espaço interno de `antiga` ficam. `cor` é a da peça (ex.: o ponto vermelho de um mapa); sem ela, o destaque.
 */
export const emCaixa = (papel: Papel, antiga: CSSProperties, cor: string = K.destaque): CSSProperties => {
  if (ED.caixa === 'filete') return antiga;
  const {backgroundColor: _f, border: _b, borderLeft: _l, borderBottom: _e, borderTop: _t, borderRadius: _r, boxShadow: _s, ...fica} = antiga;
  const grande = papel === 'painel';
  switch (ED.caixa) {
    case 'papel':
      return {...fica, backgroundColor: K.creme, borderRadius: 3, ...(grande ? {borderTop: `10px solid ${cor}`} : {borderBottom: `6px solid ${cor}`}), boxShadow: grande ? '0 24px 60px rgba(0,0,0,0.45)' : '0 8px 24px rgba(0,0,0,0.35)'};
    case 'vidro':
      return {...fica, backgroundColor: comAlfa(K.base, 0.66), backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: `2px solid ${papel === 'rotulo' ? comAlfa(cor, 0.75) : 'rgba(255,255,255,0.3)'}`, borderRadius: grande ? 28 : 18, boxShadow: '0 18px 50px rgba(0,0,0,0.3)'};
    case 'bloco':
      return grande ? {...fica, backgroundColor: K.base, borderRadius: 0, boxShadow: `14px 14px 0 ${cor}`} : {...fica, backgroundColor: cor, borderRadius: 0};
    case 'contorno':
      return {...fica, backgroundColor: comAlfa(K.base, 0.66), border: `${grande ? 4 : 3}px solid ${papel === 'rotulo' ? cor : K.branco}`, borderRadius: 0};
    default: // redondo
      return {...fica, backgroundColor: K.base2, borderRadius: grande ? 36 : 999, ...(papel === 'rotulo' ? {border: `4px solid ${cor}`} : {}), ...(grande ? {} : {paddingLeft: 34, paddingRight: 34}), boxShadow: '0 14px 40px rgba(0,0,0,0.4)'};
  }
};

/** O fio na cor do canal ao lado da tarja de título: só na versão de sempre. */
export const comFio = () => ED.caixa === 'filete';

/** As cores de letra dentro de uma caixa: forte, fraca (nota) e viva (o destaque, se der para ler). `clara`: a letra é branca (leva sombra). */
export const tintas = (papel: Papel, cor: string = K.destaque) => {
  if (ED.caixa === 'filete') return {forte: K.branco, fraca: K.cinza, viva: K.destaque, clara: true};
  const fundo = fundoDa(papel, cor);
  const forte = letraSobre(fundo);
  return {forte, fraca: forte === K.branco ? mistura(K.cinza, K.branco, 0.55) : mistura(K.base, fundo, 0.25), viva: legivel(K.destaque, fundo), clara: forte === K.branco};
};
/** A cor de uma peça (número, marca) escrita dentro da caixa, trocada só se não der para ler. */
export const vivaNaCaixa = (cor: string, papel: Papel = 'painel') => (ED.caixa === 'filete' ? cor : legivel(cor, fundoDa(papel, K.destaque)));

/** Caixa alta nos rótulos: papel e redondo escrevem normal. */
export const emCaixaAlta = (): CSSProperties['textTransform'] => (ED.caixa === 'papel' || ED.caixa === 'redondo' ? 'none' : 'uppercase');

/* ------------------------------------------------------------------ clipes: cor e câmera */

/** A cor do véu dos clipes ("r,g,b"): a de sempre ou, com a edição do canal, a de fundo dele escurecida. */
export const corDoVeu = () => (ED.ativa ? rgb(mistura(K.base, '#000000', 0.45)).join(',') : '8,14,26');

type Camada = {cor: string; modo: CSSProperties['mixBlendMode']; a: number};
/** O tratamento de cor dos clipes: um filtro e, por cima, uma ou duas camadas de cor. */
export const tratamento = (): {filtro?: string; camadas: Camada[]} => {
  switch (ED.cor) {
    case 'quente':
      return {filtro: 'saturate(1.08) contrast(1.02) sepia(0.14)', camadas: [{cor: '#FF9A3C', modo: 'soft-light', a: 0.26}]};
    case 'fria':
      return {filtro: 'saturate(0.86) contrast(1.05)', camadas: [{cor: '#1E7FC2', modo: 'soft-light', a: 0.34}]};
    case 'filme':
      return {filtro: 'saturate(0.72) contrast(0.9) brightness(1.04)', camadas: [{cor: '#3A2F45', modo: 'lighten', a: 0.55}, {cor: '#E8C48A', modo: 'multiply', a: 0.16}]};
    case 'viva':
      return {filtro: 'saturate(1.32) contrast(1.08)', camadas: []};
    case 'cinza':
      return {filtro: 'saturate(0.16) contrast(1.1)', camadas: [{cor: K.destaque, modo: 'soft-light', a: 0.22}]};
    default:
      return {camadas: []};
  }
};

/** O movimento do plano `i`, quando o roteiro não diz o "zoom": de e até, com o quanto corre de lado (% da largura). */
export const movimento = (i: number): {zoom?: [number, number]; lado?: [number, number]} => {
  if (ED.camera === 'alterna') return {zoom: i % 2 ? [1.13, 1.04] : [1.04, 1.13]};
  if (ED.camera === 'lateral') return {zoom: [1.1, 1.1], lado: i % 2 ? [2.6, -2.6] : [-2.6, 2.6]};
  if (ED.camera === 'parada') return {zoom: [1, 1]};
  return {};
};

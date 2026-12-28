// Peças de um vídeo sobre carro, em francês (hodômetro, duas colunas, medidor), agora no kit do motor (26/11/2026).
import {clamp01, janela, prog, saida, suave} from './anim';
import {F} from './tela';
import {emCaixa, tintas} from './edicao';
import {fmt, K} from './pecas';

// Peças próprias desse vídeo.
// O resto (Fundo, Etiqueta, Numero, Barras, Lista, Carimbo, Titulo, Lettre, Final) vem do kit da copro.

const CAIXA = 'rgba(12,20,34,0.92)';

/* ------------------------------------------------------------------ hodômetro (o fio do vídeo) */

export type Marco = {t: number; km: number; data?: string};

/** Valor do hodômetro no instante t: rola de um marco para o seguinte em `dur` segundos. */
export const kmEm = (t: number, marcos: Marco[], dur = 1.8): {km: number; data?: string} => {
  let i = 0;
  while (i + 1 < marcos.length && marcos[i + 1].t <= t) i++;
  const m = marcos[i];
  const ant = i > 0 ? marcos[i - 1] : m;
  const k = i > 0 ? suave(prog(t, m.t, m.t + dur)) : 1;
  return {km: ant.km + (m.km - ant.km) * k, data: m.data};
};

const Roda: React.FC<{valor: number; casa: number; alt: number}> = ({valor, casa, alt}) => {
  // dígito contínuo: a última casa rola suave; as outras viram quando a de baixo passa de 9
  const base = Math.pow(10, casa);
  const bruto = valor / base;
  const d = Math.floor(bruto) % 10;
  const resto = bruto - Math.floor(bruto);
  const vira = casa === 0 ? resto : clamp01((resto * base - (base - 1)) / 1);
  const y = -(d + vira) * alt;
  return (
    <div style={{width: alt * 0.62, height: alt, overflow: 'hidden', backgroundColor: '#141A22', borderRadius: 6, margin: '0 3px', boxShadow: 'inset 0 8px 10px rgba(0,0,0,0.6), inset 0 -8px 10px rgba(0,0,0,0.6)'}}>
      <div style={{transform: `translateY(${y}px)`}}>
        {[...Array(11)].map((_, n) => (
          <div key={n} style={{height: alt, lineHeight: `${alt}px`, textAlign: 'center', fontFamily: F.titulo, fontWeight: 700, fontSize: alt * 0.78, color: '#F4EBDD'}}>
            {n % 10}
          </div>
        ))}
      </div>
    </div>
  );
};

/** Hodômetro: painel escuro com 6 rodinhas de dígitos, "km" e a data do marco. */
export const Odometre: React.FC<{t: number; de: number; ate: number; marcos: Marco[]; x?: number; y?: number; alt?: number; unidade?: string}> = ({t, de, ate, marcos, x = 70, y = 60, alt = 64, unidade = 'km'}) => {
  if (t < de - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, de, ate, 0.4);
  const {km, data} = kmEm(t, marcos);
  const pulso = marcos.some((m) => t >= m.t && t <= m.t + 1.8);
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: a}}>
      <div style={{backgroundColor: CAIXA, borderRadius: 16, padding: '14px 18px 12px', borderBottom: `6px solid ${K.destaque}`, boxShadow: '0 20px 50px rgba(0,0,0,0.5)'}}>
        <div style={{display: 'flex', alignItems: 'flex-end'}}>
          {[5, 4, 3, 2, 1, 0].map((c) => (
            <Roda key={c} valor={km} casa={c} alt={alt} />
          ))}
          <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: alt * 0.5, color: pulso ? K.destaque : K.cinza, marginLeft: 12, marginBottom: 4}}>{unidade}</div>
        </div>
        {data && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 24, color: K.cinza, marginTop: 8, letterSpacing: 1}}>{data}</div>}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ as duas colunas: comptant × crédit */

export type Linha = {rotulo: string; comptant?: string; credit?: string; em: number};

/** Livro de duas colunas: as linhas entram no marcador; no fim, os totais e o vencedor destacado. */
export const DeuxColonnes: React.FC<{
  t: number; de: number; ate: number; linhas: Linha[]; total?: {comptant: string; credit: string; em: number; vence?: 'comptant' | 'credit'}; x?: number; y?: number; larg?: number; titulo?: string;
  /** Cabeçalhos das duas colunas (a 1ª é a de "comptant", a 2ª a de "credit") e o rótulo da linha do total. */
  colunas?: [string, string]; rotuloTotal?: string;
}> = ({t, de, ate, linhas, total, x = 1180, y = 70, larg = 680, titulo = 'LE COMPTE', colunas = ['COMPTANT', 'CRÉDIT'], rotuloTotal = 'TOTAL'}) => {
  if (t < de - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, de, ate, 0.35);
  const vis = linhas.filter((l) => t >= l.em - 0.02);
  const col = (larg - 300) / 2;
  const cab = (txt: string, cor: string) => (
    <div style={{width: col, textAlign: 'right', fontFamily: F.titulo, fontWeight: 700, fontSize: 30, color: cor, letterSpacing: 3}}>{txt}</div>
  );
  return (
    <div style={{position: 'absolute', left: x, top: y, width: larg, opacity: a}}>
      <div style={{backgroundColor: '#F4EBDD', borderTop: `10px solid ${K.destaque}`, padding: '16px 22px 10px', boxShadow: '0 24px 60px rgba(0,0,0,0.55)', borderRadius: 4}}>
        <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 34, color: K.base, letterSpacing: 2}}>{titulo}</div>
        <div style={{display: 'flex', alignItems: 'baseline', marginTop: 4}}>
          <div style={{width: 300}} />
          {cab(colunas[0], '#B0362F')}
          {cab(colunas[1], '#2C6E49')}
        </div>
        <div style={{height: 2, backgroundColor: '#C9B99C', margin: '8px 0 4px'}} />
        {vis.length === 0 && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 22, color: '#8A7A63', padding: '8px 0 10px'}}>…</div>}
        {vis.map((l, i) => {
          const k = prog(t, l.em, l.em + 0.4);
          const flash = 1 - prog(t, l.em + 0.4, l.em + 1.6);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'baseline', padding: '7px 4px', borderTop: i ? '1px dashed #C9B99C' : undefined, opacity: k, backgroundColor: `rgba(242,178,51,${0.35 * flash})`}}>
              <span style={{width: 300, fontFamily: F.texto, fontWeight: 700, fontSize: 24, color: '#3A3226', lineHeight: 1.15}}>{l.rotulo}</span>
              <span style={{width: col, textAlign: 'right', fontFamily: F.titulo, fontWeight: 700, fontSize: 32, color: '#B0362F'}}>{l.comptant ?? '—'}</span>
              <span style={{width: col, textAlign: 'right', fontFamily: F.titulo, fontWeight: 700, fontSize: 32, color: '#2C6E49'}}>{l.credit ?? '—'}</span>
            </div>
          );
        })}
        {total && t >= total.em && (
          <div style={{display: 'flex', alignItems: 'baseline', padding: '10px 4px 6px', borderTop: '3px solid #3A3226', marginTop: 4, opacity: prog(t, total.em, total.em + 0.4)}}>
            <span style={{width: 300, fontFamily: F.titulo, fontWeight: 700, fontSize: 30, color: K.base, letterSpacing: 2}}>{rotuloTotal}</span>
            {(['comptant', 'credit'] as const).map((c) => {
              const ganha = total.vence === c;
              const k = saida(prog(t, total.em + 0.5, total.em + 1.0));
              return (
                <span key={c} style={{width: col, textAlign: 'right'}}>
                  <span style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 40, color: c === 'comptant' ? '#B0362F' : '#2C6E49', padding: '0 8px', borderRadius: 6, backgroundColor: ganha ? `rgba(61,190,122,${0.35 * k})` : undefined, outline: ganha ? `3px solid rgba(44,110,73,${k})` : undefined}}>
                    {total[c]}
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ medidor do Livret A (a reserva do casal) */

export type Passo = {em: number; valor: number; nota?: string};

/** Medidor da reserva: valor grande que desce ou sobe a cada passo, barra colorida (verde, âmbar, vermelho). */
export const Jauge: React.FC<{t: number; de: number; ate: number; passos: Passo[]; max?: number; titulo?: string; prefixo?: string; sufixo?: string; x?: number; y?: number; larg?: number}> = ({
  t, de, ate, passos, max = 10000, titulo = 'LIVRET A · ÉPARGNE DE PRÉCAUTION', prefixo = '', sufixo = ' €', x = 1290, y = 600, larg = 600,
}) => {
  if (t < de - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, de, ate, 0.3);
  let i = 0;
  while (i + 1 < passos.length && passos[i + 1].em <= t) i++;
  const p = passos[i];
  const ant = i > 0 && t >= p.em ? passos[i - 1].valor : p.valor;
  const k = i > 0 ? saida(prog(t, p.em, p.em + 1.2)) : 1;
  const v = ant + (p.valor - ant) * k;
  const frac = clamp01(v / max);
  const cor = frac > 0.7 ? K.verde : frac > 0.45 ? K.destaque : K.vermelho;
  const flash = i > 0 ? 1 - prog(t, p.em + 1.0, p.em + 2.2) : 0;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: larg, opacity: a, transform: `translateY(${(1 - saida(prog(t, de, de + 0.45))) * 30}px)`}}>
      <div style={emCaixa('painel', {backgroundColor: CAIXA, padding: '18px 26px 22px', borderRadius: 14, borderLeft: `8px solid ${cor}`, boxShadow: '0 24px 60px rgba(0,0,0,0.5)'})}>
        <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 22, color: tintas('painel').fraca, letterSpacing: 1.5}}>{titulo}</div>
        <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4}}>
          <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 76, color: tintas('painel').forte, lineHeight: 1.05, whiteSpace: 'nowrap', flexShrink: 0}}>{prefixo}{fmt(v)}{sufixo}</div>
          {p.nota && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 26, color: cor, opacity: i > 0 ? prog(t, p.em + 0.8, p.em + 1.2) : 1, textAlign: 'right', marginLeft: 16}}>{p.nota}</div>}
        </div>
        <div style={{height: 22, backgroundColor: tintas('painel').clara ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)', borderRadius: 11, marginTop: 10, overflow: 'hidden'}}>
          <div style={{height: '100%', width: `${frac * 100}%`, backgroundColor: cor, borderRadius: 11, boxShadow: `0 0 ${18 * flash}px ${cor}`}} />
        </div>
      </div>
    </div>
  );
};

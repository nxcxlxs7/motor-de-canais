// Peças de aviação: cartão de embarque, mapa de assentos e cartão de citação (regra de contrato, lei, comunicado).
// Vieram do piloto "sitzplatz" de um canal de aviação em alemão (27/11/2026). Servem para qualquer canal: os rótulos são props e as
// cores vêm do tema (K). Tempos aninhados ("realce", "marca", "movimentos", "assentos") usam a chave "em", que o
// compilador resolve em qualquer nível.
import {clamp01, janela, lerp, prog, pulso, saida, suave} from './anim';
import {emCaixa, tintas} from './edicao';
import {K} from './pecas';
import {F} from './tela';

const CAIXA = 'rgba(12,20,34,0.92)';
const SOMBRA = '0 24px 60px rgba(0,0,0,0.5)';
const corDe = (c?: string) => (c && c in K ? K[c as keyof typeof K] : c) ?? K.destaque;

/* ------------------------------------------------------------------ cartão de embarque */

type Marca = {em: number; tipo?: 'ok' | 'x'};

/**
 * Cartão de embarque: código e cidade de origem e destino, voo, data, portão, embarque e o assento grande.
 * `realce` {em, ate?} faz o assento pulsar; `marca` {em, tipo} bate um ✓ ou ✕ sobre o cartão.
 */
export const Bordkarte: React.FC<{
  t: number; em: number; ate: number; x?: number; y?: number; escala?: number; rot?: number;
  titulo?: string; nome?: string; origem?: string; cidadeOrigem?: string; destino?: string; cidadeDestino?: string;
  voo?: string; data?: string; portao?: string; embarque?: string; assento: string; classe?: string;
  rotulos?: {nome?: string; voo?: string; data?: string; portao?: string; embarque?: string; assento?: string; classe?: string};
  realce?: {em: number; ate?: number}; marca?: Marca;
}> = ({
  t, em, ate, x = 960, y = 420, escala = 1, rot = -3, titulo = 'BOARDING PASS', nome = 'PASSENGER', origem = 'FRA', cidadeOrigem = '', destino = 'TFS', cidadeDestino = '',
  voo = '', data = '', portao = '', embarque = '', assento, classe = '', rotulos = {}, realce, marca,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const R = {nome: 'NAME', voo: 'FLIGHT', data: 'DATE', portao: 'GATE', embarque: 'BOARDING', assento: 'SEAT', classe: 'CLASS', ...rotulos};
  const a = janela(t, em, ate, 0.3);
  const k = saida(prog(t, em, em + 0.6));
  const brilho = realce && t >= realce.em && t <= (realce.ate ?? ate) ? pulso(t - realce.em, 1.2) * prog(t, realce.em, realce.em + 0.3) : 0;
  const campo = (rotulo: string, valor: string, larg = 170) =>
    valor ? (
      <div style={{width: larg}}>
        <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 17, color: '#7A8496', letterSpacing: 2}}>{rotulo}</div>
        <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 36, color: '#16202E', marginTop: 2}}>{valor}</div>
      </div>
    ) : null;
  const km = marca ? clamp01((t - marca.em) / 0.22) : 0;
  const corMarca = marca?.tipo === 'x' ? K.vermelho : K.verde;
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: a, transform: `translate(-50%, -50%) translateY(${(1 - k) * 70}px) rotate(${rot + (1 - k) * 4}deg) scale(${escala})`}}>
      <div style={{display: 'flex', width: 1060, height: 380, borderRadius: 22, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.6)', backgroundColor: '#FBFAF7'}}>
        <div style={{flex: 1, display: 'flex', flexDirection: 'column'}}>
          <div style={{height: 70, backgroundColor: K.base2, display: 'flex', alignItems: 'center', padding: '0 34px', justifyContent: 'space-between'}}>
            <span style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 32, color: K.branco, letterSpacing: 4}}>{titulo}</span>
            <span style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 30, color: K.destaque, letterSpacing: 2}}>✈</span>
          </div>
          <div style={{padding: '18px 34px 0'}}>
            <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 17, color: '#7A8496', letterSpacing: 2}}>{R.nome}</div>
            <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 34, color: '#16202E', letterSpacing: 1}}>{nome}</div>
          </div>
          <div style={{display: 'flex', alignItems: 'center', padding: '10px 34px 0', gap: 26}}>
            <div>
              <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 76, color: '#16202E', lineHeight: 1}}>{origem}</div>
              <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 20, color: '#5B6474'}}>{cidadeOrigem}</div>
            </div>
            <div style={{fontSize: 40, color: K.destaque, marginBottom: 22}}>✈</div>
            <div>
              <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 76, color: '#16202E', lineHeight: 1}}>{destino}</div>
              <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 20, color: '#5B6474'}}>{cidadeDestino}</div>
            </div>
          </div>
          <div style={{display: 'flex', padding: '16px 34px 0', gap: 10}}>
            {campo(R.voo, voo)}
            {campo(R.data, data)}
            {campo(R.portao, portao, 120)}
            {campo(R.embarque, embarque, 160)}
          </div>
        </div>
        <div style={{width: 0, borderLeft: '4px dashed #C9CED6', margin: '18px 0'}} />
        <div style={{width: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F0EA'}}>
          <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 24, color: '#7A8496', letterSpacing: 4}}>{R.assento}</div>
          <div style={{
            fontFamily: F.titulo, fontWeight: 700, fontSize: 130, lineHeight: 1.05, color: '#16202E', padding: '0 22px', borderRadius: 14,
            boxShadow: brilho ? `0 0 0 ${6 + 6 * brilho}px ${K.destaque}` : undefined, backgroundColor: brilho ? `rgba(255,255,255,1)` : undefined,
          }}>{assento}</div>
          {classe && <div style={{fontFamily: F.texto, fontWeight: 800, fontSize: 22, color: '#5B6474', marginTop: 10, letterSpacing: 2}}>{R.classe} {classe}</div>}
          <div style={{display: 'flex', gap: 3, marginTop: 18, height: 54}}>
            {Array.from({length: 34}, (_, i) => <div key={i} style={{width: i % 3 === 0 ? 5 : 2, backgroundColor: '#1D2633'}} />)}
          </div>
        </div>
      </div>
      {marca && t >= marca.em && (
        <div style={{position: 'absolute', right: -40, top: -50, width: 150, height: 150, borderRadius: 75, backgroundColor: corMarca, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 96, fontWeight: 900, fontFamily: F.titulo, boxShadow: SOMBRA, transform: `scale(${lerp(1.7, 1, saida(km))})`, opacity: Math.min(1, km * 1.5)}}>
          {marca.tipo === 'x' ? '✕' : '✓'}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ mapa de assentos */

type Assento = {id: string; em?: number; ate?: number; cor?: string; rotulo?: string; pessoa?: boolean; lado?: 'fora' | 'corredor'};
type Movimento = {em: number; origem: string; destino: string; cor?: string; dur?: number};
type Saida = {fileira: number; rotulo?: string; em?: number};

/**
 * Cabine vista de cima, o nariz à esquerda: as fileiras são colunas, as letras são linhas (A na janela de cima).
 * `assentos` pinta e rotula assentos a partir do seu `em` (até `ate`); `pessoa` desenha alguém sentado.
 * `movimentos` leva uma pessoa de um assento a outro; `saidas` marca as fileiras de saída de emergência.
 */
export const Sitzplan: React.FC<{
  t: number; em: number; ate: number; x?: number; y?: number; escala?: number;
  fileiras?: [number, number]; letras?: string; corredorDepois?: string;
  assentos?: Assento[]; movimentos?: Movimento[]; saidas?: Saida[]; titulo?: string;
}> = ({t, em, ate, x = 960, y = 430, escala = 1, fileiras = [10, 20], letras = 'ABCDEF', corredorDepois = 'C', assentos = [], movimentos = [], saidas = [], titulo}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.35);
  const k = saida(prog(t, em, em + 0.7));
  const n = fileiras[1] - fileiras[0] + 1;
  const P = 112; // passo entre fileiras
  const S = 84; // lado do assento
  const G = 92; // passo entre letras
  const CORR = 70; // largura do corredor
  const iCorr = letras.indexOf(corredorDepois);
  const yLetra = (l: string) => {
    const i = letras.indexOf(l);
    return i * G + (iCorr >= 0 && i > iCorr ? CORR : 0);
  };
  const xFileira = (f: number) => 150 + (f - fileiras[0]) * P;
  const pos = (id: string) => {
    const m = id.match(/^(\d+)([A-Z])$/);
    return m ? {x: xFileira(Number(m[1])), y: yLetra(m[2])} : {x: 0, y: 0};
  };
  const larg = 150 + n * P + 60;
  const alt = (letras.length - 1) * G + S + (iCorr >= 0 ? CORR : 0);
  const ativos = (id: string) => assentos.filter((s) => s.id === id && (s.em === undefined || t >= s.em) && (s.ate === undefined || t < s.ate));
  const corCorpo = K.base2;
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: a, transform: `translate(-50%, -50%) translateY(${(1 - k) * 40}px) scale(${escala})`}}>
      {titulo && <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 40, color: K.branco, letterSpacing: 3, marginBottom: 18, textAlign: 'center', textShadow: '0 4px 18px rgba(0,0,0,0.55)'}}>{titulo}</div>}
      <div style={{position: 'relative', width: larg, height: alt + 180}}>
        {/* fuselagem */}
        <div style={{position: 'absolute', left: 0, top: 20, width: larg, height: alt + 100, backgroundColor: 'rgba(14,27,46,0.94)', border: `4px solid ${K.cinza}`, borderRadius: `${(alt + 100) / 2}px 60px 60px ${(alt + 100) / 2}px`, boxShadow: SOMBRA}} />
        {/* corredor */}
        {iCorr >= 0 && iCorr < letras.length - 1 && <div style={{position: 'absolute', left: 120, top: 70 + yLetra(letras[iCorr]) + S + 4, width: larg - 160, height: yLetra(letras[iCorr + 1]) - yLetra(letras[iCorr]) - S - 8, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.05)'}} />}
        {/* números das fileiras */}
        {Array.from({length: n}, (_, i) => {
          const f = fileiras[0] + i;
          const sa = saidas.find((s) => s.fileira === f && (s.em === undefined || t >= s.em));
          return (
            <div key={f} style={{position: 'absolute', left: xFileira(f), top: 70 + yLetra(letras[iCorr >= 0 ? iCorr : 0]) + S + 4, width: S, textAlign: 'center', fontFamily: F.titulo, fontWeight: 700, fontSize: 26, color: sa ? K.verde : K.cinza}}>{f}</div>
          );
        })}
        {/* saídas de emergência */}
        {saidas.map((s, i) => {
          if (s.em !== undefined && t < s.em) return null;
          const ks = s.em === undefined ? 1 : saida(prog(t, s.em, s.em + 0.5));
          const xs = xFileira(s.fileira) + S / 2;
          return (
            <div key={i} style={{opacity: ks}}>
              <div style={{position: 'absolute', left: xs - 52, top: 70 - 14, width: 104, height: alt + 28, border: `4px solid ${K.verde}`, borderRadius: 14, backgroundColor: 'rgba(61,190,122,0.10)'}} />
              {s.rotulo && <div style={{position: 'absolute', left: xs, top: alt + 134, transform: 'translateX(-50%)', fontFamily: F.titulo, fontWeight: 700, fontSize: 26, color: K.verde, letterSpacing: 2, whiteSpace: 'nowrap'}}>{s.rotulo}</div>}
            </div>
          );
        })}
        {/* assentos */}
        {Array.from({length: n}, (_, i) =>
          letras.split('').map((l) => {
            const id = `${fileiras[0] + i}${l}`;
            const p = pos(id);
            const st = ativos(id).at(-1);
            const kk = st?.em !== undefined ? saida(prog(t, st.em, st.em + 0.35)) : 1;
            const cor = st ? corDe(st.cor) : undefined;
            return (
              <div key={id} style={{position: 'absolute', left: p.x, top: 70 + p.y, width: S, height: S}}>
                <div style={{position: 'absolute', inset: 0, borderRadius: 12, backgroundColor: st ? cor : '#2A3B55', border: `3px solid ${st ? cor : '#3C5070'}`, opacity: st ? lerp(0.4, 1, kk) : 1}} />
                <div style={{position: 'absolute', right: 6, top: 8, bottom: 8, width: 12, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.25)'}} />
                {st?.pessoa && <div style={{position: 'absolute', left: S / 2 - 22, top: S / 2 - 22, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', boxShadow: '0 0 0 4px rgba(0,0,0,0.25)', transform: `scale(${kk})`}} />}
              </div>
            );
          }),
        )}
        {/* letras */}
        {letras.split('').map((l) => (
          <div key={l} style={{position: 'absolute', left: 82, top: 70 + yLetra(l) + S / 2 - 18, fontFamily: F.titulo, fontWeight: 700, fontSize: 28, color: K.cinza}}>{l}</div>
        ))}
        {/* rótulos dos assentos (por cima de tudo): "fora" da fuselagem, com uma linha até o assento, ou no "corredor" */}
        {assentos.map((s, i) => {
          if (!s.rotulo || (s.em !== undefined && t < s.em) || (s.ate !== undefined && t >= s.ate)) return null;
          const p = pos(s.id);
          const cima = letras.indexOf(s.id.slice(-1)) <= iCorr;
          const kr = s.em !== undefined ? saida(prog(t, s.em, s.em + 0.4)) : 1;
          const fora = (s.lado ?? 'fora') === 'fora';
          const yAss = cima ? 70 + p.y : 70 + p.y + S; // borda do assento do lado do rótulo (fora) ou do corredor
          const yRot = fora ? (cima ? 6 : alt + 134) : cima ? 70 + p.y + S + 8 : 70 + p.y - 8;
          const sobe = fora ? cima : !cima; // rótulo acima do ponto yRot
          const cor = corDe(s.cor);
          return (
            <div key={i} style={{opacity: kr}}>
              {fora && <div style={{position: 'absolute', left: p.x + S / 2 - 2, top: cima ? yRot : yAss, width: 4, height: Math.abs(yAss - yRot), backgroundColor: cor}} />}
              <div style={{position: 'absolute', left: p.x + S / 2, top: yRot, transform: `translate(-50%, ${sobe ? '-100%' : '0'}) translateY(${(1 - kr) * (sobe ? 12 : -12)}px)`, backgroundColor: cor, color: K.base, fontFamily: F.titulo, fontWeight: 700, fontSize: 28, padding: '4px 14px', borderRadius: 8, whiteSpace: 'nowrap', boxShadow: '0 8px 20px rgba(0,0,0,0.4)'}}>
                {s.rotulo}
              </div>
            </div>
          );
        })}
        {/* pessoas que trocam de assento */}
        {movimentos.map((m, i) => {
          if (t < m.em - 0.05) return null;
          const p0 = pos(m.origem);
          const p1 = pos(m.destino);
          const kk = suave(prog(t, m.em, m.em + (m.dur ?? 1.4)));
          // pelo corredor: sai do assento, anda no corredor, entra no outro
          const yc = iCorr >= 0 && iCorr < letras.length - 1 ? (yLetra(letras[iCorr]) + S + yLetra(letras[iCorr + 1])) / 2 - S / 2 : p0.y;
          const fase = (a0: number, a1: number) => clamp01((kk - a0) / (a1 - a0));
          const px = lerp(p0.x, p1.x, fase(0.25, 0.75));
          const py = kk < 0.25 ? lerp(p0.y, yc, fase(0, 0.25)) : kk < 0.75 ? yc : lerp(yc, p1.y, fase(0.75, 1));
          return <div key={i} style={{position: 'absolute', left: px + S / 2 - 24, top: 70 + py + S / 2 - 24, width: 48, height: 48, borderRadius: 24, backgroundColor: corDe(m.cor), boxShadow: '0 0 0 5px rgba(255,255,255,0.9)'}} />;
        })}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ cartão de citação */

/**
 * Citação de contrato, lei ou comunicado: cabeçalho pequeno ("LUFTHANSA · ABB 5.4.4"), o texto entre aspas e uma fonte.
 * As expressões de `destaques` ganham um marca-texto na cor de destaque a partir de `realce.em` (padrão: em + 1 s).
 */
export const Zitat: React.FC<{
  t: number; em: number; ate: number; cabecalho?: string; texto: string; destaques?: string[]; realce?: {em: number};
  fonte?: string; aspas?: [string, string]; x?: number; y?: number; larg?: number; tam?: number;
}> = ({t, em, ate, cabecalho, texto, destaques = [], realce, fonte, aspas = ['„', '“'], x = 960, y = 430, larg = 1360, tam = 54}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const a = janela(t, em, ate, 0.3);
  const k = saida(prog(t, em, em + 0.55));
  const r0 = realce?.em ?? em + 1;
  // corta o texto nos destaques (na ordem em que aparecem)
  const partes: {s: string; d: number}[] = [];
  let resto = texto;
  let nd = 0;
  while (resto) {
    let melhor = -1;
    let qual = '';
    for (const d of destaques) {
      const i = resto.indexOf(d);
      if (i >= 0 && (melhor < 0 || i < melhor)) {
        melhor = i;
        qual = d;
      }
    }
    if (melhor < 0) {
      partes.push({s: resto, d: -1});
      break;
    }
    if (melhor > 0) partes.push({s: resto.slice(0, melhor), d: -1});
    partes.push({s: qual, d: nd++});
    resto = resto.slice(melhor + qual.length);
  }
  const L = tintas('painel');
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: a, transform: `translate(-50%, -50%) translateX(${(1 - k) * -50}px)`, width: larg}}>
      <div style={emCaixa('painel', {backgroundColor: CAIXA, borderLeft: `12px solid ${K.destaque}`, padding: '34px 54px 36px', boxShadow: SOMBRA, borderRadius: '0 10px 10px 0'})}>
        {cabecalho && <div style={{fontFamily: F.titulo, fontWeight: 700, fontSize: 28, color: L.viva, letterSpacing: 4, textTransform: 'uppercase', marginBottom: 18}}>{cabecalho}</div>}
        <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: tam, color: L.forte, lineHeight: 1.32}}>
          {aspas[0]}
          {partes.map((p, i) => {
            if (p.d < 0) return <span key={i}>{p.s}</span>;
            const kd = saida(prog(t, r0 + p.d * 0.5, r0 + p.d * 0.5 + 0.6));
            return (
              <span key={i} style={{backgroundImage: `linear-gradient(${K.destaque}, ${K.destaque})`, backgroundRepeat: 'no-repeat', backgroundSize: `${kd * 100}% 100%`, color: kd > 0.97 ? K.base : L.forte, padding: '0 6px', margin: '0 -2px', borderRadius: 4, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>
                {p.s}
              </span>
            );
          })}
          {aspas[1]}
        </div>
        {fonte && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 24, color: L.fraca, marginTop: 20}}>{fonte}</div>}
      </div>
    </div>
  );
};

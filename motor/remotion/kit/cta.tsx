// CTA do canal (regra do dono, 28/11/2026): etiqueta de inscrição e like num canto da tela e tela final com a marca.
// Só entram em canal com canal.json › cta: o compilar (motor/lib/compilar.mjs) põe as duas peças e os sons sozinho.
// Tudo nas cores, fontes e símbolo do canal. Movimentos suaves, sem tremor.
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {clamp01, janela, lerp, prog, saida, suave} from './anim';
import {comAlfa, ED, letraSobre} from './edicao';
import {fundoDaMarca, iniciais, Selo, type MoldeMarca, type Simbolo} from './marca';
import {CONF, K} from './pecas';
import {F} from './tela';

export type TextosCta = {inscrever: string; inscrito: string; proximo: string};
/** Os rótulos do YouTube em cada língua (o tema do canal escolhe; canal.json › cta.textos troca). */
export const TEXTOS_CTA: Record<string, TextosCta> = {
  de: {inscrever: 'Abonnieren', inscrito: 'Abonniert', proximo: 'Nächstes Video'},
  fr: {inscrever: "S'abonner", inscrito: 'Abonné', proximo: 'Prochaine vidéo'},
  it: {inscrever: 'Iscriviti', inscrito: 'Iscritto', proximo: 'Prossimo video'},
  es: {inscrever: 'Suscribirse', inscrito: 'Suscrito', proximo: 'Próximo vídeo'},
  pt: {inscrever: 'Inscrever-se', inscrito: 'Inscrito', proximo: 'Próximo vídeo'},
  en: {inscrever: 'Subscribe', inscrito: 'Subscribed', proximo: 'Next video'},
};
const rotulos = (t?: Partial<TextosCta>): TextosCta => ({...(TEXTOS_CTA[CONF.local.slice(0, 2).toLowerCase()] ?? TEXTOS_CTA.en), ...(t ?? {})});

/** Instantes da etiqueta, em segundos depois do `em`. O compilar põe os sons nesses mesmos instantes (ETIQUETA_T lá). */
export const ETIQUETA_T = {entra: 0.5, clique: 1.4, like: 2.4, cursorSai: 3.1};

export type MarcaVideo = {nome: string; simbolo?: Simbolo; molde?: MoldeMarca};
export type Canto = 'superior-direito' | 'superior-esquerdo' | 'inferior-direito' | 'inferior-esquerdo';

// Ícone "thumb_up" do Material Icons (Google, licença Apache 2.0).
const JOINHA = 'M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z';
const CERTO = 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z';

const Cursor: React.FC<{x: number; y: number; esc: number; a: number}> = ({x, y, esc, a}) => (
  <svg viewBox="0 0 28 36" width={34} height={44} style={{position: 'absolute', left: x, top: y, opacity: a, transform: `scale(${esc})`, transformOrigin: '2px 2px', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.5))'}}>
    <path d="M2 2 L2 30 L9.5 23 L14.5 34 L19 32 L14 21.5 L24 21.5 Z" fill="#FFFFFF" stroke="#111111" strokeWidth={2} strokeLinejoin="round" />
  </svg>
);

/** Desce e volta uma vez no clique (sem tremer). */
const aperto = (r: number, em: number, fundo = 0.07) => 1 - fundo * Math.sin(Math.PI * clamp01((r - em) / 0.24));

/**
 * Etiqueta de inscrição e like: selo e nome do canal, o botão de inscrição (que vira "inscrito") e o joinha (que se
 * pinta), com um cursor que clica nos dois. Fica num canto, fora da faixa da legenda.
 */
export const Inscricao: React.FC<{t: number; em: number; ate: number; marca?: MarcaVideo; canto?: Canto; textos?: Partial<TextosCta>; escala?: number}> = ({
  t, em, ate, marca, canto = 'superior-direito', textos, escala = 1,
}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const T = rotulos(textos);
  const r = t - em;
  const direita = canto.endsWith('direito');
  const cima = canto.startsWith('superior');
  const entra = saida(prog(r, 0, ETIQUETA_T.entra));
  const sai = suave(prog(t, ate - 0.45, ate));
  const a = Math.min(entra, 1 - sai);
  const dx = (1 - entra + sai) * (direita ? 80 : -80);
  const clicado = r >= ETIQUETA_T.clique;
  const curtido = r >= ETIQUETA_T.like;
  // cursor: entra por baixo, vai ao botão, clica, vai ao joinha, clica e some (coordenadas na caixa dos botões)
  const ida = suave(prog(r, 0.7, ETIQUETA_T.clique - 0.08));
  const volta = suave(prog(r, ETIQUETA_T.clique + 0.35, ETIQUETA_T.like - 0.08));
  const cx = r < ETIQUETA_T.clique + 0.35 ? lerp(380, 150, ida) : lerp(150, 300, volta);
  const cy = r < ETIQUETA_T.clique + 0.35 ? lerp(120, 36, ida) : 36;
  const escCursor = Math.min(aperto(r, ETIQUETA_T.clique, 0.16), aperto(r, ETIQUETA_T.like, 0.16));
  const aCursor = janela(r, 0.6, ETIQUETA_T.cursorSai + 0.35, 0.25);
  const nome = marca?.nome ?? '';
  // a etiqueta na edição do canal (kit/edicoes.json); "pilula" é a de sempre
  const tipo = ED.etiqueta;
  const sobre = letraSobre(K.destaque);
  const cor =
    tipo === 'cartao' ? {botao: K.base, letra: K.creme, calmo: 'transparent', calmoLetra: K.base, fio: comAlfa(K.base, 0.55), icone: K.base, curtido: K.destaque, curtidoIcone: sobre}
    : tipo === 'barra' ? {botao: K.base, letra: K.branco, calmo: 'transparent', calmoLetra: sobre, fio: sobre, icone: sobre, curtido: K.base, curtidoIcone: K.destaque}
    : tipo === 'minima' ? {botao: K.destaque, letra: sobre, calmo: comAlfa(K.base, 0.8), calmoLetra: K.branco, fio: K.branco, icone: K.branco, curtido: K.destaque, curtidoIcone: sobre}
    : {botao: K.destaque, letra: K.base, calmo: K.base2, calmoLetra: K.cinza, fio: K.cinza, icone: K.branco, curtido: K.destaque, curtidoIcone: K.base};
  const raio = tipo === 'pilula' || tipo === 'minima' ? 32 : 6;
  const ancora: React.CSSProperties = {
    position: 'absolute', ...(cima ? {top: 46} : {bottom: 196}), ...(direita ? {right: tipo === 'barra' ? 0 : 56} : {left: tipo === 'barra' ? 0 : 56}),
    opacity: a, transform: `translateX(${dx}px) scale(${escala})`, transformOrigin: `${cima ? 'top' : 'bottom'} ${direita ? 'right' : 'left'}`, display: 'flex', alignItems: 'center',
  };
  const moldura: Record<typeof tipo, React.CSSProperties> = {
    pilula: {gap: 20, padding: '12px 22px 12px 12px', borderRadius: 60, backgroundColor: `${K.base}F2`, border: `2px solid ${K.destaque}66`, boxShadow: '0 10px 30px rgba(0,0,0,0.45)'},
    cartao: {flexDirection: 'column', alignItems: 'flex-start', gap: 16, padding: '20px 26px 22px', borderRadius: 8, backgroundColor: K.creme, borderTop: `8px solid ${K.destaque}`, boxShadow: '0 14px 40px rgba(0,0,0,0.4)'},
    barra: {gap: 24, padding: direita ? '14px 56px 14px 26px' : '14px 26px 14px 56px', backgroundColor: K.destaque, boxShadow: '0 10px 30px rgba(0,0,0,0.35)'},
    minima: {filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.55))'},
  };
  const letreiro = nome && <div style={{fontFamily: F.titulo, fontWeight: 800, fontSize: tipo === 'barra' ? 36 : 32, color: tipo === 'cartao' ? K.base : tipo === 'barra' ? sobre : K.branco, maxWidth: 380, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{nome}</div>;
  const selo = (tam: number) => <Selo simbolo={marca?.simbolo ?? iniciais(nome || '?')} tam={tam} molde={marca?.molde} />;
  return (
    <div style={{...ancora, ...moldura[tipo]}}>
      {tipo === 'pilula' && selo(80)}
      {tipo === 'pilula' || tipo === 'barra' ? letreiro : null}
      {tipo === 'cartao' && (
        <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
          {selo(60)}
          {letreiro}
        </div>
      )}
      <div style={{position: 'relative', width: 332, height: 64, flexShrink: 0}}>
        <div
          style={{
            position: 'absolute', left: 0, top: 0, width: 254, height: 64, borderRadius: raio, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            backgroundColor: clicado ? cor.calmo : cor.botao, color: clicado ? cor.calmoLetra : cor.letra, border: `2px solid ${clicado ? cor.fio : cor.botao}`, boxSizing: 'border-box',
            fontFamily: F.texto, fontWeight: 800, fontSize: 27, transform: `scale(${aperto(r, ETIQUETA_T.clique)})`,
          }}
        >
          {clicado && (
            <svg viewBox="0 0 24 24" width={30} height={30}>
              <path d={CERTO} fill={cor.calmoLetra} />
            </svg>
          )}
          {clicado ? T.inscrito : T.inscrever}
        </div>
        <div
          style={{
            position: 'absolute', left: 268, top: 0, width: 64, height: 64, borderRadius: raio, display: 'flex', alignItems: 'center', justifyContent: 'center',
            backgroundColor: curtido ? cor.curtido : tipo === 'minima' ? cor.calmo : 'transparent', border: `2px solid ${curtido ? cor.curtido : cor.fio}`, boxSizing: 'border-box',
            transform: `scale(${aperto(r, ETIQUETA_T.like, 0.1)})`,
          }}
        >
          <svg viewBox="0 0 24 24" width={32} height={32}>
            <path d={JOINHA} fill={curtido ? cor.curtidoIcone : cor.icone} />
          </svg>
        </div>
        {aCursor > 0 && <Cursor x={cx} y={cy} esc={escCursor} a={aCursor} />}
      </div>
    </div>
  );
};

/**
 * Tela final: a marca do canal em tela cheia, com 2 molduras de vídeo e o selo de inscrição nos lugares onde entram os
 * elementos de tela final do YouTube (vídeo, vídeo, inscrição). O narrador fecha com o CTA por cima.
 * Com `proximo` (vídeo em sequência, 07/12/2026): a pergunta que este vídeo deixa aparece no lugar do slogan, e a capa
 * do próximo vídeo enche a moldura da esquerda (onde vai o elemento "vídeo específico" do YouTube; enquanto o próximo
 * não sai, quem vê a capa é o público). Sem `proximo`, nada muda.
 * Com `encaixe: 'youtube'` (canal.json › cta.encaixe, 28/12/2026), as molduras e o selo ficam na medida e no lugar em que
 * o editor do YouTube deixa pôr os elementos. As de sempre são maiores que o vídeo do YouTube (a capa desenhada aparecia
 * em volta dele, com o texto duas vezes) e o selo fica alto ou baixo demais para o botão. Medido no Studio em 12/2026:
 * vídeo de no mínimo 32,3% da largura (620 × 349), entre 13,1% e 84,8% da altura; o botão de inscrição tem 15,4% da
 * largura (296 px) e não muda de tamanho; um elemento não encosta no outro.
 */
const YT = {larg: 620, topo: 142};
export type Proximo = {pergunta?: string; capa?: string};
export const TelaFinal: React.FC<{t: number; em: number; ate: number; marca?: MarcaVideo; textos?: Partial<TextosCta>; slogan?: string; proximo?: Proximo; encaixe?: 'youtube'}> = ({t, em, ate, marca, textos, slogan, proximo, encaixe}) => {
  if (t < em - 0.1 || t > ate + 0.1) return null;
  const T = rotulos(textos);
  const r = t - em;
  const a = janela(t, em, ate + 1, 0.5);
  const sobe = (atraso: number) => (1 - saida(prog(r, 0.2 + atraso, 0.9 + atraso))) * 40;
  const nome = marca?.nome ?? '';
  const C = fundoDaMarca(marca?.molde);
  const dupla = ED.telafinal === 'dupla';
  const justo = encaixe === 'youtube';
  const raio = dupla ? 16 : 4;
  const Moldura: React.FC<{x: number; atraso: number; capa?: string; y?: number; larg?: number}> = ({x, atraso, capa, y = 250, larg = 720}) => (
    <div
      style={{
        position: 'absolute', left: x, top: y, width: larg, height: (larg * 9) / 16, borderRadius: raio, border: `4px solid ${C.fio}`, boxSizing: 'border-box',
        backgroundColor: marca?.molde?.fundo && marca.molde.fundo !== 'escuro' ? C.vazio : `${K.base}B0`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        transform: `translateY(${sobe(atraso)}px)`, opacity: saida(prog(r, 0.2 + atraso, 0.8 + atraso)),
      }}
    >
      {capa ? (
        <>
          <Img src={staticFile(capa)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: raio - 4}} />
          <div style={{position: 'absolute', left: 14, top: 14, padding: '8px 18px', borderRadius: 10, backgroundColor: K.destaque, color: K.base, fontFamily: F.texto, fontWeight: 800, fontSize: 28}}>
            {T.proximo}
          </div>
        </>
      ) : (
        <svg viewBox="0 0 24 24" width={120} height={120} style={{opacity: 0.22}}>
          <path d="M8 5v14l11-7z" fill={C.fraca} />
        </svg>
      )}
    </div>
  );
  const selo = (tam: number) => <Selo simbolo={marca?.simbolo ?? iniciais(nome || '?')} tam={tam} molde={marca?.molde} />;
  const botao = (
    <div style={{height: 84, padding: '0 46px', borderRadius: dupla ? 42 : 6, backgroundColor: C.fio, color: dupla && C.fio === K.destaque ? K.base : letraSobre(C.fio), display: 'flex', alignItems: 'center', fontFamily: F.texto, fontWeight: 800, fontSize: 40, whiteSpace: 'nowrap'}}>{T.inscrever}</div>
  );
  // a pergunta do próximo vídeo ou o slogan, nas versões em que a marca fica de um lado
  const recado = (tam: number) =>
    proximo?.pergunta ? (
      <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: tam, lineHeight: 1.2, color: C.letra}}>
        <span style={{color: C.viva}}>{T.proximo}: </span>
        {proximo.pergunta}
      </div>
    ) : (
      slogan && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: tam, lineHeight: 1.25, color: C.fraca}}>{slogan}</div>
    );
  const titulo = (larg: number, max: number) => <div style={{fontFamily: F.titulo, fontWeight: 800, fontSize: Math.min(max, Math.round(larg / (Math.max(nome.length, 1) * 0.54))), color: C.letra, lineHeight: 1.05, whiteSpace: 'nowrap', fontSynthesis: 'none'}}>{nome}</div>;
  if (ED.telafinal === 'coluna') {
    return (
      <AbsoluteFill style={{opacity: a, background: C.fundo}}>
        <div style={{position: 'absolute', left: 130, top: 0, bottom: 0, width: 800, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 30, transform: `translateY(${sobe(0)}px)`}}>
          {selo(250)}
          {titulo(780, 110)}
          {recado(40)}
          <div style={{marginTop: 14}}>{botao}</div>
        </div>
        <Moldura {...(justo ? {x: 1110, y: YT.topo, larg: YT.larg} : {x: 1060, y: 100})} atraso={0.1} capa={proximo?.capa} />
        <Moldura {...(justo ? {x: 1110, y: 565, larg: YT.larg} : {x: 1060, y: 565})} atraso={0.25} />
      </AbsoluteFill>
    );
  }
  if (ED.telafinal === 'palco') {
    return (
      <AbsoluteFill style={{opacity: a, background: C.fundo}}>
        <div style={{position: 'absolute', left: 110, top: 96, width: 900, transform: `translateY(${sobe(0)}px)`}}>
          {titulo(860, 104)}
          <div style={{marginTop: 16, width: 860}}>{recado(38)}</div>
        </div>
        <Moldura x={110} y={380} larg={860} atraso={0.1} capa={proximo?.capa} />
        <div style={{position: 'absolute', left: 1130, top: justo ? 190 : 96, width: 660, display: 'flex', flexDirection: justo ? 'row' : 'column', justifyContent: 'center', alignItems: 'center', gap: justo ? 56 : 28, transform: `translateY(${sobe(0.3)}px)`, opacity: saida(prog(r, 0.5, 1.1))}}>
          {selo(220)}
          {botao}
        </div>
        <Moldura x={1130} y={492} larg={660} atraso={0.25} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{opacity: a, background: C.fundo}}>
      <AbsoluteFill style={{backgroundImage: 'repeating-linear-gradient(-45deg, transparent 0 46px, rgba(255,255,255,0.025) 46px 48px)'}} />
      <div style={{position: 'absolute', top: 64, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `translateY(${sobe(0) * 0.5}px)`}}>
        <div style={{fontFamily: F.titulo, fontWeight: 800, fontSize: 76, color: C.letra, lineHeight: 1}}>{nome}</div>
        {proximo?.pergunta ? (
          <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 38, lineHeight: 1.15, color: C.letra, marginTop: 14, maxWidth: 1600, textAlign: 'center'}}>
            <span style={{color: C.viva}}>{T.proximo}: </span>
            {proximo.pergunta}
          </div>
        ) : (
          slogan && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 34, color: C.fraca, marginTop: 14}}>{slogan}</div>
        )}
      </div>
      <Moldura {...(justo ? {x: 270, y: 246, larg: YT.larg} : {x: 150})} atraso={0.1} capa={proximo?.capa} />
      <Moldura {...(justo ? {x: 1030, y: 246, larg: YT.larg} : {x: 1050})} atraso={0.25} />
      <div style={{position: 'absolute', top: justo ? 660 : 712, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: justo ? 60 : 40, transform: `translateY(${sobe(0.4)}px)`, opacity: saida(prog(r, 0.6, 1.2))}}>
        {selo(justo ? 220 : 200)}
        {botao}
      </div>
    </AbsoluteFill>
  );
};

// Identidade do canal: logo, foto do perfil, banner e prancha da marca (para escolher vendo).
// Tudo sai da marca do canal (canal.json › marca e tema): nome, símbolo, cores e fontes. bin/marca.mjs renderiza.
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {useFontes} from './kit/fontes';
import {Inscricao, TelaFinal, type Canto, type TextosCta} from './kit/cta';
import {aplicarEdicao, letraSobre, type Edicao} from './kit/edicao';
import {LegendaDoc} from './kit/Legenda';
import {fundoDaMarca, Selo as SeloMarca, SimboloMarca, type MoldeMarca, type Simbolo} from './kit/marca';
import {Barras, Carimbo, Etiqueta, K, Lista, Numero} from './kit/pecas';
import {F} from './kit/tela';
import {FPS} from './kit/tempo';
import type {Tema} from './tipos';
import {aplicarTema} from './Video';

export type {Simbolo};
export type MarcaCanal = {nome: string; slogan?: string; simbolo: Simbolo; molde?: MoldeMarca; edicao?: Partial<Edicao>; tema: Tema; cta?: {canto?: Canto; textos?: Partial<TextosCta>; telaFinal?: number; encaixe?: 'youtube'}};
export type PropsMarca = {marca: MarcaCanal | null};

/** Liga o tema e as fontes da marca (as peças do kit leem de K e F). */
const useMarca = (m: MarcaCanal) => {
  useFontes([m.tema.fontes?.titulo, m.tema.fontes?.texto]);
  aplicarTema(m.tema);
  aplicarEdicao(m.edicao);
};

const Vazio: React.FC = () => <AbsoluteFill style={{backgroundColor: '#222'}} />;

/** Logo (800×800, fundo transparente fora do selo não existe: o fundo é a cor base). */
export const Logo: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <LogoM m={marca} />;
};
const LogoM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  return (
    <AbsoluteFill style={{backgroundColor: m.molde?.selo === 'cheio' ? K.destaque : m.molde?.selo === 'claro' ? K.creme : K.base, alignItems: 'center', justifyContent: 'center'}}>
      <SeloMarca simbolo={m.simbolo} tam={m.molde?.selo && m.molde.selo !== 'anel' ? 800 : 720} molde={m.molde} />
    </AbsoluteFill>
  );
};

/** Banner (2560×1440). O que importa fica na faixa do meio (1546×423), a única que aparece em todos os aparelhos. */
export const Banner: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <BannerM m={marca} />;
};
/** O maior corpo em que o nome cabe em `larg` px numa linha (a largura média da letra depende da fonte: com folga). */
const corpoDoNome = (nome: string, larg: number, max: number) => Math.min(max, Math.round(larg / (nome.length * 0.56)));
const BannerM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  const C = fundoDaMarca(m.molde);
  const slogan = (tam: number, estilo: React.CSSProperties = {}) => m.slogan && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: tam, color: C.fraca, lineHeight: 1.2, ...estilo}}>{m.slogan}</div>;
  const nome = (larg: number, max: number, estilo: React.CSSProperties = {}) => (
    <div style={{fontFamily: F.titulo, fontWeight: 800, fontSize: corpoDoNome(m.nome, larg, max), color: C.letra, lineHeight: 1.04, whiteSpace: 'nowrap', fontSynthesis: 'none', ...estilo}}>{m.nome}</div>
  );
  const meio: React.CSSProperties = {position: 'absolute', left: 507, top: 508, width: 1546, height: 423, display: 'flex'}; // a área segura
  if (m.molde?.banner === 'cartaz') {
    return (
      <AbsoluteFill style={{background: C.fundo, overflow: 'hidden'}}>
        <div style={{position: 'absolute', right: 60, top: 720, transform: 'translateY(-50%)', opacity: 0.2}}>
          <SimboloMarca s={m.simbolo} tam={1250} cor={C.viva} />
        </div>
        <div style={{...meio, flexDirection: 'column', justifyContent: 'center'}}>
          {nome(1500, 260, {letterSpacing: -2})}
          <div style={{display: 'flex', alignItems: 'center', gap: 28, marginTop: 24}}>
            <div style={{width: 110, height: 16, backgroundColor: C.fio}} />
            {slogan(52)}
          </div>
        </div>
      </AbsoluteFill>
    );
  }
  if (m.molde?.banner === 'faixa') {
    const faixa = m.molde.fundo === 'destaque' ? K.base : K.destaque;
    return (
      <AbsoluteFill style={{background: C.fundo}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 548, height: 236, backgroundColor: faixa}} />
        <div style={{...meio, flexDirection: 'column', alignItems: 'center'}}>
          <div style={{marginTop: 40, height: 236, display: 'flex', alignItems: 'center', gap: 44}}>
            <SimboloMarca s={m.simbolo} tam={250} cor={letraSobre(faixa)} />
            {nome(1150, 170, {color: letraSobre(faixa)})}
          </div>
          {slogan(50, {marginTop: 34, color: C.letra})}
        </div>
      </AbsoluteFill>
    );
  }
  if (m.molde?.banner === 'dividido') {
    const lado = m.molde.fundo === 'destaque' ? K.base : K.destaque;
    return (
      <AbsoluteFill style={{background: C.fundo}}>
        <AbsoluteFill style={{backgroundColor: lado, clipPath: 'polygon(0 0, 42% 0, 34% 100%, 0 100%)'}} />
        <div style={{...meio, alignItems: 'center'}}>
          <div style={{width: 420, display: 'flex', justifyContent: 'center'}}>
            <SimboloMarca s={m.simbolo} tam={460} cor={letraSobre(lado)} />
          </div>
          <div style={{marginLeft: 126}}>
            {nome(980, 180)}
            {slogan(46, {marginTop: 22, maxWidth: 980})}
          </div>
        </div>
      </AbsoluteFill>
    );
  }
  if (m.molde?.banner === 'padrao') {
    return (
      <AbsoluteFill style={{background: C.fundo, overflow: 'hidden'}}>
        {Array.from({length: 8 * 14}, (_, i) => {
          const [l, c] = [Math.floor(i / 14), i % 14];
          return (
            <div key={i} style={{position: 'absolute', left: c * 200 - 60 + (l % 2) * 100, top: l * 190 - 30, opacity: 0.16}}>
              <SimboloMarca s={m.simbolo} tam={130} cor={C.viva} />
            </div>
          );
        })}
        <AbsoluteFill style={{background: `radial-gradient(ellipse 46% 26% at 50% 50%, ${m.molde.fundo === 'claro' ? K.creme : m.molde.fundo === 'destaque' ? K.destaque : K.base} 55%, transparent 100%)`}} />
        <div style={{...meio, flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{width: 520, height: 6, backgroundColor: C.fio, marginBottom: 30}} />
          {nome(1400, 190, {letterSpacing: 3})}
          {slogan(46, {marginTop: 18})}
          <div style={{width: 520, height: 6, backgroundColor: C.fio, marginTop: 30}} />
        </div>
      </AbsoluteFill>
    );
  }
  if (m.molde?.fundo && m.molde.fundo !== 'escuro') {
    return (
      <AbsoluteFill style={{background: C.fundo}}>
        <div style={{...meio, alignItems: 'center', justifyContent: 'center', gap: 56}}>
          <SeloMarca simbolo={m.simbolo} tam={330} molde={m.molde} />
          <div style={{display: 'flex', flexDirection: 'column', maxWidth: 1100}}>
            {nome(1080, 150, {letterSpacing: 1})}
            <div style={{width: 160, height: 10, backgroundColor: C.fio, margin: '22px 0 20px'}} />
            {slogan(50)}
          </div>
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{background: `linear-gradient(135deg, ${K.base} 0%, ${K.base2} 55%, ${K.base} 100%)`, alignItems: 'center', justifyContent: 'center'}}>
      <AbsoluteFill style={{backgroundImage: `repeating-linear-gradient(-45deg, transparent 0 46px, rgba(255,255,255,0.025) 46px 48px)`}} />
      <div style={{width: 1546, height: 423, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 56}}>
        <SeloMarca simbolo={m.simbolo} tam={330} molde={m.molde} />
        <div style={{display: 'flex', flexDirection: 'column', maxWidth: 1100}}>
          <div style={{fontFamily: F.titulo, fontWeight: 800, fontSize: m.nome.length > 16 ? 120 : 150, color: K.branco, lineHeight: 1.02, letterSpacing: 1}}>{m.nome}</div>
          <div style={{width: 160, height: 10, backgroundColor: K.destaque, margin: '22px 0 20px'}} />
          {m.slogan && <div style={{fontFamily: F.texto, fontWeight: 700, fontSize: 50, color: K.cinza, lineHeight: 1.2}}>{m.slogan}</div>}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Prancha da marca (1920×1080): selo, nome, paleta, fontes e um quadro de vídeo com as peças já nas cores do canal. */
export const Prancha: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <PranchaM m={marca} />;
};
/** Uma legenda de amostra, com a 4ª palavra sendo dita no instante da prancha. */
const AMOSTRA = {
  texto: 'A legenda sai assim, na fonte de texto', de: 0, ate: 99,
  palavras: 'A legenda sai assim, na fonte de texto'.split(' ').map((texto, i) => ({texto, inicio: 27 + i, fim: 28 + i})),
};
const PranchaM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  const cores = Object.entries(K).filter(([n]) => n !== 'base2' || K.base2 !== K.base);
  const t = 30; // instante bem depois da entrada das peças: elas aparecem prontas
  return (
    <AbsoluteFill style={{backgroundColor: '#ECE9E2', padding: 56, boxSizing: 'border-box', fontFamily: F.texto}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 36}}>
        <SeloMarca simbolo={m.simbolo} tam={190} molde={m.molde} />
        <div>
          <div style={{fontFamily: F.titulo, fontWeight: 800, fontSize: 84, color: '#16181D', lineHeight: 1}}>{m.nome}</div>
          {m.slogan && <div style={{fontWeight: 700, fontSize: 30, color: '#555', marginTop: 10}}>{m.slogan}</div>}
          <div style={{fontWeight: 700, fontSize: 22, color: '#888', marginTop: 10}}>
            títulos: {m.tema.fontes?.titulo ?? 'Oswald'} · textos: {m.tema.fontes?.texto ?? 'Montserrat'}
          </div>
        </div>
      </div>
      <div style={{display: 'flex', gap: 14, marginTop: 34}}>
        {cores.map(([nome, hex]) => (
          <div key={nome} style={{width: 150}}>
            <div style={{height: 86, backgroundColor: hex, borderRadius: 10, border: '1px solid rgba(0,0,0,0.15)'}} />
            <div style={{fontWeight: 800, fontSize: 19, color: '#222', marginTop: 6}}>{nome}</div>
            <div style={{fontWeight: 700, fontSize: 17, color: '#777'}}>{hex}</div>
          </div>
        ))}
      </div>
      {/* um quadro de vídeo (1920×1080) a 45%, com as peças do kit nas cores e fontes da marca */}
      <div style={{position: 'absolute', left: 56, bottom: 56, width: 1920 * 0.45, height: 1080 * 0.45, overflow: 'hidden', borderRadius: 12, boxShadow: '0 12px 40px rgba(0,0,0,0.3)'}}>
        <div style={{width: 1920, height: 1080, transform: 'scale(0.45)', transformOrigin: '0 0', position: 'relative', background: `linear-gradient(160deg, ${K.base2}, ${K.base})`}}>
          <Etiqueta t={t} em={0} ate={99} texto="Uma etiqueta" sub="com o subtítulo embaixo" x={70} y={70} />
          <Numero t={t} em={0} ate={99} valor={32000} sufixo=" €" rotulo="um número" nota="que conta até o valor" x={1300} y={300} />
          <Barras t={t} em={0} ate={99} titulo="Barras" itens={[{rotulo: 'Um valor', valor: 6.6, texto: '6,6 %', em: 0, cor: K.verde}, {rotulo: 'Outro valor', valor: 8.3, texto: '8,3 %', em: 0, cor: K.vermelho}]} x={70} y={560} larg={700} />
          <Carimbo t={t} em={0} ate={99} texto="UM CARIMBO" x={1350} y={800} tam={70} />
        </div>
      </div>
      <div style={{position: 'absolute', right: 56, bottom: 56, width: 1920 * 0.45, height: 1080 * 0.45, overflow: 'hidden', borderRadius: 12, boxShadow: '0 12px 40px rgba(0,0,0,0.3)'}}>
        <div style={{width: 1920, height: 1080, transform: 'scale(0.45)', transformOrigin: '0 0', position: 'relative', background: `linear-gradient(200deg, ${K.base}, ${K.base2})`}}>
          <Lista t={t} em={0} ate={99} titulo="UMA LISTA" itens={[{texto: 'Primeiro item', em: 0, marca: 'ok'}, {texto: 'Segundo item', em: 0, marca: 'x'}, {texto: 'Terceiro item', em: 0, marca: 'ponto'}]} x={90} y={120} />
          {m.edicao ? (
            <LegendaDoc t={t} trechos={[AMOSTRA]} />
          ) : (
            <div style={{position: 'absolute', left: 0, right: 0, bottom: 110, textAlign: 'center', fontFamily: F.texto, fontWeight: 800, fontSize: 52, color: K.branco, textShadow: '0 4px 18px rgba(0,0,0,0.55)'}}>A legenda sai assim, na fonte de texto</div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ CTA do canal (canal.json › cta) */

const FundoVideo: React.FC = () => (
  <AbsoluteFill style={{background: `linear-gradient(160deg, ${K.base2}, ${K.base})`}}>
    <AbsoluteFill style={{backgroundImage: 'repeating-linear-gradient(-45deg, transparent 0 46px, rgba(255,255,255,0.02) 46px 48px)'}} />
    <div style={{position: 'absolute', left: 0, right: 0, top: 500, textAlign: 'center', fontFamily: F.texto, fontWeight: 700, fontSize: 34, color: K.cinza, opacity: 0.6}}>
      (o vídeo passa aqui)
    </div>
  </AbsoluteFill>
);

/** A etiqueta de inscrição e like num quadro de vídeo, logo antes do clique (1920×1080). */
export const EtiquetaCta: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <EtiquetaCtaM m={marca} />;
};
const EtiquetaCtaM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  return (
    <AbsoluteFill>
      <FundoVideo />
      <Inscricao t={1.25} em={0} ate={99} marca={{nome: m.nome, simbolo: m.simbolo, molde: m.molde}} canto={m.cta?.canto} textos={m.cta?.textos} />
    </AbsoluteFill>
  );
};

/** A tela final com a marca (1920×1080). */
export const TelaFinalCta: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <TelaFinalCtaM m={marca} />;
};
const TelaFinalCtaM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  return <TelaFinal t={4} em={0} ate={99} marca={{nome: m.nome, simbolo: m.simbolo, molde: m.molde}} slogan={m.slogan} textos={m.cta?.textos} encaixe={m.cta?.encaixe} />;
};

/** Demonstração animada: a etiqueta (7 s) e a tela final (canal.json › cta.telaFinal, padrão 12 s), sem som. */
export const CtaDemo: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <CtaDemoM m={marca} />;
};
const CtaDemoM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  const t = useCurrentFrame() / FPS;
  const marcaVideo = {nome: m.nome, simbolo: m.simbolo, molde: m.molde};
  return (
    <AbsoluteFill>
      <FundoVideo />
      <Inscricao t={t} em={0.5} ate={6.5} marca={marcaVideo} canto={m.cta?.canto} textos={m.cta?.textos} />
      <TelaFinal t={t} em={7} ate={7 + (m.cta?.telaFinal || 12)} marca={marcaVideo} slogan={m.slogan} textos={m.cta?.textos} encaixe={m.cta?.encaixe} />
    </AbsoluteFill>
  );
};

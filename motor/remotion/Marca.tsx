// Identidade do canal: logo, foto do perfil, banner e prancha da marca (para escolher vendo).
// Tudo sai da marca do canal (canal.json › marca e tema): nome, símbolo, cores e fontes. bin/marca.mjs renderiza.
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {useFontes} from './kit/fontes';
import {Inscricao, TelaFinal, type Canto, type TextosCta} from './kit/cta';
import {Selo as SeloMarca, type Simbolo} from './kit/marca';
import {Barras, Carimbo, Etiqueta, K, Lista, Numero} from './kit/pecas';
import {F} from './kit/tela';
import {FPS} from './kit/tempo';
import type {Tema} from './tipos';
import {aplicarTema} from './Video';

export type {Simbolo};
export type MarcaCanal = {nome: string; slogan?: string; simbolo: Simbolo; tema: Tema; cta?: {canto?: Canto; textos?: Partial<TextosCta>; telaFinal?: number}};
export type PropsMarca = {marca: MarcaCanal | null};

/** Liga o tema e as fontes da marca (as peças do kit leem de K e F). */
const useMarca = (m: MarcaCanal) => {
  useFontes([m.tema.fontes?.titulo, m.tema.fontes?.texto]);
  aplicarTema(m.tema);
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
    <AbsoluteFill style={{backgroundColor: K.base, alignItems: 'center', justifyContent: 'center'}}>
      <SeloMarca simbolo={m.simbolo} tam={720} />
    </AbsoluteFill>
  );
};

/** Banner (2560×1440). O que importa fica na faixa do meio (1546×423), a única que aparece em todos os aparelhos. */
export const Banner: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <BannerM m={marca} />;
};
const BannerM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  return (
    <AbsoluteFill style={{background: `linear-gradient(135deg, ${K.base} 0%, ${K.base2} 55%, ${K.base} 100%)`, alignItems: 'center', justifyContent: 'center'}}>
      <AbsoluteFill style={{backgroundImage: `repeating-linear-gradient(-45deg, transparent 0 46px, rgba(255,255,255,0.025) 46px 48px)`}} />
      <div style={{width: 1546, height: 423, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 56}}>
        <SeloMarca simbolo={m.simbolo} tam={330} />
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
const PranchaM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  const cores = Object.entries(K).filter(([n]) => n !== 'base2' || K.base2 !== K.base);
  const t = 30; // instante bem depois da entrada das peças: elas aparecem prontas
  return (
    <AbsoluteFill style={{backgroundColor: '#ECE9E2', padding: 56, boxSizing: 'border-box', fontFamily: F.texto}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 36}}>
        <SeloMarca simbolo={m.simbolo} tam={190} />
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
          <div style={{position: 'absolute', left: 0, right: 0, bottom: 110, textAlign: 'center', fontFamily: F.texto, fontWeight: 800, fontSize: 52, color: K.branco, textShadow: '0 4px 18px rgba(0,0,0,0.55)'}}>A legenda sai assim, na fonte de texto</div>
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
      <Inscricao t={1.25} em={0} ate={99} marca={{nome: m.nome, simbolo: m.simbolo}} canto={m.cta?.canto} textos={m.cta?.textos} />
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
  return <TelaFinal t={4} em={0} ate={99} marca={{nome: m.nome, simbolo: m.simbolo}} slogan={m.slogan} textos={m.cta?.textos} />;
};

/** Demonstração animada: a etiqueta (7 s) e a tela final (canal.json › cta.telaFinal, padrão 12 s), sem som. */
export const CtaDemo: React.FC<PropsMarca> = ({marca}) => {
  if (!marca) return <Vazio />;
  return <CtaDemoM m={marca} />;
};
const CtaDemoM: React.FC<{m: MarcaCanal}> = ({m}) => {
  useMarca(m);
  const t = useCurrentFrame() / FPS;
  const marcaVideo = {nome: m.nome, simbolo: m.simbolo};
  return (
    <AbsoluteFill>
      <FundoVideo />
      <Inscricao t={t} em={0.5} ate={6.5} marca={marcaVideo} canto={m.cta?.canto} textos={m.cta?.textos} />
      <TelaFinal t={t} em={7} ate={7 + (m.cta?.telaFinal || 12)} marca={marcaVideo} slogan={m.slogan} textos={m.cta?.textos} />
    </AbsoluteFill>
  );
};

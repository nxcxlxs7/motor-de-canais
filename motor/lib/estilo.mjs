// Estilo de sobreposição de um vídeo (07/12/2026, a partir do estilo "VidRush"): resolve o "estilo" do canal.json e do
// roteiro.json com a tabela motor/remotion/kit/estilos.json, calcula as janelas do véu e da grade e confere a cobertura
// (quantas peças por minuto). A conferência é por código e sai em avisos.
import fs from 'node:fs';
import path from 'node:path';

/** Peças que só existem com estilo (motor/remotion/kit/pecas_estilo.tsx). */
export const PECAS_ESTILO = ['conceito', 'linhatempo', 'impacto', 'cifra', 'tarja'];
/** Peças que escurecem o fundo e trazem a grade quando entram (as outras ficam por cima sem véu; "veu": true/false muda). */
const COM_VEU = ['conceito', 'linhatempo', 'impacto', 'cifra', 'barras', 'numero', 'lista'];
/** Peças que tiram a legenda enquanto estão na tela (a frase já está escrita, ou a tela é uma cartela cheia). */
const SEM_LEGENDA = ['impacto', 'cifra'];
/** Quanto uma peça de estilo fica na tela (s): o normal é de 3 a 12. */
const DURACAO = {linhatempo: [4, 18], tarja: [2, 10]};
const DURACAO_PADRAO = [3, 12];
/** Peças por minuto de cada nível de cobertura. */
export const COBERTURA = {baixa: 0.5, media: 1, alta: 2};
/** Abaixo disto, o ritmo por minuto não diz nada (vídeo curto, piloto): só o resumo sai. */
const MIN_COBERTURA = 180;

const lerTabela = () => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'remotion', 'kit', 'estilos.json'), 'utf-8'));
const comoObjeto = (e) => (typeof e === 'string' ? {nome: e} : e && typeof e === 'object' ? e : {});

/**
 * O estilo do vídeo: "estilo" do canal.json, com o do roteiro por cima (o roteiro troca só o que disser; false desliga).
 * Aceita "grade" ou {"nome", "paleta", "cobertura", "grade": "sempre", "veu", "fontes": "canal"}. Com "fontes": "canal"
 * (0.2.14), as peças de estilo usam as fontes do tema do canal, para dois canais no mesmo estilo não ficarem com a mesma letra.
 * Sem estilo: null.
 */
export const estiloDoVideo = (canal, rot, avisos) => {
  if (rot.estilo === false || (!canal.estilo && !rot.estilo)) return null;
  const pedido = {...comoObjeto(canal.estilo), ...comoObjeto(rot.estilo)};
  const tabela = lerTabela();
  const nomes = Object.keys(tabela).filter((k) => !k.startsWith('_'));
  if (!pedido.nome || !nomes.includes(pedido.nome)) {
    avisos.push(`estilo: não existe o estilo "${pedido.nome ?? ''}" (os do kit: ${nomes.join(', ')})`);
    return null;
  }
  const {paletas = {}, ...base} = tabela[pedido.nome];
  const paleta = pedido.paleta ?? Object.keys(paletas)[0];
  if (paleta !== 'canal' && !paletas[paleta]) avisos.push(`estilo: não existe a paleta "${paleta}" no estilo ${pedido.nome} (${[...Object.keys(paletas), 'canal'].join(', ')})`);
  const p = paleta === 'canal' ? {cores: {destaque: null}} : (paletas[paleta] ?? {});
  const def = {...base, ...p, cores: {...base.cores, ...(p.cores ?? {})}};
  if (pedido.fontes !== undefined && pedido.fontes !== false && pedido.fontes !== 'canal') avisos.push(`estilo.fontes: "${pedido.fontes}" não vale ("canal", as fontes do tema do canal, ou false, as do estilo)`);
  if (pedido.fontes === 'canal') {
    const f = {...(canal.tema?.fontes ?? {}), ...(rot.tema?.fontes ?? {})};
    def.fontes = {titulo: f.titulo ?? def.fontes.titulo, texto: f.texto ?? def.fontes.texto};
    def.peso = {...def.peso, ...(f.titulo ? {titulo: 700} : {}), ...(f.texto ? {texto: 700} : {})};
  }
  if (typeof pedido.veu === 'number') def.veu = Math.max(0, Math.min(0.85, pedido.veu));
  if (pedido.cobertura !== undefined && !COBERTURA[pedido.cobertura]) avisos.push(`estilo: não existe a cobertura "${pedido.cobertura}" (baixa, media ou alta)`);
  if (pedido.grade !== undefined && !['sempre', 'peca'].includes(pedido.grade)) avisos.push(`estilo.grade: "${pedido.grade}" não vale (use "sempre" ou "peca")`);
  return {nome: pedido.nome, paleta, ...(pedido.cobertura ? {cobertura: pedido.cobertura} : {}), grade: pedido.grade === 'sempre' ? 'sempre' : 'peca', def, janelas: []};
};

const inicioDe = (f) => f.em ?? f.de;
const num = (x) => x.toFixed(1).replace('.', ',');
const seg = (x) => `${num(x)} s`;

/**
 * Confere as peças do roteiro com o estilo e devolve as janelas do véu, os trechos sem legenda e o resumo da cobertura.
 * `fx` são as peças do roteiro já com os tempos em segundos (sem as do CTA); `fimConteudo`, o começo da tela final (ou o fim).
 */
export const conferirEstilo = ({estilo, fx, fimConteudo, avisos, pedido = false}) => {
  const oculta = [];
  fx.forEach((f, i) => {
    if (SEM_LEGENDA.includes(f.tipo) && Number.isFinite(inicioDe(f)) && Number.isFinite(f.ate)) oculta.push([inicioDe(f), f.ate]);
    // estilo pedido com nome errado já deu aviso: não repete em cada peça
    if (!estilo && !pedido && PECAS_ESTILO.includes(f.tipo)) avisos.push(`fx[${i}] ${f.tipo}: o vídeo não está com estilo (ponha "estilo": {"nome": "grade"} no roteiro ou no canal.json)`);
  });
  if (!estilo) return {janelas: [], oculta, resumo: null};

  // durações e peças de véu ao mesmo tempo
  const comVeu = [];
  fx.forEach((f, i) => {
    const de = inicioDe(f);
    if (!Number.isFinite(de) || !Number.isFinite(f.ate)) return;
    if (PECAS_ESTILO.includes(f.tipo)) {
      const [min, max] = DURACAO[f.tipo] ?? DURACAO_PADRAO;
      const d = f.ate - de;
      if (d < min) avisos.push(`fx[${i}] ${f.tipo}: fica só ${seg(d)} na tela (o mínimo é ${min} s: não dá tempo de ler)`);
      if (d > max) avisos.push(`fx[${i}] ${f.tipo}: fica ${seg(d)} na tela (até ${max} s; depois disso a imagem parece parada)`);
    }
    if (f.veu === true || (f.veu !== false && COM_VEU.includes(f.tipo))) comVeu.push({i, tipo: f.tipo, de, ate: f.ate});
  });
  comVeu.sort((a, b) => a.de - b.de);
  for (let k = 1; k < comVeu.length; k++) {
    const a = comVeu[k - 1];
    const b = comVeu[k];
    if (b.de < a.ate - 0.2) avisos.push(`fx[${a.i}] ${a.tipo} e fx[${b.i}] ${b.tipo} ficam na tela ao mesmo tempo (${seg(a.ate - b.de)}); uma peça de estilo de cada vez`);
  }
  // janelas do véu: as das peças, juntando as que se encostam (menos de 0,3 s entre elas), para o véu não piscar
  const janelas = [];
  for (const w of comVeu) {
    const u = janelas[janelas.length - 1];
    if (u && w.de - u[1] < 0.3) u[1] = Math.max(u[1], w.ate);
    else janelas.push([w.de, w.ate]);
  }

  // cobertura: peças do roteiro (as do CTA não contam), quantas por minuto, quanto do tempo e o maior buraco
  const pecas = fx
    .map((f) => [inicioDe(f), f.ate])
    .filter(([de, ate]) => Number.isFinite(de) && Number.isFinite(ate) && de < fimConteudo)
    .map(([de, ate]) => [Math.max(0, de), Math.min(ate, fimConteudo)])
    .sort((a, b) => a[0] - b[0]);
  const uniao = [];
  for (const [de, ate] of pecas) {
    const u = uniao[uniao.length - 1];
    if (u && de <= u[1]) u[1] = Math.max(u[1], ate);
    else uniao.push([de, ate]);
  }
  const coberto = uniao.reduce((s, [de, ate]) => s + (ate - de), 0);
  let buraco = {d: 0, de: 0, ate: 0};
  let cursor = 0;
  for (const [de, ate] of [...uniao, [fimConteudo, fimConteudo]]) {
    if (de - cursor > buraco.d) buraco = {d: de - cursor, de: cursor, ate: de};
    cursor = Math.max(cursor, ate);
  }
  const min = fimConteudo / 60;
  const ritmo = pecas.length / Math.max(min, 1e-9);
  const nivel = COBERTURA[estilo.cobertura] ? estilo.cobertura : null;
  const resumo = `${estilo.nome} (${estilo.paleta}): ${pecas.length} peça(s), ${ritmo.toFixed(1).replace('.', ',')} por minuto, ${Math.round((100 * coberto) / Math.max(fimConteudo, 1e-9))}% do tempo; maior buraco ${seg(buraco.d)}${nivel ? `; cobertura ${nivel} (~${String(COBERTURA[nivel]).replace('.', ',')}/min)` : ''}`;
  if (nivel && fimConteudo >= MIN_COBERTURA) {
    const alvo = COBERTURA[nivel];
    const intervalo = 60 / alvo;
    if (ritmo < alvo * 0.6) avisos.push(`cobertura ${nivel}: ${num(ritmo)} peça(s) por minuto, abaixo do alvo (~${String(alvo).replace('.', ',')}/min); ponha peças onde a fala explica algo (o objeto, o número, a data)`);
    if (ritmo > alvo * 1.6) avisos.push(`cobertura ${nivel}: ${num(ritmo)} peça(s) por minuto, acima do alvo (~${String(alvo).replace('.', ',')}/min); tire as que só repetem a fala`);
    if (buraco.d > 2 * intervalo) avisos.push(`cobertura ${nivel}: ${seg(buraco.d)} sem peça (de ${seg(buraco.de)} a ${seg(buraco.ate)}); o alvo é uma a cada ~${Math.round(intervalo)} s`);
  }
  return {janelas, oculta, resumo};
};

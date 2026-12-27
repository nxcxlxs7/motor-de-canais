// A cara de um canal (0.2.14, 14/12/2026; pedido do dono: "para que os canais do motor não fiquem todos com a mesma cara,
// estilo de edição super igual, branding tudo no mesmo padrão"): música, edição e marca. Aqui moram a conferência dos
// nomes (o compilar e a marca usam) e a comparação com os canais ao lado do motor (bin/cara.mjs, bin/marca.mjs e
// bin/novo-canal.mjs). Sem as chaves novas no canal.json, o vídeo e a marca saem como sempre. Formato em docs/CARA.md.
import fs from 'node:fs';
import path from 'node:path';
import {MOTOR} from './caminhos.mjs';

const ler = (...p) => JSON.parse(fs.readFileSync(path.join(MOTOR, ...p), 'utf-8'));
const semLeia = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));
/** parte → {versão: descrição}; a 1ª de cada parte é a de sempre. */
export const EDICOES = semLeia(ler('motor', 'remotion', 'kit', 'edicoes.json'));
export const MOLDES = semLeia(ler('motor', 'remotion', 'kit', 'marcas.json'));
export const MUSICAS = semLeia(ler('motor', 'assets', 'musicas.json'));
export const CARAS = semLeia(ler('motor', 'lib', 'caras.json'));
const primeira = (tabela) => Object.fromEntries(Object.entries(tabela).map(([k, v]) => [k, Object.keys(v)[0]]));
export const EDICAO_PADRAO = primeira(EDICOES);
export const MOLDE_PADRAO = primeira(MOLDES);
export const MUSICA_PADRAO = Object.keys(MUSICAS).find((m) => MUSICAS[m].antiga);

/* ------------------------------------------------------------------ nomes */

/** Só o que existe na tabela; o resto vira aviso e fica na versão de sempre. */
const limpar = (tabela, pedido, onde, avisos) => {
  if (!pedido || typeof pedido !== 'object' || Array.isArray(pedido)) {
    avisos.push(`${onde}: tem de ser um objeto, como {"${Object.keys(tabela)[0]}": "${Object.keys(Object.values(tabela)[0])[1]}"}; ficou a versão de sempre`);
    return null;
  }
  const bom = {};
  for (const [k, v] of Object.entries(pedido)) {
    if (k.startsWith('_')) continue;
    if (!tabela[k]) avisos.push(`${onde}: "${k}" é desconhecida (as partes: ${Object.keys(tabela).join(', ')})`);
    else if (!tabela[k][v]) avisos.push(`${onde}.${k}: a versão "${v}" é desconhecida (as de ${k}: ${Object.keys(tabela[k]).join(', ')})`);
    else bom[k] = v;
  }
  return bom;
};

/** A edição do vídeo: a do canal, com o que o roteiro trocar. null: nenhum dos dois pede (o vídeo sai como sempre). */
export const edicaoDoVideo = (canal, rot, avisos = []) => {
  if (rot.edicao === false || (!canal.edicao && !rot.edicao)) return null;
  const do_canal = canal.edicao ? limpar(EDICOES, canal.edicao, 'canal.json › edicao', avisos) : {};
  const do_roteiro = rot.edicao ? limpar(EDICOES, rot.edicao, 'roteiro.json › edicao', avisos) : {};
  return {...EDICAO_PADRAO, ...do_canal, ...do_roteiro};
};

/** O molde da marca (marca.molde), ou null se o canal não escolheu. */
export const moldeDaMarca = (marca, avisos = []) => (marca?.molde ? limpar(MOLDES, marca.molde, 'marca.molde', avisos) : null);

/** Os arquivos da música pronta do canal ({"arquivo": "x.mp3"} ou uma lista), ou []. */
export const arquivosDaMusica = (pedido) => [pedido?.arquivo ?? []].flat();

/** O nome da música: um nome, {nome, tom, andamento} ou {arquivo} (motor/py/musica.py confere o resto). */
export const nomeDaMusica = (pedido) => {
  if (typeof pedido === 'string') return pedido;
  const [arq] = arquivosDaMusica(pedido);
  return pedido?.nome ?? (arq ? path.parse(arq).name : MUSICA_PADRAO);
};

/**
 * Marca com "troca" os planos que começam junto com um bloco: é onde entra a transição do canal. `fundo` já em segundos.
 * No máximo um plano por bloco, o mais perto; até `folga` s de distância.
 */
export const marcarTrocas = (fundo, beats, folga = 0.6) => {
  for (const b of beats) {
    if (b.inicio < 0.5) continue;
    let melhor = null;
    for (const p of fundo) if (p.de > 0.1 && Math.abs(p.de - b.inicio) <= folga && (!melhor || Math.abs(p.de - b.inicio) < Math.abs(melhor.de - b.inicio))) melhor = p;
    if (melhor) melhor.troca = true;
  }
  return fundo.filter((p) => p.troca).length;
};

/* ------------------------------------------------------------------ a cara e a comparação */

/** As cores do kit quando o canal não diz (motor/remotion/kit/pecas.tsx, K). */
const CORES = {base: '#0F1B2D', destaque: '#F2B233', creme: '#F4EBDD'};
const FONTES = {titulo: 'Oswald', texto: 'Montserrat'};

/** A cara de um canal.json ou de um marca.json (que tem marca e tema no topo). */
export const caraDe = (j) => {
  const marca = j.marca ?? j;
  const cores = {...CORES, ...(j.tema?.cores ?? {})};
  const molde = {...MOLDE_PADRAO, ...(moldeDaMarca(marca) ?? {})};
  return {
    nome: marca.nome ?? j.nome ?? '?',
    fundo: molde.fundo === 'claro' ? cores.creme : molde.fundo === 'destaque' ? cores.destaque : cores.base,
    destaque: cores.destaque,
    letra: j.tema?.fontes?.titulo ?? FONTES.titulo,
    selo: molde.selo,
    banner: molde.banner,
    musica: nomeDaMusica(j.musica),
    estilo: j.estilo ? (typeof j.estilo === 'string' ? j.estilo : j.estilo.nome) ?? null : null,
    ...(edicaoDoVideo(j, {}) ?? EDICAO_PADRAO),
  };
};

const oklab = (hex) => {
  const h = hex.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.4072426305 * m - 0.8086757660 * s];
};
/** Quanto duas cores se parecem: 1 = a mesma; 0 = de 0,15 (OKLab) para cima, que se vê de longe. */
export const corParecida = (a, b) => {
  const [x, y] = [oklab(a), oklab(b)];
  return Math.max(0, 1 - Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / 0.15);
};

/** O peso de cada parte: quanto ela aparece na página do canal (marca) e dentro do vídeo (edição). */
export const PESOS = {
  marca: {fundo: 30, destaque: 30, letra: 12, selo: 14, banner: 14},
  edicao: {caixa: 22, legenda: 20, musica: 18, cor: 11, transicao: 9, estilo: 6, etiqueta: 5, telafinal: 5, camera: 4},
};
/** Daqui para cima (em %), a marca ou a edição conta como parecida com a de outro canal. */
export const LIMITE = 60;

/** Compara duas caras: % igual na marca e na edição, e o que é igual em cada uma. */
export const comparar = (a, b) => {
  const r = {};
  for (const [grupo, pesos] of Object.entries(PESOS)) {
    let soma = 0;
    const iguais = [];
    for (const [k, peso] of Object.entries(pesos)) {
      const s = k === 'fundo' || k === 'destaque' ? corParecida(a[k], b[k]) : a[k] === b[k] ? 1 : 0;
      soma += peso * s;
      if (s >= 0.5) iguais.push(k);
    }
    r[grupo] = {pct: Math.round((100 * soma) / Object.values(pesos).reduce((x, y) => x + y, 0)), iguais};
  }
  r.parecida = r.marca.pct >= LIMITE || r.edicao.pct >= LIMITE;
  return r;
};

/** A pasta onde ficam os canais: a que guarda o motor (MOTOR_CANAIS aponta outra). Numa worktree do git, a que guarda o repositório principal. */
export const pastaDosCanais = () => {
  if (process.env.MOTOR_CANAIS) return path.resolve(process.env.MOTOR_CANAIS);
  const git = path.join(MOTOR, '.git');
  if (fs.existsSync(git) && fs.statSync(git).isFile()) {
    const m = /^gitdir:\s*(.+?)[\\/]\.git[\\/]worktrees[\\/]/m.exec(fs.readFileSync(git, 'utf-8'));
    if (m) return path.dirname(path.resolve(MOTOR, m[1]));
  }
  return path.dirname(MOTOR);
};

/** Os canais ao lado do motor que já têm marca ou cores: [{pasta, json, cara}]. `menos`: a pasta do próprio canal. */
export const vizinhos = ({raiz = pastaDosCanais(), menos = null} = {}) => {
  const achados = [];
  for (const p of fs.readdirSync(raiz, {withFileTypes: true})) {
    const pasta = path.join(raiz, p.name);
    const arq = path.join(pasta, 'canal.json');
    if (!p.isDirectory() || (menos && path.resolve(menos) === pasta) || !fs.existsSync(arq)) continue;
    try {
      const json = JSON.parse(fs.readFileSync(arq, 'utf-8'));
      if (json.marca?.simbolo || json.marca?.molde || json.tema?.cores) achados.push({pasta, json, cara: {...caraDe(json), nome: json.nome ?? p.name}});
    } catch {} // canal.json quebrado: não é assunto desta conferência
  }
  return achados;
};

const ROTULO = {fundo: 'cor de fundo', destaque: 'cor de destaque', letra: 'fonte de título', selo: 'selo', banner: 'banner', musica: 'música', cor: 'cor dos clipes', transicao: 'transição', camera: 'câmera', telafinal: 'tela final'};
const nomes = (l) => l.map((k) => ROTULO[k] ?? k).join(', ');

/** A conferência de uma cara contra os canais vizinhos: as linhas do relatório e se alguma ficou parecida. */
export const conferirCara = (json, canais) => {
  const cara = caraDe(json);
  const linhas = [];
  let parecida = false;
  for (const v of canais) {
    const c = comparar(cara, v.cara);
    parecida ||= c.parecida;
    linhas.push(`  ${c.parecida ? 'PARECIDA ' : 'diferente'} de ${v.cara.nome}: marca ${c.marca.pct}% igual${c.marca.iguais.length ? ` (${nomes(c.marca.iguais)})` : ''}; edição ${c.edicao.pct}% igual${c.edicao.iguais.length ? ` (${nomes(c.edicao.iguais)})` : ''}`);
  }
  return {cara, linhas, parecida};
};

/** As combinações prontas (caras.json), da mais distante dos canais vizinhos para a mais próxima. */
export const sugerir = (canais) =>
  Object.entries(CARAS)
    .map(([nome, c]) => {
      const cara = caraDe({marca: {nome, molde: c.molde}, musica: c.musica, edicao: c.edicao});
      const pior = Math.max(0, ...canais.map((v) => comparar(cara, v.cara).edicao.pct));
      return {nome, ...c, igual: pior};
    })
    .sort((a, b) => a.igual - b.igual);

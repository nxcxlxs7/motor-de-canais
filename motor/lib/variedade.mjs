// Variedade (10/12/2026). O YouTube tira a monetização do canal inteiro por "conteúdo genérico ou repetitivo" (a
// política de conteúdo inautêntico, docs/DIRETRIZES.md §1). Em 12/2026 um canal dark caiu por isso com 13 de 30
// vídeos fechando com a mesma frase. Medindo as legendas dos canais do motor no mesmo dia, o corpo e as aberturas
// variavam, mas as frases fixas do narrador não (num canal, o slogan do pedido de inscrição em 11 de 15 vídeos e o
// aviso "não é conselho" em 8), e a mesma foto voltava 2 ou 3 vezes no mesmo vídeo.
//
// A memória do canal (<canal>/variedade.json) guarda, de cada vídeo, o texto narrado, as peças e a mídia (fonte e
// página). Ela é do canal, não do vídeo: o apagar-sobras não mexe nela. Entra no render (e no apagar-sobras, se faltar)
// e, para o que já está no ar, pelas legendas do YouTube (bin/variedade.mjs semear). Aqui fica a regra (sem disco nem
// rede, para os testes chamarem direto) e, no fim, a leitura e a gravação da memória.
import fs from 'node:fs';
import path from 'node:path';
import {semMarcadores} from './fatos.mjs';

export const ARQUIVO = 'variedade.json';

// Os limites, num lugar só (mudar aqui muda a conferência de todos os canais).
export const LIMITES = {
  frase: 6, // palavras de uma "frase repetida"
  frasePendencia: 3, // vídeos anteriores com a mesma frase para virar pendência (em 2, aviso)
  vicio: 5, // palavras de um "vício" (expressão que aparece em boa parte dos vídeos)
  vicioFracao: 0.5, // fração dos vídeos anteriores com o vício (com pelo menos 4 vídeos na memória e 3 com ele)
  recentes: 10, // vídeos anteriores que contam para a abertura, o fecho e o CTA
  abertura: 60, // primeiras palavras
  fecho: 80, // últimas palavras
  parecenca: 0.2, // parecença (trigramas em comum) acima da qual a abertura ou o fecho repete um vídeo recente
  colado: 12, // palavras seguidas iguais a um vídeo anterior: trecho colado (aviso)
  dentro: 3, // vezes que um trecho de 5 palavras volta no mesmo roteiro (aviso)
  estrutura: 0.8, // parecença da sequência de peças com um dos 5 últimos (aviso)
  assunto: 2, // vídeos recentes do mesmo assunto que o título já tem (com este, o 3º: aviso)
};

/** Palavras que não dizem nada sozinhas (as línguas dos canais do motor). Um trecho só conta com 2 palavras fora daqui. */
const VAZIAS = new Set(`
a an the of to in on at for from by with and or but is are was were be been it its this that these those as into than then so if not no
you your we our they their he his she her i my me them what why how who when where which will would can could do does did has have had
just only even still ever never more most very about after before over under up down out all any every each one two three
o os as um uma uns umas de do da dos das no na nos nas em por para pelo pela com sem e ou mas que se é foi são ser à às ao aos seu sua
seus suas ele ela eles elas isso esse essa este esta isto como quando onde quem porque mais menos muito muita já ainda nunca sempre
el la los las un una unos unas del al y en con sin por para es fue son su sus lo le se como cuando donde quien más menos muy ya
le les une des du au aux et ou en dans sur pour par avec sans est sont été ce cette ces qui quoi comment quand où plus moins très son
sa ses leur leurs il elle ils elles on ne pas c'est n'est qu'il d'un d'une l'on j'ai vous nous je tu y
der die das ein eine einer eines einem einen und oder in im am an auf für mit ohne von vom zu zum zur ist sind war wurde den dem des
wie was wer wann wo warum nicht kein keine mehr sehr noch nur auch sich es er sie wir ihr ich du
il lo la gli le uno una dei degli delle di da del della e o in con senza per su è sono era che come quando dove chi perché più meno
molto ci si non ma anche è
`.split(/\s+/).filter(Boolean));

/** Minúsculas, aspas simples, só letras, números e apóstrofo ("Qu’il" -> "qu'il"). */
export const palavras = (t) =>
  String(t ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? [];

export const ngramas = (ws, n) => {
  const r = [];
  for (let i = 0; i + n <= ws.length; i++) if (!ws.slice(i, i + n).includes(CORTE)) r.push(ws.slice(i, i + n).join(' '));
  return r;
};
/** As frases liberadas (canal.json › variedade.permitidas: nome de órgão, de lei) saem do texto antes da conta; o que
 *  está em volta delas continua medido. */
const CORTE = '¦';
const mascara = (permitidas = []) => {
  const ps = (permitidas ?? []).map(palavras).filter((x) => x.length);
  if (!ps.length) return palavras;
  return (t) => {
    const ws = palavras(t);
    const achados = []; // procura todas no texto original e só depois apaga (uma frase dentro da outra não quebra a maior)
    for (const p of ps) for (let i = 0; i + p.length <= ws.length; i++) if (p.every((w, k) => ws[i + k] === w)) achados.push([i, i + p.length]);
    for (const [i, f] of achados) ws.fill(CORTE, i, f);
    return ws;
  };
};
const fortes = (g) => g.split(' ').filter((w) => !VAZIAS.has(w) && !/^\d+$/.test(w)).length;
const conjunto = (ws, n) => new Set(ngramas(ws, n));
const jaccard = (a, b) => {
  let comum = 0;
  for (const x of a) if (b.has(x)) comum++;
  const uniao = a.size + b.size - comum;
  return uniao ? comum / uniao : 0;
};

/** O título reduzido às palavras que dizem o assunto (cortadas em 5 letras: "retraités" e "retraite" juntam). */
const assunto = (titulo) => new Set(palavras(titulo).filter((w) => w.length >= 3 && !VAZIAS.has(w) && !/^\d+$/.test(w)).map((w) => w.slice(0, 5)));
/** As palavras do nicho: as que estão em 40% ou mais dos títulos do canal ("retraités", "français" num canal de
 *  aposentados franceses). Elas não dizem o assunto de um vídeo e ficam fora da conta do "mesmo assunto". */
const doNicho = (videos) => {
  const conta = new Map();
  for (const v of videos) for (const w of assunto(v.titulo)) conta.set(w, (conta.get(w) ?? 0) + 1);
  return new Set(videos.length >= 5 ? [...conta].filter(([, c]) => c / videos.length >= 0.4).map(([w]) => w) : []);
};

/** Dois registros do mesmo vídeo (o do render e o das legendas do YouTube)? Pelo id do YouTube ou pelo título. */
export const mesmoVideo = (a, b) =>
  (a.youtube && b.youtube && a.youtube === b.youtube) || (a.id === b.id) || jaccard(new Set(palavras(a.titulo)), new Set(palavras(b.titulo))) >= 0.7;

/** O que um vídeo deixa na memória, a partir do roteiro (e do pauta.json e do midia/creditos.json, se houver). */
export const entradaDoRoteiro = ({id, roteiro, pauta = null, creditos = {}, data, youtube = null, inicios = {}}) => {
  const beats = roteiro.beats ?? [];
  const texto = (b) => semMarcadores(b.texto).replace(/\s+/g, ' ').trim();
  const usados = new Set((roteiro.fundo ?? []).map((f) => f.midia).filter(Boolean));
  return {
    id,
    titulo: pauta?.titulo ?? roteiro.titulo ?? id,
    data,
    fonte: 'roteiro',
    ...(youtube ? {youtube} : {}),
    texto: beats.map(texto).join(' '),
    cta: beats.filter((b) => b.cta || b.telaFinal).map(texto),
    // a estrutura (docs/ESTRUTURA.md): o ponto do modelo em cada bloco e o segundo em que começa. Fica aqui porque o
    // apagar-sobras tira o roteiro, e é com isto que a curva de retenção do YouTube se lê depois
    ...(beats.some((b) => b.ponto) ? {blocos: beats.map((b) => ({id: b.id, ponto: b.ponto ?? null, ...(inicios[b.id] !== undefined ? {em: Math.round(inicios[b.id])} : {})}))} : {}),
    pecas: (roteiro.fx ?? []).map((f) => f.tipo).filter((t) => t && t !== 'inscricao' && t !== 'telafinal'),
    midia: Object.entries(creditos)
      .filter(([arq, c]) => usados.has(arq) && c && c.fonte !== 'própria' && c.pagina)
      .map(([arquivo, c]) => ({arquivo, fonte: c.fonte, pagina: c.pagina})),
  };
};

/** Texto da legenda do garimpo (cabeçalho de 3 linhas e o [m:ss] a cada ~30 s) como registro da memória. */
export const entradaDaLegenda = (txt, youtube) => {
  const linhas = String(txt).replace(/\r/g, '').split('\n');
  const data = /publicado em (\d{4})(\d\d)(\d\d)/.exec(linhas[1] ?? '');
  return {
    id: youtube,
    titulo: (linhas[0] ?? '').replace(/^#\s*/, '').trim(),
    data: data ? `${data[1]}-${data[2]}-${data[3]}` : null,
    fonte: 'legenda',
    youtube,
    texto: linhas.slice(3).join(' ').replace(/\[\d+:\d\d\]/g, ' ').replace(/\[(música|musique|musica|Musik|music)\]/gi, ' ').replace(/\s+/g, ' ').trim(),
    cta: [],
    pecas: [],
    midia: [],
  };
};

/** Junta trechos de n palavras que se encaixam ("a b c d e f" + "b c d e f g") em frases maiores. */
const juntar = (trechos, n) => {
  const porIni = new Map();
  for (const t of trechos) {
    const ini = t.split(' ').slice(0, n - 1).join(' ');
    porIni.set(ini, [...(porIni.get(ini) ?? []), t]);
  }
  const usados = new Set();
  const saida = [];
  for (const t of trechos) {
    if (usados.has(t)) continue;
    usados.add(t);
    const cadeia = t.split(' ');
    for (;;) {
      const prox = (porIni.get(cadeia.slice(-(n - 1)).join(' ')) ?? []).find((x) => !usados.has(x));
      if (!prox) break;
      usados.add(prox);
      cadeia.push(prox.split(' ').at(-1));
    }
    saida.push(cadeia.join(' '));
  }
  return saida;
};

/** A sequência de peças parecida (1 − distância de edição ÷ tamanho maior). */
const parecencaSeq = (a, b) => {
  if (!a.length || !b.length) return 0;
  const d = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[a.length][b.length] / Math.max(a.length, b.length);
};

/** Os vídeos da memória que vêm antes deste (sem ele mesmo e sem registro duplicado), do mais antigo ao mais novo. */
export const anteriores = (memoria, entrada) => {
  const lista = [];
  for (const v of [...(memoria?.videos ?? [])].sort((a, b) => String(a.data ?? '').localeCompare(String(b.data ?? '')))) {
    if (entrada && mesmoVideo(v, entrada)) continue;
    const i = lista.findIndex((x) => mesmoVideo(x, v));
    if (i < 0) lista.push(v);
    else if (v.fonte === 'roteiro') lista[i] = v; // o roteiro tem o texto certo; a legenda é a transcrição automática
  }
  return lista;
};

/**
 * Confere um vídeo contra a memória do canal. Devolve {pendencias, avisos, naoMedido}: cada item {tipo, msg}.
 * `permitidas`: frases do nicho que podem repetir (nome de órgão, de lei), em canal.json › variedade.permitidas.
 */
export const conferirVariedade = ({entrada, memoria, permitidas = []}) => {
  const L = LIMITES;
  const ant = anteriores(memoria, entrada);
  const recentes = ant.slice(-L.recentes);
  const pend = [];
  const avisos = [];
  const pw = mascara(permitidas);
  const ws = pw(entrada.texto);
  const nomes = (v) => v.map((x) => x.id).join(', ');

  // 1. frases do canal: o mesmo trecho de 6 palavras em vários vídeos anteriores
  const onde = new Map();
  for (const v of ant) for (const g of conjunto(pw(v.texto), L.frase)) onde.set(g, [...(onde.get(g) ?? []), v]);
  const repetidas = [...new Set(ngramas(ws, L.frase))].filter((g) => (onde.get(g)?.length ?? 0) >= 2 && fortes(g) >= 2);
  const ditas = [];
  for (const f of juntar(repetidas, L.frase)) {
    const trechos = ngramas(f.split(' '), L.frase);
    const maior = trechos.reduce((a, t) => (onde.get(t).length > onde.get(a).length ? t : a));
    const n = onde.get(maior).length;
    ditas.push(f);
    (n >= L.frasePendencia ? pend : avisos).push({tipo: 'frase do canal', msg: `"${f}": já saiu em ${n} vídeos (${nomes(onde.get(maior).slice(-4))}); escreva de outro jeito`});
  }

  // 2. vícios: expressões de 5 palavras em boa parte dos vídeos anteriores
  if (ant.length >= 4) {
    const conta = new Map();
    for (const v of ant) for (const g of conjunto(pw(v.texto), L.vicio)) conta.set(g, (conta.get(g) ?? 0) + 1);
    const minimo = Math.max(3, Math.ceil(ant.length * L.vicioFracao));
    const vicios = [...new Set(ngramas(ws, L.vicio))].filter((g) => (conta.get(g) ?? 0) >= minimo && fortes(g) >= 2 && !ditas.some((f) => f.includes(g)));
    for (const f of juntar(vicios, L.vicio)) pend.push({tipo: 'vício', msg: `"${f}" está em ${conta.get(ngramas(f.split(' '), L.vicio)[0])} dos ${ant.length} vídeos do canal: troque a expressão`});
  }

  // 3. o CTA (pedido de inscrição e fechamento) não repete nenhum vídeo recente
  for (const c of entrada.cta ?? []) {
    const gs = conjunto(pw(c), L.frase);
    const iguais = recentes.filter((v) => ngramas(pw(v.texto), L.frase).some((g) => gs.has(g) && fortes(g) >= 2));
    if (iguais.length) pend.push({tipo: 'CTA', msg: `o pedido ou o fechamento "${c.slice(0, 70)}${c.length > 70 ? '…' : ''}" repete trecho de ${nomes(iguais)}: escreva de novo a cada vídeo`});
  }

  // daqui em diante, sem as frases já apontadas (o mesmo slogan não vira também "fecho" e "colado")
  const sem = mascara([...(permitidas ?? []), ...ditas]);
  const ws2 = sem(entrada.texto);

  // 4. abertura e fecho parecidos com um vídeo recente
  for (const [nome, corte, art, faca] of [['abertura', (x) => x.slice(0, L.abertura), 'a', 'comece'], ['fecho', (x) => x.slice(-L.fecho), 'o', 'termine']]) {
    const meu = conjunto(corte(ws2), 3);
    const pior = recentes.map((v) => [jaccard(meu, conjunto(corte(sem(v.texto)), 3)), v]).sort((a, b) => b[0] - a[0])[0];
    if (pior && pior[0] > L.parecenca) pend.push({tipo: nome, msg: `${art} ${nome} se parece ${Math.round(pior[0] * 100)}% com ${art} de ${pior[1].id} ("${pior[1].titulo}"): ${faca} de outro jeito`});
  }

  // 5. trecho colado de um vídeo anterior (12 palavras seguidas)
  const meus12 = conjunto(ws2, L.colado);
  for (const v of ant) {
    const colados = ngramas(sem(v.texto), L.colado).filter((g) => meus12.has(g));
    if (colados.length) avisos.push({tipo: 'colado', msg: `${colados.length} trecho(s) de ${L.colado} palavras iguais a ${v.id} ("${juntar(colados, L.colado)[0]}")`});
  }

  // 6. o mesmo trecho voltando dentro do próprio roteiro
  const dentro = new Map();
  for (const g of ngramas(ws, 5)) if (fortes(g) >= 2) dentro.set(g, (dentro.get(g) ?? 0) + 1);
  const voltas = [...dentro].filter(([g, n]) => n >= L.dentro);
  if (voltas.length) avisos.push({tipo: 'dentro do vídeo', msg: `trechos que voltam ${L.dentro}+ vezes no roteiro: ${voltas.slice(0, 4).map(([g, n]) => `"${g}" (${n}×)`).join(', ')}`});

  // 7. a mesma sequência de peças de um dos 5 últimos
  if ((entrada.pecas ?? []).length >= 5) {
    const igual = ant.slice(-5).map((v) => [parecencaSeq(entrada.pecas, v.pecas ?? []), v]).filter(([p]) => p >= L.estrutura);
    if (igual.length) avisos.push({tipo: 'estrutura', msg: `a sequência de peças é ${Math.round(igual[0][0] * 100)}% a de ${igual[0][1].id}: mude a ordem das partes ou as peças`});
  }

  // 8. o mesmo assunto seguido
  const nicho = doNicho(ant);
  const meu = new Set([...assunto(entrada.titulo)].filter((w) => !nicho.has(w)));
  const mesmo = recentes.filter((v) => [...assunto(v.titulo)].filter((w) => meu.has(w)).length >= 2);
  if (mesmo.length >= L.assunto) avisos.push({tipo: 'assunto', msg: `${mesmo.length} dos ${recentes.length} vídeos recentes têm o mesmo assunto no título (${mesmo.slice(-3).map((v) => `"${v.titulo}"`).join('; ')})`});

  // 9. mídia que já saiu em vídeo anterior do canal (pela página de origem)
  for (const m of entrada.midia ?? []) {
    const vs = ant.filter((v) => (v.midia ?? []).some((x) => x.pagina === m.pagina));
    if (vs.length) (vs.length >= 2 ? pend : avisos).push({tipo: 'mídia repetida', msg: `${m.arquivo} (${m.pagina}) já foi usado em ${nomes(vs)}: troque por outro`});
  }

  return {
    anteriores: ant.length,
    pendencias: pend,
    avisos,
    naoMedido: ['imagem parecida de outra fonte (só a mesma página de origem é medida)', 'sinônimo e paráfrase (só palavras iguais)'],
  };
};

/** A mesma mídia em duas cenas do fundo (sem "repetir": true na que volta). */
export const midiaRepetidaNoVideo = (fundo = []) => {
  const vistos = new Map();
  const rep = [];
  fundo.forEach((f, i) => {
    if (!f?.midia) return;
    if (vistos.has(f.midia) && !f.repetir) rep.push({midia: f.midia, primeira: vistos.get(f.midia), de_novo: i});
    if (!vistos.has(f.midia)) vistos.set(f.midia, i);
  });
  return rep;
};

/** O placar de um canal inteiro (a auditoria): o que se repete entre os vídeos da memória. */
export const placar = (memoria, permitidas = []) => {
  const pw = mascara(permitidas);
  const vs = anteriores(memoria, null);
  const n = vs.length;
  const saida = {videos: n, frases: [], vicios: [], abertura: 0, fecho: 0, midia: [], assuntos: []};
  if (n < 2) return saida;
  const onde = new Map();
  for (const v of vs) for (const g of conjunto(pw(v.texto), LIMITES.frase)) if (fortes(g) >= 2) onde.set(g, [...(onde.get(g) ?? []), v.id]);
  const minimo = Math.max(2, Math.round(n * 0.2));
  const rep = [...onde].filter(([, ids]) => ids.length >= minimo).sort((a, b) => b[1].length - a[1].length).map(([g]) => g);
  saida.frases = juntar(rep, LIMITES.frase)
    .map((f) => ({frase: f, videos: Math.min(...ngramas(f.split(' '), LIMITES.frase).map((t) => onde.get(t).length))}))
    .sort((a, b) => b.videos - a.videos || b.frase.length - a.frase.length);
  const pares = (corte) => {
    const s = vs.map((v) => conjunto(corte(pw(v.texto)), 3));
    let soma = 0;
    let k = 0;
    let maior = 0;
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
      const p = jaccard(s[i], s[j]);
      soma += p;
      k++;
      maior = Math.max(maior, p);
    }
    return {media: k ? soma / k : 0, maior};
  };
  saida.abertura = pares((x) => x.slice(0, LIMITES.abertura));
  saida.fecho = pares((x) => x.slice(-LIMITES.fecho));
  const porPagina = new Map();
  for (const v of vs) for (const m of v.midia ?? []) porPagina.set(m.pagina, [...new Set([...(porPagina.get(m.pagina) ?? []), v.id])]);
  saida.midia = [...porPagina].filter(([, ids]) => ids.length >= 2).map(([pagina, ids]) => ({pagina, videos: ids}));
  // assuntos: palavras do título que se repetem nos títulos dos 10 últimos
  const conta = new Map();
  const nicho = doNicho(vs);
  for (const v of vs.slice(-LIMITES.recentes)) for (const w of assunto(v.titulo)) if (!nicho.has(w)) conta.set(w, (conta.get(w) ?? 0) + 1);
  saida.assuntos = [...conta].filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1]).map(([w, c]) => ({palavra: w, videos: c}));
  return saida;
};

// --- A memória no disco ----------------------------------------------------------------------------------------------

const LEIA = 'Memória do canal para a conferência de variedade (motor: motor/lib/variedade.mjs). Cada vídeo: o texto narrado, o pedido e o fechamento, as peças e a mídia (fonte e página de origem). Entra no render e pelas legendas do que já está no ar (node motor.mjs variedade semear). É do canal: o apagar-sobras não mexe aqui.';

export const lerMemoria = (canalDir) => {
  const arq = canalDir && path.join(canalDir, ARQUIVO);
  if (!arq || !fs.existsSync(arq)) return {_leia: LEIA, videos: []};
  return JSON.parse(fs.readFileSync(arq, 'utf-8'));
};

/** Põe (ou troca) o registro de um vídeo na memória do canal. */
export const gravarNaMemoria = (canalDir, entrada) => {
  const m = lerMemoria(canalDir);
  const i = m.videos.findIndex((v) => v.id === entrada.id || (v.fonte === 'legenda' && entrada.fonte === 'roteiro' && mesmoVideo(v, entrada)));
  if (i >= 0) m.videos[i] = {...entrada, ...(m.videos[i].youtube && !entrada.youtube ? {youtube: m.videos[i].youtube} : {})};
  else m.videos.push(entrada);
  fs.writeFileSync(path.join(canalDir, ARQUIVO), JSON.stringify({_leia: LEIA, videos: m.videos}, null, 1));
  return m.videos.length;
};

/** O registro de um vídeo a partir da pasta dele (roteiro.json, pauta.json e midia/creditos.json). Null sem roteiro. */
export const entradaDaPasta = (dir, data = new Date().toISOString().slice(0, 10)) => {
  const ler = (...p) => {
    const arq = path.join(dir, ...p);
    return fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf-8')) : null;
  };
  const roteiro = ler('roteiro.json');
  if (!roteiro) return null;
  // o link do vídeo no ar, se o dono já programou (a linha "Programado para…" do publicacao.md, a mesma do estado)
  const pub = path.join(dir, 'publicacao.md');
  const youtube = fs.existsSync(pub) ? /(?:youtu\.be\/|[?&]v=|\/shorts\/)([\w-]{11})/.exec(fs.readFileSync(pub, 'utf-8'))?.[1] ?? null : null;
  const inicios = Object.fromEntries((ler('gerado', 'timeline.json')?.beats ?? []).map((b) => [b.id, b.inicio]));
  return entradaDoRoteiro({id: path.basename(dir), roteiro, pauta: ler('pauta.json'), creditos: ler('midia', 'creditos.json') ?? {}, data, youtube, inicios});
};

/** A pasta do canal de um vídeo (<canal>/videos/<vídeo>), ou null. */
export const canalDoVideo = (dir) => {
  const acima = path.dirname(path.resolve(dir));
  const canal = path.dirname(acima);
  return path.basename(acima) === 'videos' && fs.existsSync(path.join(canal, 'canal.json')) ? canal : null;
};

/** Grava o vídeo na memória do canal (render e apagar-sobras chamam). Devolve a mensagem, ou null fora de um canal. */
export const registrar = (dir) => {
  const canalDir = canalDoVideo(dir);
  const e = canalDir && entradaDaPasta(dir);
  if (!e) return null;
  const n = gravarNaMemoria(canalDir, e);
  return `memória do canal: ${e.id} registrado (${palavras(e.texto).length} palavras, ${e.midia.length} mídia(s) com origem; ${n} vídeo(s) na memória)`;
};

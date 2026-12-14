// A estrutura do vídeo modelado no nosso roteiro (14/12/2026; pedido do dono: "pegar a estrutura de roteiro que o
// canal/vídeo que ele está modelando fez e trazer para o nosso, focar nos pontos chaves, o que ele usou para prender o
// público"). A regra não lê disco nem rede (os testes chamam direto); no fim, a leitura da pasta do vídeo, que o
// bin/estrutura.mjs mostra e o bin/conferir.mjs cobra. O formato e o porquê estão em docs/ESTRUTURA.md.
//
// Vem a estrutura, nunca a frase: o mapa do modelo guarda funções ("abre a pergunta do dinheiro"), não o texto dele.
import fs from 'node:fs';
import path from 'node:path';
import {linguaDe, LINGUAS, medir, ressalvas} from './fala.mjs';
import {normal, semMarcadores} from './fatos.mjs';
import {ngramas, palavras} from './variedade.mjs';

/**
 * O que um trecho faz pelo vídeo. As com `vira` renovam o motivo de ficar; as com `livre` ninguém cobra do nosso: o lugar
 * do pedido é o do CTA do canal (canal.json › cta), e a ressalva depende do nosso assunto.
 */
export const FUNCOES = {
  gancho: {vira: true, diz: 'a primeira cena ou frase, que faz parar'},
  promessa: {vira: true, diz: 'o que a pessoa vai saber se ficar'},
  aviso: {vira: false, livre: true, diz: 'ressalva, "isto não é conselho", de onde vêm os números'},
  contexto: {vira: false, diz: 'o que é preciso saber para seguir'},
  personagem: {vira: true, diz: 'a pessoa (ou o bicho, o lugar) que a história segue'},
  item: {vira: true, diz: 'um passo da lista ou do dia: o próximo da série'},
  virada: {vira: true, diz: 'o que contraria o que a pessoa achava'},
  prova: {vira: true, diz: 'a conta, o documento, o caso real que convence'},
  detalhe: {vira: true, diz: 'a coisa concreta que faz ver a cena'},
  custo: {vira: true, diz: 'o que se perde, quanto custa, o risco'},
  resposta: {vira: true, diz: 'paga uma promessa'},
  solucao: {vira: true, diz: 'o que a pessoa pode fazer'},
  pedido: {vira: false, livre: true, diz: 'inscrição, comentário, like'},
  fecho: {vira: true, diz: 'a última ideia, a imagem que volta'},
};

export const LIMITES = {
  pontos: (dur) => (dur < 180 ? 3 : Math.max(5, Math.round(dur / 150))), // mínimo de pontos no mapa do modelo
  gancho: 20, // o primeiro ponto do modelo começa nos primeiros 20 s
  fora: 1 / 3, // no máximo um terço dos pontos do modelo pode ficar de fora (com o motivo)
  promessa: 90, // a primeira promessa do nosso vídeo abre até aqui (s)
  posicao: 0.15, // aviso: o ponto está a mais de 15% do lugar dele no modelo
  trecho: 150, // o maior trecho sem virar (s)...
  trechoFator: 1.25, // ...ou 1,25 vez o maior do modelo, o que for mais
  soltos: 0.25, // aviso: mais de 25% da fala fora dos pontos do modelo (blocos sem ponto ou em pontos "nossos")
  copia: 5, // sequência de palavras do modelo no mapa (o mapa é para descrever, não para citar)
  numeros: 1.4, // aviso: números por minuto acima de 1,4 vez o modelo...
  numerosMin: 4, // ...e de 4 por minuto
  voce: 0.5, // aviso: "você" por minuto abaixo da metade do modelo
  ressalvas: 2, // aviso: mais de 2 ressalvas no vídeo (e mais que o modelo)
  ressalvaCedo: 60, // aviso: ressalva no primeiro minuto
};

const lista = (x) => (Array.isArray(x) ? x : x ? [x] : []).map(String);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (x) => `${Math.round(x * 100)}%`;

/** O texto falado do modelo.txt: sem o cabeçalho, os [m:ss] e os [music]. */
export const falaDoModelo = (txt) =>
  String(txt ?? '').replace(/\r/g, '').split('\n\n').slice(1).join(' ').replace(/\[[^\]]*\]/g, ' ').replace(/&gt;|&lt;|&amp;/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Onde cada bloco do roteiro começa, em segundos. Com `tempos` ({id: início} e `total`, da narração), usa eles; senão,
 * reparte `segundos` (o total estimado) pelos caracteres.
 */
export const situar = (beats, {segundos, tempos = null}) => {
  const tam = beats.map((b) => semMarcadores(b.texto).trim().length);
  const soma = tam.reduce((a, b) => a + b, 0) || 1;
  const completo = tempos && beats.every((b) => tempos[b.id] !== undefined);
  let antes = 0;
  return beats.map((b, i) => {
    const em = completo ? tempos[b.id] : (antes / soma) * segundos;
    antes += tam[i];
    return {id: b.id, em, parte: tam[i] / soma, pontos: lista(b.ponto), abre: lista(b.abre), fecha: lista(b.fecha)};
  });
};

/** O maior intervalo entre dois instantes em que o vídeo "vira" (do começo ao fim). */
const maiorTrecho = (instantes, fim) => {
  const t = [...new Set([0, ...instantes])].filter((x) => x >= 0 && x < fim).sort((a, b) => a - b);
  let pior = {de: 0, ate: 0, dura: 0};
  t.forEach((de, i) => {
    const ate = t[i + 1] ?? fim;
    if (ate - de > pior.dura) pior = {de, ate, dura: ate - de};
  });
  return pior;
};

/** Os índices que ficam na ordem (a maior sequência crescente): o resto é o que saiu do lugar. */
const naOrdem = (xs) => {
  const melhor = xs.map((x, i) => ({x, i, m: {n: 1, de: -1}}));
  for (const a of melhor) for (const b of melhor.slice(0, a.i)) if (b.x <= a.x && b.m.n + 1 > a.m.n) a.m = {n: b.m.n + 1, de: b.i};
  const fica = new Set();
  let i = melhor.reduce((m, a) => (a.m.n > (melhor[m]?.m.n ?? 0) ? a.i : m), 0);
  while (melhor[i] && i >= 0) {
    fica.add(i);
    i = melhor[i].m.de;
  }
  return fica;
};

/** Só o mapa: o estrutura.json descreve mesmo o modelo? Devolve a lista de problemas (vazia = bom). */
export const conferirMapa = ({estrutura, duracao, textoModelo = ''}) => {
  const L = LIMITES;
  const p = [];
  const pontos = Array.isArray(estrutura?.pontos) ? estrutura.pontos : [];
  const promessas = Array.isArray(estrutura?.promessas) ? estrutura.promessas : [];
  const nossos = Array.isArray(estrutura?.nossos) ? estrutura.nossos : [];
  if (!String(estrutura?.formula ?? '').trim()) p.push('sem "formula": uma linha que diga como o modelo segura a pessoa até o fim');
  const minimo = L.pontos(duracao);
  if (pontos.length < minimo) p.push(`${pontos.length} ponto(s) para um modelo de ${mmss(duracao)}: marque pelo menos ${minimo}`);
  const vistos = new Set();
  pontos.forEach((x, i) => {
    const nome = `ponto "${x.id ?? i + 1}"`;
    if (!x.id) p.push(`${nome} sem "id"`);
    else if (vistos.has(x.id)) p.push(`${nome} repetido`);
    vistos.add(x.id);
    if (!FUNCOES[x.funcao]) p.push(`${nome}: função "${x.funcao ?? ''}" não existe (${Object.keys(FUNCOES).join(', ')})`);
    if (typeof x.em !== 'number' || x.em < 0 || x.em > duracao) p.push(`${nome}: "em" tem de ser um segundo do modelo (0 a ${Math.round(duracao)})`);
    else if (i && x.em <= pontos[i - 1].em) p.push(`${nome}: "em" ${x.em} não vem depois do ponto anterior (${pontos[i - 1].em})`);
    for (const c of ['oQue', 'prende']) if (!String(x[c] ?? '').trim()) p.push(`${nome} sem "${c}"`);
  });
  for (const x of nossos) {
    if (!x.id || vistos.has(x.id)) p.push(`ponto nosso sem "id" ou com o "id" de outro (${x.id ?? '?'})`);
    vistos.add(x.id);
    if (!FUNCOES[x.funcao]) p.push(`ponto nosso "${x.id}": função "${x.funcao ?? ''}" não existe`);
    if (!String(x.oQue ?? '').trim()) p.push(`ponto nosso "${x.id}" sem "oQue"`);
  }
  if (pontos.length && (pontos[0].funcao !== 'gancho' || pontos[0].em > L.gancho)) p.push(`o primeiro ponto é o gancho, nos primeiros ${L.gancho} s`);
  const ids = new Set();
  for (const x of promessas) {
    if (!x.id || ids.has(x.id)) p.push(`promessa sem "id" ou repetida (${x.id ?? '?'})`);
    ids.add(x.id);
    if (typeof x.abre !== 'number' || typeof x.fecha !== 'number' || x.fecha <= x.abre || x.fecha > duracao) p.push(`promessa "${x.id}": "abre" e "fecha" são segundos do modelo, com "fecha" depois`);
    if (!String(x.oQue ?? '').trim()) p.push(`promessa "${x.id}" sem "oQue"`);
  }
  if (!promessas.length) p.push('sem "promessas": o que o modelo deixa em aberto no começo e em que segundo ele paga');
  // o mapa descreve; não cita
  const doModelo = new Set(ngramas(palavras(textoModelo), L.copia));
  const meu = [estrutura?.formula, ...pontos.flatMap((x) => [x.oQue, x.prende, x.fora, x.mudou]), ...promessas.map((x) => x.oQue)];
  const copiada = meu.flatMap((t) => ngramas(palavras(t), L.copia)).find((g) => doModelo.has(g));
  if (copiada) p.push(`o mapa copia uma frase do modelo ("${copiada}"): escreva com as suas palavras o que o trecho faz`);
  return p;
};

/**
 * O roteiro contra o mapa do modelo.
 *   beats      os blocos do roteiro (com "ponto", "abre" e "fecha")
 *   estrutura  o estrutura.json
 *   modelo     {texto, duracao, lingua, repetidos} (modelo.txt e modelo-dados.json)
 *   idioma     a língua do canal; segundos, a duração estimada do nosso; tempos, os inícios da narração (se houver)
 * Devolve {pendencias, avisos, naoMedido, tabela, medidas}.
 */
export const conferirEstrutura = ({beats, estrutura, modelo, idioma, segundos, tempos = null}) => {
  const L = LIMITES;
  const pendencias = [];
  const avisos = [];
  const naoMedido = ['se o bloco faz mesmo o que o ponto diz (só lendo)', 'a retenção de verdade (a curva está no YouTube Studio, dias depois de publicar)'];
  const dur = modelo.duracao;
  const mapa = conferirMapa({estrutura, duracao: dur, textoModelo: modelo.texto});
  if (mapa.length) return {pendencias: mapa.map((m) => `mapa do modelo: ${m}`), avisos, naoMedido, tabela: [], medidas: null};

  const {pontos, promessas} = estrutura;
  const extras = estrutura.nossos ?? [];
  const nossos = situar(beats, {segundos, tempos});
  const porPonto = new Map([...pontos, ...extras].map((p) => [p.id, nossos.filter((b) => b.pontos.includes(p.id))]));

  // 1. todo ponto do modelo tem bloco nosso (ou o motivo de não ter); o pedido e a ressalva ninguém cobra
  for (const b of nossos) for (const x of b.pontos) if (!porPonto.has(x)) pendencias.push(`bloco ${b.id}: o ponto "${x}" não está no estrutura.json`);
  const cobrados = pontos.filter((p) => !FUNCOES[p.funcao].livre);
  const foraDoNosso = cobrados.filter((p) => String(p.fora ?? '').trim());
  for (const p of pontos) {
    const tem = porPonto.get(p.id).length > 0;
    if (p.fora && tem) pendencias.push(`ponto "${p.id}" está "fora", mas o bloco ${porPonto.get(p.id)[0].id} diz que o traz: tire um dos dois`);
    else if (!tem && !p.fora && !FUNCOES[p.funcao].livre) pendencias.push(`falta o ponto "${p.id}" (${p.funcao} aos ${mmss(p.em)} do modelo: ${p.oQue}). Nenhum bloco tem "ponto": "${p.id}"; se não cabe no nosso, escreva o motivo em "fora"`);
    else if (p.fora && ['gancho', 'promessa'].includes(p.funcao)) pendencias.push(`ponto "${p.id}": ${p.funcao} não pode ficar de fora (pode mudar o assunto, não a função)`);
  }
  for (const x of extras) if (!porPonto.get(x.id).length) avisos.push(`o ponto nosso "${x.id}" não tem bloco`);
  if (foraDoNosso.length > cobrados.length * L.fora) pendencias.push(`${foraDoNosso.length} de ${cobrados.length} pontos do modelo ficaram de fora: assim a estrutura não é a dele (no máximo um terço)`);

  // 2. na ordem do modelo, perto do lugar dele
  const tabela = pontos.map((p) => {
    const bs = porPonto.get(p.id);
    return {id: p.id, funcao: p.funcao, oQue: p.oQue, em: p.em, parte: p.em / dur, fora: p.fora ?? null, blocos: bs.map((b) => b.id), nosso: bs.length ? bs[0].em : null, nossaParte: bs.length ? bs[0].em / segundos : null};
  });
  const postos = tabela.filter((t) => t.nosso !== null && !FUNCOES[t.funcao].livre);
  const ficam = naOrdem(postos.map((t) => t.nosso));
  postos.forEach((t, i) => {
    if (pontos.find((p) => p.id === t.id).mudou) return;
    if (!ficam.has(i)) {
      const antes = postos.slice(0, i).filter((_, k) => ficam.has(k)).pop();
      const depois = postos.slice(i + 1).find((_, k) => ficam.has(i + 1 + k));
      pendencias.push(`o ponto "${t.id}" saiu do lugar: no modelo vem ${[antes && `depois de "${antes.id}"`, depois && `antes de "${depois.id}"`].filter(Boolean).join(' e ')}. Ponha na ordem ou escreva o motivo em "mudou"`);
    } else if (Math.abs(t.nossaParte - t.parte) > L.posicao) avisos.push(`o ponto "${t.id}" (${t.funcao}) está em ${pct(t.nossaParte)} do vídeo; no modelo, em ${pct(t.parte)}`);
  });
  const doModeloIds = new Set(pontos.map((p) => p.id));
  const soltos = nossos.filter((b) => !b.pontos.some((x) => doModeloIds.has(x)));
  const quanto = soltos.reduce((s, b) => s + b.parte, 0);
  if (quanto > L.soltos) avisos.push(`${pct(quanto)} da fala está fora dos pontos do modelo (blocos ${soltos.map((b) => b.id).join(', ')}): veja se a história precisa disso tudo`);

  // 3. as promessas: abrem cedo, e todas se pagam
  const abertas = new Map();
  for (const b of nossos) {
    for (const id of b.fecha) {
      if (!abertas.has(id)) pendencias.push(`bloco ${b.id} fecha a promessa "${id}", que nenhum bloco de antes abriu`);
      else abertas.get(id).fecha = b.em;
    }
    for (const id of b.abre) {
      if (abertas.has(id)) pendencias.push(`a promessa "${id}" é aberta duas vezes (blocos ${abertas.get(id).bloco} e ${b.id})`);
      else abertas.set(id, {bloco: b.id, abre: b.em, fecha: null});
    }
  }
  for (const [id, a] of abertas) if (a.fecha === null) pendencias.push(`a promessa "${id}" (bloco ${a.bloco}) fica sem resposta: marque "fecha" no bloco que a paga`);
  const limite = Math.min(L.promessa, segundos * 0.25);
  if (![...abertas.values()].some((a) => a.abre <= limite)) pendencias.push(`nenhuma promessa aberta nos primeiros ${Math.round(limite)} s: diga cedo o que a pessoa só vai saber se ficar ("abre" no bloco)`);
  const faltam = promessas.filter((x) => !abertas.has(x.id));
  if (faltam.length) avisos.push(`${faltam.length} de ${promessas.length} promessa(s) do modelo sem par no nosso: ${faltam.map((x) => `"${x.id}" (${x.oQue})`).join('; ')}`);

  // 4. o maior trecho sem virar, medido do mesmo jeito nos dois
  const doModelo = maiorTrecho([...pontos.filter((p) => FUNCOES[p.funcao].vira).map((p) => p.em), ...promessas.flatMap((x) => [x.abre, x.fecha])], dur);
  const doNosso = maiorTrecho([...tabela.filter((t) => t.nosso !== null && FUNCOES[t.funcao].vira).map((t) => t.nosso), ...extras.filter((x) => FUNCOES[x.funcao].vira && porPonto.get(x.id).length).map((x) => porPonto.get(x.id)[0].em), ...[...abertas.values()].flatMap((a) => [a.abre, a.fecha ?? a.abre])], segundos);
  const teto = Math.max(L.trecho, doModelo.dura * L.trechoFator);
  if (doNosso.dura > teto) pendencias.push(`de ${mmss(doNosso.de)} a ${mmss(doNosso.ate)} o nosso passa ${mmss(doNosso.dura)} sem virar (o maior do modelo: ${mmss(doModelo.dura)}): ponha ali uma virada, uma promessa ou a resposta de uma`);

  // 5. o trecho que o público do modelo mais repetiu tem de estar no nosso
  for (const r of [...(modelo.repetidos ?? [])].sort((a, b) => b.forca - a.forca).slice(0, 1)) {
    const p = [...pontos].reverse().find((x) => x.em <= r.em);
    if (p?.fora) avisos.push(`o trecho que o público mais repetiu no modelo (${mmss(r.em)}) está no ponto "${p.id}", que ficou de fora`);
  }

  // 6. o jeito de falar: conta palavras de uma lista, então só avisa
  const nossaFala = beats.map((b) => semMarcadores(b.texto)).join(' ');
  const medidas = {nosso: medir(nossaFala, segundos, idioma), modelo: modelo.texto ? medir(modelo.texto, dur, modelo.lingua) : null};
  const [n, m] = [medidas.nosso, medidas.modelo];
  if (!LINGUAS.includes(n.lingua)) naoMedido.push(`"você", ressalvas e números por extenso (sem lista para a língua "${n.lingua || '?'}")`);
  else {
    if (m && n.numeros > L.numerosMin && n.numeros > m.numeros * L.numeros) avisos.push(`${n.numeros} números por minuto (o modelo: ${m.numeros}): deixe na fala o número que muda a história e ponha os outros na tela`);
    if (m?.voce && !n.voceEscondido && n.voce < m.voce * L.voce) avisos.push(`fala pouco com quem assiste: "você" ${n.voce} vez(es) por minuto (o modelo: ${m.voce})`);
    if (n.ressalvas > Math.max(L.ressalvas, m?.ressalvas ?? 0)) avisos.push(`${n.ressalvas} ressalvas (o modelo: ${m?.ressalvas ?? '?'}), como "${[...new Set(ressalvas(nossaFala, idioma))].slice(0, 3).join('", "')}": junte numa frase só ou ponha na tela`);
    const cedo = nossos.findIndex((b, i) => b.em < L.ressalvaCedo && ressalvas(semMarcadores(beats[i].texto), idioma).length);
    if (cedo >= 0) avisos.push(`ressalva no bloco ${nossos[cedo].id}, aos ${mmss(nossos[cedo].em)}: o começo é do gancho e da promessa`);
    if (m && !LINGUAS.includes(linguaDe(modelo.lingua))) naoMedido.push(`o jeito de falar do modelo (sem lista para a língua "${m.lingua || '?'}")`);
    if (n.voceEscondido) naoMedido.push('quanto o narrador fala com quem assiste (nesta língua o "você" costuma ficar escondido no verbo)');
  }
  const nossosPontos = extras.map((x) => ({...x, nosso: porPonto.get(x.id)[0]?.em ?? null, blocos: porPonto.get(x.id).map((b) => b.id)}));
  return {pendencias, avisos, naoMedido, tabela, nossos: nossosPontos, medidas, trecho: {modelo: doModelo, nosso: doNosso}, promessas: [...abertas].map(([id, a]) => ({id, ...a}))};
};

// --- Na pasta do vídeo -----------------------------------------------------------------------------------------------

export const ARQUIVO = 'estrutura.json';
const lerJson = (p) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw new Error(`${path.basename(p)} não é um JSON válido: ${e.message}`);
  }
};

/** A voz do canal já narrou o roteiro que está na pasta? (o ensaio com a voz grátis não conta) */
export const jaNarrado = (dir) => {
  const tl = lerJson(path.join(dir, 'gerado', 'timeline.json'));
  return Boolean(tl?.voz && !tl.voz.startsWith('edge'));
};

/** O modelo na pasta: o texto falado, a duração, a língua e os trechos mais repetidos (modelo.txt, modelo-dados.json). */
export const modeloDaPasta = (dir) => {
  const arq = path.join(dir, 'modelo.txt');
  const dados = lerJson(path.join(dir, 'modelo-dados.json'));
  const texto = fs.existsSync(arq) ? falaDoModelo(fs.readFileSync(arq, 'utf-8')) : '';
  return {
    texto,
    duracao: dados?.duracao ?? lerJson(path.join(dir, 'pauta.json'))?.duracaoModelo ?? null,
    lingua: dados?.lingua ?? null,
    repetidos: dados?.repetidos ?? [],
    capitulos: dados?.capitulos ?? [],
    titulo: dados?.titulo ?? null,
  };
};

/**
 * A conferência de um vídeo: {falta: '<o que falta>'} ou o resultado do conferirEstrutura com `modelo` e `estrutura`.
 * Os tempos são os da narração (ou do ensaio), se ela ainda é do texto atual; senão, caracteres ÷ ritmo da voz.
 */
export const estruturaDaPasta = ({dir, roteiro, canal = {}}) => {
  const modelo = modeloDaPasta(dir);
  const estrutura = lerJson(path.join(dir, ARQUIVO));
  if (!modelo.texto || !modelo.duracao) return {falta: 'falta o modelo (modelo.txt e modelo-dados.json): node motor.mjs <vídeo> modelo'};
  if (!estrutura) return {falta: `falta o ${ARQUIVO}: o mapa do que o modelo faz para segurar a pessoa (docs/ESTRUTURA.md)`, modelo};
  const beats = roteiro?.beats ?? [];
  if (!beats.length) return {modelo, estrutura, mapa: conferirMapa({estrutura, duracao: modelo.duracao, textoModelo: modelo.texto})};
  const tl = lerJson(path.join(dir, 'gerado', 'timeline.json'));
  const atual = tl?.beats?.length === beats.length && beats.every((b, i) => tl.beats[i].id === b.id && normal(tl.beats[i].texto) === normal(semMarcadores(b.texto)));
  const tempos = atual ? Object.fromEntries(tl.beats.map((b) => [b.id, b.inicio])) : null;
  const ritmo = Number(roteiro.voz?.ritmo ?? canal.voz?.ritmo) || 15;
  const segundos = atual ? tl.total : beats.reduce((s, b) => s + semMarcadores(b.texto).trim().length, 0) / ritmo;
  return {modelo, estrutura, segundos, ...conferirEstrutura({beats, estrutura, modelo, idioma: canal.idioma ?? canal.tema?.local, segundos, tempos})};
};

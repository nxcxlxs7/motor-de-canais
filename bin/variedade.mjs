#!/usr/bin/env node
// Variedade (10/12/2026): o que se repete num canal, para não cair em "conteúdo genérico ou repetitivo" (a regra está
// em motor/lib/variedade.mjs; o porquê, em docs/DIRETRIZES.md §2).
//
// Uso (do canal: node motor.mjs variedade … e node motor.mjs <vídeo> variedade):
//   node bin/variedade.mjs <pasta do canal>                  o placar: frases e expressões que se repetem entre os
//                                                            vídeos da memória, aberturas e fechos, mídia, assuntos
//   node bin/variedade.mjs <pasta do canal> semear [--n 30]  põe na memória o que já está no ar e ainda não está nela
//                                                            (pelas legendas do YouTube; canal.json › handle)
//   node bin/variedade.mjs <pasta do vídeo> [--json]         confere o roteiro contra a memória (o conferir também faz);
//                                                            sai com 1 se houver pendência
//   node bin/variedade.mjs <pasta do vídeo> registrar        grava o vídeo na memória (o render e o apagar-sobras já fazem)
//   node bin/variedade.mjs auditar <@handle | id | link> [--n 30]   o placar de outro canal, pelas legendas (para quem
//                                                            perdeu a monetização ver o que repete antes de pedir revisão)
// As legendas baixadas ficam em cache/variedade/<canal>/ (a transcrição automática do YouTube, sem pontuação).
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {foraDaMemoria, lerRegistro} from '../motor/lib/resultados.mjs';
import {acertarMemoria, conferirVariedade, entradaDaLegenda, entradaDaPasta, gravarNaMemoria, lerMemoria, memoriaComProducao, mesmoVideo, placar, registrar} from '../motor/lib/variedade.mjs';

const args = process.argv.slice(2);
const soltos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--n'));
const n = Number(args[args.indexOf('--n') + 1]) || 30;
const comoJson = args.includes('--json');
const GARIMPO = path.join(MOTOR, 'motor', 'py', 'garimpo.py');
const garimpo = (...a) => spawnSync(python(), ['-I', GARIMPO, ...a], {encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024});
const pct = (x) => `${Math.round(x * 100)}%`;

/** Lê a lista do canal no YouTube e baixa a legenda do que falta; devolve os registros novos. */
const legendasDoCanal = (alvo, jaTem) => {
  const r = garimpo('canal', alvo, '--n', String(n), '--json');
  if (r.status !== 0) {
    console.error(`Não consegui ler o canal ${alvo}: ${(r.stderr || '').trim().split('\n').pop()}`);
    process.exit(1);
  }
  const c = JSON.parse(r.stdout.trim().split('\n').pop());
  const pasta = path.join(MOTOR, 'cache', 'variedade', (c.handle || c.id).replace(/[^\w@-]/g, '_'));
  fs.mkdirSync(pasta, {recursive: true});
  const novos = [];
  const faltam = c.videos.filter((v) => !jaTem({id: v.id, youtube: v.id, titulo: v.titulo}));
  console.log(`${c.nome} (${c.handle || c.id}): ${c.videos.length} vídeos longos lidos, ${faltam.length} fora da memória`);
  for (const [i, v] of faltam.entries()) {
    const arq = path.join(pasta, `${v.id}.txt`);
    if (!fs.existsSync(arq)) {
      const l = garimpo('legenda', v.id, '--saida', arq);
      if (l.status !== 0) {
        console.log(`  ${v.id}: sem legenda (${(l.stderr || l.stdout || '').trim().split('\n').pop()})`);
        continue;
      }
      if (i < faltam.length - 1) spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},3000)']); // o YouTube recusa pedido rápido demais
    }
    const e = entradaDaLegenda(fs.readFileSync(arq, 'utf-8'), v.id);
    novos.push(e);
    console.log(`  ${v.id}: ${e.texto.split(' ').length} palavras · ${e.titulo}`);
  }
  return {canal: c, novos};
};

const mostrarPlacar = (memoria, nome, permitidas = [], idioma = null) => {
  const p = placar(memoria, permitidas, idioma);
  if (comoJson) return console.log(JSON.stringify(p, null, 1));
  console.log(`\n${nome}: ${p.videos} vídeo(s) na memória`);
  if (p.videos < 2) return console.log('Com menos de 2 vídeos não há o que comparar.');
  const lim = Math.max(2, Math.round(p.videos * 0.2));
  console.log(`\nFrases (6 palavras ou mais) que se repetem em ${lim}+ vídeos: ${p.frases.length}`);
  for (const f of p.frases.slice(0, 20)) console.log(`  ${String(f.videos).padStart(3)} vídeos: "${f.frase}"`);
  console.log(`\nAbertura (60 primeiras palavras): parecença média ${pct(p.abertura.media)}, o par mais parecido ${pct(p.abertura.maior)}`);
  console.log(`Fecho (80 últimas palavras): parecença média ${pct(p.fecho.media)}, o par mais parecido ${pct(p.fecho.maior)}`);
  if (p.midia.length) {
    console.log(`\nMídia usada em mais de um vídeo: ${p.midia.length}`);
    for (const m of p.midia.slice(0, 15)) console.log(`  ${m.videos.length} vídeos (${m.videos.join(', ')}): ${m.pagina}`);
  }
  if (p.assuntos.length) console.log(`\nPalavras do título em 3+ dos 10 últimos vídeos: ${p.assuntos.map((a) => `${a.palavra}… (${a.videos})`).join(', ')}`);
  if (p.titulos.length) console.log(`\nA mesma frase no título, com outro assunto, em ${p.titulos.length} dos ${p.recentes} últimos: ${p.titulos.slice(-3).map((t) => `"${t}"`).join('; ')}`);
  if (p.curtas.length) console.log(`\nExpressões curtas em metade ou mais dos ${p.recentes} últimos: ${p.curtas.slice(0, 15).map((c) => `"${c.frase}" (${c.videos})`).join(', ')}`);
  if (p.moldes) {
    const lista = (xs) => xs.map((x) => `${x.nome} (${x.videos})`).join(', ') || 'nada que se repita';
    console.log(`\nDespedida dos ${p.recentes} últimos: ${lista(p.moldes.despedida)}`);
    if (p.moldes.aberturasLidas) console.log(`Abertura dos ${p.moldes.aberturasLidas} últimos feitos no motor: ${lista(p.moldes.abertura)}`);
  }
  console.log('\nO que pesa: a mesma frase do narrador em muitos vídeos (pedido de inscrição, aviso, fecho) e o mesmo esqueleto com outro assunto colado.');
  console.log('Não medido: imagem parecida de outra fonte, sinônimo e paráfrase. Das legendas: transcrição automática, sem pontuação.');
};

/** O que está no ar e a memória não tem (pelas views já lidas; sem rede). */
const avisarFora = (canalDir) => {
  const fora = foraDaMemoria(lerRegistro(canalDir).videos, lerMemoria(canalDir));
  if (fora.length && !comoJson) console.log(`\nNo ar e fora da memória (nada é comparado com eles): ${fora.length}. Para pôr: node motor.mjs variedade semear`);
  if (!comoJson) for (const v of fora) console.log(`  ${v.youtube}: ${v.titulo}`);
};

const alvo = soltos[0];
if (!alvo) {
  console.error('Uso: node bin/variedade.mjs <pasta do canal> [semear] | <pasta do vídeo> [registrar] | auditar <@handle>');
  process.exit(1);
}

if (alvo === 'auditar') {
  if (!soltos[1]) {
    console.error('Uso: node bin/variedade.mjs auditar <@handle | id | link do canal> [--n 30]');
    process.exit(1);
  }
  const memoria = {videos: []};
  const {canal, novos} = legendasDoCanal(soltos[1], () => false);
  memoria.videos = novos;
  mostrarPlacar(memoria, canal.nome);
  process.exit(0);
}

const dir = path.resolve(alvo);
if (fs.existsSync(path.join(dir, 'canal.json'))) {
  const canal = JSON.parse(fs.readFileSync(path.join(dir, 'canal.json'), 'utf-8'));
  if (soltos[1] === 'semear') {
    if (!canal.handle) {
      console.error('Falta o "handle" (@canal) no canal.json.');
      process.exit(1);
    }
    for (const t of acertarMemoria(dir)) console.log(`link acertado: ${t.id} (${t.de ?? 'sem link'} → ${t.para ?? 'sem link, ainda não programado'})`);
    const memoria = lerMemoria(dir);
    const {novos} = legendasDoCanal(canal.handle, (v) => memoria.videos.some((x) => mesmoVideo(x, v)));
    for (const e of novos) gravarNaMemoria(dir, e);
    console.log(`${novos.length} vídeo(s) entraram na memória (${lerMemoria(dir).videos.length} no total): ${path.join(dir, 'variedade.json')}`);
  }
  mostrarPlacar(lerMemoria(dir), canal.nome ?? path.basename(dir), canal.variedade?.permitidas, canal.idioma);
  avisarFora(dir);
  process.exit(0);
}

if (!fs.existsSync(path.join(dir, 'roteiro.json'))) {
  console.error(`${dir} não é a pasta de um canal (canal.json) nem de um vídeo (roteiro.json).`);
  process.exit(1);
}
if (soltos[1] === 'registrar') {
  console.log(registrar(dir) ?? 'O vídeo não está numa pasta de canal (<canal>/videos/<vídeo>): nada gravado.');
  process.exit(0);
}
const canalDir = path.dirname(path.dirname(dir));
const canal = fs.existsSync(path.join(canalDir, 'canal.json')) ? JSON.parse(fs.readFileSync(path.join(canalDir, 'canal.json'), 'utf-8')) : {};
const memoria = memoriaComProducao(canalDir, path.basename(dir));
const r = conferirVariedade({entrada: entradaDaPasta(dir), memoria, permitidas: canal.variedade?.permitidas, idioma: canal.idioma});
if (comoJson) console.log(JSON.stringify(r, null, 1));
else {
  console.log(`${path.basename(dir)}: variedade contra ${r.anteriores} vídeo(s) do canal${memoria.emProducao.length ? ` (${memoria.emProducao.length} já narrado(s) e ainda não renderizado(s): ${memoria.emProducao.join(', ')})` : ''}`);
  if (!memoria.videos.length) console.log('A memória está vazia. Com vídeos já no ar: node motor.mjs variedade semear');
  for (const [titulo, xs] of [['pendência(s)', r.pendencias], ['aviso(s)', r.avisos]]) {
    if (!xs.length) continue;
    console.log(`\n${xs.length} ${titulo}:`);
    for (const x of xs) console.log(`  - ${x.tipo}: ${x.msg}`);
  }
  if (!r.pendencias.length && !r.avisos.length) console.log('Nada repete o canal.');
  console.log(`\nNão medido: ${r.naoMedido.join('; ')}.`);
  if (fs.existsSync(path.join(canalDir, 'canal.json'))) avisarFora(canalDir);
}
process.exit(r.pendencias.length ? 1 : 0);

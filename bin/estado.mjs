#!/usr/bin/env node
// O estado de um canal, lido do disco (08/12/2026; ideia de outro motor de vídeos, o "observatório"). Não chama modelo nem rede.
//
// Uso:  node bin/estado.mjs <pasta do canal> [--json]        (do canal: node motor.mjs estado)
//
// Para cada vídeo em videos/: em que etapa está (pela pasta: roteiro, narração, compilado, final, capas, publicação,
// checagem de fatos), quanto ocupa e o que espera o dono. O que não dá para saber pelo disco sai em "não medido",
// nunca como zero: o que está programado no YouTube só aparece se o publicacao.md disser.
// Serve para o CLAUDE.md do canal não precisar guardar o estado de cada vídeo à mão.
import fs from 'node:fs';
import path from 'node:path';
import {hora, lerFila} from '../motor/lib/fila.mjs';
import {lembrete, lerReceita} from '../motor/lib/receita.mjs';
import {lerRegistro} from '../motor/lib/resultados.mjs';
import {linkProprio} from '../motor/lib/variedade.mjs';

const args = process.argv.slice(2);
const pasta = path.resolve(args.find((a) => !a.startsWith('--')) ?? '.');
const comoJson = args.includes('--json');
const arqCanal = path.join(pasta, 'canal.json');
if (!fs.existsSync(arqCanal)) {
  console.error(`Não achei canal.json em ${pasta}. Uso: node bin/estado.mjs <pasta do canal>`);
  process.exit(1);
}
const canal = JSON.parse(fs.readFileSync(arqCanal, 'utf-8'));

const tamanho = (p) => {
  try {
    const s = fs.statSync(p);
    if (!s.isDirectory()) return s.size;
    return fs.readdirSync(p).reduce((t, n) => t + tamanho(path.join(p, n)), 0);
  } catch {
    return 0;
  }
};
const mb = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.round(b / 1e6)} MB`);
const ler = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : null);
const lerJson = (p) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {
    return null;
  }
};
const ehCapa = (n) => /\.(jpe?g|png|webp)$/i.test(n) && /(^|[-_])(capa|miniatura|thumb)/i.test(n) && !/(capas|miniaturas)([-_.]|$)|concorrent|folha|contato|quadro/i.test(n);

/** O que a pasta de um vídeo diz sobre ele. */
const lerVideo = (dir) => {
  const id = path.basename(dir);
  const tem = (...p) => fs.existsSync(path.join(dir, ...p));
  const saida = tem('saida') ? fs.readdirSync(path.join(dir, 'saida')) : [];
  const capas = saida.filter(ehCapa);
  const pub = ler(path.join(dir, 'publicacao.md'));
  const publicado = ler(path.join(dir, 'saida', 'publicado.txt'));
  const tl = lerJson(path.join(dir, 'gerado', 'timeline.json'));
  const fatos = lerJson(path.join(dir, 'fatos', 'resultado.json'));
  const v = {id, tamanho: tamanho(dir), capas: capas.length, esperando: []};

  const programado = pub && /\*\*Programado([^*]*)\*\*:?\s*(https:\/\/youtu\.be\/\S+)/i.exec(pub);
  const nosso = pub && linkProprio(pub); // o do modelo e o da tela final não contam
  const link = nosso && `https://youtu.be/${nosso}`;
  const capaEscolhida = pub && /\*\*Capa \(escolhida/i.test(pub);
  if (publicado) v.etapa = `publicado, sobras apagadas (${publicado.trim().replace(/;.*$/, '')})`;
  else if (tem('saida', 'final.mp4') && !tem('roteiro.json')) {
    v.etapa = programado ? `programado${programado[1].replace(/:\s*$/, '')}: ${programado[2]}` : link ? `no YouTube: ${link}` : 'pronto, sobras apagadas';
    if (!programado && !link) v.esperando.push(`${capaEscolhida || capas.length === 1 ? 'publicar' : `escolher a capa (${capas.length}) e publicar`} (se já está programado, falta a linha "**Programado para …:** <link>" no publicacao.md)`);
    else v.esperando.push('depois que entrar no ar: conferir de fora da conta e "apagar-sobras publicado --apagar"');
  } else if (tem('saida', 'final.mp4')) {
    v.etapa = 'renderizado';
    if (!capas.length) v.esperando.push('(motor) fazer a capa');
    else if (!capaEscolhida && capas.length > 1) v.esperando.push(`escolher a capa (${capas.length})`);
    v.esperando.push('(motor) apagar as sobras depois da capa e do publicacao.md');
  } else if (tem('gerado', 'compilado.json') && tl) v.etapa = tl.voz?.startsWith('edge') ? 'ensaio com a voz grátis' : 'narrado e compilado';
  else if (tl) v.etapa = tl.voz?.startsWith('edge') ? 'ensaio com a voz grátis' : 'narrado';
  else if (tem('roteiro.json')) v.etapa = 'roteiro';
  else if (tem('proposta.md')) v.etapa = 'proposta';
  else if (tem('pesquisa.md')) v.etapa = 'pesquisa';
  else v.etapa = 'começo (estudo do modelo)';
  if (tl && tem('roteiro.json')) v.duracao = `${Math.floor(tl.total / 60)}:${String(Math.round(tl.total % 60)).padStart(2, '0')}`;
  if (fatos) v.fatos = fatos.ok ? 'fatos conferidos' : `fatos com ${fatos.pendencias ?? '?'} pendência(s)`;
  else if (tem('roteiro.json') && !tem('saida', 'final.mp4')) v.fatos = 'fatos não conferidos';
  if (v.etapa === 'proposta' && canal.autonomia?.proposta !== 'auto') v.esperando.push('aprovar a proposta (proposta.md)');
  // a conferência antes da voz (bin/conferir.mjs): o que sobrou é do motor, menos crédito e tema sensível
  const conf = !tem('saida', 'final.mp4') && lerJson(path.join(dir, 'conferencia.json'));
  if (conf && !conf.ok && !(tl && !tl.voz?.startsWith('edge'))) {
    for (const i of conf.itens.filter((x) => !x.ok)) v.esperando.push(`${i.item === 'crédito' || /sensível/.test(i.msg) ? '' : '(motor) '}conferir: ${i.item}: ${i.msg}`);
  }
  return v;
};

const dirVideos = path.join(pasta, 'videos');
const videos = fs.existsSync(dirVideos) ? fs.readdirSync(dirVideos, {withFileTypes: true}).filter((e) => e.isDirectory()).map((e) => lerVideo(path.join(dirVideos, e.name))) : [];
const total = videos.reduce((t, v) => t + v.tamanho, 0);
const naoMedido = ['o que está programado no YouTube, quando o publicacao.md não diz', 'a fila de pautas (pautas/fila.md é texto livre)', 'views e inscritos'];

// a fila do render é uma só no PC, para todos os canais (motor/lib/fila.mjs): o vídeo deste canal que está nela diz onde
const fila = lerFila().map((f, i) => ({...f, posicao: i + 1}));
const mesmo = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
for (const v of videos) {
  const f = fila.find((x) => x.dir && mesmo(x.dir, path.join(dirVideos, v.id)));
  if (f) v.etapa = f.rodando ? `renderizando${f.comecou ? ` desde ${hora(f.comecou)}` : ''}` : `na fila do render (${f.posicao}º${f.chegou ? `, chegou ${hora(f.chegou)}` : ''})`;
}

const receita = lembrete(lerReceita(pasta), lerRegistro(pasta).videos); // docs/RETENCAO.md
if (comoJson) {
  console.log(JSON.stringify({canal: canal.nome, versao: canal.motor?.versao, total, videos, fila, receita, naoMedido}, null, 2));
  process.exit(0);
}
console.log(`${canal.nome} · motor ${canal.motor?.versao ?? '?'} · ${videos.length} vídeo(s) em videos/ (${mb(total)})\n`);
const larg = Math.max(8, ...videos.map((v) => v.id.length));
for (const v of videos.sort((a, b) => a.id.localeCompare(b.id))) {
  const extra = [v.duracao, v.capas ? `${v.capas} capa(s)` : null, v.fatos, mb(v.tamanho)].filter(Boolean).join(' · ');
  console.log(`  ${v.id.padEnd(larg)}  ${v.etapa}${extra ? `  (${extra})` : ''}`);
}
const esperando = videos.filter((v) => v.esperando.some((e) => !e.startsWith('(motor)')));
if (esperando.length) {
  console.log('\nEsperando o dono:');
  for (const v of esperando) console.log(`  - ${v.id}: ${v.esperando.filter((e) => !e.startsWith('(motor)')).join('; ')}`);
}
const doMotor = videos.filter((v) => v.esperando.some((e) => e.startsWith('(motor)')));
if (doMotor.length) {
  console.log('\nFalta o motor fazer:');
  for (const v of doMotor) console.log(`  - ${v.id}: ${v.esperando.filter((e) => e.startsWith('(motor)')).map((e) => e.slice(8)).join('; ')}`);
}
if (fila.length) {
  console.log('\nFila do render (todos os canais, um por vez):');
  for (const f of fila) console.log(`  ${f.posicao}. ${f.canal ? `${f.canal}/` : ''}${f.video}: ${f.rodando ? `renderizando${f.comecou ? ` desde ${hora(f.comecou)}` : ''}` : `esperando desde ${f.chegou ? hora(f.chegou) : '?'}`}`);
}
if (receita) console.log(`\nReceita: ${receita}.`);
console.log(`\nNão medido: ${naoMedido.join('; ')}.`);

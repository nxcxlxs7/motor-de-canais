#!/usr/bin/env node
// Apaga as sobras de um vídeo pronto: do vídeo só ficam o render final e a thumb (regra do dono, 01/12/2026, a do
// "contêiner"). Até 09/12/2026 se chamava "fechar" (o dono pediu o nome "apagar sobras"); o bin/fechar.mjs e o
// "fechar" do atalho do canal continuam funcionando.
//
// Uso:  node bin/apagar-sobras.mjs <pasta do vídeo> [publicado] [--apagar]
//       (na pasta do canal: node motor.mjs <vídeo> apagar-sobras [publicado] [--apagar])
//
//   apagar-sobras      logo depois do render, com a publicação e a capa já feitas: apaga mídia, narração, timeline,
//                      trilha, roteiro, pesquisa, proposta, transcrições, folhas de quadros e a prévia. Ficam
//                      saida/final.mp4, as thumbs (saida/capa*), o publicacao.md (título e descrição) e o
//                      midia/creditos.json (os créditos da descrição), até publicar.
//   Antes de apagar, o vídeo entra na memória do canal (variedade.json, na pasta do canal; motor/lib/variedade.mjs) e no
//   registro de testes (resultados.json; motor/lib/resultados.mjs), que lê o resultado dele depois de publicado.
//   ... publicado      depois que o dono publica: apaga também o publicacao.md e os créditos. Ficam só o final e as
//                      thumbs, e uma linha em saida/publicado.txt com a data.
//
// Sem --apagar, só mostra o que sairia. Sem saida/final.mp4, não apaga nada. Depois disso, mudar o vídeo pede
// tudo de novo (mídia, narração paga, render): o dono escolheu assim.
import fs from 'node:fs';
import path from 'node:path';
import {apagarPasta} from '../motor/lib/leve.mjs';
import {registrarFeito} from '../motor/lib/resultados.mjs';
import {registrar} from '../motor/lib/variedade.mjs';

const args = process.argv.slice(2);
const alvo = args.find((a) => !a.startsWith('--') && a !== 'publicado');
const publicado = args.includes('publicado');
const apagar = args.includes('--apagar');
if (!alvo) {
  console.error('Uso: node bin/apagar-sobras.mjs <pasta do vídeo> [publicado] [--apagar]');
  process.exit(1);
}
const dir = path.resolve(alvo);
const saida = path.join(dir, 'saida');
const final = path.join(saida, 'final.mp4');
if (!fs.existsSync(final)) {
  console.error(`Não apago as sobras de ${dir}: falta saida/final.mp4 (o render final é o que fica).`);
  process.exit(1);
}

/** Thumb: imagem com nome de capa ou miniatura; folhas de comparação e de quadros não contam. */
const ehThumb = (n) => /\.(jpe?g|png|webp)$/i.test(n) && /(^|[-_])(capa|miniatura|thumb)/i.test(n) && !/(capas|miniaturas)([-_.]|$)|feed|referenc|folha|contato|quadro/i.test(n);

const tamanho = (p) => {
  try {
    const st = fs.lstatSync(p);
    return st.isDirectory() ? fs.readdirSync(p).reduce((s, n) => s + tamanho(path.join(p, n)), 0) : st.size;
  } catch {
    return 0;
  }
};
const fmt = (b) => (b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(1)} GB` : b >= 2 ** 20 ? `${Math.round(b / 2 ** 20)} MB` : `${Math.round(b / 1024)} KB`);

// o que fica
const fica = new Set([final, path.join(saida, 'entrega')]); // entrega: o final com o título no nome (link, não ocupa disco)
for (const n of fs.readdirSync(saida)) if (ehThumb(n)) fica.add(path.join(saida, n));
if (!publicado) {
  fica.add(path.join(dir, 'publicacao.md'));
  fica.add(path.join(dir, 'midia', 'creditos.json'));
}
const marcaPublicado = path.join(saida, 'publicado.txt');
fica.add(marcaPublicado);

// o que sai: tudo o mais dentro da pasta do vídeo
const sai = [];
const varrer = (p) => {
  if (fica.has(p)) return;
  const st = fs.lstatSync(p);
  if (st.isDirectory()) {
    const dentro = fs.readdirSync(p).map((n) => path.join(p, n));
    if ([...fica].some((f) => f.startsWith(p + path.sep))) dentro.forEach(varrer);
    else sai.push(p);
  } else sai.push(p);
};
fs.readdirSync(dir).map((n) => path.join(dir, n)).forEach(varrer);

const total = sai.reduce((s, p) => s + tamanho(p), 0);
console.log(`${path.basename(dir)}: ${publicado ? 'apagar as sobras depois de publicar' : 'apagar as sobras depois do render'}`);
console.log(`  fica: ${[...fica].filter((f) => fs.existsSync(f)).map((f) => path.relative(dir, f)).join(', ')}`);
// agrupado pela pasta de cima (midia/: 73 arquivos, 573 MB)
const grupos = new Map();
for (const p of sai) {
  const rel = path.relative(dir, p).split(path.sep);
  const chave = rel.length > 1 || fs.lstatSync(p).isDirectory() ? `${rel[0]}/` : rel[0];
  const g = grupos.get(chave) ?? {n: 0, b: 0};
  g.n += rel.length > 1 ? 1 : 0;
  g.b += tamanho(p);
  grupos.set(chave, g);
}
console.log(`  sai (${fmt(total)}): ${[...grupos].map(([k, g]) => `${k}${g.n > 1 ? ` (${g.n} arquivos)` : ''} ${fmt(g.b)}`).join(' · ') || 'nada'}`);
if (!apagar) {
  if (sai.length) console.log('  nada foi apagado: rode de novo com --apagar.');
  process.exit(0);
}
// antes de o roteiro sair, o vídeo entra na memória do canal (se o render já não pôs): a variedade compara com ele
const memoria = registrar(dir);
if (memoria) console.log(`  ${memoria}`);
const feito = registrarFeito(dir);
if (feito) console.log(`  ${feito}`);
let falhou = 0;
for (const p of sai) if (!apagarPasta(p)) falhou++;
// pastas que ficaram vazias (ex.: midia/ depois de publicar)
for (const n of fs.readdirSync(dir)) {
  const p = path.join(dir, n);
  if (fs.lstatSync(p).isDirectory() && !fs.readdirSync(p).length) fs.rmdirSync(p);
}
if (publicado) fs.writeFileSync(marcaPublicado, `publicado em ${new Date().toLocaleDateString('pt-BR')}; as sobras foram apagadas (só ficam o final e as thumbs)\n`);
console.log(`  apagado: ${fmt(total)}${falhou ? ` (${falhou} item(ns) preso(s) por algum programa aberto; rode de novo depois)` : ''}.`);

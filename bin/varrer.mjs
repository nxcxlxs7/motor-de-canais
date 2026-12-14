#!/usr/bin/env node
// Antes de enviar ao GitHub (o repositório é público): varre os objetos que vão subir atrás de chaves e de nomes.
//
// Uso:  node bin/varrer.mjs [<intervalo do git>]     padrão: origin/main..HEAD (o que ainda não subiu)
//       node bin/varrer.mjs --tudo                   a história inteira
//
// Confere, em cada objeto (commit, árvore e arquivo, binários também):
//   - o valor de cada chave de ~/.motor/chaves.env (nunca mostra o valor);
//   - os nomes de ~/.motor/nomes.txt (um por linha: canais, pessoas, contas, pastas; o arquivo fica só na máquina)
//     e os dos canais ao lado do motor (o "nome", o "handle" e a pasta de cada canal.json vizinho);
//   - padrões de chave (sk_, AIza, ghp_/github_pat_, Pixabay, os 56 caracteres do Pexels) e e-mails (menos os
//     noreply do GitHub e da Anthropic, que vão em todo commit).
// Sai com código 1 se achar algo. Em 07/12/2026, três .pyc compilados antes da troca dos nomes subiram com o nome de
// um canal dentro, e foi preciso refazer o histórico: por isso a varredura lê os objetos, não o disco.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {pastaDosCanais} from '../motor/lib/cara.mjs';

const args = process.argv.slice(2);
const intervalo = args.includes('--tudo') ? ['--all'] : [args.find((a) => !a.startsWith('--')) ?? 'origin/main..HEAD'];
const casa = path.join(os.homedir(), '.motor');
const git = (a, opcoes = {}) => execFileSync('git', a, {cwd: MOTOR, maxBuffer: 2 ** 31 - 1, ...opcoes});

// chaves: só os valores, para comparar
const chaves = {};
const env = path.join(casa, 'chaves.env');
if (fs.existsSync(env)) {
  for (const linha of fs.readFileSync(env, 'utf-8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_]\w*)\s*=\s*["']?([^"'\s#]+)/.exec(linha);
    if (m && m[2].length >= 8) chaves[m[1]] = m[2];
  }
}

// nomes: os do arquivo da máquina e os dos canais vizinhos
const nomes = new Set();
const arqNomes = path.join(casa, 'nomes.txt');
if (fs.existsSync(arqNomes)) {
  for (const l of fs.readFileSync(arqNomes, 'utf-8').split(/\r?\n/)) if (l.trim() && !l.trim().startsWith('#')) nomes.add(l.trim().toLowerCase());
}
const raiz = pastaDosCanais(); // numa worktree, a pasta ao lado do repositório principal
for (const pasta of fs.readdirSync(raiz, {withFileTypes: true})) {
  const cj = path.join(raiz, pasta.name, 'canal.json');
  if (!pasta.isDirectory() || !fs.existsSync(cj)) continue;
  nomes.add(pasta.name.toLowerCase());
  try {
    const c = JSON.parse(fs.readFileSync(cj, 'utf-8'));
    for (const v of [c.nome, c.handle, c.handle?.replace(/^@/, '')]) if (typeof v === 'string' && v.length >= 4) nomes.add(v.toLowerCase());
  } catch {}
}

const PADROES = {
  'sk_ (ElevenLabs)': /sk_[A-Za-z0-9]{20,}/g,
  'Pixabay': /\b\d{6,}-[0-9a-f]{32}\b/g,
  '56 caracteres (Pexels)': /(?<![A-Za-z0-9+/])[A-Za-z0-9]{56}(?![A-Za-z0-9+/=])/g, // fora de base64 (o package-lock tem)
  'Google': /AIza[0-9A-Za-z_-]{30,}/g,
  'GitHub': /gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w+/g,
  'e-mail': /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g,
};
const emailLivre = (e) => /noreply|no-reply/i.test(e);

const ids = [...new Set(git(['rev-list', '--objects', ...intervalo]).toString().split('\n').map((l) => l.slice(0, 40)).filter((l) => /^[0-9a-f]{40}$/.test(l)))];
let achados = 0;
const achou = (oid, tipo, o) => {
  console.log(`${oid.slice(0, 8)} ${tipo}: ${o}`);
  achados++;
};
if (ids.length) {
  const saida = git(['cat-file', '--batch'], {input: ids.join('\n') + '\n'});
  let pos = 0;
  while (pos < saida.length) {
    const fim = saida.indexOf(10, pos);
    const [oid, tipo, tam] = saida.subarray(pos, fim).toString().split(' ');
    if (tipo === 'missing') {
      achou(oid, '?', 'não consegui ler o objeto');
      pos = fim + 1;
      continue;
    }
    const txt = saida.subarray(fim + 1, fim + 1 + Number(tam)).toString('utf-8');
    pos = fim + 1 + Number(tam) + 1;
    const baixo = txt.toLowerCase();
    for (const [nome, valor] of Object.entries(chaves)) if (txt.includes(valor)) achou(oid, tipo, `valor da chave ${nome}`);
    for (const n of nomes) if (baixo.includes(n)) achou(oid, tipo, `nome "${n}" (${baixo.split(n).length - 1}x)`);
    for (const [rot, re] of Object.entries(PADROES)) {
      for (const m of txt.matchAll(re)) {
        if (rot === 'e-mail' && emailLivre(m[0])) continue;
        achou(oid, tipo, `padrão ${rot}: ${rot === 'e-mail' ? m[0] : m[0].slice(0, 4) + '…'}`);
      }
    }
  }
}
console.log(`${ids.length} objeto(s), ${Object.keys(chaves).length} chave(s) conferida(s) pelo valor, ${nomes.size} nome(s), ${achados} achado(s)`);
if (!fs.existsSync(arqNomes)) console.log(`(sem ${arqNomes}: ponha nele, um por linha, os nomes que não podem subir: canais, pessoas, contas)`);
process.exit(achados ? 1 : 0);

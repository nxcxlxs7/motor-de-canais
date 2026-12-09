#!/usr/bin/env node
// Quanto o Claude Code gastou de tokens por canal e por dia (08/12/2026; ideia de outro motor de vídeos, código nosso).
//
// Uso:  node bin/consumo.mjs [--dias 7] [--pasta <pasta do canal>] [--json]     (do canal: node motor.mjs consumo)
//
// Lê as conversas que o Claude Code guarda nesta máquina (~/.claude/projects/**/*.jsonl, ou CLAUDE_CONFIG_DIR) e soma
// o "usage" de cada resposta, uma vez por mensagem (a mesma resposta aparece em várias linhas). Agrupa pela pasta em
// que a sessão rodou: a pasta de um canal vira o nome do canal (canal.json), a do motor vira "motor".
// Não medido: o preço (depende do plano), sessões de outras máquinas e da nuvem, e o que já foi apagado.
// Sem --pasta lê todas as conversas da máquina do período (1 a 2 min com conversas grandes); com --pasta, só as dela.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import {MOTOR} from '../motor/lib/caminhos.mjs';

const args = process.argv.slice(2);
const valor = (nome, padrao) => {
  const i = args.indexOf(nome);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
};
const dias = Number(valor('--dias', 7));
const filtro = args.includes('--pasta') ? path.resolve(valor('--pasta', '.')).toLowerCase() : null;
const comoJson = args.includes('--json');
const raiz = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'projects');
if (!fs.existsSync(raiz)) {
  console.error(`Não achei as conversas do Claude Code em ${raiz}.`);
  process.exit(1);
}
const desde = new Date();
desde.setHours(0, 0, 0, 0);
desde.setDate(desde.getDate() - (dias - 1));

const arquivos = [];
const andar = (d) => {
  for (const e of fs.readdirSync(d, {withFileTypes: true})) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) andar(p);
    else if (e.name.endsWith('.jsonl') && fs.statSync(p).mtime >= desde) arquivos.push(p);
  }
};
// com --pasta, só a pasta de conversas dela (o Claude Code troca o que não é letra nem número por "-"): bem mais rápido
const codigo = filtro && filtro.replace(/[^a-z0-9]/gi, '-');
for (const e of fs.readdirSync(raiz, {withFileTypes: true})) if (e.isDirectory() && (!codigo || e.name.toLowerCase().startsWith(codigo))) andar(path.join(raiz, e.name));

const nomes = new Map();
const nomeDa = (cwd) => {
  if (!nomes.has(cwd)) {
    let nome = path.basename(cwd);
    if (path.resolve(cwd).toLowerCase() === path.resolve(MOTOR).toLowerCase()) nome = 'motor';
    else {
      try {
        nome = JSON.parse(fs.readFileSync(path.join(cwd, 'canal.json'), 'utf-8')).nome ?? nome;
      } catch {
        // não é canal: fica o nome da pasta
      }
    }
    nomes.set(cwd, nome);
  }
  return nomes.get(cwd);
};
const dia = (iso) => new Date(iso).toLocaleDateString('sv-SE');
const vazio = () => ({entrada: 0, escritaCache: 0, leituraCache: 0, saida: 0, respostas: 0, subagentes: 0});
const somar = (a, u, sub) => {
  a.entrada += u.input_tokens ?? 0;
  a.escritaCache += u.cache_creation_input_tokens ?? 0;
  a.leituraCache += u.cache_read_input_tokens ?? 0;
  a.saida += u.output_tokens ?? 0;
  a.respostas++;
  if (sub) a.subagentes++;
};

const vistos = new Set();
const porPasta = new Map(); // cwd → {total, dias: Map, modelos: Map}
for (const arq of arquivos) {
  const sub = arq.includes(`${path.sep}subagents${path.sep}`);
  // linha por linha: há conversas de mais de 500 MB (não cabem numa string só)
  for await (const linha of readline.createInterface({input: fs.createReadStream(arq, {encoding: 'utf-8'}), crlfDelay: Infinity})) {
    if (!linha.includes('"usage"')) continue;
    let d;
    try {
      d = JSON.parse(linha);
    } catch {
      continue;
    }
    const m = d.message;
    if (d.type !== 'assistant' || !m?.usage || m.model === '<synthetic>' || !d.cwd || !d.timestamp || new Date(d.timestamp) < desde) continue;
    const id = m.id ?? d.requestId;
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    if (filtro && path.resolve(d.cwd).toLowerCase() !== filtro) continue;
    const g = porPasta.get(d.cwd) ?? {total: vazio(), dias: new Map(), modelos: new Map()};
    porPasta.set(d.cwd, g);
    somar(g.total, m.usage, sub || d.isSidechain);
    const k = dia(d.timestamp);
    g.dias.set(k, g.dias.get(k) ?? vazio());
    somar(g.dias.get(k), m.usage, sub || d.isSidechain);
    const mod = m.model ?? '?';
    g.modelos.set(mod, g.modelos.get(mod) ?? vazio());
    somar(g.modelos.get(mod), m.usage, sub || d.isSidechain);
  }
}

const lista = [...porPasta.entries()]
  .map(([cwd, g]) => ({pasta: cwd, nome: nomeDa(cwd), ...g}))
  .sort((a, b) => b.total.saida + b.total.escritaCache - (a.total.saida + a.total.escritaCache));
const naoMedido = ['o preço (depende do plano)', 'sessões de outras máquinas e da nuvem', 'conversas já apagadas'];
if (comoJson) {
  const plano = (m) => Object.fromEntries([...m.entries()].sort());
  console.log(JSON.stringify({desde: desde.toISOString(), dias, pastas: lista.map((x) => ({...x, dias: plano(x.dias), modelos: plano(x.modelos)})), naoMedido}, null, 2));
  process.exit(0);
}
const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} mi` : n >= 1e3 ? `${Math.round(n / 1e3)} mil` : String(n));
const linha = (t) => `saída ${k(t.saida)} · entrada ${k(t.entrada)} · cache escrito ${k(t.escritaCache)} · cache lido ${k(t.leituraCache)} · ${t.respostas} respostas${t.subagentes ? ` (${t.subagentes} de subagentes)` : ''}`;
console.log(`Tokens do Claude Code nos últimos ${dias} dia(s), desde ${desde.toLocaleDateString('pt-BR')}:\n`);
if (!lista.length) console.log('  nada nesse período.');
for (const x of lista) {
  console.log(`${x.nome}  (${x.pasta})\n  ${linha(x.total)}`);
  for (const [mod, t] of [...x.modelos.entries()].sort()) console.log(`    ${mod}: saída ${k(t.saida)}, cache escrito ${k(t.escritaCache)}, ${t.respostas} respostas`);
  if (filtro || lista.length === 1) for (const [d, t] of [...x.dias.entries()].sort()) console.log(`    ${d}: ${linha(t)}`);
  console.log('');
}
console.log(`Não medido: ${naoMedido.join('; ')}.`);

#!/usr/bin/env node
// Checagem de fatos de um vídeo, conferida por código (08/12/2026). A regra está em motor/lib/fatos.mjs.
//
// Uso:  node bin/fatos.mjs <pasta do vídeo> [--json]          (do canal: node motor.mjs <vídeo> fatos)
//
// 1. Grava fatos/blocos.json: o texto de cada bloco do roteiro (sem os {marcadores}), a impressão dele (hash) e os
//    números que ele tem. É o que o agente checador-de-fatos lê.
// 2. Se já existe fatos/checagem.json (o que o agente escreveu), confere tudo o que dá para conferir sem modelo:
//    - todo bloco do roteiro foi checado, e na versão atual (a impressão bate; bloco mudado = checar de novo só ele);
//    - cada afirmação é um pedaço literal do bloco (o agente não pode checar uma frase que o roteiro não diz);
//    - "confirmada" cita uma fonte com cópia em fatos/fontes/ (motor/py/fontes.py) e um trecho que está MESMO lá;
//    - cada número da afirmação aparece no trecho, ou a conta que leva a ele está em "calculo";
//    - todo número do bloco está dentro de alguma afirmação checada;
//    - "ajustar" e "sem_fonte" são pendências até o roteiro mudar.
//    Grava fatos/resultado.json ({ok, pendencias, ...}; o "estado" do canal lê dele). Código de saída: 0 sem pendência;
//    1 só pendências do roteiro (ajustar, sem fonte: a sessão troca a frase); 3 há problema no checagem.json (o agente
//    conserta); 2 ainda não há checagem.
// Não medido: número por extenso, afirmação sem número que o agente não listou, e se o trecho diz mesmo o que a
// afirmação diz (isso é o trabalho do agente; o código garante que o trecho existe e que os números batem).
//
// fatos/checagem.json:
// {"blocos": [{"id": "b1", "hash": "<o de blocos.json>", "semFatos": "<motivo, se o bloco não afirma nada checável>",
//   "afirmacoes": [{"texto": "<pedaço literal do bloco>", "veredito": "confirmada|ajustar|sem_fonte|opiniao",
//                   "fonte": 3, "trecho": "<literal da cópia 03.txt; partes separadas por […]>",
//                   "calculo": "<a conta, se o número do roteiro não está igual no trecho>",
//                   "sugestao": "<o pedaço "texto" corrigido, para trocar no lugar (ajustar, sem_fonte)>", "nota": "..."}]}]}
import fs from 'node:fs';
import path from 'node:path';
import {blocosDoRoteiro, conferir, normal} from '../motor/lib/fatos.mjs';

const args = process.argv.slice(2);
const dir = path.resolve(args.find((a) => !a.startsWith('--')) ?? '.');
const comoJson = args.includes('--json');
const arqRoteiro = path.join(dir, 'roteiro.json');
if (!fs.existsSync(arqRoteiro)) {
  console.error(`Não achei roteiro.json em ${dir}. Uso: node bin/fatos.mjs <pasta do vídeo>`);
  process.exit(1);
}
const dirFatos = path.join(dir, 'fatos');
fs.mkdirSync(dirFatos, {recursive: true});
const lerJson = (p) => JSON.parse(fs.readFileSync(p, 'utf-8'));

const blocos = blocosDoRoteiro(lerJson(arqRoteiro));
fs.writeFileSync(path.join(dirFatos, 'blocos.json'), JSON.stringify(blocos, null, 2));

const arqFontes = path.join(dirFatos, 'fontes.json');
const arqChecagem = path.join(dirFatos, 'checagem.json');
const arqResultado = path.join(dirFatos, 'resultado.json');
if (!fs.existsSync(arqChecagem)) {
  console.log(`fatos/blocos.json pronto (${blocos.length} blocos). Falta a checagem: o agente checador-de-fatos escreve fatos/checagem.json.`);
  if (!fs.existsSync(arqFontes)) console.log('Antes dele, as cópias das fontes: node motor.mjs <vídeo> fontes');
  if (fs.existsSync(arqResultado)) fs.rmSync(arqResultado);
  process.exit(2);
}

const fontes = fs.existsSync(arqFontes) ? lerJson(arqFontes) : [];
const cache = new Map();
const copia = (n) => {
  if (!cache.has(n)) {
    const f = fontes.find((x) => x.n === Number(n) && (x.status === 'ok' || x.status === 'manual'));
    const arq = f && path.join(dir, ...f.arquivo.split('/'));
    cache.set(n, arq && fs.existsSync(arq) ? normal(fs.readFileSync(arq, 'utf-8')) : null);
  }
  return cache.get(n);
};

let checagem;
try {
  checagem = lerJson(arqChecagem);
} catch (e) {
  console.error(`fatos/checagem.json não é um JSON válido: ${e.message}`);
  process.exit(1);
}
const r = {...conferir({blocos, checagem, copia}), data: new Date().toISOString()};
fs.writeFileSync(arqResultado, JSON.stringify(r, null, 2));
const daChecagem = r.lista.filter((x) => x.de === 'checagem');
const codigo = r.ok ? 0 : daChecagem.length ? 3 : 1;
if (comoJson) {
  console.log(JSON.stringify(r, null, 2));
  process.exit(codigo);
}
const v = r.vereditos;
console.log(`${r.blocos} blocos · ${r.afirmacoes} afirmações: ${v.confirmada} confirmadas, ${v.ajustar} a ajustar, ${v.sem_fonte} sem fonte, ${v.opiniao} opinião · fontes citadas: ${r.fontesUsadas.join(', ') || 'nenhuma'}`);
for (const a of r.avisos) console.log(`aviso: ${a}`);
if (r.ok) console.log('\nfatos conferidos: nenhuma pendência.');
else {
  for (const [de, titulo] of [['checagem', 'no checagem.json (o agente conserta)'], ['roteiro', 'no roteiro (troque a frase pela sugestão, ou corte)']]) {
    const xs = r.lista.filter((x) => x.de === de);
    if (!xs.length) continue;
    console.log(`\n${xs.length} pendência(s) ${titulo}:`);
    for (const x of xs) console.log(`  - ${x.bloco} [${x.tipo}] ${x.msg}`);
  }
  const deNovo = [...new Set(r.lista.filter((x) => x.tipo === 'mudou' || x.tipo === 'sem checagem').map((x) => x.bloco))];
  if (deNovo.length) console.log(`\nChecar de novo só: ${deNovo.join(', ')}.`);
}
console.log(`\nNão medido: ${r.naoMedido.join('; ')}.`);
process.exit(codigo);

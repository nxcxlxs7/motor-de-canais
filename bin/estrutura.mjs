#!/usr/bin/env node
// A estrutura do vídeo modelado ao lado da nossa (14/12/2026). A regra está em motor/lib/estrutura.mjs; o formato do
// estrutura.json e o porquê, em docs/ESTRUTURA.md.
//
// Uso:  node bin/estrutura.mjs <pasta do vídeo> [--json]          (do canal: node motor.mjs <vídeo> estrutura)
//
// Antes do roteiro: confere o mapa do modelo (estrutura.json) e mostra o esqueleto dele, com os trechos que o público
// mais repetiu. Com o roteiro: a tabela modelo × nosso (o que cada ponto faz, onde está em cada um, em que blocos), as
// promessas, o maior trecho sem virar e o jeito de falar. Sai com 1 se houver pendência; 2, se falta um arquivo.
import fs from 'node:fs';
import path from 'node:path';
import {estruturaDaPasta, FUNCOES} from '../motor/lib/estrutura.mjs';

const args = process.argv.slice(2);
const alvo = args.find((a) => !a.startsWith('--'));
if (!alvo || !fs.existsSync(alvo)) {
  console.error('Uso: node bin/estrutura.mjs <pasta do vídeo> [--json]');
  process.exit(1);
}
const dir = path.resolve(alvo);
const lerJson = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf-8')) : null);
const roteiro = lerJson(path.join(dir, 'roteiro.json'));
const canal = lerJson(path.join(dir, '..', '..', 'canal.json')) ?? {};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (x) => `${Math.round(x * 100)}%`;
const curto = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

let r;
try {
  r = estruturaDaPasta({dir, roteiro, canal});
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
if (args.includes('--json')) {
  const {modelo, ...resto} = r;
  console.log(JSON.stringify({...resto, modelo: modelo && {...modelo, texto: undefined}}, null, 2));
  process.exit(r.falta ? 2 : (r.mapa ?? r.pendencias).length ? 1 : 0);
}
const repetidos = (m) => {
  if (!m?.repetidos.length) return console.log('Trechos mais repetidos pelo público: o YouTube não mostra neste vídeo (só nos de muitas views).');
  console.log('Trechos mais repetidos pelo público do modelo (força de 0 a 1):');
  for (const x of m.repetidos) console.log(`  ${mmss(x.em).padStart(5)}  ${x.forca.toFixed(2)}${x.trecho ? `  …${curto(x.trecho, 150)}` : ''}`);
};

if (r.falta) {
  console.log(`${path.basename(dir)}: ${r.falta}`);
  if (r.modelo) {
    console.log(`\nModelo: ${r.modelo.titulo ?? '?'} (${mmss(r.modelo.duracao)})`);
    if (r.modelo.capitulos.length) console.log(`Capítulos: ${r.modelo.capitulos.map((c) => `${mmss(c.em)} ${c.titulo}`).join(' · ')}`);
    repetidos(r.modelo);
    console.log(`\nFunções para o estrutura.json:\n${Object.entries(FUNCOES).map(([k, f]) => `  ${k.padEnd(11)}${f.diz}`).join('\n')}`);
  }
  process.exit(2);
}

console.log(`${path.basename(dir)}: a estrutura do modelo${r.mapa ? '' : ' e a nossa'}`);
console.log(`Como o modelo segura a pessoa: ${r.estrutura.formula ?? '?'}\n`);
if (r.mapa) {
  for (const p of r.estrutura.pontos ?? []) console.log(`  ${mmss(p.em).padStart(5)} ${pct(p.em / r.modelo.duracao).padStart(4)}  ${String(p.funcao).padEnd(11)}${p.id}: ${p.oQue}`);
  console.log('');
  repetidos(r.modelo);
  if (r.mapa.length) for (const m of r.mapa) console.log(`  ⚠  ${m}`);
  else console.log('\nMapa bom. Falta o roteiro: cada bloco leva "ponto" (e "abre"/"fecha" nas promessas).');
  process.exit(r.mapa.length ? 1 : 0);
}
if (r.tabela.length) {
  console.log('  modelo        nosso         função     ponto');
  for (const t of r.tabela) {
    const la = `${mmss(t.em).padStart(5)} ${pct(t.parte).padStart(4)}`;
    const ca = t.nosso === null ? (t.fora ? 'fora' : '—').padEnd(10) : `${mmss(t.nosso).padStart(5)} ${pct(t.nossaParte).padStart(4)}`;
    console.log(`  ${la.padEnd(13)} ${ca.padEnd(13)} ${t.funcao.padEnd(10)} ${t.id}: ${curto(t.oQue, 70)}${t.fora ? ` (fora: ${t.fora})` : t.blocos.length ? ` [${t.blocos.length > 4 ? `${t.blocos.slice(0, 3).join(', ')}… ${t.blocos.length} blocos` : t.blocos.join(', ')}]` : ''}`);
  }
  for (const x of r.nossos) console.log(`  ${'—'.padEnd(13)} ${(x.nosso === null ? '—' : `${mmss(x.nosso).padStart(5)} ${pct(x.nosso / r.segundos).padStart(4)}`).padEnd(13)} ${x.funcao.padEnd(10)} ${x.id}: ${curto(x.oQue, 70)} (nosso)${x.blocos.length ? ` [${x.blocos.join(', ')}]` : ''}`);
  console.log(`\nPromessas do nosso: ${r.promessas.map((p) => `"${p.id}" ${mmss(p.abre)} → ${p.fecha === null ? 'sem resposta' : mmss(p.fecha)}`).join(' · ') || 'nenhuma'}`);
  console.log(`Maior trecho sem virar: nosso ${mmss(r.trecho.nosso.dura)} (a partir de ${mmss(r.trecho.nosso.de)}), modelo ${mmss(r.trecho.modelo.dura)}`);
  const {nosso: n, modelo: m} = r.medidas;
  const par = (a, b) => `${a ?? '?'} × ${b ?? '?'}`;
  console.log(`Jeito de falar, nosso × modelo: palavras/min ${par(n.ritmo, m?.ritmo)} · números/min ${par(n.numeros, m?.numeros)} · "você"/min ${n.voceEscondido ? 'não dá para contar nesta língua' : par(n.voce, m?.voce)} · ressalvas no vídeo ${par(n.ressalvas, m?.ressalvas)} · fontes ditas/min ${par(n.fontes, m?.fontes)}`);
  repetidos(r.modelo);
}
console.log('');
for (const p of r.pendencias) console.log(`  ⚠  ${p}`);
for (const a of r.avisos) console.log(`  aviso: ${a}`);
console.log(r.pendencias.length ? `\n${r.pendencias.length} pendência(s): o conferir cobra o mesmo.` : `\nA estrutura do modelo está no nosso${r.avisos.length ? `, com ${r.avisos.length} aviso(s) para olhar` : ''}.`);
console.log(`Não medido: ${r.naoMedido.join('; ')}.`);
process.exit(r.pendencias.length ? 1 : 0);

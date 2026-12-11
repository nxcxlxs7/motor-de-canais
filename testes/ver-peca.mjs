#!/usr/bin/env node
// Ver uma peça do kit sem vídeo de verdade (08/12/2026): para quem cria ou mexe numa peça (agente peca-nova).
//
// Uso:  node testes/ver-peca.mjs <fx.json> [--caso grade|canal|classico] [--quadros 10.5,12,14] [--sem-quadros] [--midia <pasta>]
//
// fx.json: uma peça ou uma lista, no formato do "fx" do roteiro (docs/ROTEIRO.md, "Peças"), com "em" e "ate" em
// segundos (o piloto tem ~55 s) ou nos marcadores do piloto (testes/fixture/videos/piloto/roteiro.json).
// Põe as peças no piloto de teste (mídia sintética, voz muda), compila, mostra os avisos e grava os quadros e a folha
// em cache/ver-peca/<data-hora>/. Sem --quadros: 0,5 s depois de entrar, o meio e 0,5 s antes de sair de cada peça.
// --sem-quadros: só compila e mostra os avisos (rápido, sem Chrome).
// Caso: "classico" (sem estilo, as peças de sempre; padrão), "grade" (estilo grade) ou "canal" (grade com a cor do canal).
// --midia: os arquivos da pasta vão para o midia/ do piloto (desenhos das peças que leem midia/: diagrama, mapa, cena).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {compilar} from '../motor/lib/compilar.mjs';
import {CASOS, prepararCaso, prepararMidia} from './apoio.mjs';

const args = process.argv.slice(2);
const valor = (nome) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
};
const arqFx = args.find((a, i) => !a.startsWith('--') && !['--caso', '--quadros', '--midia'].includes(args[i - 1]));
const caso = valor('--caso') ?? 'classico';
if (!arqFx || !CASOS[caso]) {
  console.error(`Uso: node testes/ver-peca.mjs <fx.json> [--caso ${Object.keys(CASOS).join('|')}] [--quadros 10.5,12]`);
  process.exit(1);
}
const lidas = JSON.parse(fs.readFileSync(path.resolve(arqFx), 'utf-8'));
const novas = Array.isArray(lidas) ? lidas : [lidas];

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-ver-peca-'));
let codigo = 0;
try {
  codigo = await ver();
} finally {
  fs.rmSync(raiz, {recursive: true, force: true}); // process.exit não roda o finally: por isso o código sai depois
}
process.exit(codigo);

async function ver() {
  const {video} = prepararCaso(caso, raiz);
  const rot = JSON.parse(fs.readFileSync(video.roteiro, 'utf-8'));
  rot.fx = [...(rot.fx ?? []), ...novas];
  fs.writeFileSync(video.roteiro, JSON.stringify(rot, null, 2));
  prepararMidia(video, path.join(raiz, '_midia'));
  if (valor('--midia')) for (const n of fs.readdirSync(path.resolve(valor('--midia')))) fs.copyFileSync(path.join(path.resolve(valor('--midia')), n), path.join(video.midia, n));

  const {compilado, avisos, erros} = compilar(video);
  const tipos = new Set(novas.map((f) => f.tipo));
  const minhas = (compilado.fx ?? []).filter((f) => tipos.has(f.tipo)).slice(-novas.length);
  const meus = avisos.filter((a) => /fx\[/.test(a) || [...tipos].some((t) => a.includes(t)));
  console.log(`caso ${caso} · ${minhas.length} peça(s): ${minhas.map((f) => `${f.tipo} ${Number(f.em).toFixed(1)}–${Number(f.ate ?? f.em + 3).toFixed(1)} s`).join(', ')}`);
  console.log(meus.length ? `avisos das peças:\n${meus.map((a) => `  - ${a}`).join('\n')}` : 'nenhum aviso das peças');
  if (erros.length) {
    console.error(`erros:\n${erros.map((e) => `  - ${e}`).join('\n')}`);
    return 1;
  }
  if (args.includes('--sem-quadros')) return 0;
  const segundos = valor('--quadros')
    ? valor('--quadros').split(',').map(Number)
    : minhas.flatMap((f) => {
        const ini = Number(f.em);
        const fim = Number(f.ate ?? ini + 3);
        return [ini + 0.5, (ini + fim) / 2, Math.max(ini + 0.6, fim - 0.5)];
      });
  const {contato} = await import('../motor/lib/render.mjs');
  await contato(video, segundos);

  const destino = path.join(MOTOR, 'cache', 'ver-peca', new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19));
  fs.mkdirSync(destino, {recursive: true});
  for (const n of fs.readdirSync(video.saida).filter((n) => /^contato-\d+\.jpg$/.test(n))) fs.copyFileSync(path.join(video.saida, n), path.join(destino, n));
  const q = path.join(video.saida, 'quadros');
  for (const [i, n] of fs.readdirSync(q).sort().entries()) fs.copyFileSync(path.join(q, n), path.join(destino, `${String(segundos[i] ?? i).replace('.', ',')}s.jpg`));
  console.log(`quadros em ${destino} (${segundos.map((s) => s.toFixed(1)).join(', ')} s): olhe a folha contato-1.jpg`);
  return 0;
}

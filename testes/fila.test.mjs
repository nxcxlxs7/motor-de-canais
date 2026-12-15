// Fila do render (motor/lib/fila.mjs): um render por vez no PC, e render morto não segura a fila.
// Sem render de verdade: processos filhos pegam a vez e o teste vê quem espera quem.
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {test} from 'node:test';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {esperarVez, lerFila} from '../motor/lib/fila.mjs';

const FILA = pathToFileURL(path.join(MOTOR, 'motor', 'lib', 'fila.mjs')).href;
const novaPasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'motor-fila-'));
const video = (id) => ({id, dir: path.join(os.tmpdir(), id), canalDir: null});
const gravarFicha = (dir, pid, quando = Date.now()) => {
  const arq = path.join(dir, `${String(quando).padStart(15, '0')}-${pid}.json`);
  fs.writeFileSync(arq, JSON.stringify({pid, canal: null, video: `v${pid}`, chegou: new Date(quando).toISOString()}));
  return arq;
};
const terminou = (p) => new Promise((ok) => (p.exitCode !== null || p.signalCode ? ok() : p.on('exit', ok)));

/** Um render de mentira noutro processo: pega a vez, diz "VEZ <hora>", segura `segura` ms (ou até ser morto) e diz "FIM <hora>". */
const outro = (dir, segura, nome = 'filho') => {
  const codigo = `const {esperarVez} = await import(${JSON.stringify(FILA)});
    const vez = await esperarVez({id: ${JSON.stringify(nome)}, dir: 'x', canalDir: null}, {dir: ${JSON.stringify(dir)}, olha: 20, log: () => {}});
    console.log('VEZ ' + Date.now());
    setTimeout(() => { console.log('FIM ' + Date.now()); vez.sair(); process.exit(0); }, ${segura});`;
  const p = spawn(process.execPath, ['--input-type=module', '-e', codigo], {stdio: ['ignore', 'pipe', 'inherit']});
  let saida = '';
  p.stdout.on('data', (d) => (saida += d));
  const pegou = new Promise((ok, falha) => {
    p.stdout.on('data', () => saida.includes('VEZ') && ok());
    p.on('exit', (c) => !saida.includes('VEZ') && falha(new Error(`o filho saiu (${c}) antes de pegar a vez`)));
  });
  return {p, pegou, saida: () => saida};
};

test('fila: ficha e vez de processo que já morreu ou que parou de ser renovado não contam, e saem com limpar', () => {
  const dir = novaPasta();
  const morto = spawnSync(process.execPath, ['-e', '']).pid;
  fs.writeFileSync(path.join(dir, 'vez.json'), JSON.stringify({pid: morto, video: 'caiu'}));
  const aMorta = gravarFicha(dir, morto, Date.now() - 2000);
  const aParada = gravarFicha(dir, process.pid, Date.now() - 1000);
  const velho = new Date(Date.now() - 10 * 60_000);
  fs.utimesSync(aParada, velho, velho);
  const aViva = gravarFicha(dir, process.pid);
  fs.writeFileSync(path.join(dir, 'lixo.txt'), 'não é ficha');
  assert.deepEqual(lerFila({dir}).map((f) => f.ficha), [path.basename(aViva)]);
  assert.deepEqual(lerFila({dir, julgarParadas: false}).map((f) => f.ficha), [path.basename(aParada), path.basename(aViva)]);
  assert.ok(fs.existsSync(aMorta), 'sem limpar, nada é apagado');
  lerFila({dir, limpar: true});
  assert.deepEqual(fs.readdirSync(dir).sort(), [path.basename(aViva), 'lixo.txt']);
});

test('fila: com a fila vazia, a vez é na hora; no fim, nada sobra', async () => {
  const dir = novaPasta();
  const ditos = [];
  const vez = await esperarVez(video('a'), {dir, olha: 20, log: (m) => ditos.push(m)});
  const fila = lerFila({dir});
  assert.deepEqual(fila.map((f) => [f.video, f.rodando, Boolean(f.comecou)]), [['a', true, true]]);
  vez.sair();
  assert.deepEqual([fs.readdirSync(dir), ditos], [[], []]);
});

test('fila: quem chega com outro render rodando espera ele terminar, e diz a posição', async () => {
  const dir = novaPasta();
  const {p, pegou} = outro(dir, 1000);
  await pegou;
  const ditos = [];
  const t0 = Date.now();
  const vez = await esperarVez(video('b'), {dir, olha: 20, log: (m) => ditos.push(m)});
  const esperou = Date.now() - t0;
  vez.sair();
  await terminou(p);
  assert.ok(esperou >= 700, `esperou só ${esperou} ms`);
  assert.match(ditos[0], /^fila do render: 2º na fila; renderizando agora: filho \(desde \d\d:\d\d\)/);
  assert.match(ditos.at(-1), /chegou a vez/);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('fila: três chegando juntos renderizam um de cada vez', async () => {
  const dir = novaPasta();
  const filhos = ['um', 'dois', 'tres'].map((n) => outro(dir, 300, n));
  await Promise.all(filhos.map((f) => terminou(f.p)));
  const vezes = filhos.map((f) => f.saida().match(/VEZ (\d+)\s+FIM (\d+)/).slice(1).map(Number)).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < vezes.length; i++) assert.ok(vezes[i][0] >= vezes[i - 1][1] - 5, `dois juntos: ${JSON.stringify(vezes)}`);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('fila: quem chega fica atrás da última ficha, mesmo com o relógio atrasado', async () => {
  const dir = novaPasta();
  const dorme = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)']);
  const adiantada = path.basename(gravarFicha(dir, dorme.pid, Date.now() + 60_000)); // como se o relógio dela estivesse 1 min na frente
  let fichas = [];
  const vez = await esperarVez(video('d'), {
    dir, olha: 20,
    log: (m) => {
      if (fichas.length) return;
      fichas = fs.readdirSync(dir).filter((n) => n.endsWith(`-${process.pid}.json`));
      dorme.kill();
    },
  });
  vez.sair();
  await terminou(dorme);
  assert.equal(fichas.length, 1, 'esperou atrás da outra');
  assert.ok(fichas[0] > adiantada, `${fichas[0]} furou a fila de ${adiantada}`);
});

test('fila: render que morre no meio (fechado à força) libera a vez', async () => {
  const dir = novaPasta();
  const {p, pegou} = outro(dir, 60_000);
  await pegou;
  setTimeout(() => p.kill(), 300); // no Windows é fechar à força: o filho não tem chance de apagar a vez
  const t0 = Date.now();
  const vez = await esperarVez(video('c'), {dir, olha: 20, log: () => {}});
  const esperou = Date.now() - t0;
  vez.sair();
  assert.ok(esperou >= 250 && esperou < 10_000, `esperou ${esperou} ms (o filho morreu aos 300 ms)`);
  assert.deepEqual(fs.readdirSync(dir), [], 'a vez do morto foi apagada');
});

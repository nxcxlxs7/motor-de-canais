// Fila do render (14/12/2026, pedido do dono: "se um vídeo de qualquer um dos canais está sendo renderizado e já tem
// outro vídeo pronto, ele entra na fila e espera"). Dois renders juntos travavam o PC, ou travavam todos e nada saía.
//
// Uma fila só por máquina, em ~/.motor/fila-render/, para todos os canais (todos usam o mesmo motor):
//   vez.json                 o render que está rodando. Criado com "só se não existir" (o sistema garante que só um
//                            processo consegue): dois renders nunca pegam a vez juntos.
//   <chegada>-<pid>.json     uma ficha por render esperando, na ordem de chegada. Só o primeiro da fila tenta pegar a
//                            vez. A chegada é sempre depois da última ficha (no Windows, o relógio de dois processos
//                            pode diferir em 1 ms, e quem chegou depois furava a fila).
// A vez e a ficha somem no fim, no erro e no Ctrl+C. Render morto não segura a fila:
//   - o processo já não existe (render que caiu ou foi fechado à força): sai na próxima olhada, em até 10 s;
//   - parou de ser renovado há 3 min: uma linha à parte (worker) renova a cada 30 s, mesmo com o ffmpeg ocupando o
//     processo, então arquivo parado é de processo morto cujo número o Windows já deu a outro.
// Depois de o PC dormir, quem acorda espera uma volta antes de julgar o que está parado (os outros também dormiram).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Worker} from 'node:worker_threads';
import {vivo} from './leve.mjs';

export const pastaDaFila = () => process.env.MOTOR_FILA ?? path.join(os.homedir(), '.motor', 'fila-render');

const RENOVA = 30_000;
const OLHA = 10_000;
const LEMBRA = 10 * 60_000; // esperando há muito: repete a posição a cada 10 min
const FICHA = /^(\d{15})-\d+\.json$/;
const VEZ = 'vez.json';

export const hora = (iso) => new Date(iso).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
const rotulo = (f) => (f.canal ? `${f.canal}/${f.video}` : f.video);

/**
 * Um arquivo da fila: {dados, morto}. Sumiu: null. Ilegível (sendo escrito agora; o Windows não deixa ler no meio) e
 * recente: conta como vivo, para ninguém começar junto.
 */
const lerArquivo = (arq, {julgarParadas, renova}) => {
  let parado;
  try {
    parado = Date.now() - fs.statSync(arq).mtimeMs > renova * 6;
  } catch {
    return null;
  }
  try {
    const dados = JSON.parse(fs.readFileSync(arq, 'utf-8'));
    return {dados, morto: !vivo(dados.pid) || (parado && julgarParadas)};
  } catch {
    return {dados: {pid: null, video: '?'}, morto: parado && julgarParadas};
  }
};

/**
 * A fila inteira: o render que está rodando (rodando: true) e os que esperam, na ordem. `limpar` apaga o que é de
 * processo morto; `julgarParadas` falso deixa passar o que está parado (logo depois de o PC dormir).
 */
export const lerFila = ({dir = pastaDaFila(), limpar = false, julgarParadas = true, renova = RENOVA} = {}) => {
  if (!fs.existsSync(dir)) return [];
  const fila = [];
  const vez = lerArquivo(path.join(dir, VEZ), {julgarParadas, renova});
  if (vez && !vez.morto) fila.push({...vez.dados, rodando: true});
  else if (vez && limpar) fs.rmSync(path.join(dir, VEZ), {force: true});
  for (const n of fs.readdirSync(dir).filter((x) => FICHA.test(x)).sort()) {
    const f = lerArquivo(path.join(dir, n), {julgarParadas, renova});
    if (f && !f.morto) fila.push({...f.dados, ficha: n});
    else if (f && limpar) fs.rmSync(path.join(dir, n), {force: true});
  }
  return fila;
};

/** Grava inteiro de uma vez (temporário + troca de nome): quem lê nunca vê pela metade. */
const gravar = (arq, dados) => {
  fs.writeFileSync(`${arq}.tmp`, JSON.stringify(dados));
  fs.renameSync(`${arq}.tmp`, arq);
};

/** Tenta pegar a vez: cria vez.json só se não existir. */
const pegarVez = (arq, dados) => {
  try {
    fs.writeFileSync(arq, JSON.stringify(dados), {flag: 'wx'});
    return true;
  } catch (e) {
    if (e.code === 'EEXIST' || e.code === 'EPERM') return false;
    throw e;
  }
};

/**
 * Entra na fila e espera a vez. `video` é o de abrirVideo (id, dir, canalDir). Devolve {sair, esperou}: chame sair()
 * no fim do render (também sai sozinha quando o processo termina). Opções para os testes: dir, olha, renova, log.
 */
export const esperarVez = async (video, opcoes = {}) => {
  const dir = opcoes.dir ?? pastaDaFila();
  const olha = opcoes.olha ?? OLHA;
  const renova = opcoes.renova ?? RENOVA;
  const log = opcoes.log ?? console.log;
  fs.mkdirSync(dir, {recursive: true});
  const ultima = fs.readdirSync(dir).map((n) => Number(FICHA.exec(n)?.[1] ?? 0)).reduce((a, b) => Math.max(a, b), 0);
  const nome = `${String(Math.max(Date.now(), ultima + 1)).padStart(15, '0')}-${process.pid}.json`;
  const arqFicha = path.join(dir, nome);
  const arqVez = path.join(dir, VEZ);
  const dados = {pid: process.pid, canal: video.canalDir ? path.basename(video.canalDir) : null, video: video.id, dir: video.dir, chegou: new Date().toISOString()};
  gravar(arqFicha, dados);

  // renova a ficha e, com a vez, o vez.json; numa linha à parte, para o ffmpeg (que ocupa o processo) não parar a renovação
  const renovador = new Worker(
    `const {parentPort, workerData: w} = require('node:worker_threads'); const fs = require('node:fs');
     let arq = w.arq; parentPort.on('message', (a) => { arq = a; });
     setInterval(() => { try { const t = new Date(); fs.utimesSync(arq, t, t); } catch {} }, w.renova);`,
    {eval: true, workerData: {arq: arqFicha, renova}, execArgv: []}, // sem herdar --input-type=module (o código acima é CommonJS)
  );
  renovador.on('error', (e) => log(`fila do render: deixou de renovar (${e.message}); depois de 3 min o próximo pode começar junto`));
  renovador.unref();
  let comVez = false;
  let saiu = false;
  const sair = () => {
    if (saiu) return;
    saiu = true;
    renovador.terminate();
    fs.rmSync(arqFicha, {force: true});
    if (!comVez) return;
    try {
      // só apaga a vez se ainda for deste processo (se o PC dormiu muito, outro pode ter pegado)
      if (JSON.parse(fs.readFileSync(arqVez, 'utf-8')).pid === process.pid) fs.rmSync(arqVez, {force: true});
    } catch {}
  };
  process.on('exit', sair);
  for (const sinal of ['SIGINT', 'SIGTERM']) {
    process.once(sinal, () => {
      sair();
      process.exit(130);
    });
  }

  const inicio = Date.now();
  let antes = inicio;
  let dito = '';
  let ditoEm = 0;
  try {
    for (;;) {
      const agora = Date.now();
      const acordou = agora - antes > olha * 3; // o PC dormiu (ou travou): os outros também pararam de renovar
      antes = agora;
      const fila = lerFila({dir, limpar: true, julgarParadas: !acordou, renova});
      const pos = fila.findIndex((f) => f.ficha === nome);
      if (pos === -1) {
        gravar(arqFicha, dados); // alguém apagou a ficha (o PC dormiu?): volta no mesmo lugar
        continue;
      }
      if (pos === 0) {
        dados.comecou = new Date().toISOString();
        if (pegarVez(arqVez, dados)) break;
        delete dados.comecou; // outro pegou antes, no mesmo instante: espera a próxima
      }
      const vez = fila.find((f) => f.rodando);
      const msg = `${pos + 1}º na fila${vez ? `; renderizando agora: ${rotulo(vez)}${vez.comecou ? ` (desde ${hora(vez.comecou)})` : ''}` : ''}`;
      if (pos > 0 && (msg !== dito || agora - ditoEm > LEMBRA)) {
        const espera = Math.round((agora - inicio) / 60_000);
        log(`fila do render: ${msg}${espera ? ` · esperando há ${espera} min` : ''}. Começa sozinho quando chegar a vez (um render por vez no PC).`);
        dito = msg;
        ditoEm = agora;
      }
      await new Promise((r) => setTimeout(r, olha));
    }
  } catch (e) {
    sair();
    throw e;
  }
  comVez = true;
  renovador.postMessage(arqVez);
  fs.rmSync(arqFicha, {force: true});
  const esperou = Date.now() - inicio;
  if (dito) log(`fila do render: chegou a vez, depois de ${esperou < 60_000 ? `${Math.round(esperou / 1000)} s` : `${Math.round(esperou / 60_000)} min`} de espera.`);
  return {sair, esperou};
};

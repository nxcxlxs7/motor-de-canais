#!/usr/bin/env node
// Garimpo agendado de um canal (08/12/2026; ideia de outro motor de vídeos, código nosso): a rodada da semana sai sozinha, e a skill
// "pautas" encontra o relatório pronto.
//
// Uso:  node bin/agendar.mjs <pasta do canal> [--dia SEG] [--hora 07:30] [--instalar | --remover]
//       node bin/agendar.mjs <pasta do canal> --leitura [--hora 08:00] [--instalar | --remover]
//       (do canal: node motor.mjs agendar ...)
//
// --leitura (22/12/2026) agenda outra tarefa, todo dia: a leitura das views do canal (bin/resultados.mjs). É ela que faz
// o registro de testes ter as views de 2, 7 e 28 dias, porque o YouTube só mostra as de agora.
//
// Sem --instalar, só grava o pautas/garimpo/rodar.cmd (rodar.sh fora do Windows) e mostra o comando que agenda: não
// muda nada no sistema. --instalar cria a tarefa no Agendador de Tarefas do Windows (uma por canal, toda semana no
// dia e na hora pedidos, só com o usuário logado e o PC ligado); --remover apaga. Fora do Windows, mostra a linha do
// crontab para a pessoa pôr.
// A saída da rodada vai para pautas/garimpo/agendado.log; o relatório, para pautas/garimpo/relatorios/ como sempre.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const valor = (nome, padrao) => {
  const i = args.indexOf(nome);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
};
const pasta = path.resolve(args.find((a, i) => !a.startsWith('--') && !['--dia', '--hora'].includes(args[i - 1])) ?? '.');
if (!fs.existsSync(path.join(pasta, 'canal.json')) || !fs.existsSync(path.join(pasta, 'motor.mjs'))) {
  console.error(`Não achei canal.json e motor.mjs em ${pasta}. Uso: node bin/agendar.mjs <pasta do canal> [--dia SEG] [--hora 07:30] [--instalar | --remover]`);
  process.exit(1);
}
const DIAS = {DOM: ['SUN', 0], SEG: ['MON', 1], TER: ['TUE', 2], QUA: ['WED', 3], QUI: ['THU', 4], SEX: ['FRI', 5], SAB: ['SAT', 6]};
const dia = valor('--dia', 'SEG').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 3);
const leitura = args.includes('--leitura');
const hora = valor('--hora', leitura ? '08:00' : '07:30');
if (!DIAS[dia] || !/^\d{2}:\d{2}$/.test(hora)) {
  console.error('--dia é DOM, SEG, TER, QUA, QUI, SEX ou SAB; --hora é HH:MM.');
  process.exit(1);
}
const slug = path.basename(pasta).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const tarefa = `motor-de-canais-${leitura ? 'leitura' : 'garimpo'}-${slug}`;
const comando = leitura ? 'resultados' : 'garimpo rodar';
const oQue = leitura ? 'Leitura diária das views deste canal' : 'Garimpo da semana deste canal';
const dirGarimpo = path.join(pasta, 'pautas', 'garimpo');
fs.mkdirSync(dirGarimpo, {recursive: true});
const win = process.platform === 'win32';

if (args.includes('--remover')) {
  if (!win) {
    console.log('Fora do Windows: tire a linha deste canal do crontab (crontab -e).');
    process.exit(0);
  }
  const r = spawnSync('schtasks', ['/Delete', '/TN', tarefa, '/F'], {encoding: 'utf-8'});
  console.log(r.status === 0 ? `tarefa ${tarefa} removida.` : `não removi: ${(r.stderr || r.stdout).trim()}`);
  process.exit(r.status ?? 1);
}

const script = path.join(dirGarimpo, `${leitura ? 'leitura' : 'rodar'}.${win ? 'cmd' : 'sh'}`);
const log = path.join(dirGarimpo, 'agendado.log');
fs.writeFileSync(
  script,
  win
    ? `@echo off\r\nchcp 65001 >nul\r\nrem ${oQue} (bin/agendar.mjs do motor de canais). A saída vai para agendado.log.\r\ncd /d "${pasta}"\r\necho %date% %time% >> "${log}"\r\n"${process.execPath}" motor.mjs ${comando} >> "${log}" 2>&1\r\n`
    : `#!/bin/sh\n# ${oQue} (bin/agendar.mjs do motor de canais). A saída vai para agendado.log.\ncd "${pasta}" || exit 1\ndate >> "${log}"\n"${process.execPath}" motor.mjs ${comando} >> "${log}" 2>&1\n`,
);
if (!win) fs.chmodSync(script, 0o755);
console.log(`script: ${script}`);

if (!win) {
  const [h, m] = hora.split(':').map(Number);
  console.log(`\nPara agendar, ponha esta linha no crontab (crontab -e):\n${m} ${h} * * ${leitura ? '*' : DIAS[dia][1]} "${script}"`);
  process.exit(0);
}
const criar = ['/Create', '/TN', tarefa, '/TR', script.includes(' ') ? `"${script}"` : script, ...(leitura ? ['/SC', 'DAILY'] : ['/SC', 'WEEKLY', '/D', DIAS[dia][0]]), '/ST', hora, '/F'];
const quando = leitura ? `todo dia às ${hora}` : `toda ${dia} às ${hora}`;
if (!args.includes('--instalar')) {
  console.log(`\nNada foi agendado. Para agendar ${quando} (com o PC ligado e o usuário logado):`);
  console.log(`  node motor.mjs agendar ${leitura ? '--leitura' : `--dia ${dia}`} --hora ${hora} --instalar`);
  console.log(`(é o mesmo que: schtasks ${criar.map((a) => (a.includes(' ') ? `"${a.replace(/"/g, '')}"` : a)).join(' ')})`);
  process.exit(0);
}
const r = spawnSync('schtasks', criar, {encoding: 'utf-8'});
if (r.status !== 0) {
  console.error(`não agendei: ${(r.stderr || r.stdout).trim()}`);
  process.exit(r.status ?? 1);
}
console.log(`agendado: ${tarefa}, ${quando}. Conferir: schtasks /Query /TN ${tarefa}. Tirar: node motor.mjs agendar ${leitura ? '--leitura ' : ''}--remover`);

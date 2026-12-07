#!/usr/bin/env node
// Prepara a máquina para o motor: confere Node, ffmpeg e Python, instala as dependências e cria o arquivo de chaves.
// Uso: node bin/instalar.mjs        (pode rodar de novo quantas vezes quiser: só faz o que falta)
// Não instala nada no sistema sem você: quando falta um programa, diz o comando para instalar.
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MOTOR = path.resolve(import.meta.dirname, '..');
const WIN = process.platform === 'win32';
const MAC = process.platform === 'darwin';
let faltou = false;
const ok = (msg) => console.log(`  ok  ${msg}`);
const falta = (msg, como) => {
  faltou = true;
  console.log(`  FALTA  ${msg}\n         ${como}`);
};
const versao = (cmd, args = ['--version']) => {
  const r = spawnSync(cmd, args, {encoding: 'utf-8', shell: false});
  return r.status === 0 ? (r.stdout || r.stderr).trim().split('\n')[0] : null;
};

console.log('Conferindo a máquina...\n');

// 1. Node
const [maior] = process.versions.node.split('.').map(Number);
if (maior >= 20) ok(`Node ${process.versions.node}`);
else falta(`Node 20 ou mais novo (este é o ${process.versions.node})`, 'baixe em https://nodejs.org (versão LTS)');

// 2. ffmpeg e ffprobe
for (const p of ['ffmpeg', 'ffprobe']) {
  const v = versao(p, ['-version']);
  if (v) ok(v.split(' Copyright')[0]);
  else falta(p, WIN ? 'no PowerShell: winget install Gyan.FFmpeg   (depois feche e abra o terminal)' : MAC ? 'brew install ffmpeg' : 'sudo apt install ffmpeg');
}

// 3. Python 3.10+
const candidatos = WIN ? [['py', ['-3']], ['python', []]] : [['python3', []], ['python', []]];
let py = null;
for (const [cmd, pre] of candidatos) {
  const r = spawnSync(cmd, [...pre, '-c', 'import sys; print("%d.%d" % sys.version_info[:2])'], {encoding: 'utf-8'});
  if (r.status === 0) {
    const [a, b] = r.stdout.trim().split('.').map(Number);
    if (a === 3 && b >= 10) {
      py = [cmd, pre];
      ok(`Python ${r.stdout.trim()} (${cmd})`);
      break;
    }
  }
}
if (!py) falta('Python 3.10 ou mais novo', WIN ? 'no PowerShell: winget install Python.Python.3.12' : MAC ? 'brew install python@3.12' : 'sudo apt install python3 python3-venv');

if (faltou) {
  console.log('\nInstale o que falta e rode de novo: node bin/instalar.mjs');
  process.exit(1);
}

// 4. dependências do Node (Remotion etc.). No Windows, npm.cmd: o npm.ps1 pode estar bloqueado pela política do PowerShell.
console.log('\nDependências...\n');
if (!fs.existsSync(path.join(MOTOR, 'node_modules', '@remotion', 'renderer'))) {
  console.log('  instalando as dependências do Node (1 a 2 min)...');
  execFileSync(WIN ? 'npm.cmd' : 'npm', ['install', '--no-audit', '--no-fund'], {cwd: MOTOR, stdio: 'inherit', shell: WIN});
}
ok('dependências do Node');

// 5. ambiente do Python (.venv) com o requirements.txt
const venvPy = WIN ? path.join(MOTOR, '.venv', 'Scripts', 'python.exe') : path.join(MOTOR, '.venv', 'bin', 'python');
if (!fs.existsSync(venvPy)) {
  console.log('  criando o ambiente do Python (.venv)...');
  execFileSync(py[0], [...py[1], '-m', 'venv', path.join(MOTOR, '.venv')], {stdio: 'inherit'});
}
execFileSync(venvPy, ['-m', 'pip', 'install', '-q', '--disable-pip-version-check', '-r', path.join(MOTOR, 'requirements.txt')], {stdio: 'inherit'});
ok('ambiente do Python (.venv)');

// 6. chaves: fora de qualquer repositório, em ~/.motor/chaves.env. Só diz quais estão preenchidas, nunca o valor.
console.log('\nChaves...\n');
const pasta = path.join(os.homedir(), '.motor');
const arq = path.join(pasta, 'chaves.env');
const CHAVES = [
  ['ELEVENLABS_API_KEY', 'voz da ElevenLabs (opcional: sem ela, a voz grátis da Microsoft funciona)'],
  ['PEXELS_API_KEY', 'vídeos e fotos grátis do Pexels (grátis em pexels.com/api)'],
  ['PIXABAY_API_KEY', 'vídeos e fotos grátis do Pixabay (grátis em pixabay.com/api/docs)'],
];
if (!fs.existsSync(arq)) {
  fs.mkdirSync(pasta, {recursive: true});
  fs.writeFileSync(arq, `# Chaves do motor de canais. Este arquivo fica só nesta máquina: nunca vai para o GitHub.\n# Preencha depois do "=", sem aspas.\n${CHAVES.map(([k, d]) => `# ${d}\n${k}=\n`).join('')}`);
  console.log(`  criei ${arq}: abra e preencha as chaves que tiver`);
}
const txt = fs.readFileSync(arq, 'utf-8');
for (const [k, d] of CHAVES) {
  const tem = new RegExp(`^${k}=[ \\t]*[^\\s#]`, 'm').test(txt) || !!process.env[k];
  console.log(`  ${tem ? 'ok ' : '-- '} ${k}${tem ? '' : `: vazia (${d})`}`);
}

console.log(`\nPronto. Para fazer um vídeo: node bin/motor.mjs <pasta do vídeo>   (veja o README.md)`);

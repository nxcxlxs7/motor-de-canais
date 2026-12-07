#!/usr/bin/env node
// Atalho do motor de canais para este canal. O motor fica em canal.json › motor.caminho.
//
//   node motor.mjs <vídeo> [etapas]            o vídeo em videos/<vídeo>: narrar, trilha, compilar, contato, render, studio
//   node motor.mjs marca [logo banner prancha] logo, banner e prancha em marca/ (a partir de canal.json)
//   node motor.mjs garimpo rodar               garimpo da semana com a config deste canal (pautas/garimpo)
//   node motor.mjs garimpo <checar|idiomas|canal|capas|legenda|comentarios|mecanismos> ...
//   node motor.mjs midia <folha|baixar> <vídeo> ...
//   node motor.mjs vozes <listar|amostra> ...
//   node motor.mjs <vídeo> capa [<imagem> "LINHA 1" ["LINHA 2"]]  capas em saida/ (capa.json do vídeo; docs/CAPA.md do motor)
//   node motor.mjs <vídeo> fechar [publicado] [--apagar]  só o final e a thumb ficam (fechar: depois do render; publicado: depois de publicar)
//   node motor.mjs limpar [--apagar]           o que ocupa disco por causa do motor (só mostra; --apagar apaga o seguro)
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const AQUI = import.meta.dirname;
const canal = JSON.parse(fs.readFileSync(path.join(AQUI, 'canal.json'), 'utf-8'));
const MOTOR = canal.motor?.caminho;
if (!MOTOR || !fs.existsSync(path.join(MOTOR, 'bin', 'motor.mjs'))) {
  console.error(`Não achei o motor em "${MOTOR}". Ponha o caminho certo em canal.json › motor.caminho (a pasta onde está bin/motor.mjs).`);
  process.exit(1);
}
const py = process.platform === 'win32' ? path.join(MOTOR, '.venv', 'Scripts', 'python.exe') : path.join(MOTOR, '.venv', 'bin', 'python');
const rodar = (cmd, args, cwd = AQUI) => process.exit(spawnSync(cmd, args, {stdio: 'inherit', cwd}).status ?? 1);
// O Remotion baixa o Chrome do render na pasta de onde ele roda (283 MB por canal, 27/11/2026). As etapas em Node
// rodam da pasta do motor, que já tem o Chrome em node_modules/.remotion; os caminhos que vão para elas são absolutos.
const rodarNoMotor = (args) => rodar(process.execPath, args, MOTOR);
const video = (nome) => path.join(AQUI, 'videos', nome);

const [primeiro, ...resto] = process.argv.slice(2);
if (!primeiro) {
  // a ajuda é o comentário do topo deste arquivo, inteiro
  const ajuda = [];
  for (const l of fs.readFileSync(new URL(import.meta.url), 'utf-8').split(/\r?\n/).slice(1)) {
    if (!l.startsWith('//')) break;
    ajuda.push(l.replace(/^\/\/ ?/, ''));
  }
  console.error(ajuda.join('\n'));
  process.exit(1);
}
if (primeiro === 'marca') rodarNoMotor([path.join(MOTOR, 'bin', 'marca.mjs'), AQUI, ...resto.map((r) => (/^(logo|banner|prancha|etiqueta|telafinal|cta)$/.test(r) ? r : path.resolve(AQUI, r)))]);
else if (primeiro === 'garimpo') {
  const [cmd, ...r] = resto;
  rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'garimpo.py'), cmd, ...r, ...(cmd === 'rodar' ? ['--pasta', path.join(AQUI, 'pautas', 'garimpo')] : [])]);
} else if (primeiro === 'midia') {
  const [cmd, nome, ...r] = resto;
  rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'midia.py'), cmd, video(nome), ...r]);
} else if (primeiro === 'limpar') rodarNoMotor([path.join(MOTOR, 'bin', 'limpar.mjs'), AQUI, ...resto]);
else if (primeiro === 'vozes') rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'vozes.py'), ...resto]);
else if (resto[0] === 'fechar') rodarNoMotor([path.join(MOTOR, 'bin', 'fechar.mjs'), video(primeiro), ...resto.slice(1)]);
else rodarNoMotor([path.join(MOTOR, 'bin', 'motor.mjs'), video(primeiro), ...resto]);

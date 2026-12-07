// Onde fica cada coisa, em qualquer sistema (Windows, Mac, Linux).
//
// Um canal é uma pasta com canal.json; cada vídeo é uma pasta dentro de videos/, com roteiro.json:
//   <canal>/canal.json
//   <canal>/videos/<vídeo>/roteiro.json   narração e cenas (a única coisa escrita à mão por vídeo)
//   <canal>/videos/<vídeo>/midia/         clipes e fotos deste vídeo (+ creditos.json)
//   <canal>/videos/<vídeo>/gerado/        narração, timeline, trilha, compilado, partes do render (pode apagar)
//   <canal>/videos/<vídeo>/saida/         final.mp4, celular.mp4, previa.mp4, folhas de quadros
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Raiz do motor (onde estão bin/, motor/ e node_modules/). */
export const MOTOR = path.resolve(import.meta.dirname, '..', '..');
export const ehWindows = process.platform === 'win32';

const lerJson = (arq) => JSON.parse(fs.readFileSync(arq, 'utf-8'));

/** Abre a pasta de um vídeo e acha o canal (a pasta acima de videos/, se tiver canal.json). */
export const abrirVideo = (arg) => {
  if (!arg) throw new Error('falta a pasta do vídeo');
  const dir = path.resolve(arg);
  const roteiro = path.join(dir, 'roteiro.json');
  if (!fs.existsSync(roteiro)) throw new Error(`não achei ${roteiro}`);
  const acima = path.dirname(dir);
  const canalDir = path.basename(acima) === 'videos' && fs.existsSync(path.join(path.dirname(acima), 'canal.json')) ? path.dirname(acima) : null;
  const video = {
    id: path.basename(dir),
    dir,
    roteiro,
    midia: path.join(dir, 'midia'),
    gerado: path.join(dir, 'gerado'),
    saida: path.join(dir, 'saida'),
    canalDir,
    canal: canalDir ? lerJson(path.join(canalDir, 'canal.json')) : {},
  };
  for (const d of [video.gerado, video.saida]) fs.mkdirSync(d, {recursive: true});
  return video;
};

export const lerRoteiro = (video) => lerJson(video.roteiro);

/** Python do motor: o .venv criado pelo instalar; sem ele, o do sistema. */
export const python = () => {
  const venv = ehWindows ? path.join(MOTOR, '.venv', 'Scripts', 'python.exe') : path.join(MOTOR, '.venv', 'bin', 'python');
  if (fs.existsSync(venv)) return venv;
  return ehWindows ? 'python' : 'python3';
};

/** Roda um programa mostrando a saída; para o motor se ele falhar. */
export const rodar = (cmd, args, opcoes = {}) => execFileSync(cmd, args, {stdio: 'inherit', cwd: MOTOR, ...opcoes});

/** ffmpeg com as opções de sempre (sobrescreve, só erros). */
export const ffmpeg = (...args) => rodar('ffmpeg', ['-y', '-v', 'error', ...args]);

/** Duração de um arquivo de mídia, em segundos (ffprobe). */
export const duracao = (arq) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arq], {encoding: 'utf-8'}).trim());

/** Pasta das chaves, fora de qualquer repositório: ~/.motor/chaves.env. */
export const PASTA_CHAVES = path.join(os.homedir(), '.motor');

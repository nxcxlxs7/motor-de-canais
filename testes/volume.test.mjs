// A trilha a N dB abaixo da voz (trilha.py com "musicaAbaixoDaVoz") e o final com ganho só (motor/lib/volume.mjs).
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {abaixoDaVoz, filtroFinal, medirLufs, PRONTA_ABAIXO} from '../motor/lib/volume.mjs';

// o GitHub não tem ffmpeg (o workflow só testa o motor, sem render): lá os testes com som são pulados
const SEM_FFMPEG = spawnSync('ffmpeg', ['-version']).status !== 0 && 'sem ffmpeg nesta máquina';
const ff = (...args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args]);
// "voz" de teste: ruído rosa em rajadas (fala e pausa), baixo como a voz sintética
const voz = (arq, seg) => ff('-f', 'lavfi', '-i', `anoisesrc=d=${seg}:c=pink:a=0.12:seed=3`, '-af', "volume='if(lt(mod(t,2),1.4),1,0)':eval=frame", '-ar', '44100', arq);

test('volume: o roteiro troca a distância do canal; sem ela, o loudnorm de sempre', () => {
  assert.equal(abaixoDaVoz({}, {}), null);
  assert.equal(abaixoDaVoz({musicaAbaixoDaVoz: 30}, {}), 30);
  assert.equal(abaixoDaVoz({musicaAbaixoDaVoz: 30}, {musicaAbaixoDaVoz: 26}), 26);
  assert.match(filtroFinal('nada.wav', false), /^loudnorm=I=-14:/);
});

test('volume: a música pronta nunca toca a menos de 30 dB da voz, com ou sem a chave', () => {
  const musica = {arquivo: 'trilha/x.mp3'};
  assert.equal(abaixoDaVoz({musica}, {}), 30);
  assert.equal(abaixoDaVoz({musica, musicaAbaixoDaVoz: 20}, {}), 30);
  assert.equal(abaixoDaVoz({musica, musicaAbaixoDaVoz: 36}, {}), 36);
  assert.equal(abaixoDaVoz({}, {trilha: {musica}, musicaAbaixoDaVoz: 10}), 30);
  assert.equal(abaixoDaVoz({musica}, {trilha: {musica: 'varanda'}}), null); // o vídeo trocou por uma do motor
  const py = fs.readFileSync(path.join(MOTOR, 'motor', 'py', 'musica.py'), 'utf-8');
  assert.equal(Number(/^PRONTA_ABAIXO = ([\d.]+)/m.exec(py)[1]), PRONTA_ABAIXO); // o trilha.py e o render na mesma conta
});

test('volume: o final linear chega perto de −14 LUFS', {skip: SEM_FFMPEG}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-volume-'));
  try {
    const wav = path.join(dir, 'mix.wav');
    voz(wav, 30);
    const filtro = filtroFinal(wav, true);
    assert.match(filtro, /^volume=.*alimiter.*volume=.*alimiter/);
    const saida = path.join(dir, 'final.wav');
    ff('-i', wav, '-af', filtro, saida);
    const medido = medirLufs(saida);
    assert.ok(Math.abs(medido + 14) < 1.5, `final em ${medido} LUFS`);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('volume: com musicaAbaixoDaVoz, a trilha toca a N dB da voz (contando a volMusica); sem ela, como antes', {skip: SEM_FFMPEG}, () => {
  const canal = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-trilha-'));
  try {
    const video = path.join(canal, 'videos', 'v');
    fs.mkdirSync(path.join(video, 'gerado', 'narracao'), {recursive: true});
    fs.writeFileSync(path.join(video, 'roteiro.json'), '{}');
    const beats = [{id: 'a', inicio: 0.5, duracao: 9, arquivo: 'narracao/01-a.mp3'}, {id: 'b', inicio: 10, duracao: 9, arquivo: 'narracao/02-b.mp3'}];
    fs.writeFileSync(path.join(video, 'gerado', 'timeline.json'), JSON.stringify({total: 20, beats}));
    for (const b of beats) voz(path.join(video, 'gerado', b.arquivo), 9);
    const trilha = path.join(video, 'gerado', 'trilha.wav');
    const rodar = () => execFileSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'trilha.py'), video], {encoding: 'utf-8'});

    fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify({musica: 'varanda'}));
    rodar();
    const antes = medirLufs(trilha);
    assert.ok(Math.abs(antes + 15) < 1.5, `sem a chave, a música sai no volume de sempre (−15): ${antes}`);

    fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify({musica: 'varanda', musicaAbaixoDaVoz: 30, volMusica: 0.045}));
    assert.match(rodar(), /30 dB abaixo da voz/);
    const lista = path.join(canal, 'voz.txt');
    fs.writeFileSync(lista, beats.map((b) => `file '${path.join(video, 'gerado', b.arquivo).replace(/\\/g, '/')}'`).join('\n'));
    const vozWav = path.join(canal, 'voz.wav');
    ff('-f', 'concat', '-safe', '0', '-i', lista, vozWav);
    const lufsVoz = medirLufs(vozWav);
    const noVideo = medirLufs(trilha) + 20 * Math.log10(0.045);
    assert.ok(Math.abs(lufsVoz - noVideo - 30) < 1.5, `voz ${lufsVoz}, trilha no vídeo ${noVideo.toFixed(1)}: ${(lufsVoz - noVideo).toFixed(1)} dB`);
  } finally {
    fs.rmSync(canal, {recursive: true, force: true});
  }
});

// % da energia da trilha na faixa da voz, medida pelas funções do próprio trilha.py
const faixaDaVoz = (wav) => Number(execFileSync(python(), ['-I', '-c', [
  'import sys', `sys.path.insert(0, r"${path.join(MOTOR, 'motor', 'py')}")`, 'import trilha', 'from pathlib import Path',
  'f, S = trilha.espectro(trilha.ler_wav(Path(sys.argv[1])))', 'print(trilha.fatia_da_voz(f, S))'].join('\n'), wav], {encoding: 'utf-8'}).trim());

test('volume: com musicaForaDaVoz, a música sai da faixa da voz (o grave fica); sem ela, igual', {skip: SEM_FFMPEG}, () => {
  const canal = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-fora-'));
  try {
    const video = path.join(canal, 'videos', 'v');
    fs.mkdirSync(path.join(video, 'gerado', 'narracao'), {recursive: true});
    fs.writeFileSync(path.join(video, 'roteiro.json'), '{}');
    const beats = [{id: 'a', inicio: 0.5, duracao: 19, arquivo: 'narracao/01-a.mp3'}];
    fs.writeFileSync(path.join(video, 'gerado', 'timeline.json'), JSON.stringify({total: 20, beats}));
    voz(path.join(video, 'gerado', beats[0].arquivo), 19);
    const trilha = path.join(video, 'gerado', 'trilha.wav');
    const rodar = () => execFileSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'trilha.py'), video], {encoding: 'utf-8'});

    // o violão da "varanda" mora na faixa da voz (medido em 17/12/2026: 66 a 71% num vídeo pronto)
    fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify({musica: 'varanda', musicaAbaixoDaVoz: 30}));
    rodar();
    const sem = faixaDaVoz(trilha);
    assert.ok(sem > 40, `sem a chave, a varanda fica com ${sem.toFixed(0)}% na faixa da voz`);

    fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify({musica: 'varanda', musicaAbaixoDaVoz: 30, musicaForaDaVoz: true}));
    assert.match(rodar(), /faixa da voz: \d+% → \d+% \(corte de \d+ dB\)/);
    const com = faixaDaVoz(trilha);
    assert.ok(com <= 17, `com musicaForaDaVoz, ${com.toFixed(0)}% na faixa da voz (o máximo é 15%)`);
  } finally {
    fs.rmSync(canal, {recursive: true, force: true});
  }
});

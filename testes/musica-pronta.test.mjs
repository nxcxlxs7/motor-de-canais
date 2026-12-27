// A música pronta do criador ("musica": {"arquivo": …}; docs/CARA.md), tocada de verdade pelo trilha.py. Num arquivo só
// dela para rodar ao mesmo tempo que os outros testes de som.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {medirLufs} from '../motor/lib/volume.mjs';

const SEM_FFMPEG = spawnSync('ffmpeg', ['-version']).status !== 0 && 'sem ffmpeg nesta máquina'; // como no volume.test.mjs
const ff = (...args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args]);
const voz = (arq, seg) => ff('-f', 'lavfi', '-i', `anoisesrc=d=${seg}:c=pink:a=0.12:seed=3`, '-af', "volume='if(lt(mod(t,2),1.4),1,0)':eval=frame", '-ar', '44100', arq);

test('volume: a música pronta se repete sem buraco até o fim do vídeo, baixa mesmo se pedirem alta', {skip: SEM_FFMPEG}, () => {
  const canal = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-pronta-'));
  try {
    const video = path.join(canal, 'videos', 'v');
    fs.mkdirSync(path.join(video, 'gerado', 'narracao'), {recursive: true});
    fs.mkdirSync(path.join(canal, 'trilha'));
    fs.writeFileSync(path.join(video, 'roteiro.json'), '{}');
    const beats = [{id: 'a', inicio: 0.5, duracao: 19, arquivo: 'narracao/01-a.mp3'}];
    fs.writeFileSync(path.join(video, 'gerado', 'timeline.json'), JSON.stringify({total: 64, beats}));
    const fala = path.join(video, 'gerado', beats[0].arquivo);
    voz(fala, 19);
    // 24 s de som (grave e médio) com 3 s de silêncio em cada ponta: em 65 s, toca três vezes
    ff('-f', 'lavfi', '-i', 'sine=f=110:d=24', '-f', 'lavfi', '-i', 'sine=f=660:d=24', '-filter_complex', 'amix=inputs=2,adelay=3000,apad=pad_dur=3', '-ar', '44100', path.join(canal, 'trilha', 'm.mp3'));
    const trilha = path.join(video, 'gerado', 'trilha.wav');
    const rodar = () => spawnSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'trilha.py'), video], {encoding: 'utf-8'});
    const gravar = (c) => fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify(c));
    const distancia = () => medirLufs(fala) - (medirLufs(trilha) + 20 * Math.log10(0.045));

    gravar({musica: {arquivo: 'trilha/m.mp3', credito: 'teste'}, musicaAbaixoDaVoz: 12, musicaForaDaVoz: false});
    const alta = rodar();
    assert.equal(alta.status, 0, alta.stderr);
    assert.match(alta.stdout, /12 é alto demais para música pronta: usei 30/);
    assert.match(alta.stdout, /música m, pronta/);
    assert.ok(Math.abs(distancia() - 30) < 1.5, `a ${distancia().toFixed(1)} dB da voz`);
    const seg = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', trilha], {encoding: 'utf-8'}));
    assert.ok(Math.abs(seg - 65) < 0.1, `${seg} s`);
    const mudo = spawnSync('ffmpeg', ['-hide_banner', '-ss', '2', '-t', '58', '-i', trilha, '-af', 'silencedetect=n=-45dB:d=0.3', '-f', 'null', '-'], {encoding: 'utf-8'}).stderr;
    assert.doesNotMatch(mudo, /silence_start/); // nem o silêncio das pontas do arquivo, nem a emenda

    gravar({musica: {arquivo: 'trilha/m.mp3'}}); // sem chave nenhuma: baixa e fora da faixa da fala do mesmo jeito
    const nua = rodar();
    assert.equal(nua.status, 0, nua.stderr);
    assert.match(nua.stdout, /ATENÇÃO: a música pronta está sem "credito"/);
    assert.match(nua.stdout, /faixa da voz: \d+% → \d+%/);
    assert.ok(distancia() > 28.5, `a ${distancia().toFixed(1)} dB da voz`);

    gravar({musica: {arquivo: 'trilha/nao-tem.mp3'}});
    const falta = rodar();
    assert.notEqual(falta.status, 0);
    assert.match(falta.stderr, /não achei a música "trilha\/nao-tem.mp3"/);
  } finally {
    fs.rmSync(canal, {recursive: true, force: true});
  }
});

const noMusica = (codigo, ...args) => JSON.parse(execFileSync(python(), ['-I', '-c', ['import sys, json', `sys.path.insert(0, r"${path.join(MOTOR, 'motor', 'py')}")`, 'import musica', 'from pathlib import Path', codigo].join('\n'), ...args], {encoding: 'utf-8', env: {...process.env, PYTHONIOENCODING: 'utf-8'}}));

test('música pronta: rodízio de 3 por vídeo entre 9, sem as do vídeo anterior, e as mesmas ao refazer', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-rodizio-'));
  try {
    const nove = Array.from({length: 9}, (_, i) => `trilha/${i + 1}.mp3`);
    const [vezes, de_novo, livro] = noMusica([
      'arqs, livro = json.loads(sys.argv[1]), Path(sys.argv[2]) / "trilha" / "uso.json"',
      'v = [musica.rodizio(arqs, 3, f"video-{i}", livro) for i in range(12)]',
      'print(json.dumps([v, musica.rodizio(arqs, 3, "video-4", livro), json.loads(livro.read_text(encoding="utf-8"))]))'].join('\n'), JSON.stringify(nove), dir);
    for (const [i, v] of vezes.entries()) {
      assert.equal(new Set(v).size, 3);
      if (i) assert.ok(!v.some((a) => vezes[i - 1].includes(a)), `vídeo ${i}: ${v} depois de ${vezes[i - 1]}`);
    }
    assert.equal(new Set(vezes.slice(0, 3).flat()).size, 9); // as nove antes de repetir qualquer uma
    assert.deepEqual(nove.map((a) => vezes.flat().filter((x) => x === a).length), Array(9).fill(4));
    assert.ok(new Set(vezes.map((v) => [...v].sort().join())).size > 3, 'os trios mudam, não são sempre os mesmos');
    assert.deepEqual(de_novo, vezes[4]);
    assert.equal(Object.keys(livro).length, 12);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('música pronta: as três entram mesmo num vídeo mais curto que elas', {skip: SEM_FFMPEG}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-tres-'));
  try {
    const tons = [200, 400, 800];
    const arqs = tons.map((hz) => path.join(dir, `${hz}.wav`));
    tons.forEach((hz, i) => ff('-f', 'lavfi', '-i', `sine=f=${hz}:d=${[22, 60, 60][i]}`, '-ar', '44100', arqs[i]));
    const ouvidos = noMusica([
      'import numpy as np',
      'x = musica.tocar_prontas([Path(a) for a in sys.argv[1:]], 72.0)',
      'pico = lambda s: int(round(np.argmax(np.abs(np.fft.rfft(x[int(s * 44100): int((s + 1) * 44100)])))))',
      'print(json.dumps([len(x) / 44100, pico(8), pico(34), pico(60)]))'].join('\n'), ...arqs);
    assert.deepEqual(ouvidos, [72, ...tons]);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

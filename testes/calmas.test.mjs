// As trilhas calmas ("musica": "calmas"; motor/py/calma.py, docs/CARA.md): o conjunto, a harmonia de cada peça e a
// trilha de verdade pelo trilha.py. Num arquivo só delas para rodar ao mesmo tempo que os outros testes de som.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {MUSICAS} from '../motor/lib/cara.mjs';
import {abaixoDaVoz, medirLufs} from '../motor/lib/volume.mjs';

const SEM_FFMPEG = spawnSync('ffmpeg', ['-version']).status !== 0 && 'sem ffmpeg nesta máquina';
const PY = path.join(MOTOR, 'motor', 'py');
const noPython = (codigo) => JSON.parse(execFileSync(python(), ['-I', '-c', `import sys, json\nsys.path.insert(0, ${JSON.stringify(PY)})\nimport calma, musica\n${codigo}`], {encoding: 'utf-8', env: {...process.env, PYTHONIOENCODING: 'utf-8'}}));

test('calmas: nove peças ou mais, na tabela e no código, sem nota brigando com o acorde nem com a melodia', () => {
  const {pecas, avisos, erros, so} = noPython(`
avisos = []
for q, p in calma.PECAS.items():
    antes = None
    for parte in "AB":
        acordes, melodia = p[parte]["acordes"], p[parte]["melodia"]
        if len(acordes) != 8 or any(not 0 <= c < 8 or not 0 <= b < p["tempos"] or not 64 <= m <= 79 for c, b, m, d in melodia):
            avisos.append(f"{q} {parte}: 8 acordes, e a melodia dentro deles")
        for j, (r, t) in enumerate(acordes):
            canto = [m for c, b, m, d in melodia if c == j or (c == j - 1 and b + d > p["tempos"])]
            v = antes = calma.abertura(calma.NOTAS[r], t, antes, canto)
            if len(v) < 2 or any(b - a < 2 for a, b in zip(v, v[1:])) or any((m - a) % 12 in (1, 11) for m in canto for a in v):
                avisos.append(f"{q} {parte}{j + 1} {r}{t}: {v} com {canto}")
erros = []
for ruim in ({"nome": "calmas", "tom": "A"}, {"nome": "calmas", "pecas": ["xote"]}, {"nome": "calmas", "pecas": []}, {"nome": "calmas", "porVideo": 0}):
    try: musica.escolher(ruim); erros.append(None)
    except ValueError as e: erros.append(str(e))
print(json.dumps({"pecas": list(calma.PECAS), "avisos": avisos, "erros": erros, "so": musica.escolher({"nome": "calmas", "pecas": ["radio", "lago"], "porVideo": 2})}))`);
  assert.deepEqual([...MUSICAS.calmas.pecas].sort(), pecas.sort());
  assert.ok(pecas.length >= 9);
  assert.deepEqual(avisos, []);
  assert.ok(erros.every((e) => typeof e === 'string'), JSON.stringify(erros));
  assert.deepEqual([so.pecas, so.porVideo], [['radio', 'lago'], 2]);
});

test('calmas: três por vídeo, em rodízio, a 30 dB da voz e fora da fala, mesmo sem chave nenhuma', {skip: SEM_FFMPEG}, () => {
  const canal = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-calmas-'));
  try {
    fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify({musica: 'calmas', musicaAbaixoDaVoz: 12}));
    const fala = path.join(canal, 'fala.mp3');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anoisesrc=d=19:c=pink:a=0.12:seed=3', '-ar', '44100', fala]);
    const fazer = (nome) => {
      const video = path.join(canal, 'videos', nome);
      fs.mkdirSync(path.join(video, 'gerado', 'narracao'), {recursive: true});
      fs.writeFileSync(path.join(video, 'roteiro.json'), '{}');
      fs.writeFileSync(path.join(video, 'gerado', 'timeline.json'), JSON.stringify({total: 60, beats: [{id: 'a', inicio: 0.5, duracao: 19, arquivo: 'narracao/01-a.mp3'}]}));
      fs.copyFileSync(fala, path.join(video, 'gerado', 'narracao', '01-a.mp3'));
      const p = spawnSync(python(), ['-I', path.join(PY, 'trilha.py'), video], {encoding: 'utf-8'});
      assert.equal(p.status, 0, p.stderr);
      return {saida: p.stdout, wav: path.join(video, 'gerado', 'trilha.wav')};
    };
    const um = fazer('v1');
    assert.match(um.saida, /12 é alto demais para esta música: usei 30/);
    assert.match(um.saida, /música calmas: \w+ \+ \w+ \+ \w+, sem batida/);
    const depois = Number(um.saida.match(/faixa da voz: \d+% → (\d+)%/)?.[1]);
    assert.ok(depois <= 17, um.saida);
    const distancia = medirLufs(fala) - (medirLufs(um.wav) + 20 * Math.log10(0.045));
    assert.ok(distancia > 28.5, `a ${distancia.toFixed(1)} dB da voz`);
    // as três no mesmo volume, medido no arquivo já sem a faixa da fala
    const partes = [0, 1, 2].map((i) => {
      const parte = path.join(canal, `${i}.wav`);
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', String((i * 61) / 3), '-t', String(61 / 3), '-i', um.wav, parte]);
      return medirLufs(parte);
    });
    assert.ok(Math.max(...partes) - Math.min(...partes) < 3, `volumes: ${partes}`);
    fazer('v2');
    const uso = JSON.parse(fs.readFileSync(path.join(canal, 'trilha', 'uso.json'), 'utf-8'));
    assert.equal(new Set([...uso.v1, ...uso.v2]).size, 6, JSON.stringify(uso));
    const antes = fs.readFileSync(um.wav);
    fazer('v1');
    assert.ok(antes.equals(fs.readFileSync(um.wav)), 'refazer a trilha dá a mesma');
  } finally {
    fs.rmSync(canal, {recursive: true, force: true});
  }
  assert.equal(abaixoDaVoz({musica: 'calmas'}, {}), 30); // o render usa a mesma conta
  assert.equal(abaixoDaVoz({musica: {nome: 'calmas'}, musicaAbaixoDaVoz: 34}, {}), 34);
  assert.equal(abaixoDaVoz({musica: 'varanda'}, {}), null);
});

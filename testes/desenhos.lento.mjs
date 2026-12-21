// A folha dos desenhos de verdade, pelo Chrome do Remotion (motor/lib/desenhos.mjs). Lento: npm run test:quadros.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {folhaDesenhos} from '../motor/lib/desenhos.mjs';
import {videoDeDesenhos} from './apoio.mjs';

test('desenhos: a folha sai em 1920 × 1080 e a da rodada anterior some', async () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-desenhos-'));
  try {
    const video = videoDeDesenhos(raiz, {compilado: true});
    fs.writeFileSync(path.join(video.saida, 'desenhos-7.jpg'), 'velha');
    const feitas = await folhaDesenhos(video, {porFolha: 2});
    assert.deepEqual(feitas.map((f) => path.basename(f)), ['desenhos-1.jpg', 'desenhos-2.jpg']);
    assert.ok(!fs.existsSync(path.join(video.saida, 'desenhos-7.jpg')));
    for (const f of feitas) {
      assert.equal(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], {encoding: 'utf-8'}).trim(), '1920,1080');
      assert.ok(fs.statSync(f).size > 30000, `${path.basename(f)} parece vazia`);
    }
  } finally {
    fs.rmSync(raiz, {recursive: true, force: true});
  }
});

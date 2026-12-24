// O atalho do canal (molde/motor.mjs) acha o motor: o caminho salvo no canal.json ou a pasta motor-de-canais ao lado.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR} from '../motor/lib/caminhos.mjs';

/** Um motor de mentira, que só diz o nome dele e o que recebeu. */
const motorFalso = (dir, nome) => {
  fs.mkdirSync(path.join(dir, 'bin'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'bin', 'motor.mjs'), `console.log(JSON.stringify({motor: '${nome}', args: process.argv.slice(2)}));\n`);
};

test('atalho: usa o caminho salvo; sem ele neste computador, o motor ao lado do canal; sem nenhum, avisa', () => {
  const raiz = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'motor-atalho-')));
  try {
    const canal = path.join(raiz, 'canal');
    const salvo = path.join(raiz, 'outro lugar', 'motor');
    fs.mkdirSync(canal);
    fs.copyFileSync(path.join(MOTOR, 'molde', 'motor.mjs'), path.join(canal, 'motor.mjs'));
    const json = JSON.stringify({nome: 'Teste', motor: {caminho: salvo}});
    fs.writeFileSync(path.join(canal, 'canal.json'), json);
    const rodar = () => spawnSync(process.execPath, [path.join(canal, 'motor.mjs'), 'piloto', 'compilar'], {encoding: 'utf-8', cwd: canal});
    const args = [path.join(canal, 'videos', 'piloto'), 'compilar'];

    const sem = rodar();
    assert.equal(sem.status, 1);
    assert.match(sem.stderr, /Não achei o motor/);

    motorFalso(path.join(raiz, 'motor-de-canais'), 'ao lado');
    assert.deepEqual(JSON.parse(rodar().stdout), {motor: 'ao lado', args});

    motorFalso(salvo, 'salvo');
    assert.deepEqual(JSON.parse(rodar().stdout), {motor: 'salvo', args});
    assert.equal(fs.readFileSync(path.join(canal, 'canal.json'), 'utf-8'), json, 'o canal.json não muda');
  } finally {
    fs.rmSync(raiz, {recursive: true, force: true});
  }
});

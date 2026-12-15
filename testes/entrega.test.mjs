// O arquivo que vai para o dono leva o título na língua do canal (motor/lib/entrega.mjs).
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {entregar, nomeDeEntrega} from '../motor/lib/entrega.mjs';

test('entrega: o nome é o título, sem o que o Windows recusa e sem cortar palavra', () => {
  assert.equal(nomeDeEntrega("Diventi ciò che ti mangia nell'oceano preistorico più letale"), "Diventi ciò che ti mangia nell'oceano preistorico più letale.mp4");
  assert.equal(nomeDeEntrega('Cosa succederebbe se ti svegliassi dentro un capodoglio?'), 'Cosa succederebbe se ti svegliassi dentro un capodoglio.mp4');
  assert.equal(nomeDeEntrega('Wenn jemand auf Ihrem Platz sitzt: Was Sie tun dürfen'), 'Wenn jemand auf Ihrem Platz sitzt Was Sie tun dürfen.mp4');
  assert.equal(nomeDeEntrega('Le piège du "viager" / ce qu\'on ne vous dit pas...'), "Le piège du viager ce qu'on ne vous dit pas.mp4");
  const longo = nomeDeEntrega('palavra '.repeat(30));
  assert.ok(longo.length <= 124 && /^(palavra )*palavra\.mp4$/.test(longo), longo);
  assert.throws(() => nomeDeEntrega('???'), /vazio/);
});

test('entrega: link para o final.mp4 com o título do pauta.json, refeito a cada vez, e o apagar-sobras não tira', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-entrega-'));
  try {
    assert.throws(() => entregar(dir, 'x'), /render vem antes/);
    fs.mkdirSync(path.join(dir, 'saida'));
    const final = path.join(dir, 'saida', 'final.mp4');
    fs.writeFileSync(final, 'video 1');
    assert.throws(() => entregar(dir), /Qual é o título/);
    fs.writeFileSync(path.join(dir, 'pauta.json'), JSON.stringify({titulo: 'Le orche pigmee sono terrificanti... ecco perché', tituloPT: 'As orcas-pigmeias'}));
    const arq = entregar(dir);
    assert.equal(path.basename(arq), 'Le orche pigmee sono terrificanti... ecco perché.mp4');
    assert.equal(fs.statSync(arq).nlink, 2, 'é um link para o final, não uma cópia');
    assert.equal(fs.readFileSync(arq, 'utf-8'), 'video 1');
    // render novo (arquivo novo no lugar do final) e título trocado: a entrega acompanha, só com o nome novo
    fs.rmSync(final);
    fs.writeFileSync(final, 'video 2');
    const novo = entregar(dir, 'Titolo nuovo');
    assert.deepEqual(fs.readdirSync(path.join(dir, 'saida', 'entrega')), ['Titolo nuovo.mp4']);
    assert.equal(fs.readFileSync(novo, 'utf-8'), 'video 2');
    // pelo comando, e o apagar-sobras mantém a entrega junto do final
    const r = spawnSync(process.execPath, [path.join(MOTOR, 'bin', 'motor.mjs'), dir, 'entregar'], {encoding: 'utf-8'});
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Le orche pigmee sono terrificanti\.\.\. ecco perché\.mp4/);
    fs.writeFileSync(path.join(dir, 'roteiro.json'), '{}');
    const a = spawnSync(process.execPath, [path.join(MOTOR, 'bin', 'apagar-sobras.mjs'), dir, '--apagar'], {encoding: 'utf-8'});
    assert.equal(a.status, 0, a.stderr);
    assert.ok(!fs.existsSync(path.join(dir, 'roteiro.json')), 'o apagar-sobras rodou');
    assert.ok(fs.existsSync(path.join(dir, 'saida', 'entrega', 'Le orche pigmee sono terrificanti... ecco perché.mp4')));
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

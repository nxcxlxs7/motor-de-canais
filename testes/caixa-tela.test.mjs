// A caixa da base de mapa diante da tela de 16:9 (motor/lib/caixa-tela.mjs, usada pelo bin/mapa.mjs).
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TELA, caixaNaTela} from '../motor/lib/caixa-tela.mjs';

const proporcao = ([a, b, c, d]) => (d - b) / (c - a);

test('caixa-tela: 16:9 passa, perto de 16:9 também', () => {
  assert.equal(caixaNaTela([-85, 5, -5, 50]).corta, null);
  assert.equal(caixaNaTela([0, 0, 16, 9.3]).corta, null);
});

test('caixa-tela: caixa alta perde o alto e o baixo, e a nova alarga a longitude pelo centro', () => {
  const r = caixaNaTela([-80, 10, -20, 50]); // o Atlântico de um vídeo: 60° × 40°
  assert.equal(r.corta, 'alto e baixo');
  assert.deepEqual([r.nova[1], r.nova[3]], [10, 50]);
  assert.ok(Math.abs(proporcao(r.nova) - TELA) < 0.01, String(r.nova));
  assert.ok(r.nova[0] <= -80 && r.nova[2] >= -20);
  assert.equal((r.nova[0] + r.nova[2]) / 2, -50);
});

test('caixa-tela: caixa larga perde os lados, e a nova alarga a latitude sem passar dos polos', () => {
  const r = caixaNaTela([-20, 30, 60, 40]);
  assert.equal(r.corta, 'lados');
  assert.deepEqual([r.nova[0], r.nova[2]], [-20, 60]);
  assert.ok(Math.abs(proporcao(r.nova) - TELA) < 0.01);
  const polo = caixaNaTela([-60, 70, 60, 85]); // o Ártico: a caixa desce em vez de passar do polo
  assert.deepEqual(polo.nova, [-60, 22.5, 60, 90]);
  assert.ok(Math.abs(proporcao(polo.nova) - TELA) < 0.01);
});

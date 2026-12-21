// A folha dos desenhos (motor/lib/desenhos.mjs, 21/12/2026): quem entra, em que ordem, e a folha. Sem Chrome: a folha de
// verdade é testada em desenhos.lento.mjs (npm run test:quadros).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {htmlDaFolha, listarDesenhos} from '../motor/lib/desenhos.mjs';
import {videoDeDesenhos} from './apoio.mjs';

const comRaiz = (f) => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-desenhos-'));
  try {
    return f(raiz);
  } finally {
    fs.rmSync(raiz, {recursive: true, force: true});
  }
};

test('desenhos: só os do canal, das peças cena e diagrama, na ordem do roteiro', () =>
  comRaiz((raiz) => {
    const l = listarDesenhos(videoDeDesenhos(raiz));
    assert.equal(l.deOnde, 'roteiro');
    assert.deepEqual(l.cenas.map((c) => c.tipo), ['diagrama', 'cena'], 'o mapa e o título não são cena de desenho');
    assert.deepEqual(l.desenhos.map((d) => d.nome), ['peixe.svg', 'nadadeira.svg', 'tubarao.svg'], 'o que anda atrás do ator vem antes dele');
    assert.deepEqual(l.desenhos[0].cenas, [1, 2], 'o mesmo desenho em duas cenas aparece uma vez só');
    assert.deepEqual(l.fora, ['foto.jpg'], 'foto com crédito de fora não é desenho do canal');
    assert.deepEqual(l.faltam, ['midia/fundo.svg']);
    assert.deepEqual(l.desenhos.filter((d) => d.semCredito).map((d) => d.nome), ['nadadeira.svg']);
    assert.deepEqual(listarDesenhos(videoDeDesenhos(raiz), {so: ['TUB']}).desenhos.map((d) => d.nome), ['tubarao.svg']);
  }));

test('desenhos: com o compilado, a ordem é a do tempo e a folha diz onde cada um entra', () =>
  comRaiz((raiz) => {
    const video = videoDeDesenhos(raiz, {compilado: true});
    const l = listarDesenhos(video);
    assert.equal(l.deOnde, 'compilado');
    assert.deepEqual(l.desenhos.map((d) => d.nome), ['nadadeira.svg', 'tubarao.svg', 'peixe.svg']);
    const html = htmlDaFolha(l, {titulo: video.id, folha: 1, folhas: 1});
    assert.equal((html.match(/<img /g) ?? []).length, 3);
    assert.match(html, /cenas 1 \(0:02\), 2 \(0:10\)/);
    assert.match(html, /cena 1 · cena · 0:02/);
    assert.match(html, /nadadeira\.svg<\/b> <em>sem crédito<\/em>/);
    assert.match(html, /folha 1 de 1/);
    // roteiro mexido depois do compilar: os tempos do compilado já não valem
    const t = Date.now() / 1000 + 5;
    fs.utimesSync(video.roteiro, t, t);
    assert.equal(listarDesenhos(video).deOnde, 'roteiro');
  }));

// O compilar de cada caso tem de dar o mesmo compilado.json e os mesmos avisos que o esperado (testes/esperado/).
// Protege a regra da casa "não quebre o vídeo de ninguém": mudança no compilar ou nas peças que mexe num vídeo que
// já existia aparece aqui. Mudança de propósito: ATUALIZAR=1 e conferir a diferença no git.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {after, test} from 'node:test';
import {compilar} from '../motor/lib/compilar.mjs';
import {CASOS, conferirEsperado, midiasDoRoteiro, prepararCaso} from './apoio.mjs';

const raizes = [];
after(() => raizes.forEach((r) => fs.rmSync(r, {recursive: true, force: true})));

for (const nome of Object.keys(CASOS)) {
  test(`compilar: ${nome}`, () => {
    const {raiz, video, roteiro} = prepararCaso(nome);
    raizes.push(raiz);
    for (const m of midiasDoRoteiro(roteiro)) fs.writeFileSync(path.join(video.midia, m), '');
    const {compilado, avisos, erros, resumoCta, resumoEstilo} = compilar(video);
    assert.deepEqual(erros, [], `o caso ${nome} não pode ter erro`);
    const diferenca = conferirEsperado(`${nome}.json`, {avisos, resumoCta: resumoCta ?? null, resumoEstilo: resumoEstilo ?? null, compilado});
    assert.equal(diferenca, null, diferenca ?? '');
  });
}

test('compilar: canal.json › animacao avisa o trecho longo sem cena, diagrama ou mapa', () => {
  const {raiz, video, roteiro} = prepararCaso('classico');
  raizes.push(raiz);
  for (const m of midiasDoRoteiro(roteiro)) fs.writeFileSync(path.join(video.midia, m), '');
  // sem a chave no canal, nada muda (nem aviso, nem resumo)
  assert.equal(compilar(video).resumoAnimacao, null);
  video.canal.animacao = {cadaMinutos: 0.25}; // 15 s, no piloto de ~55 s
  const rot = JSON.parse(fs.readFileSync(video.roteiro, 'utf-8'));
  rot.fx = [...(rot.fx ?? []), {tipo: 'cena', em: 20, ate: 26, ambiente: 'mar', atores: []}];
  fs.writeFileSync(video.roteiro, JSON.stringify(rot));
  const r = compilar(video);
  const av = r.avisos.filter((a) => a.startsWith('animação:'));
  assert.deepEqual(r.erros, []);
  assert.equal(av.length, 2, av.join('\n'));
  assert.match(av[0], /^animação: de 0:00 a 0:20 \(0,3 min\) sem trecho animado/);
  assert.match(av[1], /^animação: de 0:26 a /);
  assert.match(r.resumoAnimacao, /^1 trecho\(s\) animado\(s\), \d+% do conteúdo; 2 trecho\(s\) de mais de 0.25 min sem animação$/);
  // o roteiro desliga
  fs.writeFileSync(video.roteiro, JSON.stringify({...rot, animacao: false}));
  const d = compilar(video);
  assert.equal(d.resumoAnimacao, null);
  assert.equal(d.avisos.filter((a) => a.startsWith('animação:')).length, 0);
});

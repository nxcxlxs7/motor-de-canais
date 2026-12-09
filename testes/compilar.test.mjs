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

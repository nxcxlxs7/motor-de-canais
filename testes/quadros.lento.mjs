// Quadros renderizados de verdade (npm run test:quadros; fora do npm test, que é o rápido): 3 por caso, comparados com testes/esperado/quadros/ pela
// semelhança estrutural (SSIM do ffmpeg). Pega o que o compilado não mostra: cor, fonte, posição, contraste.
// Mais lento (um Chrome por caso, ~1 min no total) e precisa de internet (as fontes vêm do Google Fonts).
// A mídia é sintética (o padrão de teste do ffmpeg) e a voz é silêncio: nada disso vai para o repositório.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, test} from 'node:test';
import {compilar} from '../motor/lib/compilar.mjs';
import {ATUALIZAR, ESPERADO, prepararCaso, prepararMidia} from './apoio.mjs';

const QUADROS = {grade: [5.5, 26, 50.5], canal: [5.5, 39.5, 47], classico: [3, 13, 49]};
const MINIMO = 0.97; // SSIM: 1 é igual; o JPEG e o desenho das fontes variam um pouco de máquina para máquina

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-quadros-'));
after(() => fs.rmSync(raiz, {recursive: true, force: true}));

const bancoMidia = path.join(raiz, '_midia');

/** SSIM entre duas imagens (o ffmpeg escreve o resultado no stderr: "... All:0.98 ..."). */
const lerSsim = (a, b) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', a, '-i', b, '-lavfi', 'ssim', '-f', 'null', '-'], {encoding: 'utf-8'});
  return Number(/All:([\d.]+)/.exec(r.stderr ?? '')?.[1] ?? NaN);
};

for (const [nome, segundos] of Object.entries(QUADROS)) {
  test(`quadros: ${nome}`, {timeout: 600_000}, async () => {
    const {video} = prepararCaso(nome, raiz);
    prepararMidia(video, bancoMidia);
    const {erros} = compilar(video);
    assert.deepEqual(erros, []);
    const {contato} = await import('../motor/lib/render.mjs');
    await contato(video, segundos);
    const pasta = path.join(ESPERADO, 'quadros');
    fs.mkdirSync(pasta, {recursive: true});
    const ruins = [];
    for (let i = 0; i < segundos.length; i++) {
      const agora = path.join(video.saida, 'quadros', `q${String(i).padStart(2, '0')}.jpg`);
      const esperado = path.join(pasta, `${nome}-${segundos[i]}s.jpg`);
      if (ATUALIZAR || !fs.existsSync(esperado)) {
        fs.copyFileSync(agora, esperado);
        continue;
      }
      const s = lerSsim(agora, esperado);
      if (!(s >= MINIMO)) {
        const guardado = path.join(os.tmpdir(), `motor-quadro-${nome}-${segundos[i]}s.jpg`);
        fs.copyFileSync(agora, guardado);
        ruins.push(`${nome} em ${segundos[i]} s: SSIM ${s.toFixed(3)} (mínimo ${MINIMO}); o quadro de agora ficou em ${guardado}`);
      }
    }
    assert.deepEqual(ruins, []);
  });
}

// O que cerca o render, sem abrir o Chrome: a tela preta no meio do vídeo pronto (motor/lib/preto.mjs), a pasta pública
// só com a mídia que entra (motor/lib/leve.mjs) e a conferência dos arquivos das peças (motor/lib/compilar.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, test} from 'node:test';
import {ffmpeg} from '../motor/lib/caminhos.mjs';
import {arquivosDaPeca, compilar} from '../motor/lib/compilar.mjs';
import {publicoDoVideo} from '../motor/lib/leve.mjs';
import {acharPretos, avisosDePreto} from '../motor/lib/preto.mjs';
import {prepararCaso, semFfmpeg} from './apoio.mjs';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-render-'));
after(() => fs.rmSync(raiz, {recursive: true, force: true}));

test('tela preta no meio do vídeo: achada mesmo com a legenda por cima', {skip: semFfmpeg}, () => {
  const arq = path.join(raiz, 'filme.mp4');
  // 6 s de padrão, preto de 2 a 2,5 s com uma "legenda" branca embaixo, e o escurecer do começo
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=6', '-vf',
    "drawbox=c=black:t=fill:enable='between(t,2,2.49)+lt(t,0.3)',drawbox=x=200:y=300:w=240:h=20:c=white:t=fill", '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', arq);
  const pretos = acharPretos(arq);
  assert.equal(pretos.length, 2);
  const c = {total: 6, escurecer: {entra: 0.6, sai: [0.7, 0.05]}, fusao: 0.3, fundo: [{src: 'midia/a.mp4', de: 0}, {src: 'midia/b.mp4', de: 1.5}, {src: 'midia/c.mp4', de: 4}]};
  const avisos = avisosDePreto(pretos, c);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /^0:02\.0 a 0:02\.5 \(0,5 s\), no clipe fundo\[1\] b\.mp4$/);
});

test('tela preta de propósito não vira aviso: mergulho na cor do canal e o palco de uma animação entrando', () => {
  const c = {total: 100, escurecer: {entra: 0.6, sai: [0.7, 0.05]}, fusao: 0.3, fundo: [{src: 'midia/a.mp4', de: 0}, {src: 'midia/b.mp4', de: 20, troca: true}], fx: [{tipo: 'diagrama', em: 50, ate: 60}]};
  assert.equal(avisosDePreto([{de: 19.9, ate: 20.1}], c).length, 1);
  assert.deepEqual(avisosDePreto([{de: 19.9, ate: 20.1}], {...c, edicao: {transicao: 'mergulho'}}), []);
  assert.deepEqual(avisosDePreto([{de: 50.2, ate: 50.6}, {de: 59.5, ate: 60}, {de: 99.4, ate: 100}], c), []);
  assert.equal(avisosDePreto([{de: 54, ate: 55}], c).length, 1); // a animação vazia no meio dela
  assert.deepEqual(avisosDePreto([{de: 30, ate: 31}], {total: 90}, 90), ['0:30.0 a 0:31.0 (1,0 s)']); // o vídeo de mapa não tem fundo
});

test('a pasta pública do render leva só a mídia citada nos dados do vídeo; a do Studio, tudo', () => {
  const {video} = prepararCaso('grade', raiz);
  fs.mkdirSync(path.join(video.midia, 'sub'), {recursive: true});
  for (const n of ['usado.mp4', 'sobrou.mp4', 'sub/peixe.svg', 'sub/outro.svg']) fs.writeFileSync(path.join(video.midia, n), 'x');
  const lista = (opcoes) => {
    const p = publicoDoVideo(video, opcoes);
    const pasta = p.dir ?? p.publicDir ?? p.pasta;
    const r = fs.readdirSync(path.join(pasta, 'midia'), {recursive: true}).map((f) => String(f).replaceAll('\\', '/')).filter((f) => f.includes('.') && !f.endsWith('.json')).sort();
    p.limpar();
    return r;
  };
  assert.deepEqual(lista({texto: JSON.stringify({fundo: [{src: 'midia/usado.mp4'}], fx: [{src: 'midia/sub/peixe.svg'}]})}), ['sub/peixe.svg', 'usado.mp4']);
  assert.deepEqual(lista(), ['sobrou.mp4', 'sub/outro.svg', 'sub/peixe.svg', 'usado.mp4']);
});

test('compilar: o clipe trocado por outro com o mesmo nome é medido de novo', {skip: semFfmpeg}, () => {
  const {video, roteiro} = prepararCaso('grade', fs.mkdtempSync(path.join(raiz, 'troca-')));
  const arqDur = path.join(video.gerado, 'midia.json');
  const nome = roteiro.fundo.map((f) => f.midia).find((m) => m?.endsWith('.mp4'));
  const guardada = JSON.parse(fs.readFileSync(arqDur, 'utf-8'))[nome];
  assert.ok(guardada > 0);
  fs.utimesSync(arqDur, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
  fs.mkdirSync(video.midia, {recursive: true});
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:duration=2', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', path.join(video.midia, nome));
  compilar(video);
  assert.equal(Math.round(JSON.parse(fs.readFileSync(arqDur, 'utf-8'))[nome]), 2);
});

test('compilar: o arquivo que uma peça usa precisa existir em midia/ e ter crédito', () => {
  assert.deepEqual(arquivosDaPeca({tipo: 'cena', atores: [{src: 'midia/a.svg', sobre: [{src: 'midia/b.svg'}]}]}), ['midia/a.svg', 'midia/b.svg']);
  const {video, roteiro} = prepararCaso('grade', fs.mkdtempSync(path.join(raiz, 'pecas-')));
  const antes = compilar(video);
  fs.mkdirSync(video.midia, {recursive: true});
  fs.writeFileSync(path.join(video.midia, 'peixe.svg'), '<svg/>');
  const n = roteiro.fx.length;
  roteiro.fx.push({tipo: 'diagrama', em: 1, ate: 3, camadas: [{src: 'midia/peixe.svg'}, {src: 'midia/errado.svg'}, {src: 'peixe.svg'}]});
  fs.writeFileSync(video.roteiro, JSON.stringify(roteiro));
  const {avisos, erros} = compilar(video);
  const novos = avisos.filter((a) => !antes.avisos.includes(a));
  assert.ok(novos.includes(`fx[${n}] diagrama: midia/errado.svg não existe em midia/`), novos.join('\n'));
  assert.ok(novos.some((a) => a.includes('precisa começar com midia/ (use "midia/peixe.svg")')), novos.join('\n'));
  assert.ok(novos.some((a) => /crédito/.test(a) && a.includes('peixe.svg')), novos.join('\n'));
  assert.ok(erros.length >= antes.erros.length + 2);
});

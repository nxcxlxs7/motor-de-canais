// O vídeo de mapa (roteiro.json com "tipo": "mapa"; 10/12/2026), sem rede: o geo com lugares de coordenada fixa e
// formas desenhadas, o compilar (TypeScript, pelo esbuild) contra o esperado, e o plano das imagens de satélite com
// imagens prontas que cobrem a câmera (nada para baixar). A narração é a do piloto de teste (mesmos blocos e marcadores).
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {after, test} from 'node:test';
import {abrirVideo, MOTOR, python} from '../motor/lib/caminhos.mjs';
import {compilarMapa, ehMapa, propsDoMapa} from '../motor/lib/mapa.mjs';
import {conferirEsperado, prepararCaso} from './apoio.mjs';

const raizes = [];
after(() => raizes.forEach((r) => fs.rmSync(r, {recursive: true, force: true})));

/** Um vídeo de mapa curto sobre os blocos do piloto: lugares, formas, câmera e alguns efeitos de cada família. */
const roteiroMapa = (piloto) => {
  const cenas = {
    b1: {cam: [{lugar: 'sp', z: 6, em: 'inicio', dur: 1}], fx: [{tipo: 'etiqueta', lugar: 'sp', em: 'inicio+0.5', ate: 'fim'}]},
    b2: {
      cam: [{lugar: 'rio', z: 7, em: 'despensa', dur: 2}],
      fx: [
        {tipo: 'forma', forma: 'triangulo', em: 'inicio', ate: 'fim', estilo: 'destaque', preencher: 'acento', opac: 0.3},
        {tipo: 'capitulo', num: 1, texto: 'O segredo', em: 'cap1', ate: 'cap1+3.4'},
      ],
    },
    b3: {fx: [{tipo: 'seta', de: 'sp', para: 'rio', em: 'paredes', ate: 'fim'}, {tipo: 'forma', forma: 'via', em: 'paredes+1', ate: 'fim', estilo: 'brilho'}]},
    b4: {
      cam: [{lugar: [-45.2, -21.6], z: 5.6, e: 'linear', em: 'quarenta', dur: 4}],
      fx: [{tipo: 'pontos', lugares: ['sp', 'rio', 'bh'], em: 'quarenta', ate: 'fim'}, {tipo: 'legenda', texto: 'A casa *no tempo*', em: 'hoje', ate: 'fim'}],
    },
    b5: {fx: [{tipo: 'numero', texto: 'R$ 400', sub: 'POR MÊS', em: 'conta', ate: 'fim'}, {tipo: 'animacao', nome: 'nao-existe', em: 'conta+1', ate: 'fim'}]},
    b6: {cam: [{lugar: 'bh', z: 5.5, em: 'fecho', dur: 2}], fx: [{tipo: 'canto', texto: 'FIM', sub: 'TESTE', em: 'fecho', ate: 'fim'}]},
  };
  return {
    tipo: 'mapa',
    titulo: 'Piloto do mapa (teste)',
    voz: piloto.voz,
    inicio: piloto.inicio,
    cauda: piloto.cauda,
    tema: 'canal',
    lugares: {
      sp: {nome: 'São Paulo', lon: -46.63, lat: -23.55},
      rio: {nome: 'Rio de Janeiro', lon: -43.2, lat: -22.91},
      bh: {nome: 'Belo Horizonte', lon: -43.94, lat: -19.92},
    },
    formas: {
      triangulo: {pts: [[-46.63, -23.55], [-43.2, -22.91], [-43.94, -19.92], [-46.63, -23.55]], fechar: true},
      via: {pts: [[-46.63, -23.55], [-45.4, -23.1], [-43.2, -22.91]]},
    },
    beats: piloto.beats.map((b) => ({id: b.id, texto: b.texto, ...cenas[b.id]})),
  };
};

test('mapa: geo sem rede, compilar e o plano das imagens de satélite (vídeo de mapa)', async () => {
  const {raiz, pasta} = prepararCaso('grade');
  raizes.push(raiz);
  const piloto = path.join(pasta, 'videos', 'piloto');
  const dir = path.join(pasta, 'videos', 'mapa');
  fs.mkdirSync(path.join(dir, 'gerado'), {recursive: true});
  fs.copyFileSync(path.join(piloto, 'gerado', 'timeline.json'), path.join(dir, 'gerado', 'timeline.json'));
  fs.writeFileSync(path.join(dir, 'roteiro.json'), JSON.stringify(roteiroMapa(JSON.parse(fs.readFileSync(path.join(piloto, 'roteiro.json'), 'utf-8'))), null, 1));
  const video = abrirVideo(dir);
  assert.equal(ehMapa(video), true);
  assert.equal(ehMapa(abrirVideo(piloto)), false);
  const env = {...process.env, MOTOR_CACHE_MAPA: path.join(raiz, 'cache-mapa')}; // nada no cache do dono

  // geo: lugares com lon/lat e formas com pts não vão à rede
  execFileSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'mapa_geo.py'), dir], {encoding: 'utf-8', env});
  const geo = JSON.parse(fs.readFileSync(path.join(dir, 'gerado', 'geo.json'), 'utf-8'));
  assert.deepEqual(Object.keys(geo.lugares).sort(), ['bh', 'rio', 'sp']);
  assert.equal(geo.formas.triangulo.tipo, 'poligono');
  assert.equal(geo.formas.via.tipo, 'linha');

  // compilar: o mesmo compilado e os mesmos avisos que o esperado
  const {compilado, avisos} = await compilarMapa(video);
  const diferenca = conferirEsperado('mapa.json', {avisos, compilado});
  assert.equal(diferenca, null, diferenca ?? '');
  assert.equal(compilado.musica, 'trilha.wav');
  assert.ok(avisos.some((x) => x.startsWith('animação "nao-existe"')), 'avisa a animação que o motor não tem');
  assert.ok(compilado.sons.every((s) => s.arq.startsWith('sons/') && fs.existsSync(path.join(MOTOR, 'motor', 'assets', s.arq))), 'todo som do mapa existe em motor/assets/sons');

  // mapas: com uma imagem pronta do mundo inteiro em cada nível, a câmera inteira cabe nelas e nada é montado (sem rede)
  const {amostras} = JSON.parse(fs.readFileSync(path.join(dir, 'gerado', 'camera.json'), 'utf-8'));
  assert.ok(amostras.length > 100);
  fs.mkdirSync(path.join(dir, 'gerado', 'mapas'), {recursive: true});
  const prontas = {};
  for (let L = 3; L <= 15; L++) {
    prontas[`mundo${L}`] = {[L]: {arq: `mapas/mundo${L}.jpg`, w: 1, h: 1, x0: 0, y0: 0, x1: 1, y1: 1}};
    fs.writeFileSync(path.join(dir, 'gerado', 'mapas', `mundo${L}.jpg`), '');
  }
  fs.writeFileSync(path.join(dir, 'gerado', 'mapas.json'), JSON.stringify(prontas));
  const saida = execFileSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'mapa_imagens.py'), dir], {encoding: 'utf-8', env});
  assert.match(saida, / 0 nova\(s\); \d+ amostras da câmera em imagens prontas/);
  const mapas = JSON.parse(fs.readFileSync(path.join(dir, 'gerado', 'mapas.json'), 'utf-8'));
  // o nível de cada amostra e, logo depois de uma troca (z abaixo de L - 0,25), também o de baixo, que ainda aparece
  const niveis = new Set(
    amostras.flatMap(([, , , z]) => {
      const L = Math.max(3, Math.min(15, Math.floor(z + 0.5)));
      return z < L - 0.25 && L - 1 >= 3 ? [L, L - 1] : [L];
    }),
  );
  assert.deepEqual(Object.keys(mapas).sort(), [...niveis].map((L) => `mundo${L}`).sort(), 'só ficam as imagens dos níveis que a câmera usa');
  for (const L of [3, 15].filter((n) => !niveis.has(n))) assert.equal(fs.existsSync(path.join(dir, 'gerado', 'mapas', `mundo${L}.jpg`)), false);

  // o render recebe os três
  const props = propsDoMapa(video);
  assert.deepEqual(Object.keys(props), ['compilado', 'geo', 'mapas']);
});

test('mapa: o cache de tiles tem limite e perde primeiro o que não é usado há mais tempo', () => {
  const codigo = `
import os, sys, json, tempfile
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import mapa_sat as ms
d = Path(tempfile.mkdtemp()); ms.CACHE = d
for i in range(10):
    f = d / 's2' / f'{i}.jpg'; f.parent.mkdir(parents=True, exist_ok=True); f.write_bytes(b'x' * 2 ** 20); os.utime(f, (1000 + i, 1000 + i))
ms._do_cache(d / 's2' / '0.jpg')  # o mais velho foi lido agora: passa a ser o mais novo
antes, depois = ms.podar_cache(8 / 1024)  # limite de 8 MB
print(json.dumps({'antes': antes, 'depois': depois, 'ficaram': sorted(p.name for p in (d / 's2').iterdir())}))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.equal(r.antes, 10 * 2 ** 20);
  assert.ok(r.depois <= 8 * 2 ** 20 * 0.8);
  assert.deepEqual(r.ficaram, ['0.jpg', '5.jpg', '6.jpg', '7.jpg', '8.jpg', '9.jpg']);
});

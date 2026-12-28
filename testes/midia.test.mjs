// O download de mídia (motor/py/midia.py), sem rede: os "candidatos" são arquivos do disco. O clipe sai pronto para o
// render, o crédito de um arquivo não vai para outro, a folha enxerga os vídeos ainda em produção no canal e a recusa do
// Commons não passa por "não há foto".
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {after, test} from 'node:test';
import {ffmpeg, MOTOR, python} from '../motor/lib/caminhos.mjs';
import {semFfmpeg} from './apoio.mjs';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-midia-'));
after(() => fs.rmSync(raiz, {recursive: true, force: true}));
const PY = path.join(MOTOR, 'motor', 'py');
const gravar = (arq, dados) => {
  fs.mkdirSync(path.dirname(arq), {recursive: true});
  fs.writeFileSync(arq, JSON.stringify(dados));
};
const sonda = (arq, ...o) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', ...o, '-of', 'csv=p=0', arq], {encoding: 'utf-8'}).trim();
const rodarPy = (codigo, ...args) => JSON.parse(execFileSync(python(), ['-X', 'utf8', '-c', `import json, sys\nsys.path.insert(0, ${JSON.stringify(PY)})\nimport midia\n${codigo}`, ...args], {encoding: 'utf-8'}).trim().split('\n').pop());

const video = path.join(raiz, 'videos', 'novo');
const bruto = path.join(raiz, 'bruto.mp4');
if (!semFfmpeg) ffmpeg('-f', 'lavfi', '-i', 'testsrc=size=2560x1440:rate=25:duration=4', '-f', 'lavfi', '-i', 'sine=duration=4', '-c:v', 'libx264', '-bf', '3', '-g', '250', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', bruto);
const cand = (n) => ({id: n, url: pathToFileURL(bruto).href, autor: `autor ${n}`, pagina: `https://www.pexels.com/video/${n}/`, licenca: 'Pexels License'});
gravar(path.join(video, 'gerado', 'candidatos', 'praia.json'), {busca: 'beach', fonte: 'pexels', tipo: 'video', candidatos: [cand(1), cand(2)]});
const baixar = (...a) => spawnSync(python(), ['-I', path.join(PY, 'midia.py'), 'baixar', video, 'praia', ...a], {encoding: 'utf-8'});
const creditos = () => JSON.parse(fs.readFileSync(path.join(video, 'midia', 'creditos.json'), 'utf-8'));

test('o clipe baixado sai pronto para o render: sem B-frames, 1920 px, sem som e um quadro inteiro por segundo', {skip: semFfmpeg}, () => {
  const r = baixar('0');
  assert.equal(r.status, 0, r.stderr);
  const arq = path.join(video, 'midia', 'praia-0.mp4');
  assert.equal(sonda(arq, '-show_entries', 'stream=codec_name,width,has_b_frames'), 'h264,1920,0');
  assert.equal(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', arq], {encoding: 'utf-8'}).trim(), 'video');
  assert.ok(sonda(arq, '-skip_frame', 'nokey', '-show_entries', 'frame=pts_time').split('\n').length >= 4);
  assert.deepEqual(fs.readdirSync(path.join(video, 'midia')).sort(), ['creditos.json', 'praia-0.mp4']);
});

test('nome ocupado por outra mídia: o crédito do arquivo velho fica, e o novo ganha o número livre', {skip: semFfmpeg}, () => {
  assert.match(baixar('0').stdout, /já está baixado/);
  const r = baixar('1'); // na folha é a segunda opção, mas o nome praia-0.mp4 já é da primeira
  assert.match(r.stdout, /praia-0\.mp4 já é de outra mídia; esta vai para praia-1\.mp4/);
  assert.equal(creditos()['praia-0.mp4'].pagina, cand(1).pagina);
  assert.equal(creditos()['praia-1.mp4'].pagina, cand(2).pagina);
});

test('a folha marca o que já saiu e o que está num vídeo ainda em produção', () => {
  const c = (pagina) => ({fonte: 'pexels', pagina});
  gravar(path.join(raiz, 'variedade.json'), {videos: [{id: 'antigo', midia: [{arquivo: 'a.mp4', pagina: 'p-antigo'}]}, {id: 'novo', midia: [{pagina: 'p-meu'}]}]});
  gravar(path.join(raiz, 'videos', 'comroteiro', 'midia', 'creditos.json'), {'usado.mp4': c('p-usado'), 'sobrou.mp4': c('p-sobrou')});
  gravar(path.join(raiz, 'videos', 'comroteiro', 'roteiro.json'), {fundo: [{midia: 'usado.mp4'}]});
  gravar(path.join(raiz, 'videos', 'semroteiro', 'midia', 'creditos.json'), {'x.mp4': c('p-x')});
  const u = rodarPy('from pathlib import Path\nprint(json.dumps(midia.ja_usados(Path(sys.argv[1]))))', video);
  assert.deepEqual(u, {'p-antigo': ['antigo'], 'p-usado': ['comroteiro'], 'p-x': ['semroteiro']});
});

test('o Commons que recusa numa resposta 200 é tentado de novo e, se seguir recusando, vira erro', () => {
  const r = rodarPy(`
midia.time.sleep = lambda s: None
respostas = [{"error": {"code": "ratelimited", "info": "calma"}}, {"query": {"pages": {}}}]
midia.get_json = lambda url, h=None: respostas.pop(0)
boa = midia.commons("x")
midia.get_json = lambda url, h=None: {"error": {"code": "ratelimited", "info": "calma"}}
try:
    midia.commons("x")
    parou = None
except SystemExit as e:
    parou = str(e)
print(json.dumps([boa, parou]))`);
  assert.deepEqual(r[0], {query: {pages: {}}});
  assert.match(r[1], /recusou a busca \(ratelimited/);
});

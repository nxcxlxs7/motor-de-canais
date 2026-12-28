// A capa (motor/py/capa.py): a seta, a faixa e o selo entram onde se pede, avisam quando tapam o texto ou a duração do
// YouTube, e a capa que não pede nada disso sai igual à de antes. Fonte: a que houver na máquina (sem rede).
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, test} from 'node:test';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-capa-'));
after(() => fs.rmSync(raiz, {recursive: true, force: true}));
const video = path.join(raiz, 'peixe');
fs.mkdirSync(video);
const py = (codigo, ...args) => execFileSync(python(), ['-X', 'utf8', '-c', codigo, ...args], {encoding: 'utf-8'}).trim();
py("import sys\nfrom PIL import Image\nImage.new('RGB', (1280, 720), (0, 0, 0)).save(sys.argv[1])", path.join(video, 'base.png'));
const fonte = py("import sys\nsys.path.insert(0, sys.argv[1])\nimport capa\nprint(next((str(a) for n in ('Impact', 'Arial', 'DejaVuSans') if (a := capa.fonte_local(n))), ''))", path.join(MOTOR, 'motor', 'py'));
const fazer = (...versoes) => {
  fs.writeFileSync(path.join(video, 'capa.json'), JSON.stringify({imagem: 'base.png', linhas: ['OLHE', 'AQUI.'], texto: 'esquerda', ...(fonte ? {fonte} : {}), versoes}));
  return spawnSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'capa.py'), video], {encoding: 'utf-8'});
};
const pixel = (n, ...pontos) => JSON.parse(py("import json, sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert('RGB')\nprint(json.dumps([im.getpixel(tuple(p)) for p in json.loads(sys.argv[2])]))", path.join(video, 'saida', `CapaPeixe${n}.png`), JSON.stringify(pontos)));
const VERMELHO = [230, 30, 36];

test('capa: a seta aponta de um ponto ao outro, com curva e borda; a faixa e o selo vão para os cantos', {skip: !fonte && 'esta máquina não tem fonte conhecida'}, () => {
  const r = fazer({}, {seta: {de: [400, 500], ate: [800, 500], curva: 0, borda: 6}}, {seta: [{de: [400, 500], ate: [800, 500], curva: -0.5, cor: '#FFD400'}]}, {faixa: 'SEIS QUARTOS', selo: {texto: 'FRANCE', cor: '#0000FF'}});
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /4 capa\(s\), 0 aviso\(s\)/);
  assert.deepEqual(pixel(1, [600, 500], [60, 690], [1240, 40]), [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  const [meio, alem, borda] = pixel(2, [600, 500], [830, 500], [760, 500 + 34]);
  assert.deepEqual(meio, VERMELHO);
  assert.deepEqual(alem, [0, 0, 0]);
  assert.ok(borda[1] > 150 || borda[0] < 40, String(borda)); // fora do corpo: a borda branca ou o fundo
  const [reto, arco] = pixel(3, [600, 500], [600, 400]);
  assert.deepEqual(reto, [0, 0, 0]);
  assert.deepEqual(arco, [255, 212, 0]); // curva negativa, indo para a direita: a barriga fica em cima
  const [faixa, selo] = pixel(4, [36, 660], [1244, 60]);
  assert.deepEqual(faixa, VERMELHO);
  assert.deepEqual(selo, [0, 0, 255]);
});

test('capa: a frase que já está em capa de outro vídeo do canal é avisada, e a memória fica na pasta do canal', {skip: !fonte && 'esta máquina não tem fonte conhecida'}, () => {
  const canal = path.join(raiz, 'canal');
  const capa = (id, linhas, ...rapida) => {
    const dir = path.join(canal, 'videos', id);
    fs.mkdirSync(dir, {recursive: true});
    fs.copyFileSync(path.join(video, 'base.png'), path.join(dir, 'base.png'));
    if (linhas) fs.writeFileSync(path.join(dir, 'capa.json'), JSON.stringify({imagem: 'base.png', ...(fonte ? {fonte} : {}), versoes: linhas.map((l) => ({linhas: l}))}));
    const r = spawnSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'capa.py'), dir, ...rapida], {encoding: 'utf-8'});
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  const memoria = () => JSON.parse(fs.readFileSync(path.join(canal, 'capas.json'), 'utf-8')).capas.map((c) => [c.video, c.frases]);
  fs.mkdirSync(canal);
  fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify(fonte ? {capa: {fonte}} : {}));
  assert.match(capa('um', [["N’ENTREZ", '*PAS !*'], ['IL ÉCOUTE']]), /2 capa\(s\), 0 aviso\(s\)/);
  assert.match(capa('um', [["N’ENTREZ", 'PAS !']]), /0 aviso\(s\)/); // rodar de novo não conta como outra vez
  assert.deepEqual(memoria(), [['um', ["n'entrez pas"]]]); // a versão que saiu do capa.json sai da memória
  assert.match(capa('dois', [["N'entrez pas."]]), /"n'entrez pas" já está numa capa de um: na 2ª vez/);
  assert.match(capa('tres', null, 'base.png', "N'ENTREZ PAS"), /já está em capas de 2 vídeos do canal \(um, dois\): troque a frase/);
  capa('tres', null, 'base.png', 'QUI VIENT ?');
  assert.deepEqual(memoria()[2], ['tres', ["n'entrez pas", 'qui vient']]); // uma versão pela linha de comando soma
  fs.writeFileSync(path.join(canal, 'capas.json'), '{quebrado');
  assert.match(capa('quatro', [['OLHE']]), /não consegui ler/);
  assert.equal(fs.readFileSync(path.join(canal, 'capas.json'), 'utf-8'), '{quebrado'); // não passa por cima do que não leu
  assert.ok(!fs.existsSync(path.join(raiz, 'capas.json'))); // fora de um canal, nada é gravado
});

test('capa: avisa o que tapa o texto ou a duração, e recusa chave errada', {skip: !fonte && 'esta máquina não tem fonte conhecida'}, () => {
  const r = fazer({faixa: {texto: 'ÇA MARCHE ?', lugar: 'baixo-direita'}, selo: {texto: '2026', posicao: [150, 110]}});
  assert.match(r.stdout, /faixa no canto de baixo à direita/);
  assert.match(r.stdout, /selo em cima do texto/);
  assert.match(fazer({seta: {de: [1, 1], para: [9, 9]}}).stderr, /chave desconhecida na seta: para/);
  assert.match(fazer({seta: {de: [100, 100]}}).stderr, /precisa de "de" e "ate"/);
  assert.match(fazer({selo: {cor: '#FFFFFF'}}).stderr, /selo sem texto/);
});

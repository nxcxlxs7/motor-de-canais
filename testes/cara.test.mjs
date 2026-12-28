// A cara do canal (0.2.14; docs/CARA.md): nomes, combinações prontas, comparação entre canais, trocas de assunto e música.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {caraDe, CARAS, comparar, conferirCara, EDICAO_PADRAO, edicaoDoVideo, EDICOES, LIMITE, marcarTrocas, MOLDE_PADRAO, MOLDES, moldeDaMarca, MUSICA_PADRAO, MUSICAS, sugerir, vizinhos} from '../motor/lib/cara.mjs';
import {compilar} from '../motor/lib/compilar.mjs';
import {midiasDoRoteiro, prepararCaso} from './apoio.mjs';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-cara-'));
after(() => fs.rmSync(raiz, {recursive: true, force: true}));
const VARANDA = {marca: {nome: 'A', simbolo: null, molde: CARAS.varanda.molde}, musica: CARAS.varanda.musica, edicao: CARAS.varanda.edicao, tema: {cores: {base: '#3A1420', destaque: '#E9A03B'}, fontes: {titulo: 'Bitter'}}};
const CLASSICO = {marca: {nome: 'B', simbolo: {tipo: 'iniciais', texto: 'B'}}, tema: {cores: {base: '#0E1B2E', destaque: '#FF7A1A'}, fontes: {titulo: 'Barlow'}}};

/** Um caso da fixture com a mídia vazia (o compilar só confere se os arquivos existem). */
const preparar = (pasta) => {
  const {video, roteiro} = prepararCaso('classico', path.join(raiz, pasta));
  for (const m of midiasDoRoteiro(roteiro)) fs.writeFileSync(path.join(video.midia, m), '');
  return video;
};

test('cara: sem "edicao" no canal nem no roteiro, o compilado não muda', () => {
  assert.equal(edicaoDoVideo({}, {}), null);
  assert.equal(edicaoDoVideo({edicao: {legenda: 'caixa'}}, {edicao: false}), null);
  const {compilado} = compilar(preparar('sem'));
  assert.equal('edicao' in compilado, false);
  assert.ok(compilado.fundo.every((p) => !('troca' in p)));
});

test('cara: o roteiro troca só a parte que disser; nome errado avisa e fica na versão de sempre', () => {
  const av = [];
  const e = edicaoDoVideo({edicao: {legenda: 'caixa', caixa: 'papel'}}, {edicao: {legenda: 'limpa'}}, av);
  assert.deepEqual(e, {...EDICAO_PADRAO, legenda: 'limpa', caixa: 'papel'});
  assert.deepEqual(av, []);
  assert.deepEqual(edicaoDoVideo({edicao: {caixa: 'neon', moldura: 'x'}}, {}, av), EDICAO_PADRAO);
  assert.match(av[0], /versão "neon" é desconhecida/);
  assert.match(av[1], /"moldura" é desconhecida/);
  assert.deepEqual(moldeDaMarca({molde: {selo: 'cheio', banner: 'neon'}}, []), {selo: 'cheio'});
  assert.equal(moldeDaMarca({}), null);
});

test('cara: a tabela das versões é a mesma do kit (edicao.ts e marca.tsx)', async () => {
  const edicao = fs.readFileSync(path.join(MOTOR, 'motor/remotion/kit/edicao.ts'), 'utf-8');
  const tipo = /export type Edicao = \{([\s\S]*?)\n\};/.exec(edicao)[1];
  for (const [parte, versoes] of Object.entries(EDICOES)) {
    const linha = new RegExp(`\\n\\s*${parte}: (.+);`).exec(tipo)[1];
    assert.deepEqual([...linha.matchAll(/'(\w+)'/g)].map((m) => m[1]), Object.keys(versoes), parte);
  }
  const marca = /export type MoldeMarca = \{(.+)\};/.exec(fs.readFileSync(path.join(MOTOR, 'motor/remotion/kit/marca.tsx'), 'utf-8'))[1];
  for (const [parte, versoes] of Object.entries(MOLDES)) {
    const trecho = new RegExp(`${parte}\\?: ([^;]+)`).exec(marca)[1];
    assert.deepEqual([...trecho.matchAll(/'(\w+)'/g)].map((m) => m[1]), Object.keys(versoes), parte);
  }
  // o padrão do kit é a 1ª versão de cada parte
  const {buildSync} = await import('esbuild');
  const saida = path.join(raiz, 'edicao.mjs');
  buildSync({entryPoints: [path.join(MOTOR, 'motor/remotion/kit/edicao.ts')], bundle: true, format: 'esm', platform: 'node', outfile: saida, logLevel: 'error', jsx: 'automatic'});
  const {ED, aplicarEdicao, emCaixa, tintas} = await import(pathToFileURL(saida).href);
  aplicarEdicao(null);
  assert.deepEqual({...ED}, {...EDICAO_PADRAO, ativa: false});
  const antiga = {backgroundColor: 'rgba(12,20,34,0.9)', padding: '14px 26px'};
  assert.equal(emCaixa('titulo', antiga), antiga); // na de sempre, o estilo volta sem mexer
  // em todas as versões, as letras da caixa se leem (3:1 ou mais) com uma cor viva clara e uma escura
  for (const caixa of Object.keys(EDICOES.caixa)) {
    aplicarEdicao({caixa});
    for (const cor of ['#5CE1E6', '#8E2A4A', '#F2B233']) {
      for (const papel of ['titulo', 'painel', 'rotulo']) {
        const t = tintas(papel, cor);
        assert.match(t.forte, /^#/, `${caixa} ${papel}`);
        if (caixa === 'papel') assert.equal(t.clara, false);
      }
    }
  }
});

test('cara: combinações prontas com nomes que existem e diferentes entre si', () => {
  for (const [nome, c] of Object.entries(CARAS)) {
    const av = [];
    assert.deepEqual(Object.keys(edicaoDoVideo({edicao: c.edicao}, {}, av)), Object.keys(EDICOES), nome);
    assert.deepEqual(Object.keys(moldeDaMarca({molde: c.molde}, av)), Object.keys(MOLDES), nome);
    assert.deepEqual(av, [], nome);
    assert.ok(MUSICAS[c.musica], `${nome}: música ${c.musica}`);
  }
  const caras = Object.entries(CARAS).map(([nome, c]) => caraDe({marca: {nome, molde: c.molde}, musica: c.musica, edicao: c.edicao}));
  caras.forEach((a, i) => caras.slice(i + 1).forEach((b) => assert.ok(comparar(a, b).edicao.pct < LIMITE, `${a.nome} × ${b.nome}`)));
  assert.deepEqual([CARAS.classica.musica, CARAS.classica.edicao, CARAS.classica.molde], [MUSICA_PADRAO, EDICAO_PADRAO, MOLDE_PADRAO]);
});

test('cara: canais sem as chaves novas saem parecidos; com uma combinação distante, não', () => {
  const outro = {marca: {nome: 'C'}, tema: {cores: {base: '#061A2C', destaque: '#5CE1E6'}, fontes: {titulo: 'Anton'}}};
  const canais = [{cara: caraDe(CLASSICO)}];
  assert.equal(conferirCara(outro, canais).parecida, true); // cores longe, mas a edição é 100% igual
  const r = conferirCara(VARANDA, canais);
  assert.equal(r.parecida, false, r.linhas.join('\n'));
  // só a cor de fundo muda de leve: continua a mesma marca
  assert.ok(comparar(caraDe(CLASSICO), caraDe({...CLASSICO, tema: {...CLASSICO.tema, cores: {base: '#0F1B2D', destaque: '#FF7A1A'}}})).marca.pct > 90);
  assert.equal(sugerir(canais).at(-1).nome, 'classica');
});

test('cara: os canais vizinhos são lidos da pasta, menos o próprio e os sem marca', () => {
  const pasta = path.join(raiz, 'projetos');
  for (const [n, j] of Object.entries({a: CLASSICO, b: VARANDA, c: {nome: 'sem marca'}})) {
    fs.mkdirSync(path.join(pasta, n), {recursive: true});
    fs.writeFileSync(path.join(pasta, n, 'canal.json'), JSON.stringify(j));
  }
  fs.mkdirSync(path.join(pasta, 'd'));
  fs.writeFileSync(path.join(pasta, 'd', 'canal.json'), '{quebrado');
  assert.deepEqual(vizinhos({raiz: pasta}).map((v) => path.basename(v.pasta)), ['a', 'b']);
  assert.deepEqual(vizinhos({raiz: pasta, menos: path.join(pasta, 'a')}).map((v) => path.basename(v.pasta)), ['b']);
});

test('cara: a transição do canal entra no plano que começa junto com o bloco, um por bloco', () => {
  const fundo = [{de: 0}, {de: 9.7}, {de: 10.2}, {de: 15}, {de: 20.9}, {de: 30.1}];
  assert.equal(marcarTrocas(fundo, [{inicio: 0.4}, {inicio: 10}, {inicio: 20}, {inicio: 30}]), 2);
  assert.deepEqual(fundo.map((p) => !!p.troca), [false, false, true, false, false, true]);
});

test('cara: a edição e o molde do canal chegam ao compilado', () => {
  const video = preparar('com');
  video.canal.edicao = {caixa: 'papel', transicao: 'cortina'};
  video.canal.marca = {...(video.canal.marca ?? {}), nome: 'Teste', molde: {fundo: 'claro'}};
  const {compilado, erros} = compilar(video);
  assert.deepEqual(erros, []);
  assert.deepEqual(compilado.edicao, {...EDICAO_PADRAO, caixa: 'papel', transicao: 'cortina'});
  assert.ok(compilado.fundo.some((p) => p.troca));
  assert.deepEqual(compilado.fx.find((f) => f.tipo === 'telafinal').marca.molde, {fundo: 'claro'});
  assert.equal('encaixe' in compilado.fx.find((f) => f.tipo === 'telafinal'), false); // sem cta.encaixe, a tela final é a de antes
  video.canal.cta = {...video.canal.cta, encaixe: 'youtube'};
  assert.equal(compilar(video).compilado.fx.find((f) => f.tipo === 'telafinal').encaixe, 'youtube');
  video.canal.cta = {...video.canal.cta, encaixe: 'tiktok'};
  assert.ok(compilar(video).erros.some((e) => e.includes('cta.encaixe: "tiktok" não existe')));
});

test('cara: o novo-canal recusa a marca parecida e leva música, edição e molde para o canal.json', () => {
  const marca = path.join(raiz, 'marca.json');
  fs.writeFileSync(marca, JSON.stringify({nome: 'Canal de teste', simbolo: {tipo: 'iniciais', texto: 'CT'}, tema: VARANDA.tema, molde: VARANDA.marca.molde, musica: 'varanda', edicao: {...VARANDA.edicao, _nota: 'x'}}));
  const canais = path.join(raiz, 'canais');
  const criar = (nome) => spawnSync(process.execPath, [path.join(MOTOR, 'bin/novo-canal.mjs'), path.join(canais, nome), '--nome', 'Canal de teste', '--idioma', 'pt-BR', '--marca', marca, '--sem-git'], {encoding: 'utf-8', env: {...process.env, MOTOR_CANAIS: canais}});
  fs.mkdirSync(canais, {recursive: true});
  const pasta = path.join(canais, 'um');
  const r = criar('um'); // nenhum vizinho: cria
  assert.equal(r.status, 0, r.stderr);
  const canal = JSON.parse(fs.readFileSync(path.join(pasta, 'canal.json'), 'utf-8'));
  assert.deepEqual([canal.musica, canal.edicao, canal.marca.molde], ['varanda', VARANDA.edicao, VARANDA.marca.molde]);
  const igual = criar('dois'); // a mesma marca: recusa, sem deixar pasta
  assert.equal(igual.status, 1);
  assert.match(igual.stderr, /PARECIDA\s+de Canal de teste/);
  assert.equal(fs.existsSync(path.join(canais, 'dois')), false);
});

test('cara: o novo-canal copia a música pronta para o canal; sem o arquivo, não cria', () => {
  const pastaMarca = path.join(raiz, 'pronta');
  const canais = path.join(raiz, 'canais-pronta');
  fs.mkdirSync(path.join(pastaMarca, 'som'), {recursive: true});
  fs.mkdirSync(canais, {recursive: true});
  const marca = path.join(pastaMarca, 'marca.json');
  fs.writeFileSync(marca, JSON.stringify({nome: 'Pronta', simbolo: {tipo: 'iniciais', texto: 'P'}, musica: {arquivo: 'som/calma.mp3', credito: 'teste'}}));
  const criar = () => spawnSync(process.execPath, [path.join(MOTOR, 'bin/novo-canal.mjs'), path.join(canais, 'um'), '--nome', 'Pronta', '--idioma', 'sv-SE', '--marca', marca, '--sem-git'], {encoding: 'utf-8', env: {...process.env, MOTOR_CANAIS: canais}});
  const falta = criar();
  assert.equal(falta.status, 1);
  assert.match(falta.stderr, /não achei a música som\/calma.mp3/);
  assert.equal(fs.existsSync(path.join(canais, 'um')), false);
  fs.writeFileSync(path.join(pastaMarca, 'som', 'calma.mp3'), 'x');
  const r = criar();
  assert.equal(r.status, 0, r.stderr);
  const canal = JSON.parse(fs.readFileSync(path.join(canais, 'um', 'canal.json'), 'utf-8'));
  assert.deepEqual(canal.musica, {arquivo: 'trilha/calma.mp3', credito: 'teste'});
  assert.deepEqual([canal.musicaAbaixoDaVoz, canal.musicaForaDaVoz], [30, true]);
  assert.ok(fs.existsSync(path.join(canais, 'um', 'trilha', 'calma.mp3')));
  assert.equal(caraDe(canal).musica, 'calma');
});

test('música: a tabela, o tom e o andamento; cada música toca, no volume certo e diferente por vídeo', () => {
  const codigo = `
import sys, json
sys.path.insert(0, ${JSON.stringify(path.join(MOTOR, 'motor', 'py'))})
import numpy as np, musica as M
r = {}
for n, m in M.tabela().items():
    if m.get("antiga"): continue
    a = M.tocar(M.escolher(n), 10.0, {}, "video-1"); c = M.tocar(M.escolher(n), 10.0, {}, "video-2")
    r[n] = [bool(np.array_equal(a, c)), round(M.lufs(a), 1), float(np.abs(a).max())]
x = [M.tocar(M.escolher("varanda"), 6.0, {}, "video-1") for _ in range(2)]
erros = []
for ruim in ("xote", {"nome": "varanda", "andamento": 300}, {"nome": "varanda", "tom": "H"}):
    try: M.escolher(ruim); erros.append(None)
    except ValueError as e: erros.append(str(e))
print(json.dumps({"r": r, "mesma": bool(np.array_equal(*x)), "erros": erros, "padrao": M.escolher(None)["nome"], "tom": M.escolher({"nome": "varanda", "tom": "A"})["tom"]}))`;
  const s = JSON.parse(execFileSync(python(), ['-I', '-c', codigo], {encoding: 'utf-8'}));
  assert.equal(s.padrao, MUSICA_PADRAO);
  assert.equal(s.tom, 'A');
  assert.ok(s.erros.every((e) => typeof e === 'string'), JSON.stringify(s.erros));
  assert.deepEqual(Object.keys(s.r), Object.keys(MUSICAS).filter((m) => !MUSICAS[m].antiga));
  assert.ok(s.mesma, 'a mesma música no mesmo vídeo');
  for (const [n, [igual, lufs, pico]] of Object.entries(s.r)) {
    assert.ok(!igual, `${n}: outra gravação em outro vídeo`);
    assert.ok(lufs > -18.5 && lufs < -13.5 && pico < 0.99, `${n}: ${lufs} LUFS, pico ${pico}`);
  }
});

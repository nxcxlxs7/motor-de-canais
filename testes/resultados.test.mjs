// O registro de testes do canal (motor/lib/resultados.mjs e bin/resultados.mjs), sem rede.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {erroNoTeste, feitoDaPasta, julgar, juntarFeito, juntarLeitura, lerRegistro, noMarco, PECAS, placar, porMudanca, registrarFeito, semDataExata} from '../motor/lib/resultados.mjs';

const DIA = 864e5;
const T0 = Date.parse('2026-11-01T18:00:00Z');
const em = (dias) => new Date(T0 + dias * DIA).toISOString();
/** Vídeo publicado no dia `pub`, lido todo dia até `ate`, com `v` views por dia de vida. */
const video = (id, pub, v, ate, teste) => ({id, titulo: `Vídeo ${id}`, youtube: `${id}xxxxxxxxxxx`.slice(0, 11), publicado: em(pub), exata: true, ...(teste !== undefined ? {teste} : {}),
  leituras: Array.from({length: ate + 1}, (_, d) => ({em: em(pub + d + 0.25), views: Math.round(v * (d + 0.25))}))});
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'registro-'));

test('registro: o "teste" do pauta.json é uma peça só, com o que mudou', () => {
  for (const vale of [null, undefined, false, {peca: 'duracao', mudou: '25 min em vez de 16'}]) assert.equal(erroNoTeste(vale), null);
  assert.match(erroNoTeste('duracao'), /"peca"/);
  assert.match(erroNoTeste({peca: 'voz', mudou: 'x'}), /assunto, roteiro, duracao, titulo, capa/);
  assert.match(erroNoTeste({peca: ['titulo', 'capa'], mudou: 'x'}), /duas ao mesmo tempo/);
  assert.match(erroNoTeste({peca: 'toString', mudou: 'x'}), /uma só destas/); // nome herdado do objeto não vale
  assert.match(erroNoTeste({peca: 'capa', mudou: ' '}), /o que mudou/);
});

test('registro: as views no marco saem das leituras em volta dele, nunca de uma longe', () => {
  const v = video('a', 0, 1000, 8);
  assert.equal(noMarco(v, 2), 2000); // entre a leitura de 1,25 e a de 2,25 dias
  assert.equal(noMarco(v, 7), 7000);
  assert.equal(noMarco(v, 28), null); // ainda não chegou lá
  const com = (ls) => ({...v, leituras: ls.map(([d, views]) => ({em: em(d), views}))});
  assert.equal(noMarco(com([[2, 500]]), 2), 500); // na hora certa, basta uma
  assert.equal(noMarco(com([[5, 5000]]), 2), null); // só depois
  assert.equal(noMarco(com([[0.5, 100], [2.5, 900]]), 2), null); // a de antes está longe demais
  assert.equal(noMarco(com([[1, 100], [3, 300]]), 2), 200);
  assert.equal(noMarco({...v, exata: false}, 2), null); // com a data aproximada da lista, a idade não vale
});

test('registro: o vídeo se compara com os outros na mesma idade', () => {
  const comuns = [0, 1, 2, 3, 4].map((i) => video(`v${i}`, i, 100, 8));
  const bom = video('bom', 6, 300, 8);
  const novo = video('novo', 9, 300, 2); // só tem o marco de 2 dias
  const videos = [...comuns, bom, novo, video('ruim', 7, 40, 8)];
  assert.deepEqual((({resultado, marco, razao}) => ({resultado, marco, razao}))(julgar(videos, bom)), {resultado: 'rendeu', marco: 7, razao: 3});
  assert.deepEqual((({resultado, marco}) => ({resultado, marco}))(julgar(videos, novo)), {resultado: 'rendeu', marco: 2});
  assert.equal(julgar(videos, videos[7]).resultado, 'fraco');
  assert.equal(julgar(videos, comuns[0]).resultado, 'igual');
  assert.equal(julgar([...comuns.slice(0, 4), bom], bom).resultado, 'cedo'); // 4 vizinhos não bastam
  assert.equal(julgar(videos, {...bom, leituras: [bom.leituras[0]]}).resultado, 'cedo');
  // canal de altos e baixos: 3× a mediana, mas só acima de 60% dos vizinhos, é o de sempre
  const altos = [100, 100, 100, 9000, 9000].map((v, i) => video(`a${i}`, i, v, 8));
  const medio = video('medio', 6, 300, 8);
  assert.deepEqual((({resultado, razao}) => ({resultado, razao}))(julgar([...altos, medio], medio)), {resultado: 'igual', razao: 3});
});

test('registro: a mudança vira sugestão de regra com dois que renderam, nunca com um só nem com duas mudanças diferentes', () => {
  const comuns = [0, 1, 2, 3, 4, 5].map((i) => video(`v${i}`, i, 100, 8));
  const longo = (id, pub, v, mudou = '25 min') => video(id, pub, v, 8, {peca: 'duracao', mudou});
  const duracao = (vs) => porMudanca([...comuns, ...vs])[0];
  assert.match(duracao([longo('l1', 6, 300)]).conclusao, /rendeu uma vez: repita/);
  assert.match(duracao([longo('l1', 6, 300), longo('l2', 7, 300)]).conclusao, /rendeu 2 vezes: proponha ao dono/);
  assert.match(duracao([longo('l1', 6, 300), longo('l2', 7, 30)]).conclusao, /os dois resultados/);
  assert.match(duracao([longo('l1', 6, 30), longo('l2', 7, 30)]).conclusao, /fraco 2 vezes/);
  assert.match(duracao([longo('l1', 6, 30)]).conclusao, /fraco uma vez/);
  assert.match(duracao([longo('l1', 6, 300), longo('l2', 7, 300, '25 MIN.')]).conclusao, /rendeu 2 vezes/); // a mesma mudança, escrita com outra pontuação
  assert.deepEqual(porMudanca([...comuns, longo('l1', 6, 300), longo('l2', 7, 300, '8 min')]).map((x) => x.rendeu), [1, 1]);
  assert.equal(duracao([longo('l1', 6, 100)]).conclusao, 'não mudou o resultado');
  assert.equal(duracao([{...longo('l1', 6, 100), leituras: []}]).conclusao, 'cedo para dizer');
  assert.deepEqual(porMudanca(comuns), []); // sem teste, sem seção
});

test('registro: a leitura do canal casa com o que o render gravou e não duplica', () => {
  const videos = [];
  juntarFeito(videos, {id: 'jardim', titulo: 'O jardim que cabe na varanda', duracao: 900, teste: {peca: 'assunto', mudou: 'primeiro de jardim'}, youtube: undefined});
  const memoria = {videos: [{id: 'horta', titulo: 'A horta', youtube: 'HORTAHORTA1'}]};
  const ts = T0 / 1000;
  const lista = [{id: 'JARDIMJARD1', titulo: 'O jardim que cabe na varanda', views: 10, ts}, {id: 'HORTAHORTA1', titulo: 'The garden', views: 20, ts}, {id: 'SEMVIEWSSS1', titulo: 'Outro', views: null, ts}];
  assert.equal(juntarLeitura(videos, lista, em(1), memoria), 2); // o jardim já estava
  assert.deepEqual(videos.map((v) => [v.id, v.youtube, v.leituras.length]), [['jardim', 'JARDIMJARD1', 1], ['horta', 'HORTAHORTA1', 1], ['SEMVIEWSSS1', 'SEMVIEWSSS1', 0]]);
  assert.equal(videos[1].titulo, 'A horta'); // o título do canal, não o traduzido pelo YouTube
  assert.deepEqual(semDataExata(videos, em(1)).length, 3);
  Object.assign(videos[0], {publicado: em(0.1), exata: true});
  juntarLeitura(videos, lista, em(2), memoria);
  assert.equal(videos.length, 3);
  assert.equal(videos[0].publicado, em(0.1)); // a data exata não volta a ser a aproximada
  // o render de novo não apaga as leituras nem o teste; depois de 35 dias, só a última leitura fica
  juntarFeito(videos, {id: 'jardim', titulo: 'O jardim que cabe na varanda', duracao: 910, teste: undefined});
  assert.equal(videos[0].teste.peca, 'assunto');
  assert.equal(videos[0].duracao, 910);
  for (const d of [40, 41, 42]) juntarLeitura(videos, lista.map((x) => ({...x, views: d})), em(d), memoria);
  assert.deepEqual(videos[0].leituras.map((l) => l.views), [10, 10, 42]);
  assert.deepEqual(placar(videos).linhas.map((l) => l.id).sort(), ['SEMVIEWSSS1', 'horta', 'jardim']);
});

test('registro: o render grava o que o vídeo fez, e os comandos anotar e studio funcionam sem rede', () => {
  const canal = pasta();
  try {
    const dir = path.join(canal, 'videos', 'jardim');
    fs.mkdirSync(path.join(dir, 'gerado'), {recursive: true});
    const gravar = (p, x) => fs.writeFileSync(path.join(dir, p), typeof x === 'string' ? x : JSON.stringify(x));
    fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify({nome: 'Canal de teste'}));
    assert.equal(feitoDaPasta(dir), null); // sem roteiro, nada a registrar
    gravar('roteiro.json', {titulo: 'O jardim', beats: []});
    gravar('pauta.json', {titulo: 'O jardim que cabe na varanda', modelo: 'https://www.youtube.com/watch?v=AAAAAAAAAAA', duracaoModelo: 600, teste: {peca: 'duracao', mudou: '15 min em vez de 10'}});
    gravar('gerado/timeline.json', {total: 901.6, beats: []});
    gravar('publicacao.md', '**Programado para 01/11 às 18h:** https://youtu.be/JARDIMJARD1');
    assert.match(registrarFeito(dir), /jardim \(testa duração: 15 min em vez de 10\)/);
    assert.deepEqual(lerRegistro(canal).videos, [{id: 'jardim', titulo: 'O jardim que cabe na varanda', youtube: 'JARDIMJARD1', modelo: 'https://www.youtube.com/watch?v=AAAAAAAAAAA', duracao: 902, duracaoModelo: 600, teste: {peca: 'duracao', mudou: '15 min em vez de 10'}, leituras: []}]);
    const rodar = (...a) => spawnSync(process.execPath, [path.join(MOTOR, 'bin', 'resultados.mjs'), canal, ...a], {encoding: 'utf-8'});
    assert.match(rodar('--sem-rede').stdout, /ainda fora do ar ou não achados no canal: jardim/);
    assert.equal(rodar('anotar', 'jardim', 'voz', 'outra').status, 1);
    assert.match(rodar('anotar', 'https://youtu.be/JARDIMJARD1', 'capa', 'sem rosto').stdout, /jardim: testa capa \(sem rosto\)/);
    assert.match(rodar('studio', 'jardim', '--cliques', '5,8', '--minutos', '6:20').stdout, /5,8% de cliques na capa, 6:20 por visualização/);
    assert.equal(rodar('studio', 'jardim', '--minutos', '6').status, 1);
    assert.match(rodar('anotar', 'naoexiste', 'nenhum').stderr, /não está no registro.*jardim/);
    const v = lerRegistro(canal).videos[0];
    assert.deepEqual([v.teste, v.studio.cliques, v.studio.segundos], [{peca: 'capa', mudou: 'sem rosto'}, 5.8, 380]);
    assert.match(rodar().stdout, /falta o "handle"/); // sem o @ do canal, não vai à rede
    rodar('anotar', 'jardim', 'nenhum');
    assert.equal(lerRegistro(canal).videos[0].teste, null);
  } finally {
    fs.rmSync(canal, {recursive: true, force: true});
  }
});

test('garimpo datas: dez vídeos por consulta, e a recusa do YouTube não perde as datas já lidas, sem rede', () => {
  const codigo = String.raw`
import json, sys, types
sys.path.insert(0, sys.argv[1])
import garimpo as g
g.time.sleep = lambda s: None
lotes = []
def yt(args):
    ids = [a[-11:] for a in args if a.startswith("https://")]
    lotes.append(len(ids))
    if len(lotes) == 3:
        raise g.YouTubeRecusou("not a bot")
    return types.SimpleNamespace(returncode=1, stdout="".join(f"{i} {'NA' if i.endswith('3') else 1700000000}\n" for i in ids), stderr="")
g.yt = yt
try:
    g.datas([f"video{i:06d}" for i in range(25)])
except g.YouTubeRecusou:
    print("recusou")
print(json.dumps(lotes))
`;
  const linhas = execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}).trim().split(/\r?\n/);
  const achadas = JSON.parse(linhas[0]);
  assert.equal(Object.keys(achadas).length, 18); // 20 lidos antes da recusa, menos os 2 sem data
  assert.equal(achadas.video000000, 1700000000);
  assert.deepEqual(linhas.slice(1), ['recusou', '[10, 10, 5]']);
});

test('registro: as peças do comando são as da skill pautas', () => {
  const skill = fs.readFileSync(path.join(MOTOR, 'molde', '.claude', 'skills', 'pautas', 'SKILL.md'), 'utf-8');
  for (const peca of Object.keys(PECAS)) assert.ok(skill.includes(`\`${peca}\``), `a skill pautas não fala da peça "${peca}"`);
});

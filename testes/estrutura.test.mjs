// A estrutura do modelo no nosso roteiro (14/12/2026; motor/lib/estrutura.mjs, docs/ESTRUTURA.md), sem rede: o mapa do
// modelo, a conferência do roteiro contra ele, as medidas da fala, os picos do gráfico do YouTube e a entrada no conferir.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {after, test} from 'node:test';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {conferirEstrutura, conferirMapa, falaDoModelo, FUNCOES} from '../motor/lib/estrutura.mjs';
import {contarNumeros, LINGUAS, medir} from '../motor/lib/fala.mjs';
import {entradaDoRoteiro} from '../motor/lib/variedade.mjs';
import {prepararCaso} from './apoio.mjs';

const raizes = [];
after(() => raizes.forEach((r) => fs.rmSync(r, {recursive: true, force: true})));

const ponto = (id, em, funcao, mais = {}) => ({id, em, funcao, oQue: `o que ${id} faz`, prende: `por que ${id} segura`, ...mais});
/** Um modelo de 10 min, com pedido no começo, dois itens, uma virada e a conta no fim. */
const ESTRUTURA = {
  formula: 'abre pelo fim e deixa a conta para depois',
  pontos: [ponto('cena', 0, 'gancho'), ponto('pergunta', 30, 'promessa'), ponto('inscricao', 60, 'pedido'), ponto('casa', 90, 'item'), ponto('bairro', 200, 'item'), ponto('queda', 320, 'virada'), ponto('conta', 440, 'resposta'), ponto('fim', 540, 'fecho')],
  promessas: [{id: 'conta', oQue: 'quanto custou', abre: 30, fecha: 440}],
};
const MODELO = {texto: 'you drive to the lot and you sleep there every single night '.repeat(20), duracao: 600, lingua: 'en', repetidos: [{em: 330, forca: 1}]};
const blocos = (lista) => lista.map(([id, p, mais]) => ({id, texto: `{m_${id}}${'uma frase qualquer de teste '.repeat(4)}`, ...(p ? {ponto: p} : {}), ...mais}));
const BONS = [['b1', 'cena'], ['b2', 'pergunta', {abre: 'conta'}], ['b3', 'casa'], ['b4', 'bairro'], ['b5', 'queda'], ['b6', 'conta', {fecha: 'conta'}], ['b7', 'inscricao'], ['b8', 'fim']];
const rodar = (lista, {estrutura = ESTRUTURA, modelo = MODELO, segundos = 480, idioma = 'pt-BR', beats} = {}) => conferirEstrutura({beats: beats ?? blocos(lista), estrutura, modelo, idioma, segundos});
const tem = (xs, re) => assert.ok(xs.some((x) => re.test(x)), `esperava ${re} em:\n${xs.join('\n') || '(nada)'}`);

test('estrutura: o mapa do modelo (funções, ordem, promessas, e nada copiado dele)', () => {
  const mapa = (e, texto = '') => conferirMapa({estrutura: e, duracao: 600, textoModelo: texto});
  assert.deepEqual(mapa(ESTRUTURA), []);
  tem(mapa({...ESTRUTURA, formula: ''}), /sem "formula"/);
  tem(mapa({...ESTRUTURA, pontos: ESTRUTURA.pontos.slice(0, 3)}), /3 ponto\(s\) para um modelo de 10:00: marque pelo menos 5/);
  tem(mapa({...ESTRUTURA, pontos: [ponto('x', 40, 'contexto'), ...ESTRUTURA.pontos.slice(3)]}), /o primeiro ponto é o gancho/);
  tem(mapa({...ESTRUTURA, pontos: [...ESTRUTURA.pontos, ponto('volta', 100, 'item')]}), /"em" 100 não vem depois/);
  tem(mapa({...ESTRUTURA, pontos: [...ESTRUTURA.pontos, ponto('z', 590, 'suspense')]}), /função "suspense" não existe/);
  tem(mapa({...ESTRUTURA, promessas: []}), /sem "promessas"/);
  tem(mapa({...ESTRUTURA, promessas: [{id: 'a', oQue: 'x', abre: 300, fecha: 100}]}), /com "fecha" depois/);
  tem(mapa({...ESTRUTURA, formula: 'ele diz "The hard part starts at 7" e corta'}, 'But the hard part starts at 7:00 a.m. when the gate opens'), /copia uma frase do modelo \("the hard part starts at/);
  tem(mapa({...ESTRUTURA, nossos: [{id: 'casa', funcao: 'prova', oQue: 'x'}]}), /com o "id" de outro/);
});

test('estrutura: o roteiro que traz os pontos na ordem passa; o pedido fica onde o canal quer', () => {
  const r = rodar(BONS);
  assert.deepEqual(r.pendencias, []); // o "inscricao" está no fim e no modelo vem no começo: ninguém cobra
  assert.equal(r.tabela.find((t) => t.id === 'queda').blocos[0], 'b5');
  assert.deepEqual(r.promessas.map((p) => [p.id, p.bloco]), [['conta', 'b2']]);
  assert.deepEqual(rodar(BONS.filter(([id]) => id !== 'b7')).pendencias, []); // nem falta
  assert.deepEqual(rodar([['b1', ['cena', 'pergunta'], {abre: 'conta'}], ...BONS.slice(2)]).pendencias, []); // um bloco com dois pontos
});

test('estrutura: ponto que falta, ponto fora do lugar e o motivo escrito', () => {
  const sem = BONS.filter(([id]) => id !== 'b5');
  tem(rodar(sem).pendencias, /falta o ponto "queda" \(virada aos 5:20 do modelo/);
  const fora = (ids) => ({...ESTRUTURA, pontos: ESTRUTURA.pontos.map((p) => (ids.includes(p.id) ? {...p, fora: 'não cabe no nosso assunto'} : p))});
  const r = rodar(sem, {estrutura: fora(['queda'])});
  assert.deepEqual(r.pendencias, []);
  tem(r.avisos, /o público mais repetiu no modelo \(5:30\) está no ponto "queda", que ficou de fora/);
  tem(rodar(BONS, {estrutura: fora(['queda'])}).pendencias, /está "fora", mas o bloco b5/);
  tem(rodar(BONS.slice(2), {estrutura: fora(['cena', 'pergunta'])}).pendencias, /gancho não pode ficar de fora/);
  tem(rodar(BONS.filter(([id]) => !['b3', 'b4', 'b5'].includes(id)), {estrutura: fora(['casa', 'bairro', 'queda'])}).pendencias, /3 de 7 pontos do modelo ficaram de fora/);
  // um ponto que saiu do lugar dá uma pendência só, e não uma por vizinho
  const trocado = [BONS[0], BONS[1], BONS[2], BONS[4], BONS[5], BONS[3], BONS[7]];
  const t = rodar(trocado).pendencias;
  assert.equal(t.length, 1, t.join('\n'));
  assert.match(t[0], /^o ponto "bairro" saiu do lugar: no modelo vem depois de "casa" e antes de "queda"/);
  const mudou = {...ESTRUTURA, pontos: ESTRUTURA.pontos.map((p) => (p.id === 'bairro' ? {...p, mudou: 'a queda explica o bairro'} : p))};
  assert.deepEqual(rodar(trocado, {estrutura: mudou}).pendencias, []);
  tem(rodar([...BONS, ['b9', 'inventado']]).pendencias, /bloco b9: o ponto "inventado" não está no estrutura\.json/);
});

test('estrutura: promessa aberta cedo e paga; trecho longo sem virar; pontos nossos', () => {
  const troca = (id, mais) => BONS.map((b) => (b[0] === id ? [b[0], b[1], mais] : b));
  tem(rodar(troca('b6', {})).pendencias, /a promessa "conta" \(bloco b2\) fica sem resposta/);
  tem(rodar(troca('b2', {})).pendencias, /fecha a promessa "conta", que nenhum bloco de antes abriu/);
  tem(rodar(BONS.map((b) => (b[0] === 'b2' ? ['b2', 'pergunta', {}] : b[0] === 'b5' ? ['b5', 'queda', {abre: 'conta'}] : b))).pendencias, /nenhuma promessa aberta nos primeiros 90 s/);
  // quatro blocos de conteúdo sem ponto no meio: 3:53 sem virar
  const buraco = [...BONS.slice(0, 5), ['x1'], ['x2'], ['x3'], ['x4'], ...BONS.slice(5)];
  const r = rodar(buraco, {segundos: 560});
  tem(r.pendencias, /o nosso passa 3:53 sem virar \(o maior do modelo: 2:00\)/);
  tem(r.avisos, /33% da fala está fora dos pontos do modelo \(blocos x1, x2, x3, x4\)/);
  // um ponto nosso com uma virada no meio resolve o buraco, mas continua contando como fora do modelo
  const meu = {...ESTRUTURA, nossos: [{id: 'divisao', funcao: 'virada', oQue: 'a casa já tinha o tamanho certo'}]};
  const n = rodar(buraco.map((b) => (b[0] === 'x2' ? ['x2', 'divisao'] : b)), {estrutura: meu, segundos: 560});
  assert.deepEqual(n.pendencias, []);
  tem(n.avisos, /33% da fala está fora/);
  assert.equal(n.nossos[0].blocos[0], 'x2');
});

test('estrutura: o jeito de falar só avisa (números, "você", ressalvas), e língua sem lista sai como não medida', () => {
  const beats = blocos(BONS);
  beats[0].texto = "Ce portrait n'existe pas, c'est un exemple. En deux mille vingt-cinq, 31 % et 1 190 euros.";
  beats[2].texto = "Personne ne le compte. Aucun organisme ne publie ce chiffre. 23 %, puis trois cent trois mille euros, et 12,1 millions. ".repeat(3);
  const r = rodar(null, {beats, idioma: 'fr-FR', segundos: 120, modelo: {...MODELO, repetidos: []}});
  assert.deepEqual(r.pendencias, []);
  tem(r.avisos, /números por minuto \(o modelo: 0\)/);
  tem(r.avisos, /fala pouco com quem assiste/);
  tem(r.avisos, /ressalvas \(o modelo: 0\), como/);
  tem(r.avisos, /ressalva no bloco b1, aos 0:00/);
  const ko = rodar(BONS, {idioma: 'ko-KR'});
  tem(ko.naoMedido, /sem lista para a língua "ko"/);
  tem(rodar(BONS, {modelo: {...MODELO, lingua: 'ko'}}).naoMedido, /o jeito de falar do modelo/);
});

test('fala: números em algarismo e por extenso, nas seis línguas', () => {
  for (const [texto, lingua, n] of [
    ['deux mille vingt-cinq et deux étiquettes, trois cent trois mille euros', 'fr', 2],
    ['à quatre-vingt-dix ans, 1 190 € et 8,5 %', 'fr-FR', 3],
    ['neunundzwanzig D und zwei Menschen, zweitausendfünfundzwanzig', 'de', 2],
    ['einundzwanzig undicht elf', 'de', 2],
    ['duecentoventidue minuti, due volte, 2 metri e 70, il dieci per cento', 'it', 2],
    ['four in 10 and $2,070 a month, 41%', 'en', 2],
    ['vinte e um mil e dois amigos', 'pt', 1],
    ['treinta y cinco años, dos hijos y 1.200 euros', 'es', 2],
    ['34평을 팔고 18평으로', 'ko', 2],
  ]) assert.equal(contarNumeros(texto, lingua), n, `${lingua}: ${texto}`);
  assert.deepEqual(LINGUAS, ['pt', 'en', 'es', 'fr', 'de', 'it']);
  const m = medir('Vous avez une maison. Votre voisin aussi, selon l’Insee.', 60, 'fr-FR');
  assert.deepEqual([m.voce, m.fontes, m.ressalvas, m.palavras], [2, 1, 0, 9]);
  assert.equal(medir('무엇', 60, 'ko').voce, null);
});

test('estrutura: a fala do modelo.txt sem cabeçalho nem tempos; os picos do gráfico do YouTube, longe um do outro e fora do começo', () => {
  assert.equal(falaDoModelo('# Título\nCanal · 1 mil views\nLegenda.\n\n[0:01] [music] &gt;&gt; Oi gente\n[0:31] tudo bem?'), 'Oi gente tudo bem?');
  const cod = `
import sys, json
sys.path.insert(0, r"${path.join(MOTOR, 'motor', 'py')}")
import garimpo as g
mapa = [{"start_time": i * 10.0, "end_time": i * 10.0 + 10, "value": v} for i, v in enumerate([1, .9, .2, .1, .5, .8, .1, .1, .1, .1, .1, .6, .1])]
vtt = "WEBVTT\\n\\n" + "\\n\\n".join(f"00:00:{i*10:02d}.000 --> 00:00:{i*10+9:02d}.000\\nfrase{i}" for i in range(6))
print(json.dumps([g.picos_repetidos(mapa, 2), g.picos_repetidos(None), g.trecho_em(vtt, 40, 15, 5)]))`;
  const [picos, nada, trecho] = JSON.parse(execFileSync(python(), ['-c', cod], {encoding: 'utf-8', env: {...process.env, MOTOR_SEM_ATUALIZAR: '1'}}).trim().split('\n').pop());
  assert.deepEqual(picos, [{em: 50, forca: 0.8}, {em: 110, forca: 0.6}]);
  assert.deepEqual(nada, []);
  assert.equal(trecho, 'frase3 frase4');
});

test('estrutura: o conferir cobra o mapa, e o vídeo já narrado antes da regra não volta atrás', () => {
  const {raiz, video} = prepararCaso('grade');
  raizes.push(raiz);
  const conferir = () => JSON.parse(spawnSync(process.execPath, [path.join(MOTOR, 'bin', 'conferir.mjs'), video.dir, '--json'], {encoding: 'utf-8'}).stdout);
  const item = (r) => r.itens.filter((i) => i.item === 'estrutura');
  let r = conferir();
  assert.match(item(r)[0].msg, /falta o modelo/);
  fs.writeFileSync(path.join(video.dir, 'modelo.txt'), '# T\nC\nL\n\n[0:01] texto do modelo');
  fs.writeFileSync(path.join(video.dir, 'modelo-dados.json'), JSON.stringify({duracao: 600, lingua: 'en', repetidos: []}));
  r = conferir();
  assert.match(item(r)[0].msg, /falta o estrutura\.json/);
  assert.equal(r.antesDaEstrutura, undefined);
  // liberado numa conferência de antes da regra (sem o item "estrutura"): segue liberado, e continua assim nas próximas
  const conf = path.join(video.dir, 'conferencia.json');
  fs.writeFileSync(conf, JSON.stringify({ok: true, itens: [{item: 'fatos', ok: true}]}));
  for (let i = 0; i < 2; i++) {
    r = conferir();
    assert.equal(item(r).length, 0);
    assert.equal(r.antesDaEstrutura, true);
    assert.ok(r.naoMedido.some((x) => /estrutura do modelo/.test(x)));
    if (!i) fs.writeFileSync(conf, JSON.stringify({...r, ok: true}));
  }
  // sem conferência, mas já narrado com a voz do canal: também
  fs.rmSync(conf);
  const tl = path.join(video.dir, 'gerado', 'timeline.json');
  const ensaio = fs.readFileSync(tl, 'utf-8');
  fs.writeFileSync(tl, JSON.stringify({...JSON.parse(ensaio), voz: 'elevenlabs:x'}));
  assert.equal(conferir().antesDaEstrutura, true);
  fs.writeFileSync(tl, ensaio);
  // com o mapa na pasta, vale a regra
  fs.writeFileSync(path.join(video.dir, 'estrutura.json'), JSON.stringify(ESTRUTURA));
  assert.ok(item(conferir()).some((i) => /falta o ponto "cena"/.test(i.msg)));
});

test('estrutura: a memória do canal guarda o ponto e o segundo de cada bloco; roteiro sem "ponto" não muda', () => {
  const beats = [{id: 'b1', texto: 'Oi.', ponto: 'cena'}, {id: 'b2', texto: 'Tchau.'}];
  const e = entradaDoRoteiro({id: 'v', roteiro: {beats}, data: '2026-12-14', inicios: {b1: 0, b2: 12.6}});
  assert.deepEqual(e.blocos, [{id: 'b1', ponto: 'cena', em: 0}, {id: 'b2', ponto: null, em: 13}]);
  assert.equal('blocos' in entradaDoRoteiro({id: 'v', roteiro: {beats: [{id: 'b1', texto: 'Oi.'}]}, data: '2026-12-14'}), false);
});

test('estrutura: toda função da regra está no docs/ESTRUTURA.md', () => {
  const doc = fs.readFileSync(path.join(MOTOR, 'docs', 'ESTRUTURA.md'), 'utf-8');
  for (const f of Object.keys(FUNCOES)) assert.ok(doc.includes(`| \`${f}\``), `falta a função ${f} na tabela do docs/ESTRUTURA.md`);
});

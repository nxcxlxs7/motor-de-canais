// Funções soltas do motor, sem render: estilo, contraste do texto sobre o destaque, molde.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {test} from 'node:test';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {estiloDoVideo} from '../motor/lib/estilo.mjs';
import {conferirCores, contraste, PADRAO} from '../motor/lib/contraste.mjs';
import {faltasNoClaude} from '../motor/lib/molde.mjs';

/** estilos.ts é TypeScript do Remotion: o esbuild (que já vem com o Remotion) monta um .mjs para o teste. */
const kitEstilos = async () => {
  const {buildSync} = await import('esbuild');
  const saida = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'motor-teste-')), 'estilos.mjs');
  buildSync({entryPoints: [path.join(MOTOR, 'motor', 'remotion', 'kit', 'estilos.ts')], bundle: true, format: 'esm', platform: 'node', outfile: saida, logLevel: 'error'});
  return import(pathToFileURL(saida).href);
};

test('estilo: sem estilo no canal nem no roteiro, nada muda', () => {
  assert.equal(estiloDoVideo({}, {}, []), null);
  assert.equal(estiloDoVideo({estilo: {nome: 'grade'}}, {estilo: false}, []), null);
});

test('estilo: o roteiro troca só o que disser', () => {
  const av = [];
  const e = estiloDoVideo({estilo: {nome: 'grade', paleta: 'azul', cobertura: 'media'}}, {estilo: {paleta: 'ciano'}}, av);
  assert.deepEqual([e.nome, e.paleta, e.cobertura, e.def.cores.destaque, av.length], ['grade', 'ciano', 'media', '#22D3EE', 0]);
});

test('estilo: paleta "canal" deixa o destaque para o tema; nome errado avisa', () => {
  assert.equal(estiloDoVideo({estilo: 'grade'}, {estilo: {paleta: 'canal'}}, []).def.cores.destaque, null);
  const av = [];
  assert.equal(estiloDoVideo({estilo: 'neon'}, {}, av), null);
  assert.match(av[0], /não existe o estilo "neon"/);
});

test('kit: texto sobre o destaque do canal escolhe o contraste (paleta "canal")', async () => {
  const {sobreODestaque} = await kitEstilos();
  const tab = JSON.parse(fs.readFileSync(path.join(MOTOR, 'motor', 'remotion', 'kit', 'estilos.json'), 'utf-8'));
  const g = tab.grade.cores;
  assert.equal(sobreODestaque('#5CE1E6', g), g.tela); // ciano claro: branco dava 1,6:1, vira o escuro do estilo
  assert.equal(sobreODestaque('#3B82F6', g), g.sobreDestaque); // azul: o branco do estilo serve (3,7:1)
  assert.equal(sobreODestaque('#0C2A44', g), g.sobreDestaque); // azul-marinho: branco
  assert.equal(sobreODestaque('vermelho', g), g.sobreDestaque); // cor que não é hex: fica a do estilo
  const ed = tab.editorial.cores;
  assert.equal(sobreODestaque('#0C2A44', ed), ed.texto); // editorial tem texto escuro: num destaque escuro vira o claro
});

test('contraste: as cores padrão são as do kit (K em pecas.tsx)', () => {
  const pecas = fs.readFileSync(path.join(MOTOR, 'motor', 'remotion', 'kit', 'pecas.tsx'), 'utf-8');
  const bloco = /export const K = \{([^}]+)\}/.exec(pecas)[1];
  const k = Object.fromEntries([...bloco.matchAll(/(\w+):\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(k, PADRAO);
});

test('contraste: acusa texto ilegível e aceita as cores do kit', () => {
  assert.equal(conferirCores({}).problemas.length, 0);
  assert.equal(Math.round(contraste('#FFFFFF', '#000000')), 21);
  const ruim = conferirCores({base: '#8899AA'}).problemas;
  assert.ok(ruim.some((p) => p.includes('branco #FFFFFF sobre base #8899AA')));
  assert.ok(conferirCores({vermelho: '#8A8A3C', verde: '#8C8A3A'}).problemas.some((p) => p.includes('daltonismo') || p.includes('deuteranopia')));
});

test('molde: faltas do CLAUDE.md por rótulo de regra, seção e comando', () => {
  const molde = '## Regras\n- **CTA:** a do molde\n- **Estilo:** nova\n\nnode motor.mjs estado   o estado\n## Nova seção';
  const canal = '## Regras\n- **CTA (28/11):** a do canal, reescrita\n';
  assert.deepEqual(faltasNoClaude(molde, canal), ['regra - **Estilo:** nova', 'comando node motor.mjs estado   o estado', 'seção ## Nova seção']);
});

test('fatos: números com separador de milhar e decimal viram só dígitos', async () => {
  const {numeros} = await import('../motor/lib/fatos.mjs');
  assert.deepEqual(numeros('10.994 metros, 10,994 m, 10 994 m e 2,5 milhões'), ['10994', '10994', '10994', '25']);
  assert.deepEqual(numeros('em 1960 300 pessoas; 2026, 300 dias'), ['1960', '300', '2026', '300']);
});

test('fatos: a conferência acha trecho inventado, número sem fonte e bloco mudado', async () => {
  const {blocosDoRoteiro, conferir, normal} = await import('../motor/lib/fatos.mjs');
  const roteiro = {beats: [
    {id: 'b1', texto: '{fossa}La Fossa delle Marianne è profonda 10.994 metri. {piccard}Nel 1960 due uomini arrivarono sul fondo.'},
    {id: 'b2', texto: 'Iscriviti al canale.'},
    {id: 'b3', texto: 'La pressione è di 1.086 bar.'},
  ]};
  const blocos = blocosDoRoteiro(roteiro);
  assert.equal(blocos[0].texto.includes('{'), false);
  const copia = (n) => (n === 1 ? normal('The deepest point, Challenger Deep, is 10,994 meters (36,070 feet) deep. In 1960, Jacques Piccard and Don Walsh reached the bottom.') : null);
  const boa = {blocos: [
    {id: 'b1', hash: blocos[0].hash, afirmacoes: [
      {texto: 'profonda 10.994 metri', veredito: 'confirmada', fonte: 1, trecho: 'Challenger Deep, is 10,994 meters'},
      {texto: 'Nel 1960 due uomini arrivarono sul fondo', veredito: 'confirmada', fonte: 1, trecho: 'In 1960, Jacques Piccard […] reached the bottom'},
    ]},
    {id: 'b2', hash: blocos[1].hash, semFatos: 'CTA', afirmacoes: []},
    {id: 'b3', hash: blocos[2].hash, afirmacoes: [{texto: 'La pressione è di 1.086 bar', veredito: 'sem_fonte', sugestao: 'tirar o número'}]},
  ]};
  const r = conferir({blocos, checagem: boa, copia});
  assert.deepEqual(r.lista.map((x) => `${x.bloco} ${x.tipo}`), ['b3 sem fonte']);

  const ruim = structuredClone(boa);
  ruim.blocos[0].afirmacoes[0].trecho = 'Challenger Deep, is 11,034 meters'; // inventado
  ruim.blocos[0].afirmacoes[1].texto = 'Nel 1960 tre uomini'; // não está no bloco
  ruim.blocos[2] = {id: 'b3', hash: 'outro', afirmacoes: []};
  const r2 = conferir({blocos, checagem: ruim, copia});
  assert.deepEqual(r2.lista.map((x) => `${x.bloco} ${x.tipo}`), ['b1 trecho', 'b1 fora do bloco', 'b1 número sem checagem', 'b3 mudou']);

  const semNumero = structuredClone(boa);
  semNumero.blocos[0].afirmacoes[0].trecho = 'The deepest point, Challenger Deep, is'; // sem o número
  assert.ok(conferir({blocos, checagem: semNumero, copia}).lista.some((x) => x.tipo === 'número'));
  semNumero.blocos[0].afirmacoes[0].calculo = 'é o mesmo ponto; a cópia diz a profundidade logo depois';
  assert.ok(!conferir({blocos, checagem: semNumero, copia}).lista.some((x) => x.tipo === 'número'));
});

test('fatos: "ajustar" também confere o trecho; pendência diz quem resolve', async () => {
  const {blocosDoRoteiro, conferir, normal} = await import('../motor/lib/fatos.mjs');
  const blocos = blocosDoRoteiro({beats: [{id: 't', texto: 'Nel 1962 Piccard e Walsh scesero sul fondo.'}]});
  const copia = () => normal('On 23 January 1960, Piccard and Walsh reached the bottom.');
  const chk = (trecho) => ({blocos: [{id: 't', hash: blocos[0].hash, afirmacoes: [{texto: 'Nel 1962 Piccard e Walsh scesero sul fondo', veredito: 'ajustar', fonte: 1, trecho, sugestao: 'Nel 1960 Piccard e Walsh scesero sul fondo'}]}]});
  assert.deepEqual(conferir({blocos, checagem: chk('On 23 January 1960, Piccard and Walsh'), copia}).lista.map((x) => `${x.tipo} ${x.de}`), ['ajustar roteiro']);
  assert.deepEqual(conferir({blocos, checagem: chk('On 23 January 1961, Piccard and Walsh'), copia}).lista.map((x) => `${x.tipo} ${x.de}`), ['ajustar roteiro', 'trecho checagem']);
});

test('kit: toda peça está no Video.tsx, no compilar e na tabela do LEIA-ME', async () => {
  const {PECAS} = await import('../motor/lib/compilar.mjs');
  const video = fs.readFileSync(path.join(MOTOR, 'motor', 'remotion', 'Video.tsx'), 'utf-8');
  const bloco = /export const PECAS[^=]*=\s*\{([^}]+)\}/.exec(video)[1];
  const noVideo = [...bloco.matchAll(/^\s*(\w+):/gm)].map((m) => m[1]);
  assert.deepEqual([...noVideo].sort(), [...PECAS].sort());
  const leiame = fs.readFileSync(path.join(MOTOR, 'motor', 'remotion', 'kit', 'LEIA-ME.md'), 'utf-8');
  assert.deepEqual(PECAS.filter((t) => !leiame.includes(`| \`${t}\` |`)), []);
});

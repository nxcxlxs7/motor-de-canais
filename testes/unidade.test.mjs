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

test('mídia: só licença do Commons que serve em canal monetizado (sem NC e sem ND)', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const lic = ['CC BY 4.0', 'CC BY-SA 3.0', 'CC0', 'Public domain', 'CC BY-NC 4.0', 'CC BY-NC-SA 2.0', 'CC BY-ND 4.0', 'CC BY-NC-ND 3.0', 'GFDL', 'All rights reserved'];
  const codigo = 'import json, sys; sys.path.insert(0, sys.argv[1]); import midia; print(json.dumps([midia.licenca_livre(l) for l in json.loads(sys.argv[2])]))';
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py'), JSON.stringify(lic)], {encoding: 'utf-8'}));
  assert.deepEqual(r, [true, true, true, true, false, false, false, false, false, false]);
  // Pixabay: o que ele marca como feito por IA fica de fora, a não ser com ia (--ia sim)
  const pixa = String.raw`
import json, sys
sys.path.insert(0, sys.argv[1])
import midia
midia.chave = lambda nome: "x"
hits = [{"id": i, "isAiGenerated": i % 2 == 1, "duration": 5, "user": "u", "pageURL": "p", "picture_id": "0",
         "videos": {"large": {"url": "v", "width": 1920, "thumbnail": "t"}}} for i in range(4)]
midia.get_json = lambda url, cab=None: {"hits": hits}
print(json.dumps([[c["id"] for c in midia.buscar("pixabay", "video", "x", 10, ia=ia)] for ia in (False, True)]))`;
  const p = JSON.parse(execFileSync(python(), ['-I', '-c', pixa, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.deepEqual(p, [[0, 2], [0, 1, 2, 3]]);
});

test('garimpo: concorrência por país (marcas, nota e ranking), sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, sys
sys.path.insert(0, sys.argv[1])
import garimpo as g
r = {}
# título em inglês na busca de outra língua; título sem palavra vazia conta como da língua
r["lingua"] = [g.lingua_do_titulo("Why Nobody Buys These Cars", "fr"), g.lingua_do_titulo("Pourquoi personne n'achète ces voitures", "fr"), g.lingua_do_titulo("Mariana Trench 4K", "it")]
# "anos" não diz o tema: "Hotel em ruínas" não é "58 anos e na ruína"
r["cobre"] = [g.cobre("58 años y en la ruina", "Mi hijo de diecisiete años eligió un hotel en ruinas", "es"), g.cobre("voitures invendues", "Des milliers de voitures neuves invendues", "fr")]
r["nota"] = [g.nota(2, 40000, 30000), g.nota(3, 1000, 500), g.nota(1, 600000, 600000)]
# o "à" do francês não faz o título parecer inglês; buscas com palavras diferentes se somam
r["a"] = g.lingua_do_titulo("Riche à 55 ans, ruiné à 75 ans : les 8 erreurs à éviter", "fr")
es = ["58 años y en la ruina", "58 años sin ahorros"]
r["tema"] = [g.do_tema("Lo despidieron a los 58 años sin un euro ahorrado", "es", es), g.do_tema("Cómo España pasó de la ruina al consumo en 20 años", "es", es)]
tt = "Pourquoi des milliers de voitures neuves restent invendues"
ents = [{"id": "a", "title": "Pourquoi des MILLIERS de voitures neuves restent INVENDUES en France", "view_count": 40},
        {"id": "b", "title": "Parking de voitures invendues : le scandale", "view_count": 120000},
        {"id": "c", "title": "Pourquoi des milliers de voitures neuves restent invendues", "view_count": 9},
        {"id": "d", "title": "Why thousands of new cars stay unsold", "view_count": 90000},
        {"id": "e", "title": "Recette de la tarte aux pommes", "view_count": 5000000},
        {"id": "f", "title": "Thousands of New Cars Sitting Unsold", "view_count": 5000, "channel_id": "UCorig"}]
g.AUDIO.update({"a": "fr", "b": "fr-fr", "c": "en", "d": "fr"})  # c: título traduzido de vídeo em inglês; d: vídeo francês com título em inglês
m = g.marcar(ents, "fr", ["voitures invendues", "parking voitures neuves"], tt, "UCorig", "Why thousands of new cars stay unsold")
r["marcas"] = {k: v[0] for k, v in m.items()}
c = g.concorrencia(ents, m)
r["conc"] = [c["tema"], c["fora"], c["nota"], sorted(e["id"] for e in c["parecidos"])]
linha = lambda pos, nota, par, tit=True: {"pos": pos, "nota": nota, "parecidos": [1] if par else [], "titulo": "t" if tit else None}
r["ranking"] = [x["pos"] for x in g.ordenar([linha(0, "alta", False), linha(1, "baixa", False), linha(2, "baixa", True), linha(3, "média", False, False)])]
print(json.dumps(r))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.deepEqual(r.lingua, ['en', 'fr', 'it']);
  assert.deepEqual(r.cobre, [false, true]);
  assert.deepEqual(r.nota, ['baixa', 'média', 'alta']);
  assert.equal(r.a, 'fr');
  assert.deepEqual(r.tema, [true, false]);
  assert.deepEqual(r.marcas, {a: '≈', b: '+', c: 'x', d: '≈', e: '·', f: 'x'});
  assert.deepEqual(r.conc, [3, 2, 'média', ['a', 'd']]);
  // alemão (pos 0) com concorrência alta cai para trás do francês (pos 1) com baixa; título parecido vai para o fim
  assert.deepEqual(r.ranking, [1, 0, 3, 2]);
});

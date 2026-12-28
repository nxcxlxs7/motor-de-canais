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
  // "fontes": "canal" usa as letras da marca; false num roteiro volta às do estilo (vídeo que termina com a cara antiga)
  const canal = {estilo: {nome: 'grade', fontes: 'canal'}, tema: {fontes: {titulo: 'Barlow', texto: 'Lora'}}};
  const avF = [];
  assert.deepEqual(estiloDoVideo(canal, {}, avF).def.fontes, {titulo: 'Barlow', texto: 'Lora'});
  assert.deepEqual(estiloDoVideo(canal, {estilo: {fontes: false}}, avF).def, estiloDoVideo({estilo: 'grade'}, {}, avF).def);
  assert.deepEqual(avF, []);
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
linha = lambda pos, rpm, canais, par, tit=True: {"pos": pos, "rpm": rpm, "canais_mil": canais, "parecidos": [1] if par else [], "titulo": "t" if tit else None}
r["ranking"] = [x["pos"] for x in g.ordenar([linha(0, 6.5, 6, False), linha(1, 4.5, 0, False), linha(2, 6.8, 0, True), linha(3, 6.0, 1, False, False)])]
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
  // alemão (RPM 6,5) com 6 canais do nicho (nota 2,17) cai para trás do francês (4,5) sem nenhum; título parecido vai para o fim
  assert.deepEqual(r.ranking, [1, 0, 3, 2]);
});

test('garimpo: canais novos (idade, estouros, veredito do canal inteiro e público mais velho), sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, sys, time
sys.path.insert(0, sys.argv[1])
import garimpo as g
agora = time.time()
def canal(views, dias):
    return {"id": "UCx", "nome": "x", "handle": "@x", "inscritos": 1000,
            "videos": {f"v{i}": {"views": v, "ts": agora - d * 86400 - 3600, "titulo": f"t{i}", "dur": 600} for i, (v, d) in enumerate(zip(views, dias))}}
r = {}
# 1 estouro em 4 vídeos: cedo; 1 em 30 vídeos diários: um estouro só; 3 em 52: promissor (acerto raro); 3 em 12: consistente
r["veredito"] = [g.veredito(4, 1), g.veredito(30, 1), g.veredito(52, 3), g.veredito(12, 3), g.veredito(5, 2), g.veredito(20, 2), g.veredito(8, 0)]
a = g.avaliar_canal(canal([600000, 80000, 2000, 51000, 900], [28, 20, 14, 7, 1]), 50000, False)
r["canal"] = [a["idade_dias"], a["videos"], a["estouros"], a["veredito"], [t["views"] for t in a["top"]], a["mediana"]]
# público mais velho: títulos que falam de idade e aposentadoria; comentários que dizem a idade (em várias línguas)
tit = ["Flying After 70? New Airport Rules", "Divorced After 60: The Money Twist", "63-Year-Old Couple Downsized", "Born Before 1966? Pension Rules",
       "I Hatched 5 Legendary Ocean Creatures", "Chess, But My Pieces Are Monsters", "Top 10 cars of 2026", "What Happens to Plane Food"]
r["titulos"] = [bool(g.TITULO_VELHO.search(x)) for x in tit]
com = ["I'm 75 and never had issues", "1950 vintage here! I retired in 2015", "Born in 1965. Airports were wonderful", "J'ai 68 ans et je suis retraitée",
       "Tengo 70 años", "my grandkids love this", "This leviathan is so cool", "I worked there for 25 years", "the 1969 moon landing was fake"]
r["comentarios"] = [bool(g.COMENTARIO_VELHO.search(x)) for x in com]
r["fracao"] = g.fracao(["I'm 80", "cool", "", "nice"], g.COMENTARIO_VELHO)
print(json.dumps(r))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.deepEqual(r.veredito, ['cedo para dizer', 'um estouro só', 'promissor', 'consistente', 'consistente', 'promissor', 'sem estouro']);
  assert.deepEqual(r.canal, [28, 5, 3, 'consistente', [600000, 80000, 51000], 51000]);
  assert.deepEqual(r.titulos, [true, true, true, true, false, false, false, false]);
  assert.deepEqual(r.comentarios, [true, true, true, true, true, true, false, false, false]);
  assert.equal(r.fracao, 0.33);
});

test('garimpo: países de um hit (o código confere o buscas.json e as decisões do agente paises), sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, sys
sys.path.insert(0, sys.argv[1])
import garimpo as g
r = {}
hit = {"id": "HIT", "titulo": "Why Nobody Buys These Cars", "canal_id": "UCorig", "linguas": ["de", "fr"]}
boas = {"de": {"titulo": "Warum niemand diese Autos kauft", "buscas": ["Autos unverkäuflich", "neue Autos stehen", "Autohändler Halde"]},
        "fr": {"titulo": "Pourquoi personne n'achète ces voitures", "buscas": ["voitures invendues", "parking voitures neuves", "concession stock"]}}
r["boas"] = g.validar_buscas(hit, boas)
# falta o alemão; o título francês ficou em inglês; uma busca é frase longa; um idioma a mais só avisa
ruins = {"fr": {"titulo": "Why nobody buys these cars", "buscas": ["voitures invendues", "pourquoi des milliers de voitures neuves restent invendues en France"]},
         "it": {"titulo": "x", "buscas": ["a b"]}}
p, a = g.validar_buscas(hit, ruins)
r["ruins"] = [len(p), len(a), any(x.startswith("de: falta") for x in p), any("inglês" in x for x in p), any("palavras" in x for x in p)]
# a rodada muda quando muda uma busca
outra = json.loads(json.dumps(boas)); outra["fr"]["buscas"][2] = "stock concession"
r["rodada"] = [g.rodada_de(hit, boas, "ano", 8) == g.rodada_de(hit, json.loads(json.dumps(boas)), "ano", 8), g.rodada_de(hit, boas, "ano", 8) == g.rodada_de(hit, outra, "ano", 8)]
res = lambda *xs: [{"id": i, "titulo": t, "views": (v[0] if v else 10), "canal": "c", "marca": m, "obs": o} for i, t, m, o, *v in xs]
base = {"nota": "baixa", "tema": 1, "mil": 0, "maior": 10, "soma": 10, "canais": 1, "buscas": ["x"]}
idiomas = {"rodada": "R1", "janela": "ano", "top": 8, "linguas": [
  {**base, "codigo": "de", "nome": "alemão", "pais": "Alemanha", "pos": 0, "traduzido": "Warum niemand diese Autos kauft", "nota": "alta", "canais_mil": 6,
   "resultados": res(("d1", "Warum niemand diese Autos kauft", "≈", "", 20000), ("d2", "Autos im Ausland", "+", ""), ("d3", "Why Nobody Buys", "x", "áudio em en"))},
  {**base, "codigo": "fr", "nome": "francês", "pais": "França", "pos": 1, "traduzido": "Pourquoi personne n'achète ces voitures",
   "resultados": res(("f1", "Pourquoi personne n'achète la Twingo", "≈", ""), ("f2", "Le parking des voitures invendues", "+", ""))}]}
certo = {"rodada": "R1", "de": {"copias": [{"id": "d1", "pais": "Alemanha", "motivo": "mesmo título traduzido"}]},
         "fr": {"descartados": [{"id": "f1", "motivo": "fala de um carro só, a Twingo"}], "nota": "a dublagem do original aparece"}}
c = g.conferir_paises(idiomas, certo)
r["certo"] = [c["ok"], c["livres"], [x["codigo"] for x in c["ranking"]], c["ranking"][1]["copias"][0]["titulo"]]
# erros: ≈ sem decisão, cópia que é de outra língua (x), vídeo fora dos resultados, descarte sem motivo, rodada velha, cópia sem país
errado = {"rodada": "R0", "de": {"copias": [{"id": "d3", "pais": "Alemanha"}, {"id": "zz"}]},
          "fr": {"descartados": [{"id": "f2", "motivo": "ok"}]}}
c = g.conferir_paises(idiomas, errado)
tem = lambda s: any(s in x for x in c["problemas"])
r["errado"] = [c["ok"], tem("rodada"), tem("não conta nesta língua"), tem("zz não está nos resultados"), tem("não diz o motivo"), tem("f1"), tem("zz não diz o país")]
c = g.conferir_paises(idiomas, {"rodada": "R1", "de": {"estado": "talvez"}, "fr": {"estado": "tomado"}})
r["estado"] = [any("talvez" in x for x in c["problemas"]), any("não bate com o país" in x for x in c["problemas"])]
# entre os livres, a concorrência (6 canais do nicho) empurra o país mais bem pago para trás: nota 6,5 ÷ 3 contra 4,5 ÷ 1,33
ambos = {"rodada": "R1", "de": {"descartados": [{"id": "d1", "motivo": "outro título, de outro carro"}]},
         "fr": {"descartados": [{"id": "f1", "motivo": "fala de um carro só, a Twingo"}]}}
c = g.conferir_paises(idiomas, ambos)
r["ordem"] = [x["codigo"] for x in c["ranking"]]
r["md"] = "| 1 | França (fr) |" in g.relatorio_paises(hit, idiomas, c, "2026-12-10")
# a cópia que não pegou (regra do dono, 21/12/2026): com menos de 10 mil views e mais de 7 dias, não tira; até 7 dias, ou
# sem a data, é "a ver" (o dono decide); com 10 mil, tira
def regua(views, data):
    ids = json.loads(json.dumps(idiomas))
    ids["data"] = "2026-12-20T10:00:00"
    for rr in ids["linguas"][0]["resultados"]:
        if rr["id"] == "d1":
            rr.update({"views": views, "data": data})
    c = g.conferir_paises(ids, certo)
    de = next(x for x in c["ranking"] if x["codigo"] == "de")
    return [de["estado"], len(de["nao_pegou"]), len(de["a_ver"]), de["pontos"] is not None, c["livres"], c["a_ver"]], g.relatorio_paises(hit, ids, c, "2026-12-20")
(r["velha"], md), (r["nova"], md2), (r["sem_data"], _), (r["pegou"], _) = regua(300, "20261201"), regua(300, "20261216"), regua(300, None), regua(10000, "20261216")
r["md_regua"] = ["cópia que não pegou: [d1]" in md, "300 views em 19 dia(s)" in md, "🟡 a ver, cópia nova ou sem a data: [d1]" in md2]
# as views e a data das cópias pequenas vêm da página do vídeo, uma vez só (fica no idiomas.json, com o dia)
lidos = []
g.ficha = lambda v: lidos.append(v) or {"views": 300, "data": "20261201"}
ids = json.loads(json.dumps(idiomas))
ids["linguas"][0]["resultados"][0]["views"] = 500
copia = {"de": {"copias": [{"id": "d1", "pais": "Alemanha"}]}}
r["ler"] = [g.ler_copias(ids, copia), g.ler_copias(ids, copia), lidos, {k: ids["linguas"][0]["resultados"][0].get(k) for k in ("views", "data")},
            "lido" in ids["linguas"][0]["resultados"][1], g.ler_copias(json.loads(json.dumps(idiomas)), copia)]
# a procura: com um vídeo do tema de 10 mil views ou mais na língua, o livre com procura vem antes do sem prova, mesmo com a nota menor
ids = json.loads(json.dumps(idiomas))
ids["linguas"][0]["maior"] = 52000
c = g.conferir_paises(ids, ambos)
r["procura"] = [[x["codigo"], x["procura"]] for x in c["ranking"]]
md = g.relatorio_paises(hit, ids, c, "2026-12-10")
r["md_procura"] = ["com procura (maior do tema: 52 mil)" in md, "sem prova (maior do tema: 10)" in md]
print(json.dumps(r, ensure_ascii=False))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.deepEqual(r.boas, [[], []]);
  assert.deepEqual(r.ruins, [3, 1, true, true, true]);
  assert.deepEqual(r.rodada, [true, false]);
  assert.deepEqual(r.certo, [true, 1, ['fr', 'de'], 'Warum niemand diese Autos kauft']);
  assert.deepEqual(r.errado, [false, true, true, true, true, true, true]);
  assert.deepEqual(r.estado, [true, true]);
  assert.deepEqual(r.ordem, ['fr', 'de']);
  assert.equal(r.md, true);
  // a cópia de 300 views: com 19 dias não pegou (o país fica livre); com 4 dias, ou sem a data, é "a ver"; com 10 mil, tira
  assert.deepEqual(r.velha, ['livre', 1, 0, true, 2, 0]);
  assert.deepEqual(r.nova, ['a ver', 0, 1, true, 1, 1]);
  assert.deepEqual(r.sem_data, ['a ver', 0, 1, true, 1, 1]);
  assert.deepEqual(r.pegou, ['tomado', 0, 0, false, 1, 0]);
  assert.deepEqual(r.md_regua, [true, true, true]);
  // só a cópia citada com menos de 10 mil views é lida, e uma vez só; a de 20 mil não
  assert.deepEqual(r.ler, [true, false, ['d1'], {views: 300, data: '20261201'}, false, false]);
  assert.deepEqual(r.procura, [['de', true], ['fr', false]]);
  assert.deepEqual(r.md_procura, [true, true]);
});

test('garimpo paises: conta o país, não só a língua (a versão da Áustria não tira a Alemanha), sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, sys
sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, sys.argv[1])
import garimpo as g
r = {}
# os países de linguas.json: cada um com o código dele, do RPM maior para o menor
al = g.alvos_do_motor()
r["alvos"] = [len({a["codigo"] for a in al}) == len(al), [a["rpm"] for a in al] == sorted((a["rpm"] for a in al), reverse=True),
              [a["codigo"] for a in al if a["codigo"].startswith("de")], {a["codigo"]: a["pais"] for a in al}["pt-PT"]]
r["nomes"] = [g.nome_pais("EUA"), g.nome_pais("Holanda") == g.nome_pais("Países Baixos"), g.paises_da_copia({"pais": "Áustria e Suíça"}), g.paises_da_copia({"pais": ["Alemanha"]}), g.paises_da_copia({})]
# o hit americano: o inglês entra sem os Estados Unidos; sem país nenhum, o inglês inteiro sai; sem dizer o país, é problema
hit = {"id": "HIT", "titulo": "Why Are So Many Retirees Selling Their Homes in Texas?", "canal_id": "UCorig", "lingua": "en", "linguas": ["en-IE", "en", "de"]}
r["hit"] = [g.alvos_do_hit(hit, {"pais_do_hit": "EUA"})[0], g.alvos_do_hit(hit, {"pais_do_hit": "nenhum"})[0], len(g.alvos_do_hit(hit, {})[1]),
            g.alvos_do_hit({**hit, "linguas": ["de"]}, {})]
# o título por país: falta o da Suíça; um texto só serve para todos
h3 = {**hit, "linguas": ["de-CH", "de", "de-AT"]}
bs = ["Rentner verkaufen Haus", "Haus billig Rentner", "Rentner Immobilien Verkauf"]
dois = {"de": {"titulo": {"Alemanha": "Warum verkaufen so viele Rentner in Deutschland?", "Áustria": "Warum verkaufen so viele Pensionisten in Österreich?"}, "buscas": bs}}
r["titulos"] = [g.validar_buscas(h3, dois)[0], g.validar_buscas(h3, {"de": {"titulo": "Warum verkaufen so viele Rentner ihr Haus?", "buscas": bs}})[0]]
# países da mesma língua com o mesmo título dividem a busca; com o título de cada um, não
chamadas = []
def falso(buscas, janela, top, original, detalhe, cache, lingua=None, titulo=None, titulo_original=None, so_titulo=False):
    chamadas.append([lingua, titulo, so_titulo])
    return [{"id": "v1", "title": titulo, "view_count": 50000, "channel": "c", "channel_id": "UC1"}], {"v1": ("≈", "")}
g.pesquisar, g.sobre, g.PAUSA = falso, (lambda v: "Rentner in Österreich"), 0
def medir(titulo):
    chamadas.clear()
    ids = {"rodada": "R", "linguas": []}
    g.medir_paises(h3, {"de": {"titulo": titulo, "buscas": bs}}, "ano", 8, al, ids, lambda *a: None)
    return ids
ids = medir("o mesmo")
r["divide"] = [len(chamadas), [x["codigo"] for x in ids["linguas"]], ids["linguas"][0]["resultados"][0]["sobre"]]
medir({"Alemanha": "a", "Áustria": "b", "Suíça": "c"})
r["cada"] = [c[:2] for c in chamadas]
# o estado sai do país da cópia: da Áustria, só a Áustria; sem país, todos; dos Estados Unidos, nenhum (🟡)
def estado(pais):
    c = g.conferir_paises(ids, {"rodada": "R", "de": {"copias": [{"id": "v1", "pais": pais, "motivo": "mesmo título"}]}})
    return [c["ok"], {x["codigo"]: x["estado"] + ("*" if x["outro_pais"] else "") for x in c["ranking"]}, len(c["avisos"])]
r["chave"] = [x for x in g.conferir_paises(ids, {"rodada": "R", "de": {"descartados": [{"id": "v1", "motivo": "outro título"}]}, "de-AT": {}})["problemas"]]
r["austria"], r["sem"], r["eua"], r["errado"] = estado("Áustria"), estado("nenhum"), estado("EUA"), estado("Alemnha")
md = g.relatorio_paises({**hit, "pais": "EUA"}, {"janela": "ano", "top": 8}, g.conferir_paises(ids, {"rodada": "R", "de": {"copias": [{"id": "v1", "pais": "Áustria", "motivo": "m"}]}}), "2026-12-19")
r["md"] = [md.count("🟡 livre, com cópia sobre outro país (Áustria: [v1]"), md.count("🔴 tomado: [v1]"), "fala de: Áustria" in md, md.count("## Cópias")]
# japonês: "駐車場" (estacionamento) são dois pares encadeados e uma palavra só; com "高齢者" já são duas
q = ["ホームレス 高齢者 駐車場"]
r["tema"] = [g.do_tema("機械式空き駐車場がマンションを蝕む", "ja", q), g.do_tema("駐車場で暮らす高齢者の現実", "ja", q), g.quantas({"駐車", "車場"}), g.quantas({"駐車", "車場", "高齢"}), g.quantas({"autos", "58"})]
print(json.dumps(r, ensure_ascii=False))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}).split('\n').filter((l) => l.startsWith('{')).pop());
  assert.deepEqual(r.alvos, [true, true, ['de-CH', 'de', 'de-AT'], 'Portugal']);
  assert.deepEqual(r.nomes, ['estados unidos', true, ['austria', 'suica'], ['alemanha'], []]);
  assert.deepEqual(r.hit, [['en-IE', 'de'], ['de'], 1, [['de'], [], []]]);
  assert.deepEqual(r.titulos, [['de: sem o título traduzido de Suíça'], []]);
  assert.deepEqual(r.divide, [1, ['de-CH', 'de', 'de-AT'], 'Rentner in Österreich']);
  assert.deepEqual(r.cada, [['de', 'c'], ['de', 'a'], ['de', 'b']]);
  assert.deepEqual(r.austria, [true, {'de-CH': 'livre*', de: 'livre*', 'de-AT': 'tomado'}, 0]);
  assert.deepEqual(r.sem, [true, {'de-CH': 'tomado', de: 'tomado', 'de-AT': 'tomado'}, 0]);
  assert.deepEqual(r.eua, [true, {'de-CH': 'livre*', de: 'livre*', 'de-AT': 'livre*'}, 0]);
  // decisão escrita no país, e não na língua, não passa calada
  assert.equal(r.chave.length, 1);
  assert.match(r.chave[0], /"de-AT" é um país/);
  // país escrito errado não passa calado: o aviso pede para conferir a grafia
  assert.equal(r.errado[2], 1);
  assert.deepEqual(r.md, [2, 1, true, 1]);
  assert.deepEqual(r.tema, [false, true, 1, 2, 2]);
});

test('garimpo: idiomas de qualquer alfabeto, a nota (RPM ÷ concorrência) e a recusa do YouTube, sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, os, pathlib, sys, subprocess, tempfile
sys.path.insert(0, sys.argv[1])
import garimpo as g
r = {}
# japonês, coreano e grego pela escrita; título em inglês na busca japonesa é inglês
r["lingua"] = [g.lingua_do_titulo("年金だけで暮らす60歳の現実", "ja"), g.lingua_do_titulo("Why Nobody Buys These Cars", "ja"),
               g.lingua_do_titulo("은퇴자들이 후회하는 5가지", "ko"), g.lingua_do_titulo("Γιατί κανείς δεν αγοράζει", "el")]
# japonês sem espaço (e com o número de largura dupla), coreano com a partícula colada, ø e ł
r["cobre"] = [g.cobre("年金だけで暮らす60歳の現実", "６０歳で年金だけで暮らす現実とは", "ja"), g.cobre("年金だけで暮らす60歳の現実", "東京のおすすめラーメン", "ja"),
              g.cobre("은퇴자들이 후회하는 5가지", "은퇴자들이 가장 후회하는 5가지 이유", "ko"), g.cobre("은퇴자들이 후회하는 5가지", "김치 만드는 법", "ko"),
              g.cobre("Hvorfor kjøper ingen disse bilene", "Derfor kjøper ingen disse bilene lenger", "no"),
              g.cobre("Dlaczego nikt nie kupuje tych samochodów", "Nikt nie kupuje tych samochodów!", "pl")]
r["letras"] = [g.palavras("Złoty Ørsted Æble"), g.lingua_base("nb-NO"), g.lingua_base("de-DE")]
r["nota"] = [g.nota_final(6.8, 0), g.nota_final(6.0, 3), g.nota_final(6.0, 6)]
# toda língua de linguas.json: do RPM maior para o menor, sem repetir, com a escrita ou as palavras vazias dela
ls = g.linguas_do_motor()
r["linguas"] = [len(ls) >= 15, len({l["codigo"] for l in ls}) == len(ls), [l["rpm"] for l in ls] == sorted((l["rpm"] for l in ls), reverse=True),
                [l["codigo"] for l in ls if l["codigo"] not in g.VAZIAS_LINGUA and l["codigo"] not in g.ESCRITA],
                all(l.get("local") and l.get("pais") and l.get("nome") for l in ls)]
# o YouTube pedindo para confirmar que não é robô para tudo; vídeo com restrição de idade, não
g.em_dia = lambda: None
# a mensagem como o Windows a escreve: o apóstrofo em cp1252 (byte 0x92) não pode esconder a recusa
with tempfile.TemporaryDirectory() as d:
    pathlib.Path(d, "yt_dlp.py").write_text("import sys; sys.stderr.buffer.write(b'ERROR: Sign in to confirm you' + bytes([0x92]) + b're not a bot.'); sys.exit(1)")
    os.environ["PYTHONPATH"] = d
    try:
        g.yt(["x"])
        r["windows"] = False
    except g.YouTubeRecusou:
        r["windows"] = True
    del os.environ["PYTHONPATH"]
def falso(stderr):
    g.subprocess.run = lambda *a, **k: subprocess.CompletedProcess(a, 1, "", stderr)
falso("ERROR: [youtube] x: Sign in to confirm you’re not a bot. This helps protect our community.")
try:
    g.yt(["x"])
    r["robo"] = False
except g.YouTubeRecusou:
    r["robo"] = True
falso("ERROR: [youtube] x: Sign in to confirm your age. This video may be inappropriate for some users.")
r["idade"] = g.yt(["x"]).returncode
print(json.dumps(r, ensure_ascii=False))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.deepEqual(r.lingua, ['ja', 'en', 'ko', 'el']);
  assert.deepEqual(r.cobre, [true, false, true, false, true, true]);
  assert.deepEqual(r.letras, [['zloty', 'orsted', 'aeble'], 'no', 'de']);
  assert.deepEqual(r.nota, [6.8, 3, 2]);
  assert.deepEqual(r.linguas, [true, true, true, [], true]);
  assert.equal(r.robo, true);
  assert.equal(r.windows, true);
  assert.equal(r.idade, 1);
});

test('garimpo paises: o título em todos os países, o tema uma vez por língua com país livre, e continua de onde parou, sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import contextlib, io, json, sys, tempfile, pathlib, shutil
sys.path.insert(0, sys.argv[1])
import garimpo as g
g.PAUSA = 0
VID = "abcdefghijk"
pasta = pathlib.Path(tempfile.mkdtemp())
d = pasta / "paises" / VID
d.mkdir(parents=True)
(d / "hit.json").write_text(json.dumps({"id": VID, "titulo": "Why Nobody Buys These Cars", "canal": "c", "canal_id": "UCorig",
                                        "lingua": "en", "linguas": ["no", "de", "fr-CH", "fr"], "views": 1, "data": "20261201"}), encoding="utf-8")
(d / "buscas.json").write_text(json.dumps({
    "de": {"titulo": "Warum niemand diese Autos kauft", "buscas": ["Autos unverkäuflich", "neue Autos stehen", "Autohändler Halde"]},
    "no": {"titulo": "Hvorfor ingen kjøper disse bilene", "buscas": ["usolgte biler", "nye biler står", "bilforhandler lager"]},
    "fr": {"titulo": {"França": "Pourquoi personne n'achète ces voitures en France", "Suíça": "Pourquoi personne n'achète ces voitures en Suisse"},
           "buscas": ["voitures invendues", "parking voitures neuves", "concession stock"]}}), encoding="utf-8")
chamadas, recusar = [], {"vez": 2}
def falso(buscas, janela, top, original, detalhe, cache, lingua=None, titulo=None, titulo_original=None, so_titulo=False):
    chamadas.append([lingua, so_titulo])
    if recusar["vez"] == len(chamadas):
        raise g.YouTubeRecusou("teste")
    ents = [{"id": lingua + "1", "title": titulo, "view_count": 50, "channel": "c", "channel_id": "UC" + lingua}]
    marcas = {lingua + "1": ("≈", "")}
    if not so_titulo:  # a busca do tema traz um canal do nicho, com um título parecido que ainda não foi decidido
        ents.append({"id": lingua + "2", "title": "tema", "view_count": 5000, "channel": "d", "channel_id": "UCd" + lingua})
        marcas[lingua + "2"] = ("≈", "")
    return ents, marcas
g.pesquisar, g.sobre = falso, (lambda v: "")
g.ficha = lambda v: {"views": 20000, "data": "20261201"}  # a página do vídeo: as cópias pequenas da busca pegaram
def rodar():  # a saída do comando fica guardada, fora do JSON do teste
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            g.paises([VID, "--pasta", str(pasta)])
    except SystemExit as e:
        return e.code
    except g.YouTubeRecusou:
        return 4
r = {}
r["recusou"] = [rodar(), [x["codigo"] for x in json.loads((d / "idiomas.json").read_text(encoding="utf-8"))["linguas"]]]
n = len(chamadas)
r["continua"] = [rodar(), chamadas[n:]]
rodada = json.loads((d / "idiomas.json").read_text(encoding="utf-8"))["rodada"]
dec = {"rodada": rodada, "de": {"copias": [{"id": "de1", "pais": "Alemanha", "motivo": "mesmo título traduzido"}]},
       "no": {"descartados": [{"id": "no1", "motivo": "outro título, de outra coisa"}]},
       "fr": {"copias": [{"id": "fr1", "pais": "Suíça", "motivo": "a versão da Suíça"}], "descartados": []}}
(d / "paises.json").write_text(json.dumps(dec), encoding="utf-8")
n = len(chamadas)
r["tema"] = [rodar(), chamadas[n:]]
for l in ("no", "fr"):
    dec[l]["descartados"].append({"id": l + "2", "motivo": "fala do tema, com outro gancho"})
(d / "paises.json").write_text(json.dumps(dec), encoding="utf-8")
n = len(chamadas)
fim = rodar()
res = json.loads((d / "resultado.json").read_text(encoding="utf-8"))
r["fim"] = [fim, chamadas[n:], [[x["codigo"], x["canais_mil"], x["pontos"]] for x in res["ranking"]], (d / "paises.md").exists()]
shutil.rmtree(pasta)
print(json.dumps(r))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  // na ordem do RPM (Suíça, Noruega, Alemanha, França), o YouTube recusou no segundo: o primeiro ficou gravado
  assert.deepEqual(r.recusou, [4, ['fr-CH']]);
  // a chamada seguinte continua de onde parou (só o título) e pede as decisões do agente
  assert.deepEqual(r.continua, [2, [['no', true], ['de', true], ['fr', true]]]);
  // decidido: as buscas do tema só onde há país livre (a Suíça está tomada, a França não); o ≈ novo que elas trouxeram precisa de decisão
  assert.deepEqual(r.tema, [3, [['no', false], ['fr', false]]]);
  // decidido o ≈ novo: nenhuma busca a mais; a nota é o RPM ÷ (1 + canais ÷ 3) e o tomado vai para o fim
  assert.deepEqual(r.fim, [0, [], [['no', 1, 5.1], ['fr', 1, 3.38], ['fr-CH', 1, null], ['de', 0, null]], true]);
});

test('agente paises: o do motor (criar-canal) é o mesmo do molde (canais)', () => {
  const ler = (...p) => fs.readFileSync(path.join(MOTOR, ...p), 'utf-8').replace(/\r\n/g, '\n');
  assert.equal(ler('.claude', 'agents', 'paises.md'), ler('molde', '.claude', 'agents', 'paises.md'));
});

test('variedade: o roteiro contra a memória do canal (frase fixa, vício, CTA, abertura, fecho, mídia, assunto)', async () => {
  const {conferirVariedade, entradaDoRoteiro, entradaDaLegenda, midiaRepetidaNoVideo, placar, anteriores} = await import('../motor/lib/variedade.mjs');
  const slogan = 'Abonnez-vous ici, on décortique tout pour vous.';
  const aviso = 'Ce dossier reste général, les chiffres sont ceux de décembre.';
  const enchimento = (i) => Array.from({length: 70}, (_, k) => `mot${i}x${k}`).join(' '); // texto de verdade tem 1.500+ palavras
  const corpo = (i) => `${enchimento(i)} Sujet numéro ${i} : ${'la maison le jardin la voiture le bus le train la mer la montagne la ville'.split(' ').slice(i % 5, (i % 5) + 6).join(' ')} et encore ${i * 7} euros pour ${['Paul', 'Marie', 'Jean', 'Luc', 'Anne', 'Rose'][i]} qui vit à ${['Lyon', 'Nantes', 'Brest', 'Nice', 'Metz', 'Pau'][i]}.`;
  const memoria = {videos: [0, 1, 2, 3, 4].map((i) => ({id: `v${i}`, titulo: `Retraités français : le cas ${['van', 'copro', 'voiture', 'jardin', 'impôts'][i]}`, data: `2026-12-0${i + 1}`, fonte: 'roteiro',
    texto: `${corpo(i)} ${i < 3 ? aviso : ''} ${slogan}`, cta: [slogan], pecas: ['numero', 'mapa', 'lista', 'numero', 'carta', 'barras'],
    midia: i === 0 || i === 1 ? [{arquivo: 'a.jpg', fonte: 'wikimedia', pagina: 'https://commons.wikimedia.org/wiki/File:A.jpg'}] : []}))};
  const roteiro = (cta, extra = '') => ({titulo: 'Retraités français : vivre en van', beats: [
    {id: 'b1', texto: `Un nouveau sujet sur la retraite, avec des {destaque}chiffres{/destaque} neufs. ${extra}`},
    {id: 'pedido', cta: 'meio', texto: cta},
    {id: 'fim', telaFinal: true, texto: 'Merci, à bientôt pour la suite.'}],
    fx: ['numero', 'mapa', 'lista', 'numero', 'carta', 'barras'].map((tipo) => ({tipo})), fundo: [{midia: 'a.jpg', em: 0}, {midia: 'b.mp4', em: 'b1'}, {midia: 'a.jpg', em: 'fim'}]});
  const cred = {'a.jpg': {fonte: 'wikimedia', pagina: 'https://commons.wikimedia.org/wiki/File:A.jpg'}, 'b.mp4': {fonte: 'própria'}};
  const e = entradaDoRoteiro({id: 'novo', roteiro: roteiro(slogan, aviso), creditos: cred, data: '2026-12-10'});
  assert.equal(e.texto.includes('{'), false); // sem os marcadores
  assert.deepEqual(e.cta, [slogan, 'Merci, à bientôt pour la suite.']);
  assert.deepEqual(e.midia.map((m) => m.arquivo), ['a.jpg']); // mídia própria não conta
  const r = conferirVariedade({entrada: e, memoria});
  const tipos = (xs) => [...new Set(xs.map((x) => x.tipo))].sort();
  // o slogan em 5 vídeos e o aviso em 3: frase do canal; o CTA repete os recentes; a mídia já saiu em 2 vídeos
  // (o fecho termina com o mesmo slogan, mas ele já foi apontado: o fecho é medido sem as frases apontadas)
  assert.deepEqual(tipos(r.pendencias), ['CTA', 'frase do canal', 'mídia repetida']);
  assert.ok(r.pendencias.some((p) => p.msg.includes('abonnez vous ici on décortique tout pour vous')));
  // a mesma sequência de peças é aviso; "van" sai só em 1 título recente ("retraités", "français" e "cas" são do nicho)
  assert.deepEqual(tipos(r.avisos), ['estrutura']);
  // escrito de novo: nada pendente; "permitidas" libera um termo do nicho
  const limpo = conferirVariedade({entrada: entradaDoRoteiro({id: 'novo', roteiro: roteiro('Si ce dossier vous a servi, le bouton rouge juste en dessous fait la différence.'), creditos: {}, data: '2026-12-10'}), memoria});
  assert.deepEqual(limpo.pendencias, []);
  // a liberada sai do texto, e o resto continua medido (o fim do aviso e o começo do slogan, em 3 vídeos)
  const lib = conferirVariedade({entrada: e, memoria, permitidas: ['on décortique tout pour vous', 'ce dossier reste général']});
  assert.deepEqual(lib.pendencias.filter((x) => x.tipo === 'frase do canal').map((x) => x.msg.split('"')[1]), ['les chiffres sont ceux de décembre abonnez vous ici']);
  const lib2 = conferirVariedade({entrada: e, memoria, permitidas: ['on décortique tout pour vous', 'ce dossier reste général, les chiffres sont ceux de décembre']});
  assert.deepEqual(tipos(lib2.pendencias), ['mídia repetida']);
  // vício: expressão curta em metade dos vídeos
  const vicio = {videos: memoria.videos.map((v, i) => ({...v, texto: `${corpo(i)} ${i < 4 ? `${['ora', 'dai', 'su', 'poi'][i]} lascia un like ci aiuta` : ''}`, cta: []}))};
  const rv = conferirVariedade({entrada: {...e, texto: 'Storia nuova. E lascia un like, ci aiuta davvero.', cta: [], midia: []}, memoria: vicio});
  assert.deepEqual(tipos(rv.pendencias), ['vício']);
  // abertura igual a um vídeo recente
  const ab = conferirVariedade({entrada: {...e, texto: `${corpo(2)} e depois algo novo`, cta: [], midia: []}, memoria: {videos: memoria.videos.map((v) => ({...v, texto: corpo(Number(v.id[1]))}))}});
  assert.ok(ab.pendencias.some((p) => p.tipo === 'abertura'));
  const fe = conferirVariedade({entrada: {...e, texto: `${Array.from({length: 70}, (_, k) => `novo${k}`).join(" ")} ${corpo(3)}`, cta: [], midia: []}, memoria: {videos: memoria.videos.map((v) => ({...v, texto: corpo(Number(v.id[1]))}))}});
  assert.deepEqual(fe.pendencias.map((p) => p.tipo), ['fecho']);
  assert.match(fe.pendencias[0].msg, /^o fecho se parece \d+% com o de v3/);
  // a mesma mídia duas vezes no fundo, sem "repetir"
  assert.deepEqual(midiaRepetidaNoVideo(roteiro('x').fundo), [{midia: 'a.jpg', primeira: 0, de_novo: 2}]);
  assert.deepEqual(midiaRepetidaNoVideo([{midia: 'a.jpg'}, {midia: 'a.jpg', repetir: true}]), []);
  // legenda do garimpo vira registro; o mesmo vídeo pelo render e pela legenda conta uma vez só
  const leg = entradaDaLegenda('# Retraités français : le cas van\nCanal · 6 mil views · 13:02 · publicado em 20261201 · https://www.youtube.com/watch?v=AAAAAAAAAAA\nLegenda automática (fr-orig).\n\n[0:00] Un homme de 68 ans [musique] gare son van.', 'AAAAAAAAAAA');
  assert.equal(leg.data, '2026-12-01');
  assert.equal(leg.texto, 'Un homme de 68 ans gare son van.');
  assert.equal(anteriores({videos: [...memoria.videos, leg]}, null).length, 5);
  const p = placar(memoria);
  assert.equal(p.frases[0].videos, 5);
  assert.deepEqual(p.midia.map((m) => m.videos), [['v0', 'v1']]);
});

test('variedade: o mesmo clipe de banco com dois nomes', async () => {
  const {midiaRepetidaNoVideo} = await import('../motor/lib/variedade.mjs');
  const cred = {
    'chuva-0.mp4': {fonte: 'pixabay', pagina: 'https://pixabay.com/videos/id-30533/'}, 'beiral-1.mp4': {fonte: 'pixabay', pagina: 'https://pixabay.com/videos/id-30533'},
    'mergulho-a.mp4': {fonte: 'NOAA', pagina: 'https://oceanexplorer.noaa.gov/x/'}, 'mergulho-b.mp4': {fonte: 'NOAA', pagina: 'https://oceanexplorer.noaa.gov/x/'},
  };
  const f = (...nomes) => nomes.map((midia) => ({midia}));
  assert.deepEqual(midiaRepetidaNoVideo(f('chuva-0.mp4', 'casa.jpg', 'beiral-1.mp4'), cred), [{midia: 'beiral-1.mp4', primeira: 0, de_novo: 2, outroNome: 'chuva-0.mp4'}]);
  // dois trechos da mesma página de um acervo são imagens diferentes; sem os créditos, só o nome é comparado
  assert.deepEqual(midiaRepetidaNoVideo(f('mergulho-a.mp4', 'mergulho-b.mp4'), cred), []);
  assert.deepEqual(midiaRepetidaNoVideo(f('chuva-0.mp4', 'beiral-1.mp4')), []);
  assert.deepEqual(midiaRepetidaNoVideo([{midia: 'chuva-0.mp4'}, {midia: 'beiral-1.mp4', repetir: true}], cred), []);
});

test('variedade: o link do nosso vídeo no publicacao.md, nunca o do modelo', async () => {
  const {acertarLinks, anteriores, linkProprio, mesmoVideo} = await import('../motor/lib/variedade.mjs');
  const {acertarRegistro, foraDaMemoria} = await import('../motor/lib/resultados.mjs');
  const modelo = '- **Modelo (estrutura e título):** https://www.youtube.com/watch?v=MODELO00001, do canal X (33 mil views)';
  const final = '**Tela final:** importar do vídeo anterior, https://youtu.be/ANTERIOR001';
  assert.equal(linkProprio(`# Título\n\n${modelo}\n${final}`), null); // ainda não programado: antes, valia o do modelo
  assert.equal(linkProprio(`${modelo}\n\n**Programado para 18/12/2026 às 15h30:** https://youtu.be/NOSSO-00001 (a pedido do dono)\n${final}`), 'NOSSO-00001');
  assert.equal(linkProprio('**Data:** 26/12/2026. **Programado em 21/12/2026** (o dono subiu o arquivo): https://youtu.be/NOSSO-00001'), 'NOSSO-00001');
  assert.equal(linkProprio('**Programado:** para 16/12, 18:00. Link: https://www.youtube.com/watch?v=NOSSO-00001'), 'NOSSO-00001');
  assert.equal(linkProprio(`${modelo}\nhttps://youtu.be/NOSSO-00001`), 'NOSSO-00001'); // o link sozinho na linha
  assert.equal(linkProprio(null), null);
  // a memória gravada com o link errado se acerta; o link que o arquivo não explica (veio do YouTube) fica
  const pubs = {a: `${modelo}\n**Programado para 18/12:** https://youtu.be/NOSSO-00001`, b: modelo, c: modelo};
  const videos = [{id: 'a', youtube: 'MODELO00001'}, {id: 'b', youtube: 'MODELO00001'}, {id: 'c', youtube: 'DOYOUTUBE01'}, {id: 'semPasta', youtube: 'MODELO00001'}];
  assert.deepEqual(acertarLinks(videos, (id) => pubs[id] ?? null), [{id: 'a', de: 'MODELO00001', para: 'NOSSO-00001'}, {id: 'b', de: 'MODELO00001', para: null}]);
  assert.deepEqual(videos.map((v) => v.youtube), ['NOSSO-00001', undefined, 'DOYOUTUBE01', 'MODELO00001']);
  // no registro de testes, a data que veio do modelo sai junto; o vídeo com views lidas não muda
  const canal = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-links-'));
  for (const id of ['novo', 'noar']) {
    fs.mkdirSync(path.join(canal, 'videos', id), {recursive: true});
    fs.writeFileSync(path.join(canal, 'videos', id, 'publicacao.md'), modelo);
  }
  const reg = {videos: [{id: 'novo', youtube: 'MODELO00001', publicado: '2026-10-09', exata: true, leituras: []}, {id: 'noar', youtube: 'MODELO00001', publicado: '2026-12-01', exata: true, leituras: [{em: '2026-12-02', views: 5}]}]};
  assert.equal(acertarRegistro(reg, canal).length, 1);
  assert.deepEqual(reg.videos[0], {id: 'novo', leituras: []});
  assert.equal(reg.videos[1].youtube, 'MODELO00001');
  fs.rmSync(canal, {recursive: true, force: true});
  // dois roteiros com o mesmo link gravado por engano são dois vídeos, e um é comparado com o outro
  const [x, y] = [{id: 'x', titulo: 'O voo cheio demais', fonte: 'roteiro', youtube: 'IGUAL000001'}, {id: 'y', titulo: 'A volta que some', fonte: 'roteiro', youtube: 'IGUAL000001'}];
  assert.equal(mesmoVideo(x, y), false);
  assert.equal(mesmoVideo(x, {...y, fonte: 'legenda'}), true);
  assert.deepEqual(anteriores({videos: [x, y]}, y).map((v) => v.id), ['x']);
  // o que está no ar (com views) e a memória não tem
  const noAr = (id, titulo) => ({id, youtube: id, titulo, leituras: [{em: '2026-12-02', views: 5}]});
  assert.deepEqual(foraDaMemoria([noAr('AAAAAAAAAAA', 'O voo cheio demais'), noAr('BBBBBBBBBBB', 'Outro assunto'), {id: 'z', titulo: 'Não saiu'}], {videos: [x]}).map((v) => v.id), ['BBBBBBBBBBB']);
});

test('variedade: o vídeo ao lado, já narrado e ainda sem render, entra na comparação', async () => {
  const {memoriaComProducao} = await import('../motor/lib/variedade.mjs');
  const canal = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-producao-'));
  const por = (id, narrado, texto = `história de ${id}`) => {
    const dir = path.join(canal, 'videos', id);
    fs.mkdirSync(path.join(dir, 'gerado'), {recursive: true});
    fs.writeFileSync(path.join(dir, 'roteiro.json'), JSON.stringify({titulo: id, beats: [{id: 'b1', texto}], fundo: [], fx: []}));
    if (narrado) fs.writeFileSync(path.join(dir, 'gerado', 'timeline.json'), '{"beats": []}');
  };
  por('este', true);
  por('narrado', true);
  por('emroteiro', false); // o texto ainda muda: quem troca é ele
  por('renderizado', true);
  fs.mkdirSync(path.join(canal, 'videos', 'sopasta', 'gerado'), {recursive: true});
  fs.writeFileSync(path.join(canal, 'variedade.json'), JSON.stringify({videos: [{id: 'renderizado', titulo: 'x', fonte: 'roteiro', texto: 'y'}]}));
  const m = memoriaComProducao(canal, 'este');
  assert.deepEqual(m.emProducao, ['narrado']);
  assert.deepEqual(m.videos.map((v) => v.id), ['renderizado', 'narrado']);
  assert.match(m.videos[1].texto, /história de narrado/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(canal, 'variedade.json'), 'utf-8')).videos.length, 1); // só leu
  fs.rmSync(canal, {recursive: true, force: true});
});

test('variedade: o título sempre na mesma frase, com outro assunto (aviso)', async () => {
  const {conferirVariedade, mesmoMoldeDeTitulo, placar} = await import('../motor/lib/variedade.mjs');
  assert.ok(mesmoMoldeDeTitulo('25 The DUMBEST Car Features of the 1970s You NEVER SEEN Before', '20 The STRANGEST Trucks of the 1950s You NEVER SEEN Before'));
  assert.ok(!mesmoMoldeDeTitulo('20 Old Truck Features That Modern Trucks STILL CAN\'T Match', '10 WORST Cars of the 1950s That FAILED MISERABLY'));
  assert.ok(!mesmoMoldeDeTitulo('Volvo 240', 'Volvo 740')); // duas palavras não fazem uma frase
  const assuntos = ['raposa', 'morsa', 'coruja', 'lontra', 'hiena', 'vespa'];
  const v = (i, titulo) => ({id: `v${i}`, titulo, data: `2026-12-0${i + 1}`, fonte: 'roteiro', texto: Array.from({length: 90}, (_, k) => `p${i}x${k}`).join(' '), cta: [], pecas: [], midia: []});
  const molde = (i) => v(i, `Por que a ${assuntos[i]} é o bicho mais temido`);
  const outro = (i) => v(i, `${assuntos[i]} sem lugar`);
  const avisos = (videos, entrada) => conferirVariedade({entrada, memoria: {videos}}).avisos.filter((a) => a.tipo === 'molde do título');
  const memoria = [molde(0), outro(1), molde(2), outro(3), molde(4)];
  assert.match(avisos(memoria, molde(5))[0].msg, /^3 dos 5 vídeos recentes .*coruja.*hiena/);
  assert.deepEqual(avisos(memoria, outro(5)), []);
  assert.deepEqual(avisos([molde(0), outro(1), molde(2), outro(3), outro(4)], molde(5)), []); // 2 de 5: menos da metade
  assert.deepEqual(avisos(memoria.slice(0, 4), molde(5)), []); // com 4 vídeos é cedo
  assert.equal(placar({videos: memoria}).titulos.length, 3);
  assert.deepEqual(placar({videos: memoria.slice(0, 4)}).titulos, []);
});

test('variedade: a expressão curta e o molde da abertura e da despedida (avisos)', async () => {
  const {conferirVariedade, placar} = await import('../motor/lib/variedade.mjs');
  const {gestosDoFecho, jeitoDaAbertura} = await import('../motor/lib/moldes.mjs');
  assert.deepEqual(gestosDoFecho('Merci de nous avoir lus. Deux histoires attendent, choisissez. À demain.', 'fr-FR'), ['agradecer', 'mandar escolher um vídeo', 'marcar o próximo encontro']);
  assert.deepEqual(gestosDoFecho('Iscriviti, il video è qui accanto.', 'it'), []); // a inscrição e a tela final são o CTA do canal
  assert.equal(gestosDoFecho('시청해 주셔서 감사합니다', 'ko'), null);
  assert.equal(jeitoDaAbertura('Mardi matin, à Brest, un couple ouvre une enveloppe.', 'fr'), 'numa cena com dia ou hora');
  assert.equal(jeitoDaAbertura('Vous avez déjà signé ce papier.', 'fr'), 'falando com quem assiste');
  assert.equal(jeitoDaAbertura('Warum fliegt sie noch immer? Die Antwort liegt in Seattle.', 'de'), 'com uma pergunta');
  assert.equal(jeitoDaAbertura('La maison est vide depuis longtemps.', 'fr'), 'de outro jeito');
  const cheio = (i, n = 90) => Array.from({length: n}, (_, k) => `mot${i}x${k}`).join(' ');
  const dias = ['Lundi', 'Mardi', 'Jeudi', 'Samedi', 'Dimanche', 'Vendredi'];
  const v = (i) => ({id: `v${i}`, titulo: `titre${i}`, data: `2026-12-0${i + 1}`, fonte: 'roteiro', texto: `${dias[i]} ${cheio(i)} ce soir-là ${cheio(i + 20)} merci ${cheio(i + 40, 5)}`, cta: [], pecas: [], midia: []});
  const memoria = {videos: [0, 1, 2, 3, 4].map(v)};
  const novo = conferirVariedade({entrada: v(5), memoria, idioma: 'fr-FR'});
  assert.deepEqual(novo.pendencias, []); // nada disso trava a narração
  assert.deepEqual(novo.avisos.map((a) => a.tipo), ['expressão curta', 'molde da despedida', 'molde da abertura']);
  assert.match(novo.avisos[0].msg, /"ce soir là" \(5\)/);
  assert.match(novo.avisos[1].msg, /agradecer \(5\)/);
  assert.deepEqual(conferirVariedade({entrada: v(5), memoria, idioma: 'fr', permitidas: ['ce soir-là']}).avisos.map((a) => a.tipo), ['molde da despedida', 'molde da abertura']);
  // com 4 vídeos é cedo para falar em costume; escrito de outro jeito, nada; sem o idioma, sai "não medido"
  assert.deepEqual(conferirVariedade({entrada: v(5), memoria: {videos: memoria.videos.slice(1)}, idioma: 'fr'}).avisos, []);
  assert.deepEqual(conferirVariedade({entrada: {...v(5), texto: cheio(5)}, memoria, idioma: 'fr'}).avisos, []);
  assert.ok(conferirVariedade({entrada: v(5), memoria}).naoMedido.some((x) => x.includes('molde')));
  assert.deepEqual(conferirVariedade({entrada: {...v(5), texto: cheio(5), voltas: 9}, memoria, idioma: 'fr'}).avisos.map((a) => a.tipo), ['imagem que volta']);
  const p = placar(memoria, [], 'fr');
  assert.deepEqual(p.curtas, [{frase: 'ce soir là', videos: 5}]);
  assert.deepEqual(p.moldes, {despedida: [{nome: 'agradecer', videos: 5}], abertura: [{nome: 'numa cena com dia ou hora', videos: 5}], aberturasLidas: 5});
});

test('garimpo: o yt-dlp é atualizado uma vez por dia, antes da primeira consulta ao YouTube, sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, sys, tempfile, types
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import garimpo as g
g.os.environ.pop("MOTOR_SEM_ATUALIZAR", None)
chamadas, falhar = [], {"pip": False}
def run(cmd, **kw):  # no lugar do pip e do yt-dlp: anota a ordem e não sai para a rede
    qual = "pip" if cmd[2] == "pip" else "yt"
    chamadas.append(qual)
    return types.SimpleNamespace(returncode=1 if qual == "pip" and falhar["pip"] else 0, stdout="{}", stderr="sem rede")
g.subprocess.run = run
g.CONFERIDO = Path(tempfile.mkdtemp()) / "yt-dlp.json"
def outra_rodada():  # outra execução do garimpo (a conferência vale por processo e por dia)
    g._em_dia = False
    chamadas.clear()
r = {}
g.yt(["-J", "a"]); g.yt(["-J", "b"])
r["primeira"] = chamadas[:]
outra_rodada(); g.yt(["-J"])
r["mesmo_dia"] = chamadas[:]
marca = json.loads(g.CONFERIDO.read_text(encoding="utf-8"))
r["marca"] = list(marca.values()) == [g.date.today().isoformat()]
g.CONFERIDO.write_text(json.dumps({k: "2026-01-01" for k in marca}), encoding="utf-8")
outra_rodada(); g.yt(["-J"])
r["outro_dia"] = chamadas[:]
g.CONFERIDO.unlink(); falhar["pip"] = True
outra_rodada(); g.yt(["-J"])
r["sem_internet"] = [chamadas[:], g.CONFERIDO.exists()]
outra_rodada(); g.os.environ["MOTOR_SEM_ATUALIZAR"] = "1"; g.yt(["-J"])
r["desligado"] = chamadas[:]
print(json.dumps(r))
`;
  const saida = execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe']});
  const r = JSON.parse(saida);
  assert.deepEqual(r.primeira, ['pip', 'yt', 'yt']); // o pip roda uma vez, antes da primeira consulta
  assert.deepEqual(r.mesmo_dia, ['yt']); // no mesmo dia, outra rodada não atualiza de novo
  assert.equal(r.marca, true);
  assert.deepEqual(r.outro_dia, ['pip', 'yt']);
  assert.deepEqual(r.sem_internet, [['pip', 'yt'], false]); // sem internet segue com a versão que tem e tenta de novo depois
  assert.deepEqual(r.desligado, ['yt']);
});

test('garimpo: a velocidade dos estouros (rápido, lento, subindo), o "de olho" e a vigia dos canais, sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, sys, tempfile, time
from datetime import date, timedelta
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import garimpo as g
agora = time.time()
def canal(cid, views, dias):
    return {"id": cid, "nome": cid, "handle": "@" + cid, "inscritos": 1000,
            "videos": {f"{cid}{i}": {"views": v, "ts": agora - d * 86400 - 3600, "titulo": f"t{i}", "dur": 600} for i, (v, d) in enumerate(zip(views, dias))}}
v = lambda views, d: {"views": views, "ts": agora - d * 86400 - 3600}
r = {}
# 112 mil em 8 dias: rápido; 65 mil em 27: lento; 30 mil em 3: subindo; 30 mil em 10 e 8 mil em 1: nada
r["tipos"] = [g.tipo_estouro(v(112000, 8), 50000, 5000), g.tipo_estouro(v(65000, 27), 50000, 5000), g.tipo_estouro(v(30000, 3), 50000, 5000),
              g.tipo_estouro(v(30000, 10), 50000, 5000), g.tipo_estouro(v(8000, 1), 50000, 5000)]
julgar = lambda c: (lambda a: [a["veredito"], a["acertou_agora"], a["motivo"].split(":")[0], a["estouros"]])(g.avaliar_canal(c, 50000, False))
# o exemplo do dono: um vídeo de 3 semanas com 65 mil e o resto parado (de olho); 50 mil em 5 dias num canal parado (acertou agora)
B = canal("B", [65000, 300, 120, 90, 100, 80, 150], [27, 20, 15, 10, 6, 4, 1])
A = canal("A", [52000, 300, 200, 150], [5, 12, 19, 26])
P = canal("P", [150000, 100, 80, 60], [21, 14, 7, 4])  # rápido, mas os 3 seguintes não saíram do lugar
C = canal("C", [666000, 180000, 102000] + [300] * 17, [4, 3, 2] + list(range(6, 40, 2)))
r["julgar"] = [julgar(B), julgar(A), julgar(P), julgar(C), julgar(canal("X", [600000, 80000, 2000, 51000, 900], [28, 20, 14, 7, 1]))]
# a vigia: entram os de um estouro só; com estouro novo, saem como "acertou de novo"; 8 semanas sem nada, saem
pasta = Path(tempfile.mkdtemp())
achados = [g.avaliar_canal(x, 50000, False) for x in (B, A, C)]
vigia = g.ler_vigia(pasta)
e = g.por_na_vigia(vigia, achados, date.today().isoformat(), 50000, 5000)
g.gravar_vigia(pasta, vigia)
r["entraram"] = [sorted(a["id"] for a in e["entraram"]), sorted(vigia["canais"])]
A2 = canal("A", [52000, 300, 200, 150, 70000], [12, 19, 26, 33, 4])  # uma semana depois: outro estouro
lidos = {"A": A2, "B": B}
g.canal = lambda cid, cache, n=30: lidos[cid]
s = g.vigiar(pasta, {})
r["semana"] = [[a["id"] for a in s["acertaram"]], [a["id"] for a in s["seguem"]], sorted(g.ler_vigia(pasta)["canais"])]
r["relatorio"] = "Acertaram de novo" in "\n".join(g.secao_vigia(s))
s = g.vigiar(pasta, {}, date.today() + timedelta(days=7 * g.VIGIA_SEMANAS))
r["oito_semanas"] = [[a["id"] for a in s["sairam"]], g.ler_vigia(pasta)["canais"]]
# quem estava na vigia e volta melhor no novos sai; passou do teto, sai o mais antigo
vigia = {"canais": {"C": {"desde": "2026-11-01", "estouros": []}, "Z": {"desde": "2026-10-01", "estouros": []}}}
e = g.por_na_vigia(vigia, [g.avaliar_canal(C, 50000, False)], "2026-12-10", 50000, 5000)
g.VIGIA_MAX = 1
e2 = g.por_na_vigia(vigia, [g.avaliar_canal(B, 50000, False)], "2026-12-10", 50000, 5000)
r["promovido"] = [[a["id"] for a in e["acertaram"]], e2["cortados"], sorted(vigia["canais"])]
print(json.dumps(r))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.deepEqual(r.tipos, ['rápido', 'lento', 'subindo', null, null]);
  assert.deepEqual(r.julgar, [
    ['de olho', false, 'o único estouro é lento', 1],
    ['cedo para dizer', true, '', 1],
    ['de olho', false, 'o estouro não puxou os seguintes', 1],
    ['consistente', true, '', 3],
    ['consistente', false, '', 3], // o lento conta para o veredito do canal com mais de um estouro
  ]);
  assert.deepEqual(r.entraram, [['A', 'B'], ['A', 'B']]);
  assert.deepEqual(r.semana, [['A'], ['B'], ['B']]);
  assert.equal(r.relatorio, true);
  assert.deepEqual(r.oito_semanas, [['B'], {}]);
  assert.deepEqual(r.promovido, [['C'], 1, ['B']]);
});

test('garimpo: canal novo é de até 30 dias, com a data exata quando o YouTube só diz "1 month ago", sem rede', async () => {
  const {python} = await import('../motor/lib/caminhos.mjs');
  const {execFileSync} = await import('node:child_process');
  const codigo = String.raw`
import json, sys, time
sys.path.insert(0, sys.argv[1])
import garimpo as g
agora = time.time()
lidos = []
exatas = {}
def data_exata(vid):
    lidos.append(vid)
    return exatas.get(vid)
g.data_exata = data_exata
def canal(dias):
    # a lista vem do mais novo ao mais velho; o "1 month ago" do YouTube vira 30 dias para todos os do mês
    return {"id": "c", "nome": "c", "handle": "@c", "inscritos": 1000,
            "videos": {f"v{i}": {"views": 1000, "ts": agora - d * 86400 - 3600, "titulo": "t", "dur": 600} for i, d in enumerate(dias)}}
r = {"padrao": g.IDADE_NOVOS}
c = canal([2, 9, 30, 30, 30]); exatas["v4"] = agora - 41 * 86400 - 3600
r["mes_velho"] = [g.acertar_idade(c, 30), lidos[-1], g.avaliar_canal(c, 50000, False)["idade_dias"]]
c = canal([2, 30, 30]); exatas["v2"] = agora - 30 * 86400 - 3600
r["mes_novo"] = [g.acertar_idade(c, 30), lidos[-1], g.avaliar_canal(c, 50000, False)["idade_dias"]]
n = len(lidos)
r["sem_duvida"] = [g.acertar_idade(canal([1, 7, 21]), 30), g.acertar_idade(canal([3, 60]), 30), len(lidos) - n]
r["sem_resposta"] = [g.acertar_idade(canal([5, 30]), 30)]
print(json.dumps(r))
`;
  const r = JSON.parse(execFileSync(python(), ['-I', '-c', codigo, path.join(MOTOR, 'motor', 'py')], {encoding: 'utf-8'}));
  assert.equal(r.padrao, 30);
  // "1 month ago" com 41 dias de verdade: lê a data do último da lista (o mais velho) e o canal passa de 30
  assert.deepEqual(r.mes_velho, [true, 'v4', 41]);
  assert.deepEqual(r.mes_novo, [true, 'v2', 30]);
  // 3 semanas: sem dúvida, não lê; "2 months ago": já passou, não lê
  assert.deepEqual(r.sem_duvida, [false, false, 0]);
  // o YouTube não respondeu: fica a aproximada
  assert.deepEqual(r.sem_resposta, [null]);
});

// A receita de retenção e CTA (motor/lib/receita.mjs, bin/receita.mjs e o que nasce com um canal novo), sem rede.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {acharPedidos, estudar, fixadoDoCanal, lembrete, lerCurva, lerFala, lerReceita, mmss, porMil} from '../motor/lib/receita.mjs';

const FALA = `# The Old House Nobody Wanted
Canal Exemplo · 144 mil views · 10:00 · publicado em 20261202 · https://www.youtube.com/watch?v=AAAAAAAAAAA
Legenda automática (en-orig).

[0:00] The house was empty for ten years and nobody knew why the kitchen light was still on at night.
[1:00] Before we open that door [music] with her, subscribe
[1:30] so you see what is behind it. It costs nothing.
[9:30] Which room would you open first? Tell me in the comments. Hit the like button and subscribe today my friends.
`;
const pasta = () => fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'receita-')));
const rodar = (arq, ...a) => spawnSync(process.execPath, [arq, ...a], {encoding: 'utf-8'});

test('receita: os pedidos do concorrente saem com o minuto, a frase e o comentário fixado', () => {
  const e = estudar(lerFala(FALA), ' likes  comentário\n    12  [fixado] [canal] [?] Which room would you open?\n     3  nice');
  assert.deepEqual([e.canal, e.duracao, e.lingua, e.id], ['Canal Exemplo', 600, 'en', 'AAAAAAAAAAA']);
  assert.deepEqual(e.pedidos.map((p) => p.tipo), ['inscricao', 'comentario', 'like', 'inscricao']);
  assert.ok(e.pedidos[0].em > 60 && e.pedidos[0].em < 90);
  assert.match(e.pedidos[0].antes, /Before we open that door with her,$/); // o [music] da legenda sai
  assert.match(e.pedidos[0].depois, /^so you see what is behind it/); // a frase continua na linha seguinte
  assert.equal(e.fixado, 'Which room would you open?');
  assert.equal(fixadoDoCanal('12  [fixado] alguém'), false); // fixado, mas não pelo canal
  assert.equal(fixadoDoCanal(null), null); // não lido não é "não fixou"
  assert.match(e.abre, /^The house was empty/);
  assert.equal(mmss(1019.6), '17:00'); // nunca 16:60
});

test('receita: a palavra na história não vira pedido, e língua sem lista não é "nenhum"', () => {
  const achar = (texto, l) => acharPedidos([{em: 0, texto}], l, 100)?.map((p) => p.tipo);
  assert.deepEqual(achar("Un coup de pouce de sa fille, et l'abonnement est juste en dessous.", 'fr-FR'), ['inscricao']);
  assert.deepEqual(achar('Abonnez-vous, et un pouce bleu.', 'fr'), ['inscricao', 'like']);
  assert.deepEqual(achar('I like this kitchen and I feel like staying.', 'en'), []);
  assert.deepEqual(achar('A me piace il mare. Metti mi piace e iscriviti.', 'it'), ['like', 'inscricao']);
  assert.deepEqual(achar('Se inscreva e deixa o like. Comenta aqui.', 'pt-BR'), ['inscricao', 'like', 'comentario']);
  assert.equal(achar('Zapisz się', 'pl'), undefined);
});

test('receita: o lembrete segue o estado e a idade dos vídeos', () => {
  const agora = '2026-12-28T12:00:00Z';
  const v = (i, dias, extra = {}) => ({id: `v${i}`, publicado: new Date(Date.parse(agora) - dias * 864e5).toISOString(), leituras: [{em: agora, views: 1000}], ...extra});
  const cinco = [1, 2, 3, 4, 5].map((i) => v(i, 8 + i));
  assert.match(lembrete(null, [], agora), /ainda não tem a receita/);
  assert.match(lembrete({estado: 'em branco', feita: null}, cinco, agora), /ainda não tem a receita/);
  assert.equal(lembrete({estado: 'hipótese', feita: '2026-12-01'}, cinco.slice(1), agora), null); // 4 ainda não bastam
  assert.equal(lembrete({estado: 'hipótese', feita: '2026-12-01'}, [...cinco.slice(1), v(9, 3)], agora), null); // com 3 dias não conta
  assert.match(lembrete({estado: 'hipótese', feita: '2026-12-01'}, [...cinco.slice(1), v(6, 30, {studio: {curva: {60: 50}}})], agora), /já há 5 vídeos.*faltam 4/);
  assert.equal(lembrete({estado: 'com os números do canal', feita: '2026-12-01'}, cinco, agora), null);
  assert.match(lembrete({estado: 'com os números do canal', feita: '2026-11-01'}, [...cinco, ...[6, 7, 8, 9, 10].map((i) => v(i, 8 + i))], agora), /10 vídeos saíram depois/);
  assert.match(lembrete({estado: 'desconhecido', feita: null}, [], agora), /não entendi/);
});

test('receita: a curva do Studio entra no registro e aparece por mil views', () => {
  assert.deepEqual(lerCurva('0:30=69 1:00=58,5% metade=40'), {30: 69, 60: 58.5, metade: 40});
  for (const ruim of ['', '30=69', '1:00=', '1:00=999']) assert.throws(() => lerCurva(ruim), /--curva/);
  assert.equal(porMil({studio: {inscritos: 70, views: 35000}}, 'inscritos'), 2);
  assert.equal(porMil({studio: {inscritos: 0}, leituras: [{views: 1000}]}, 'inscritos'), 0); // zero é número lido
  assert.equal(porMil({studio: {}, leituras: [{views: 1000}]}, 'likes'), null);
  const canal = pasta();
  try {
    fs.writeFileSync(path.join(canal, 'canal.json'), JSON.stringify({nome: 'Canal de teste', idioma: 'pt-BR'}));
    fs.writeFileSync(path.join(canal, 'resultados.json'), JSON.stringify({videos: [{id: 'jardim', titulo: 'O jardim', leituras: []}]}));
    const resultados = path.join(MOTOR, 'bin', 'resultados.mjs');
    assert.equal(rodar(resultados, canal, 'studio', 'jardim', '--curva', '1:00').status, 1);
    assert.equal(rodar(resultados, canal, 'studio', 'jardim', '--likes', 'muitos').status, 1);
    assert.match(rodar(resultados, canal, 'studio', 'jardim', '--curva', '0:30=70 1:00=60', '--views', '40.000', '--inscritos', '80').stdout, /2 pontos da curva, 40000 views, 80 inscritos/);
    const r = rodar(path.join(MOTOR, 'bin', 'receita.mjs'), canal);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /não existe/);
    assert.match(r.stdout, /jardim +40000 +70% +60% +— +2,0/);
  } finally {
    fs.rmSync(canal, {recursive: true, force: true});
  }
});

test('receita: o canal novo já nasce com a regra, o passo e o lugar dela; o comando funciona de dentro dele', () => {
  const raiz = pasta();
  try {
    const canal = path.join(raiz, 'canal-de-teste');
    const n = rodar(path.join(MOTOR, 'bin', 'novo-canal.mjs'), canal, '--nome', 'Canal de Teste', '--idioma', 'fr-FR', '--pais', 'França', '--nicho', 'jardins', '--sem-git');
    assert.equal(n.status, 0, n.stderr);
    assert.match(n.stdout, /receita de retenção e CTA/);
    const ler = (...p) => fs.readFileSync(path.join(canal, ...p), 'utf-8');
    assert.deepEqual(lerReceita(canal), {estado: 'em branco', feita: null});
    assert.match(ler('referencias', 'receita.md'), /^# Receita de retenção e CTA · Canal de Teste/);
    assert.match(ler('CLAUDE.md'), /\*\*Retenção e CTA \(28\/12\/2026\):\*\*/);
    assert.match(ler('.claude', 'skills', 'produzir', 'SKILL.md'), /referencias\/receita\.md/);
    assert.match(ler('.claude', 'skills', 'produzir', 'SKILL.md'), /O clipe contra a fala/);
    assert.ok(!/\{\{/.test(ler('referencias', 'receita.md')));
    const atalho = path.join(canal, 'motor.mjs');
    assert.match(rodar(atalho, 'estado').stdout, /Receita: este canal ainda não tem a receita/);
    fs.writeFileSync(path.join(canal, 'referencias', 'AAAAAAAAAAA-legenda.txt'), FALA);
    const l = spawnSync(process.execPath, ['motor.mjs', 'receita', 'ler', 'referencias', '--saida', 'referencias/pedidos.md'], {encoding: 'utf-8', cwd: canal});
    assert.equal(l.status, 0, l.stderr);
    assert.match(ler('referencias', 'pedidos.md'), /\| Canal Exemplo: The Old House Nobody Wanted \| 1:\d\d \(1\d%\), 9:\d\d \(9\d%\) \|/);
    fs.writeFileSync(path.join(canal, 'referencias', 'receita.md'), ler('referencias', 'receita.md').replace('**Estado:** em branco', '**Estado:** hipótese (só os concorrentes)').replace('AAAA-MM-DD', '2026-12-28'));
    assert.deepEqual(lerReceita(canal), {estado: 'hipótese', feita: '2026-12-28'});
    assert.doesNotMatch(rodar(atalho, 'estado').stdout, /Receita:/);
  } finally {
    fs.rmSync(raiz, {recursive: true, force: true});
  }
});

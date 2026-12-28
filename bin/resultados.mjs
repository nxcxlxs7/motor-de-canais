#!/usr/bin/env node
// O registro de testes do canal (22/12/2026): o que cada vídeo mudou e quantas views fez depois. A regra está em
// motor/lib/resultados.mjs; o que é guardado, em docs/RESULTADOS.md.
//
// Uso (do canal: node motor.mjs resultados …):
//   node bin/resultados.mjs <pasta do canal> [--sem-rede] [--agora] [--json]
//        lê as views do canal no YouTube (no máximo uma vez a cada 20 h; --agora lê de novo; --sem-rede não lê) e mostra
//        o placar: cada vídeo contra os outros na mesma idade, e o que foi testado
//   node bin/resultados.mjs <pasta do canal> anotar <vídeo> <assunto|roteiro|duracao|titulo|capa> "<o que mudou>"
//   node bin/resultados.mjs <pasta do canal> anotar <vídeo> nenhum
//        o teste de um vídeo que já saiu (o de um vídeo novo vai no pauta.json, campo "teste")
//   node bin/resultados.mjs <pasta do canal> studio <vídeo> [--cliques 5,8] [--minutos 6:20]
//        [--curva "0:30=69 1:00=59 1:30=54 2:00=52 metade=40"] [--views 43400] [--inscritos 35] [--likes 165] [--comentarios 9]
//        o que só o YouTube Studio mostra: a taxa de cliques na capa (%), a duração média da visualização, quantos por
//        cento ainda assistem em cada instante, e os inscritos, likes e comentários que o vídeo trouxe (docs/RETENCAO.md)
// <vídeo>: o nome da pasta, o id ou o link do YouTube.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {lembrete, lerCurva, lerReceita} from '../motor/lib/receita.mjs';
import {acertarRegistro, erroNoTeste, gravarRegistro, juntarLeitura, lerRegistro, LIMITES, memoriaDoCanal, PECAS, placar, semDataExata} from '../motor/lib/resultados.mjs';

const args = process.argv.slice(2);
const NUMEROS = ['views', 'inscritos', 'likes', 'comentarios']; // os do Studio, contados desde que o vídeo saiu
const COM_VALOR = ['--cliques', '--minutos', '--curva', ...NUMEROS.map((n) => `--${n}`)];
const soltos = args.filter((a, i) => !a.startsWith('--') && !COM_VALOR.includes(args[i - 1]));
const valor = (nome) => (args.includes(nome) ? args[args.indexOf(nome) + 1] : undefined);
const parar = (msg, codigo = 1) => {
  console.error(msg);
  process.exit(codigo);
};

const pasta = path.resolve(soltos[0] ?? '.');
if (!fs.existsSync(path.join(pasta, 'canal.json'))) parar(`Não achei canal.json em ${pasta}. Uso: node bin/resultados.mjs <pasta do canal> [anotar | studio]`);
const canal = JSON.parse(fs.readFileSync(path.join(pasta, 'canal.json'), 'utf-8'));
const reg = lerRegistro(pasta);
if (acertarRegistro(reg, pasta).length) gravarRegistro(pasta, reg);

const mil = (n) => (n === null || n === undefined ? '—' : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} mi` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace('.', ',')} mil` : String(n));
const vezes = (r) => r < 0.1 ? 'menos de 0,1×' : `${(r >= 10 ? r.toFixed(0) : r.toFixed(1)).replace('.', ',')}×`;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const NOME = {rendeu: 'rendeu', igual: 'igual aos outros', fraco: 'fraco', cedo: 'cedo para dizer'};

const doRegistro = (x) => {
  const id = /(?:v=|youtu\.be\/|\/shorts\/)([\w-]{11})/.exec(x ?? '')?.[1] ?? x;
  const v = reg.videos.find((y) => y.id === id || y.youtube === id);
  if (!v) parar(`"${x}" não está no registro. ${reg.videos.length ? `Os que estão: ${reg.videos.map((y) => y.id).join(', ')}` : 'Ele está vazio: rode "node motor.mjs resultados" primeiro.'}`);
  return v;
};

if (soltos[1] === 'anotar') {
  const [, , qual, peca, ...resto] = soltos;
  const v = doRegistro(qual);
  const teste = peca === 'nenhum' ? null : {peca, mudou: resto.join(' ')};
  const erro = erroNoTeste(teste);
  if (erro) parar(erro);
  v.teste = teste;
  gravarRegistro(pasta, reg);
  console.log(`${v.id}: ${teste ? `testa ${PECAS[peca]} (${teste.mudou})` : 'não testa nada'}`);
  process.exit(0);
}

if (soltos[1] === 'studio') {
  const v = doRegistro(soltos[2]);
  const [c, m] = [valor('--cliques'), valor('--minutos')];
  const outros = Object.fromEntries(NUMEROS.filter((n) => args.includes(`--${n}`)).map((n) => [n, Number(String(valor(`--${n}`)).replace(/[.\s]/g, ''))]));
  if (c === undefined && m === undefined && !args.includes('--curva') && !Object.keys(outros).length) parar('Diga o que o Studio mostra: --cliques 5,8 (a taxa de cliques na capa, em %), --minutos 6:20 (a duração média da visualização), --curva "0:30=69 1:00=59 1:30=54 2:00=52 metade=40", --views, --inscritos, --likes, --comentarios.');
  for (const [n, x] of Object.entries(outros)) if (!Number.isInteger(x)) parar(`--${n} é um número inteiro (43400), e veio "${valor(`--${n}`)}".`);
  let curva;
  try {
    curva = args.includes('--curva') ? lerCurva(valor('--curva') ?? '') : undefined;
  } catch (e) {
    parar(e.message);
  }
  const cliques = c === undefined ? undefined : Number(String(c).replace('%', '').replace(',', '.'));
  const partes = m === undefined ? null : /^(\d+):(\d{2})$/.exec(m);
  if (c !== undefined && !(cliques > 0 && cliques <= 100)) parar(`--cliques é uma porcentagem (5,8), e veio "${c}".`);
  if (m !== undefined && !partes) parar(`--minutos é m:ss (6:20), e veio "${m}".`);
  v.studio = {...v.studio, ...(cliques ? {cliques} : {}), ...(partes ? {segundos: partes[1] * 60 + Number(partes[2])} : {}), ...(curva ? {curva} : {}), ...outros, em: new Date().toISOString()};
  gravarRegistro(pasta, reg);
  console.log(`${v.id}: ${[v.studio.cliques && `${String(v.studio.cliques).replace('.', ',')}% de cliques na capa`, v.studio.segundos && `${mmss(v.studio.segundos)} por visualização`, v.studio.curva && `${Object.keys(v.studio.curva).length} pontos da curva`, ...NUMEROS.map((n) => v.studio[n] !== undefined && `${v.studio[n]} ${n}`)].filter(Boolean).join(', ')}`);
  process.exit(0);
}
if (soltos[1]) parar(`Não conheço "${soltos[1]}". Os comandos são: anotar, studio, ou nada (lê e mostra o placar).`);

// a leitura: uma lista por dia, e a data exata de cada vídeo uma vez só
let recado = null;
const horas = reg.lido ? (Date.now() - new Date(reg.lido)) / 36e5 : Infinity;
const GARIMPO = path.join(MOTOR, 'motor', 'py', 'garimpo.py');
const garimpo = (...a) => spawnSync(python(), ['-I', GARIMPO, ...a], {encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024});
if (args.includes('--sem-rede')) recado = 'sem leitura nova (--sem-rede)';
else if (!canal.handle) recado = 'sem leitura: falta o "handle" (@canal) no canal.json';
else if (horas < LIMITES.entreLeituras && !args.includes('--agora')) recado = `sem leitura nova: a última foi há ${Math.round(horas)} h (--agora lê de novo)`;
else {
  const agora = new Date().toISOString();
  const r = garimpo('canal', canal.handle, '--n', '100', '--json');
  let lista = null;
  try {
    lista = JSON.parse(r.stdout.trim().split('\n').pop()).videos;
  } catch {
    lista = null;
  }
  if (r.status !== 0 || !lista?.length) recado = `NÃO LIDO: ${(r.stderr || '').trim().split('\n').pop() || 'o canal veio sem vídeos'}. O placar é o da última leitura`;
  else {
    const novos = juntarLeitura(reg.videos, lista, agora, memoriaDoCanal(pasta));
    reg.lido = agora;
    gravarRegistro(pasta, reg); // antes das datas: se o YouTube recusar, a leitura de hoje já está guardada
    const faltam = semDataExata(reg.videos, agora).slice(0, 40); // o resto fica para a próxima leitura
    if (faltam.length) {
      if (!args.includes('--json')) console.log(`Lendo a data exata de ${faltam.length} vídeo(s), só desta vez (uns ${Math.ceil(faltam.length * 2.5 / 10) * 10} s)…`);
      const d = garimpo('datas', ...faltam.map((v) => v.youtube));
      let achadas = {};
      try {
        achadas = JSON.parse(d.stdout.trim().split('\n').pop());
      } catch {
        achadas = {};
      }
      for (const v of faltam) if (achadas[v.youtube]) Object.assign(v, {publicado: new Date(achadas[v.youtube] * 1000).toISOString(), exata: true});
      gravarRegistro(pasta, reg);
      if (d.status === 4) recado = 'o YouTube recusou no meio das datas: espere uns 40 minutos; a próxima leitura continua de onde parou';
    }
    if (novos && !args.includes('--json')) console.log(`${novos} vídeo(s) do canal entraram no registro.`);
  }
}

const p = placar(reg.videos);
const semTeste = p.linhas.filter((l) => l.teste === undefined);
const semData = p.linhas.filter((l) => !l.exata).length;
const naoMedido = [
  'cliques na capa e minutos por visualização (só o Studio mostra: node motor.mjs resultados studio <vídeo> --cliques 5,8 --minutos 6:20 --curva "0:30=69 1:00=59")',
  'por que um vídeo rendeu: o teste diz o que mudou de propósito, não o que mais mudou no mundo naquela semana',
];
if (args.includes('--json')) {
  console.log(JSON.stringify({canal: canal.nome, lido: reg.lido, recado, ...p, naoMedido}, null, 1));
  process.exit(0);
}

console.log(`${canal.nome ?? path.basename(pasta)}: ${p.linhas.length} vídeo(s) no ar · última leitura ${reg.lido ? new Date(reg.lido).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'}) : 'nenhuma'}`);
if (recado) console.log(`(${recado})`);
if (p.linhas.length) {
  const larg = Math.min(16, Math.max(5, ...p.linhas.map((l) => l.id.length)));
  console.log(`\n${'vídeo'.padEnd(larg)}  no ar em    views agora   ${LIMITES.marcos.map((m) => `${m} dias`.padStart(8)).join('  ')}  resultado`);
  for (const l of p.linhas) {
    const j = l.juizo;
    const res = j.resultado === 'cedo' ? `cedo para dizer${l.bruta ? ` (${vezes(l.bruta)} os outros, de todas as idades)` : ''}` : `${NOME[j.resultado]}: ${vezes(j.razao)} os outros aos ${j.marco} dias`;
    console.log(`${l.id.slice(0, larg).padEnd(larg)}  ${l.publicado ? new Date(l.publicado).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'}) : '?'}${l.exata ? ' ' : '~'}     ${mil(l.views).padStart(9)}     ${LIMITES.marcos.map((m) => mil(l.marcos[m]).padStart(8)).join('  ')}  ${res}`);
    const extra = [l.id === l.youtube && `"${l.titulo.length > 70 ? `${l.titulo.slice(0, 69)}…` : l.titulo}"`, l.teste && `testou ${PECAS[l.teste.peca]}: ${l.teste.mudou}`, l.studio?.cliques && `${String(l.studio.cliques).replace('.', ',')}% de cliques`, l.studio?.segundos && `${mmss(l.studio.segundos)} por visualização`, l.studio?.curva?.[60] !== undefined && `${Math.round(l.studio.curva[60])}% ainda assistem a 1:00`].filter(Boolean).join(' · ');
    if (extra) console.log(`${' '.repeat(larg)}  ${extra}`);
  }
  console.log(`\nComo ler: "2 dias", "7 dias" e "28 dias" são as views naquela idade. O resultado compara com a mediana dos ${LIMITES.vizinhos} vídeos mais próximos na mesma idade: ${LIMITES.rendeu}× ou mais, e acima de 3 em cada 4 deles, rendeu; ${String(LIMITES.fraco).replace('.', ',')}× ou menos, e abaixo de 3 em cada 4, é fraco. O — é o que ninguém leu na hora.`);
}
if (p.mudancas.length) {
  console.log('\nO que foi testado:');
  for (const x of p.mudancas) {
    console.log(`  ${PECAS[x.peca]} (${x.mudou}): ${x.conclusao}`);
    for (const t of x.testes) if (t.resultado !== 'cedo') console.log(`    - ${t.video.id}: ${NOME[t.resultado]}, ${vezes(t.razao)} os outros aos ${t.marco} dias`);
  }
} else if (p.linhas.length) console.log('\nNenhum teste anotado ainda. O do próximo vídeo vai no pauta.json: "teste": {"peca": "duracao", "mudou": "25 min em vez de 16"}');
if (semTeste.length && p.mudancas.length) console.log(`\nSem anotação do que mudaram: ${semTeste.length} vídeo(s).`);
if (semData) console.log(`Com ~ na data: a exata ainda não foi lida, ou o vídeo já passou da idade de comparar (${semData}).`);
if (p.foraDoAr.length) console.log(`No registro, ainda fora do ar ou não achados no canal: ${p.foraDoAr.join(', ')}.`);
const falta = lembrete(lerReceita(pasta), reg.videos);
if (falta) console.log(`\nReceita: ${falta}.`);
console.log(`\nNão medido: ${naoMedido.join('; ')}.`);

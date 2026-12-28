#!/usr/bin/env node
// A conferência que libera a narração no modo automático (08/12/2026). Só código: nenhum agente aprova nada.
//
// Uso:  node bin/conferir.mjs <pasta do vídeo> [--json]        (do canal: node motor.mjs <vídeo> conferir)
//
// Confere as regras do canal que dá para medir, antes de gastar voz:
//   pauta      videos/<vídeo>/pauta.json: título (até 100 caracteres), link do modelo, título conferido inédito no
//              idioma há no máximo 3 dias ("inedito": "AAAA-MM-DD", gravado depois do "garimpo checar"), e não é
//              tema sensível ("sensivel": true sempre volta ao dono; docs/DIRETRIZES.md §5)
//   teste      o que este vídeo muda de propósito ("teste": {"peca", "mudou"}, ou null): uma peça só, para o resultado
//              dizer alguma coisa (motor/lib/resultados.mjs). Sem o campo, não trava: sai em "não medido"
//   proposta   proposta.md gravada (no automático, o dono lê depois)
//   duração    caracteres ÷ ritmo da voz (canal.json › voz.ritmo) perto da do modelo ("duracaoModelo", em segundos): 60% a 150%
//   modelo     o roteiro não repete o modelo.txt (sequências de 6 palavras iguais; só pega a mesma língua)
//   estrutura  os pontos que seguram a pessoa no modelo estão no nosso, na ordem dele, com as promessas pagas
//              (motor/lib/estrutura.mjs, docs/ESTRUTURA.md). Vídeo que já estava liberado ou narrado antes da 0.2.13 passa
//   variedade  o roteiro não repete o canal (motor/lib/variedade.mjs): frase fixa em 3+ vídeos, vício, o CTA de um
//              vídeo recente, abertura ou fecho parecidos, mídia já usada em 2+ vídeos
//   fatos      a checagem de fatos sem pendência e na versão atual do roteiro (motor/lib/fatos.mjs)
//   compilar   sem erro nem aviso, com a narração do ensaio (se houver gerado/timeline.json)
//   crédito    o que a voz vai gerar (narrar.py --estimar) cabe no teto do canal (autonomia.tetoCaracteres) e no saldo
// Grava conferencia.json no vídeo; sai com 1 se sobrar pendência. O que não dá para medir sai em "não medido".
//
// pauta.json: {"titulo": "...", "modelo": "https://www.youtube.com/watch?v=...", "tituloModelo": "...",
//              "duracaoModelo": 612, "inedito": "2026-12-08", "sensivel": false, "sequencia": false,
//              "teste": {"peca": "assunto", "mudou": "primeiro vídeo sobre netos"}}
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {abrirVideo, lerRoteiro, MOTOR, python} from '../motor/lib/caminhos.mjs';
import {compilar} from '../motor/lib/compilar.mjs';
import {estruturaDaPasta, jaNarrado} from '../motor/lib/estrutura.mjs';
import {blocosDoRoteiro, conferir as conferirFatos, normal} from '../motor/lib/fatos.mjs';
import {erroNoTeste, foraDaMemoria, lerRegistro, PECAS} from '../motor/lib/resultados.mjs';
import {conferirVariedade, entradaDaPasta, memoriaComProducao} from '../motor/lib/variedade.mjs';

const args = process.argv.slice(2);
const alvo = args.find((a) => !a.startsWith('--'));
const comoJson = args.includes('--json');
if (!alvo) {
  console.error('Uso: node bin/conferir.mjs <pasta do vídeo> [--json]');
  process.exit(1);
}
const video = abrirVideo(alvo);
const dir = video.dir;
const canal = video.canal ?? {};
const lerJson = (p) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {
    return null;
  }
};
const itens = []; // {item, ok, msg}
const naoMedido = [];
const ok = (item, msg) => itens.push({item, ok: true, msg});
const pend = (item, msg) => itens.push({item, ok: false, msg});

// pauta
const pauta = lerJson(path.join(dir, 'pauta.json'));
if (!pauta) pend('pauta', 'falta o pauta.json (título, modelo, duracaoModelo, inedito, sensivel)');
else {
  const t = String(pauta.titulo ?? '').trim();
  if (!t) pend('pauta', 'sem título');
  else if (t.length > 100) pend('pauta', `título com ${t.length} caracteres (o YouTube aceita 100)`);
  else ok('pauta', `título: ${t}`);
  if (!/^https:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}/.test(pauta.modelo ?? '')) pend('pauta', 'sem o link do vídeo modelo (regra: toda pauta leva o link do gringo de origem)');
  const dias = pauta.inedito ? (Date.now() - new Date(`${pauta.inedito}T12:00:00`).getTime()) / 864e5 : null;
  if (dias === null || Number.isNaN(dias)) pend('pauta', 'sem "inedito": confira o título no idioma (garimpo paises ou checar) e grave a data');
  else if (dias > 3.5) pend('pauta', `o título foi conferido inédito há ${Math.floor(dias)} dias: confira de novo (garimpo paises ou checar)`);
  else ok('pauta', `título conferido inédito em ${pauta.inedito}`);
  if (pauta.sensivel) pend('pauta', 'tema sensível (docs/DIRETRIZES.md §5): o dono decide, nunca no automático');
  if (pauta.teste === undefined) naoMedido.push('o que este vídeo testa (falta o "teste" no pauta.json; null quando não testa nada)');
  else if (erroNoTeste(pauta.teste)) pend('teste', erroNoTeste(pauta.teste));
  else ok('teste', pauta.teste ? `${PECAS[pauta.teste.peca]}: ${pauta.teste.mudou}` : 'este vídeo não testa nada');
}

// proposta
if (fs.existsSync(path.join(dir, 'proposta.md'))) ok('proposta', 'proposta.md gravada');
else pend('proposta', 'falta a proposta.md (no automático ela fica gravada para o dono ler depois)');

// roteiro: texto e duração
const roteiro = lerRoteiro(video);
const blocos = blocosDoRoteiro(roteiro);
const caracteres = blocos.reduce((s, b) => s + b.texto.length, 0);
const voz = roteiro.voz ?? canal.voz ?? {};
const ritmo = Number(voz.ritmo ?? canal.voz?.ritmo);
if (ritmo > 0 && pauta?.duracaoModelo > 0) {
  const est = caracteres / ritmo;
  const r = est / pauta.duracaoModelo;
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const msg = `${mmss(est)} estimados (${caracteres} caracteres ÷ ${ritmo}/s) para ${mmss(pauta.duracaoModelo)} do modelo (${Math.round(r * 100)}%)`;
  if (r < 0.6 || r > 1.5) pend('duração', `${msg}: fora de 60% a 150%`);
  else ok('duração', msg);
} else naoMedido.push(`duração (falta ${ritmo > 0 ? 'o "duracaoModelo" no pauta.json' : 'o voz.ritmo no canal.json'})`);

// modelo: sequências de 6 palavras iguais às da transcrição do modelo
const arqModelo = ['modelo.txt', 'modelo.pt.txt'].map((n) => path.join(dir, n)).find((p) => fs.existsSync(p));
if (arqModelo) {
  const palavras = (t) => normal(t).replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
  const seq = (ws) => new Set(ws.slice(0, Math.max(0, ws.length - 5)).map((_, i) => ws.slice(i, i + 6).join(' ')));
  const doModelo = seq(palavras(fs.readFileSync(arqModelo, 'utf-8')));
  const nossas = [...seq(palavras(blocos.map((b) => b.texto).join(' ')))];
  const iguais = nossas.filter((s) => doModelo.has(s));
  const pct = nossas.length ? (100 * iguais.length) / nossas.length : 0;
  if (pct > 3) pend('modelo', `${pct.toFixed(1)}% das sequências de 6 palavras são iguais às do modelo (ex.: "${iguais[0]}"): reescreva (docs/DIRETRIZES.md §2)`);
  else ok('modelo', `${pct.toFixed(1)}% de sequências iguais ao modelo`);
  naoMedido.push('tradução do modelo para outra língua (a comparação só pega a mesma língua)');
} else naoMedido.push('comparação com o modelo (sem modelo.txt)');

// estrutura: o que o modelo faz para segurar a pessoa está no nosso? Vídeo que passou na conferência, ou que a voz do
// canal já narrou, sem este item (antes da 0.2.13) não volta atrás: mudar a estrutura dele pediria narrar de novo.
const anterior = lerJson(path.join(dir, 'conferencia.json'));
const antesDaEstrutura = !fs.existsSync(path.join(dir, 'estrutura.json')) && !anterior?.itens?.some((i) => i.item === 'estrutura') && (anterior?.ok === true || jaNarrado(dir));
if (antesDaEstrutura) naoMedido.push('a estrutura do modelo (o vídeo já estava liberado ou narrado quando a regra chegou, na 0.2.13)');
else {
  let r;
  try {
    r = estruturaDaPasta({dir, roteiro, canal});
  } catch (e) {
    r = {falta: e.message};
  }
  if (r.falta) pend('estrutura', r.falta);
  else if (r.pendencias.length) for (const p of r.pendencias) pend('estrutura', p);
  else ok('estrutura', `${r.tabela.filter((t) => t.blocos.length).length} de ${r.tabela.length} pontos do modelo no nosso, ${r.promessas.length} promessa(s) paga(s)${r.avisos.length ? ` (${r.avisos.length} aviso(s): node motor.mjs <vídeo> estrutura)` : ''}`);
  if (!r.falta) naoMedido.push(...r.naoMedido.map((x) => `estrutura: ${x}`));
}

// variedade: o roteiro contra a memória do canal (as frases fixas, o CTA, a abertura e o fecho, a mídia repetida)
if (video.canalDir) {
  const memoria = memoriaComProducao(video.canalDir, path.basename(dir));
  const r = conferirVariedade({entrada: entradaDaPasta(dir), memoria, permitidas: canal.variedade?.permitidas, idioma: canal.idioma});
  if (!memoria.videos.length) ok('variedade', 'memória do canal vazia (canal novo; com vídeos no ar: node motor.mjs variedade semear)');
  else if (r.pendencias.length) for (const p of r.pendencias) pend('variedade', `${p.tipo}: ${p.msg}`);
  else ok('variedade', `nada repete os ${r.anteriores} vídeos do canal${memoria.emProducao.length ? ` (${memoria.emProducao.length} ainda em produção)` : ''}${r.avisos.length ? ` (${r.avisos.length} aviso(s), ${[...new Set(r.avisos.map((a) => a.tipo))].join(', ')}: leia com node motor.mjs <vídeo> variedade)` : ''}`);
  naoMedido.push(...r.naoMedido.map((x) => `variedade: ${x}`));
  const fora = foraDaMemoria(lerRegistro(video.canalDir).videos, memoria);
  if (fora.length) naoMedido.push(`variedade: ${fora.length} vídeo(s) no ar fora da memória do canal (node motor.mjs variedade semear)`);
} else naoMedido.push('variedade (o vídeo não está numa pasta de canal)');

// fatos
const checagem = lerJson(path.join(dir, 'fatos', 'checagem.json'));
if (!checagem) pend('fatos', 'sem checagem de fatos (fontes → fatos → agente checador-de-fatos → fatos)');
else {
  const fontes = lerJson(path.join(dir, 'fatos', 'fontes.json')) ?? [];
  const cache = new Map();
  const copia = (n) => {
    if (!cache.has(n)) {
      const f = fontes.find((x) => x.n === Number(n) && (x.status === 'ok' || x.status === 'manual'));
      const arq = f && path.join(dir, ...f.arquivo.split('/'));
      cache.set(n, arq && fs.existsSync(arq) ? normal(fs.readFileSync(arq, 'utf-8')) : null);
    }
    return cache.get(n);
  };
  const r = conferirFatos({blocos, checagem, copia});
  if (r.ok) ok('fatos', `${r.afirmacoes} afirmações, ${r.vereditos.confirmada} confirmadas nas cópias, nenhuma pendência`);
  else pend('fatos', `${r.pendencias} pendência(s): rode "fatos" para ver`);
}

// compilar com a narração do ensaio
if (fs.existsSync(path.join(dir, 'gerado', 'timeline.json'))) {
  const log = console.log;
  console.log = () => {};
  let c;
  try {
    c = compilar(video);
  } catch (e) {
    c = {avisos: [], erros: [e.message]};
  } finally {
    console.log = log;
  }
  const problemas = [...c.erros, ...c.avisos.filter((a) => !/^sem trilha/.test(a))];
  if (problemas.length) pend('compilar', `${problemas.length} aviso(s)/erro(s): ${problemas.slice(0, 3).join(' | ')}${problemas.length > 3 ? ' …' : ''}`);
  else ok('compilar', 'sem aviso');
} else naoMedido.push('compilar (sem narração de ensaio em gerado/timeline.json)');

// crédito de voz
const est = spawnSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'narrar.py'), dir, '--estimar'], {encoding: 'utf-8'});
let estimativa = null;
try {
  if (est.status === 0) estimativa = JSON.parse(est.stdout.trim().split('\n').pop());
} catch {
  estimativa = null;
}
if (!estimativa) pend('crédito', `não consegui estimar a narração: ${(est.stderr || est.stdout || '').trim().split('\n').pop()}`);
else if (estimativa.motor !== 'elevenlabs') ok('crédito', `voz ${estimativa.motor}: não gasta crédito`);
else {
  const teto = canal.autonomia?.tetoCaracteres;
  const restam = estimativa.saldo?.restam;
  const msg = `a voz vai gerar ${estimativa.aGerar} caracteres (${estimativa.blocosNovos.length} de ${estimativa.blocos} blocos; o resto está no cache)`;
  if (teto && estimativa.aGerar > teto) pend('crédito', `${msg}, acima do teto do canal (${teto})`);
  else if (typeof restam === 'number' && estimativa.aGerar > restam) pend('crédito', `${msg}, e a conta só tem ${restam}`);
  else ok('crédito', `${msg}${teto ? `; teto ${teto}` : ''}${typeof restam === 'number' ? `; a conta tem ${restam}` : ''}`);
  if (typeof restam !== 'number') naoMedido.push('saldo da ElevenLabs (a chave não deixa ler, ou sem rede)');
}

naoMedido.push('se o título é a tradução fiel do modelo', 'pronúncia de nomes e números (só ouvindo)', 'o que a voz paga vai realmente dizer (a ElevenLabs devolve os tempos do texto enviado; comparar palavra por palavra pede transcrição, que custa crédito)');
const pendencias = itens.filter((i) => !i.ok);
const resultado = {ok: pendencias.length === 0, pendencias: pendencias.length, data: new Date().toISOString(), autonomia: canal.autonomia ?? null, ...(antesDaEstrutura ? {antesDaEstrutura} : {}), itens, naoMedido};
fs.writeFileSync(path.join(dir, 'conferencia.json'), JSON.stringify(resultado, null, 2));
if (comoJson) console.log(JSON.stringify(resultado, null, 2));
else {
  console.log(`${video.id}: conferência das regras antes da voz`);
  for (const i of itens) console.log(`  ${i.ok ? 'ok' : '⚠ '} ${i.item}: ${i.msg}`);
  console.log(resultado.ok ? '\nnenhuma pendência: pode narrar.' : `\n${pendencias.length} pendência(s): no modo automático, a narração espera.`);
  console.log(`\nNão medido: ${naoMedido.join('; ')}.`);
}
process.exit(resultado.ok ? 0 : 1);

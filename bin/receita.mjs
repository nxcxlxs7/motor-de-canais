#!/usr/bin/env node
// A receita de retenção e CTA de um canal (28/12/2026). O método está em docs/RETENCAO.md; a regra, em motor/lib/receita.mjs.
//
// Uso (do canal: node motor.mjs receita …):
//   node bin/receita.mjs <pasta do canal>
//        em que pé está a receita (referencias/receita.md), o que o Studio mostrou de cada vídeo (o que foi anotado com
//        "resultados studio") e em que minuto os nossos vídeos pedem inscrição, like e comentário
//   node bin/receita.mjs ler <arquivo ou pasta>… [--saida <arquivo.md>]
//        os concorrentes: de cada fala salva pelo garimpo ("garimpo legenda <id> --saida <id>-legenda.txt" ou "garimpo
//        modelo"), a abertura, o minuto e a frase de cada pedido, o fecho e o comentário fixado (do <id>-comentarios.txt
//        ao lado, de "garimpo comentarios <id> --saida …"). Não vai à rede
import fs from 'node:fs';
import path from 'node:path';
import {acharPedidos, ARQUIVO, estudar, lembrete, lerFala, lerReceita, mmss, NOMES, porMil, relatorio} from '../motor/lib/receita.mjs';
import {lerRegistro} from '../motor/lib/resultados.mjs';
import {lerMemoria} from '../motor/lib/variedade.mjs';

const args = process.argv.slice(2);
const parar = (msg) => {
  console.error(msg);
  process.exit(1);
};

if (args[0] === 'ler') {
  const saida = args.includes('--saida') ? args[args.indexOf('--saida') + 1] : null;
  const alvos = args.slice(1).filter((a, i, l) => a !== '--saida' && l[i - 1] !== '--saida');
  const falas = alvos.flatMap((a) => {
    if (!fs.existsSync(a)) parar(`Não achei ${a}`);
    if (!fs.statSync(a).isDirectory()) return [a];
    return fs.readdirSync(a, {recursive: true}).map(String).filter((n) => /(?:-legenda|^modelo|[\\/]modelo)\.txt$/.test(n)).sort().map((n) => path.join(a, n));
  });
  if (!falas.length) parar('Nenhuma fala para ler. Baixe com "garimpo legenda <id> --saida <pasta>/<id>-legenda.txt" e passe os arquivos ou a pasta.');
  const estudos = falas.map((f) => {
    const c = /-legenda\.txt$/.test(f) ? f.replace(/-legenda\.txt$/, '-comentarios.txt') : path.join(path.dirname(f), 'comentarios.txt');
    const fala = lerFala(fs.readFileSync(f, 'utf-8'));
    if (!fala.partes.length) parar(`${f} não tem linhas "[m:ss] texto": é a saída do "garimpo legenda" ou do "garimpo modelo"?`);
    return estudar(fala, fs.existsSync(c) ? fs.readFileSync(c, 'utf-8') : null);
  });
  const txt = relatorio(estudos);
  if (saida) {
    fs.writeFileSync(saida, txt);
    console.log(`${estudos.length} vídeo(s) lidos -> ${saida}`);
    console.log(txt.slice(txt.indexOf('## Em que minuto')));
  } else console.log(txt);
  process.exit(0);
}

const pasta = path.resolve(args.find((a) => !a.startsWith('--')) ?? '.');
if (!fs.existsSync(path.join(pasta, 'canal.json'))) parar(`Não achei canal.json em ${pasta}. Uso: node bin/receita.mjs <pasta do canal> | ler <arquivo ou pasta>…`);
const canal = JSON.parse(fs.readFileSync(path.join(pasta, 'canal.json'), 'utf-8'));
const receita = lerReceita(pasta);
const {videos} = lerRegistro(pasta);
const dec = (n, c = 1) => (n === null || n === undefined ? '—' : n.toFixed(c).replace('.', ','));

console.log(`${canal.nome ?? path.basename(pasta)}: receita de retenção e CTA ${receita ? `${receita.estado}${receita.feita ? `, de ${receita.feita}` : ''}` : `não existe (${ARQUIVO})`}`);
const l = lembrete(receita, videos);
if (l) console.log(`  ! ${l}`);

const comCurva = videos.filter((v) => v.studio?.curva).sort((a, b) => (b.studio.views ?? b.leituras?.at(-1)?.views ?? 0) - (a.studio.views ?? a.leituras?.at(-1)?.views ?? 0));
if (comCurva.length) {
  const marcos = [...new Set(comCurva.flatMap((v) => Object.keys(v.studio.curva)))].sort((a, b) => (a === 'metade') - (b === 'metade') || a - b);
  console.log(`\nO que o Studio mostrou (quantos por cento ainda assistem; por mil views):`);
  const cab = ['vídeo', 'views', ...marcos.map((m) => (m === 'metade' ? 'metade' : mmss(Number(m)))), 'média', 'inscr.', 'likes', 'coment.'];
  const linhas = comCurva.map((v) => [v.id, String(v.studio.views ?? v.leituras?.at(-1)?.views ?? '?'), ...marcos.map((m) => (v.studio.curva[m] === undefined ? '—' : `${dec(v.studio.curva[m], 0)}%`)), v.studio.segundos ? mmss(v.studio.segundos) : '—', dec(porMil(v, 'inscritos')), dec(porMil(v, 'likes')), dec(porMil(v, 'comentarios'))]);
  const larg = cab.map((c, i) => Math.max(c.length, ...linhas.map((x) => x[i].length)));
  for (const x of [cab, ...linhas]) console.log(`  ${x.map((c, i) => (i ? c.padStart(larg[i]) : c.padEnd(larg[i]))).join('  ')}`);
  console.log('  Compare vídeos de views parecidas: quanto mais gente nova o YouTube traz, menor a parte que fica no começo.');
} else console.log('\nNenhuma curva do Studio anotada: node motor.mjs resultados studio <vídeo> --curva "0:30=69 1:00=59 1:30=54 2:00=52 metade=40" [--views …] [--inscritos …] [--likes …] [--comentarios …]');

// em que altura os nossos pedem: a memória guarda a fala inteira; o minuto sai da proporção de palavras
const nossos = lerMemoria(pasta).videos.filter((v) => v.texto).slice(-15);
if (nossos.length) {
  console.log(`\nEm que altura os nossos últimos ${nossos.length} pedem (% da fala, por busca de palavras):`);
  const larg = Math.min(18, Math.max(...nossos.map((v) => v.id.length)));
  for (const v of nossos) {
    const ps = acharPedidos([{em: 0, texto: v.texto.replace(/\s+/g, ' ')}], canal.idioma, 100);
    if (!ps) {
      console.log(`  não medido: sem lista de palavras para "${canal.idioma}"`);
      break;
    }
    console.log(`  ${v.id.slice(0, larg).padEnd(larg)}  ${Object.keys(NOMES).map((t) => `${NOMES[t]} ${ps.filter((p) => p.tipo === t).map((p) => `${Math.round(p.em)}%`).join(', ') || 'não'}`).join(' · ')}`);
  }
}

// O print de uma fonte com marca-texto (0.2.14; docs/PRINT.md): quem é fonte confiável, o que o compilar cobra e o PDF.
// Sem rede e sem Chrome. A captura de uma página de verdade é testada em print.lento.mjs (npm run test:quadros).
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, test} from 'node:test';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {compilar} from '../motor/lib/compilar.mjs';
import {capturarPdf, conferirPrints, fonteConfiavel} from '../motor/lib/print.mjs';
import {midiasDoRoteiro, prepararCaso} from './apoio.mjs';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-teste-print-'));
after(() => fs.rmSync(raiz, {recursive: true, force: true}));
const tipo = (u, canal) => fonteConfiavel(u, canal).tipo;

test('print: governo, organismo, ciência e jornalismo sério passam', () => {
  for (const u of ['https://www.service-public.fr/x', 'https://rischi.protezionecivile.gov.it/it/sismico/', 'https://www.impots.gouv.fr/', 'https://www.gov.uk/x', 'https://www.planalto.gov.br/x', 'https://www.boe.es/a', 'https://agenciatributaria.gob.es/', 'https://www.stj.jus.br/']) assert.equal(tipo(u), 'governo', u);
  assert.equal(tipo('https://curia.europa.eu/x.pdf'), 'organismo');
  for (const u of ['https://scripps.ucsd.edu/news/x', 'https://news.st-andrews.ac.uk/a', 'https://www.nature.com/a']) assert.equal(tipo(u), 'ciencia', u);
  for (const u of ['https://www.lemonde.fr/a', 'https://g1.globo.com/a', 'http://news.bbc.co.uk/a']) assert.equal(tipo(u), 'jornalismo', u);
});

test('print: blog, wiki, rede social, loja e endereço que imita um confiável não passam', () => {
  for (const u of ['https://pt.wikipedia.org/wiki/X', 'https://www.youtube.com/watch?v=1', 'https://medium.com/a', 'https://lemonde.fr.noticias.com/a', 'https://falsolemonde.fr/a', 'https://gov.uk.ganhe.com/', 'https://governo.com/', 'https://globo.com/novela', 'file:///C:/x.html', 'não é link']) assert.equal(tipo(u), null, u);
  // o que o dono aprovou para o canal
  assert.equal(tipo('https://www.aerotelegraph.com/a', ['https://www.aerotelegraph.com/']), 'canal');
  assert.equal(tipo('https://outro.com/a', ['aerotelegraph.com']), null);
});

/** Um vídeo da fixture com um print em midia/ (imagens vazias: o compilar só confere se existem). */
const comPrint = (pasta, {url = 'https://www.service-public.fr/x', fx = {}, canal = {}, fontes, semFoto} = {}) => {
  const {video, roteiro} = prepararCaso('classico', path.join(raiz, pasta));
  for (const m of [...midiasDoRoteiro(roteiro), ...(semFoto ? [] : ['print-taxa-corpo.png'])]) fs.writeFileSync(path.join(video.midia, m), '');
  const foto = {arquivo: 'print-taxa-corpo.png', l: 2000, a: 400, x: 90, fundo: [255, 255, 255]};
  fs.writeFileSync(path.join(video.midia, 'print-taxa.json'), JSON.stringify({url, fonte: {host: 'service-public.fr', tipo: 'governo'}, capturado: '2026-12-14', texto: 'A taxa é cobrada por pessoa e por noite.', corpo: foto, topo: null, linhas: [{x: 10, y: 10, l: 900, a: 60}]}));
  if (fontes) {
    fs.mkdirSync(path.join(video.dir, 'fatos'), {recursive: true});
    fs.writeFileSync(path.join(video.dir, 'fatos', 'fontes.json'), JSON.stringify(fontes));
  }
  roteiro.fx = [{tipo: 'print', print: 'taxa', em: 10, ate: 16, realce: {em: 11.5}, ...fx}];
  fs.writeFileSync(video.roteiro, JSON.stringify(roteiro));
  Object.assign(video.canal, canal);
  const r = compilar(video);
  return {avisos: r.avisos.filter((a) => a.includes('print')), erros: r.erros.filter((a) => a.includes('print')), peca: r.compilado.fx.find((f) => f.tipo === 'print')};
};

test('print: no compilado vão a imagem, as linhas, o site e o jeito do canal', () => {
  const {avisos, peca} = comPrint('bom', {canal: {print: {jeito: 'recorte', cor: '#8FE3FF'}}, fontes: [{n: 1, url: 'https://service-public.fr/x/#topo'}]});
  assert.deepEqual(avisos, []);
  assert.equal(peca.dados.fonte.host, 'service-public.fr');
  assert.equal(peca.jeito, 'recorte');
  assert.equal(peca.cor, '#8FE3FF');
  assert.equal(peca.dados.linhas.length, 1);
  assert.equal(comPrint('roteiro', {canal: {print: {jeito: 'recorte'}}, fx: {jeito: 'cheia'}}).peca.jeito, 'cheia'); // o do roteiro vale mais
});

test('print: o que trava o vídeo e o que só avisa', () => {
  const r = (pasta, o) => comPrint(pasta, o);
  assert.match(r('blog', {url: 'https://meublog.com/x'}).erros[0], /não está entre as fontes confiáveis/);
  assert.match(r('falta', {fx: {print: 'outro'}}).erros[0], /não existe em midia/);
  assert.match(r('foto', {semFoto: true}).erros[0], /corpo\.png não existe/);
  assert.match(r('jeito', {fx: {jeito: 'neon'}}).erros[0], /não existe o jeito "neon"/);
  assert.match(r('desligado', {canal: {print: false}}).avisos[0], /este canal não usa print/);
  assert.match(r('fora', {fontes: [{n: 1, url: 'https://outra.gouv.fr/'}]}).avisos[0], /ficou fora das fontes do vídeo/);
});

test('print: tempo para ler, marca-texto dentro da peça, uma coisa de cada vez e poucos por vídeo', () => {
  const ver = (fx, total = 600) => {
    const av = [];
    conferirPrints(fx, total, av);
    return av;
  };
  const p = (em, ate, mais = {}) => ({tipo: 'print', em, ate, dados: {texto: 'x'.repeat(88)}, ...mais});
  assert.deepEqual(ver([p(10, 16)]), []);
  assert.match(ver([p(10, 13)])[0], /para ler o trecho marcado/);
  assert.match(ver([p(10, 30)])[0], /parece parada/);
  assert.match(ver([p(10, 16, {realce: {em: 18}})])[0], /cai fora do tempo/);
  assert.match(ver([p(10, 16), {tipo: 'numero', em: 12, ate: 14}])[0], /ao mesmo tempo/);
  assert.match(ver([p(10, 16), p(30, 36), p(50, 56)], 240)[0], /3 prints em 4,0 min: passa de 2/);
  assert.deepEqual(ver([p(10, 16), p(30, 36), p(50, 56)], 600), []);
});

test('print: o comando recusa a fonte, o nome e o trecho ruins antes de abrir a página', () => {
  const {video} = prepararCaso('classico', path.join(raiz, 'cmd'));
  const rodar = (...a) => spawnSync(process.execPath, [path.join(MOTOR, 'bin', 'print.mjs'), ...a], {encoding: 'utf-8'});
  assert.match(rodar(video.dir, 'a', 'https://pt.wikipedia.org/wiki/X', 'Um trecho qualquer da página').stderr, /não fiz o print/);
  assert.match(rodar(video.dir, 'A b', 'https://www.insee.fr/', 'Um trecho qualquer da página').stderr, /letras minúsculas/);
  assert.match(rodar(video.dir, 'a', 'https://www.insee.fr/', 'curto').stderr, /de 12 a 320/);
  assert.match(rodar(video.dir).stdout, /nenhum print/);
  assert.equal(rodar('fonte', 'https://www.insee.fr/x').status, 0);
  assert.equal(rodar('fonte', 'https://medium.com/x').status, 1);
});

/** Um PDF de uma página com as linhas dadas (Helvetica 12, a 18 pt uma da outra). */
const pdfDe = (linhas) => {
  const texto = `BT /F1 12 Tf 72 700 Td 18 TL ${linhas.map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) Tj T*`).join(' ')} ET`;
  const partes = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${texto.length}>>stream\n${texto}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let pdf = '%PDF-1.4\n';
  const pos = partes.map((p, i) => {
    const onde = pdf.length;
    pdf += `${i + 1} 0 obj\n${p}\nendobj\n`;
    return onde;
  });
  const xref = pdf.length;
  return `${pdf}xref\n0 ${partes.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${partes.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
};

test('print: num PDF, acha o trecho que quebra de linha e mede cada linha', () => {
  const arq = path.join(raiz, 'lei.pdf');
  fs.writeFileSync(arq, pdfDe(['Primeira linha do documento.', 'O valor sobe para 870 euros', 'a partir de janeiro de 2027.', 'Outra linha depois.']), 'latin1');
  const pasta = path.join(raiz, 'pdf');
  fs.mkdirSync(pasta);
  const r = capturarPdf(arq, 'O valor sobe para 870 euros a partir de janeiro', pasta);
  assert.equal(r.achou, true);
  assert.equal(r.pagina, 1);
  assert.equal(r.linhas.length, 2);
  assert.ok(r.linhas[1].y > r.linhas[0].y && r.linhas[0].l > r.linhas[1].l * 0.8);
  for (const l of r.linhas) assert.ok(l.x >= 0 && l.y >= 0 && l.x + l.l <= r.corpo.l && l.y + l.a <= r.corpo.a, 'a linha cabe na imagem');
  assert.ok(fs.statSync(path.join(pasta, 'corpo.png')).size > 500);
  assert.equal(capturarPdf(arq, 'O valor sobe para 970 euros', pasta).achou, false);
});

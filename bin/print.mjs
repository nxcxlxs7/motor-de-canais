#!/usr/bin/env node
// O print de uma fonte com marca-texto (0.2.14; docs/PRINT.md).
//
// Uso:  node bin/print.mjs <pasta do vídeo>                                   os prints que o vídeo já tem
//       node bin/print.mjs <pasta do vídeo> <nome> <link> "<trecho>"          fotografa a página e mede o trecho
//         [--pdf <arquivo>]     a página que o site não deixa fotografar, salva em PDF pelo navegador (Ctrl+P)
//         [--largura 760]       a largura da janela, em px (coluna mais estreita = letra maior no vídeo)
//       node bin/print.mjs fonte <link> [<pasta do canal ou do vídeo>]        o site pode? (governo, ciência, jornalismo sério)
//
// O link tem de ser de uma fonte confiável (motor/lib/fontes-confiaveis.json), e o trecho, palavra por palavra, o que está
// na página, na língua dela. Grava midia/print-<nome>.json e as imagens; a cena é a peça "print" do roteiro.
import fs from 'node:fs';
import path from 'node:path';
import {abrirVideo} from '../motor/lib/caminhos.mjs';
import {capturarPagina, capturarPdf, fonteConfiavel, LIMITES, recusa} from '../motor/lib/print.mjs';

const args = process.argv.slice(2);
const opcao = (n) => {
  const i = args.indexOf(n);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const pdf = opcao('--pdf');
const largura = Number(opcao('--largura') ?? 760);
const [alvo, nome, link, trecho] = args;
const sair = (m) => {
  console.error(m);
  process.exit(1);
};
if (!alvo) sair('Uso: node bin/print.mjs <pasta do vídeo> [<nome> <link> "<trecho>"] | fonte <link>');

if (alvo === 'fonte') {
  let dir = link ? path.resolve(link) : null;
  while (dir && !fs.existsSync(path.join(dir, 'canal.json')) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  const arq = dir && path.join(dir, 'canal.json');
  const c = fonteConfiavel(nome, arq && fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf-8')).fontesConfiaveis : undefined);
  if (!c.tipo) sair(`não pode: ${recusa(c.host)}`);
  console.log(`pode: ${c.host} (${c.rotulo})`);
  process.exit(0);
}

if (!fs.existsSync(path.join(path.resolve(alvo), 'roteiro.json'))) sair(`não achei o roteiro.json em ${path.resolve(alvo)}: o print é feito depois do roteiro`);
const video = abrirVideo(alvo);
if (!nome) {
  const prints = fs.existsSync(video.midia) ? fs.readdirSync(video.midia).filter((n) => /^print-.*\.json$/.test(n)) : [];
  if (!prints.length) console.log(`nenhum print em ${video.id}. Para fazer um: print <nome> <link> "<trecho>" (docs/PRINT.md do motor)`);
  for (const n of prints) {
    const d = JSON.parse(fs.readFileSync(path.join(video.midia, n), 'utf-8'));
    console.log(`${n.slice(6, -5)}: ${d.fonte.host} (${d.fonte.rotulo}), tirado em ${d.capturado}\n  "${d.texto}"\n  ${d.url}`);
  }
  process.exit(0);
}
if (!/^[a-z0-9-]+$/.test(nome)) sair(`o nome do print só leva letras minúsculas, números e hífen ("${nome}")`);
if (!link || !trecho) sair('falta o link da página ou o trecho: print <nome> <link> "<trecho>"');
const texto = trecho.replace(/\s+/g, ' ').trim();
const [min, max] = LIMITES.trecho;
if (texto.length < min || texto.length > max) sair(`o trecho tem ${texto.length} caracteres; de ${min} a ${max} (uma frase: é uma citação, não a matéria)`);
const fonte = fonteConfiavel(link, video.canal.fontesConfiaveis);
if (!fonte.tipo) sair(`não fiz o print: ${recusa(fonte.host)}`);

fs.mkdirSync(video.midia, {recursive: true});
const gravar = (parte, dados) => {
  const arquivo = `print-${nome}-${parte}.png`;
  fs.writeFileSync(path.join(video.midia, arquivo), dados.png);
  return {arquivo, l: dados.l, a: dados.a, x: Math.round(dados.clip.x * 3), fundo: dados.fundo};
};
let d;
try {
  let dados = pdf ? {pdf: true} : await capturarPagina(link, texto, {largura});
  if (dados.pdf) {
    const temp = path.join(video.gerado, 'print-pdf');
    fs.mkdirSync(temp, {recursive: true});
    const r = capturarPdf(pdf ? path.resolve(pdf) : link, texto, temp);
    if (r.achou) {
      const arquivo = `print-${nome}-corpo.png`;
      fs.copyFileSync(path.join(temp, 'corpo.png'), path.join(video.midia, arquivo));
      d = {titulo: r.titulo, pagina: r.pagina, texto: r.texto, corpo: {arquivo, x: 0, ...r.corpo}, topo: null, linhas: r.linhas, ...(pdf ? {manual: true} : {})};
    } else dados = r;
    fs.rmSync(temp, {recursive: true, force: true});
  } else if (dados.achou) {
    d = {site: dados.site, titulo: dados.titulo, data: dados.data, texto: dados.texto, corpo: gravar('corpo', dados.corpo), topo: dados.topo ? gravar('topo', dados.topo) : null, linhas: dados.linhas};
  }
  if (!d) sair(dados.letras !== undefined && dados.letras < 400 ? `${fonte.host} não mostrou a página (pediu verificação, ou só abre para assinante). Ache o mesmo fato em outra fonte, ou abra no seu navegador, salve em PDF (Ctrl+P) e use --pdf <arquivo>` : `o trecho não está na página, palavra por palavra, na língua dela: "${texto}"\n  ${link}${dados.comeco ? `\n  a página começa assim: "${dados.comeco}"` : ''}`);
} catch (e) {
  sair(`não consegui fotografar ${fonte.host}: ${e.message}\n  Tente outra fonte do mesmo fato, ou salve a página em PDF pelo navegador (Ctrl+P) e use --pdf <arquivo>.`);
}
for (const l of d.linhas) for (const k of Object.keys(l)) l[k] = Math.round(l[k] * 10) / 10;
if (!d.topo) fs.rmSync(path.join(video.midia, `print-${nome}-topo.png`), {force: true}); // o de uma captura anterior
const capturado = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(video.midia, `print-${nome}.json`), JSON.stringify({url: link, fonte, capturado, ...d}, null, 1));
const arqCred = path.join(video.midia, 'creditos.json');
const cred = fs.existsSync(arqCred) ? JSON.parse(fs.readFileSync(arqCred, 'utf-8')) : {};
for (const f of [d.corpo, d.topo]) if (f) cred[f.arquivo] = {fonte: 'print', autor: d.site ?? fonte.host, pagina: link, licenca: 'citação: trecho curto, com a fonte escrita na tela', capturado};
fs.writeFileSync(arqCred, JSON.stringify(cred, null, 1));
console.log(`print "${nome}" pronto: ${fonte.host} (${fonte.rotulo})${d.pagina ? `, página ${d.pagina} do PDF` : ''}, ${d.linhas.length} linha(s) a marcar`);
console.log(`no roteiro: {"tipo": "print", "print": "${nome}", "em": "<bloco:palavra>", "ate": "<bloco:palavra>", "realce": {"em": "<a palavra em que o marca-texto começa>"}}`);

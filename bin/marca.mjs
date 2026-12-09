#!/usr/bin/env node
// Renderiza a marca de um canal: logo (800×800, também é a foto do perfil), banner (2560×1440) e prancha (1920×1080);
// com CTA (canal.json › cta ou "cta" no marca.json), também a etiqueta de inscrição e a tela final (1920×1080).
//
// Uso:  node bin/marca.mjs <pasta do canal>                       lê canal.json (marca, tema e cta) e grava em <canal>/marca/
//       node bin/marca.mjs <marca.json> [pasta de saída]           uma opção de marca, antes de o canal existir
//       ... [logo banner prancha etiqueta telafinal cta]           só algumas (padrão: as três + etiqueta e telafinal com CTA);
//                                                                  cta = cta.mp4, a etiqueta e a tela final animadas
//       ... contraste                                              só confere o contraste das cores (sem renderizar)
// Sempre mostra antes o contraste das cores do tema nos pares que o kit usa (motor/lib/contraste.mjs).
// marca.json: {"nome", "slogan", "simbolo": {"tipo": "iniciais", "texto": "EP"} | {"tipo": "svg", "arquivo": "simbolo.svg"},
//              "tema": {"cores": {...}, "fontes": {"titulo": "Archivo", "texto": "Inter"}, "local": "fr-FR"},
//              "cta": {"etiqueta": ["inicio", "meio", "fim"], "pedido": ["meio"], "telaFinal": 12, "canto": "superior-direito"},
//              "estilo": {"nome": "grade", "paleta": "canal", "cobertura": "media"}}   (o estilo só vai para o canal.json; docs/ROTEIRO.md)
// O SVG usa currentColor (sai na cor de destaque) e um viewBox; o caminho do arquivo é relativo ao marca.json.
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {conferirCores} from '../motor/lib/contraste.mjs';
import {apagarPacote, isolarTemp} from '../motor/lib/leve.mjs';

const [alvo, ...resto] = process.argv.slice(2);
if (!alvo) {
  console.error('Uso: node bin/marca.mjs <pasta do canal | marca.json> [pasta de saída] [logo banner prancha]');
  process.exit(1);
}
const IDS = {logo: ['Logo', 'png'], banner: ['Banner', 'png'], prancha: ['Prancha', 'jpeg'], etiqueta: ['EtiquetaCta', 'jpeg'], telafinal: ['TelaFinal', 'png'], cta: ['CtaDemo', 'mp4']};
const pedidas = resto.filter((r) => r in IDS);
const outros = resto.filter((r) => !(r in IDS) && r !== 'contraste');

let marca;
let base;
let saida;
const abs = path.resolve(alvo);
if (fs.existsSync(path.join(abs, 'canal.json'))) {
  const canal = JSON.parse(fs.readFileSync(path.join(abs, 'canal.json'), 'utf-8'));
  if (!canal.marca) throw new Error('o canal.json não tem "marca"');
  marca = {...canal.marca, tema: canal.tema ?? {}, ...(canal.cta ? {cta: canal.cta} : {})};
  base = abs;
  saida = outros[0] ? path.resolve(outros[0]) : path.join(abs, 'marca');
} else {
  marca = JSON.parse(fs.readFileSync(abs, 'utf-8'));
  base = path.dirname(abs);
  saida = outros[0] ? path.resolve(outros[0]) : base;
}
if (marca.simbolo?.tipo === 'svg') {
  const arq = path.resolve(base, marca.simbolo.arquivo);
  marca.simbolo = {tipo: 'svg', svg: fs.readFileSync(arq, 'utf-8')};
}
if (!marca.simbolo) marca.simbolo = {tipo: 'iniciais', texto: marca.nome.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z]/.test(p)).map((p) => p[0].toUpperCase()).slice(0, 2).join('')};

// o contraste das cores do tema nos pares que o kit desenha (motor/lib/contraste.mjs); "contraste" sozinho: só isso
const {linhas, problemas} = conferirCores(marca.tema?.cores);
console.log(`contraste das cores (${problemas.length ? `${problemas.length} problema(s): troque a cor antes de seguir` : 'tudo legível'}):\n${linhas.join('\n')}\n`);
if (resto.includes('contraste') && !pedidas.length) process.exit(problemas.length ? 1 : 0);
fs.mkdirSync(saida, {recursive: true});
// tudo o que é bruto (pacote, perfil do Chrome) numa pasta temporária só deste processo, apagada no fim
const temp = isolarTemp(path.join(os.tmpdir(), 'motor-marca'));

const serveUrl = await bundle({entryPoint: path.join(MOTOR, 'motor', 'remotion', 'index.ts')});
process.on('exit', () => apagarPacote(serveUrl));
const chromiumOptions = process.platform === 'win32' ? {gl: 'angle'} : {};
const browser = await openBrowser('chrome', {chromiumOptions});
const inputProps = {marca};
const padrao = ['logo', 'banner', 'prancha', ...(marca.cta ? ['etiqueta', 'telafinal'] : [])];
for (const nome of pedidas.length ? pedidas : padrao) {
  const [id, formato] = IDS[nome];
  const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser, chromiumOptions});
  const arq = path.join(saida, `${nome}.${formato === 'jpeg' ? 'jpg' : formato}`);
  if (formato === 'mp4') {
    await renderMedia({composition, serveUrl, inputProps, codec: 'h264', outputLocation: arq, puppeteerInstance: browser, chromiumOptions, muted: true});
    console.log(`${nome}: ${arq}`);
    continue;
  }
  await renderStill({composition, serveUrl, inputProps, frame: 0, output: arq, imageFormat: formato, ...(formato === 'jpeg' ? {jpegQuality: 90} : {}), puppeteerInstance: browser, chromiumOptions, timeoutInMilliseconds: 60000});
  console.log(`${nome}: ${arq}`);
}
await browser.close({silent: true});
temp.limpar();
apagarPacote(serveUrl);

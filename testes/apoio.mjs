// Apoio dos testes do motor (08/12/2026). O canal de teste fica em testes/fixture: o piloto dos estilos de 07/12/2026
// (53 s, voz grátis, números ilustrativos). Cada caso copia o canal para uma pasta temporária, muda o que o caso pede
// e compila lá, para o repositório não mudar. O resultado esperado de cada caso fica em testes/esperado/.
//
// Para gravar o esperado de novo (depois de uma mudança DE PROPÓSITO no compilar ou no kit): ATUALIZAR=1 npm test
// (no PowerShell: $env:ATUALIZAR=1; npm.cmd test). Confira a diferença no git antes de commitar.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {abrirVideo, ffmpeg, MOTOR} from '../motor/lib/caminhos.mjs';

export const FIXTURE = path.join(MOTOR, 'testes', 'fixture');
export const ESPERADO = path.join(MOTOR, 'testes', 'esperado');
export const ATUALIZAR = process.env.ATUALIZAR === '1';

const CTA = {etiqueta: ['inicio', 'meio', 'fim'], pedido: ['meio'], telaFinal: 12, canto: 'superior-direito'};
/** Peças de sempre (sem estilo), em momentos diferentes do piloto. */
const CLASSICAS = [
  {tipo: 'titulo', em: 0.6, ate: 6.5, linhas: ['Por que as casas antigas', 'eram mais frescas']},
  {tipo: 'etiqueta', em: 'despensa', ate: 'b2.fim-0.2', texto: 'Despensa', sub: 'O cômodo mais frio da casa'},
  {tipo: 'barras', em: 'b3:tijolo', ate: 'b3.fim-0.2', titulo: 'Dentro de casa, no pico do calor', itens: [{rotulo: 'Rua', valor: 35, texto: '35 °C'}, {rotulo: 'Tijolo maciço', valor: 26, texto: '26 °C'}]},
  {tipo: 'lista', em: 'b4', ate: 'b4.fim-0.2', titulo: 'A casa no tempo', itens: [{texto: 'Até 1940: feita para funcionar sozinha', em: 'quarenta', marca: 'ok'}, {texto: 'Hoje: energia para fazer o que a parede fazia', em: 'hoje', marca: 'x'}]},
  {tipo: 'numero', em: 'conta-0.45', ate: 'b5.fim', valor: 400, prefixo: 'R$ ', rotulo: 'por mês, só no verão'},
  {tipo: 'carimbo', em: 'fecho', ate: 'fim-1.2', texto: 'DE GRAÇA'},
];

/**
 * Os casos. `canal` entra por cima do canal.json da fixture; `roteiro` muda o roteiro.
 *   grade:    o piloto como está (estilo grade, paleta azul, cobertura alta, no roteiro);
 *   canal:    o estilo vem do canal.json, com a paleta "canal" (o ciano claro do tema: o texto sobre ele sai escuro);
 *   classico: sem estilo, só as peças de sempre, com o CTA do canal (etiqueta, pedido do narrador e tela final).
 */
export const CASOS = {
  grade: {},
  canal: {canal: {estilo: {nome: 'grade', paleta: 'canal', cobertura: 'media'}}, roteiro: (r) => void delete r.estilo},
  classico: {
    canal: {cta: CTA},
    roteiro: (r) => {
      delete r.estilo;
      r.fx = CLASSICAS;
      r.beats.find((b) => b.id === 'b3').cta = 'meio';
      r.beats.find((b) => b.id === 'b6').telaFinal = true;
    },
  },
};

const copiar = (de, para) => {
  fs.mkdirSync(para, {recursive: true});
  for (const e of fs.readdirSync(de, {withFileTypes: true})) {
    const o = path.join(de, e.name);
    const d = path.join(para, e.name);
    if (e.isDirectory()) copiar(o, d);
    else fs.copyFileSync(o, d); // cópia de verdade, nunca hardlink: o compilar escreve no gerado/
  }
};

/**
 * Prepara um caso numa pasta temporária e devolve o vídeo aberto. `midia`: "vazia" cria arquivos vazios com os nomes
 * do roteiro (o compilar só confere se existem; as durações vêm do gerado/midia.json); "real" deixa para quem chama.
 */
export const prepararCaso = (nome, raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-teste-'))) => {
  const caso = CASOS[nome];
  const pasta = path.join(raiz, nome);
  copiar(FIXTURE, pasta);
  const arqCanal = path.join(pasta, 'canal.json');
  fs.writeFileSync(arqCanal, JSON.stringify({...JSON.parse(fs.readFileSync(arqCanal, 'utf-8')), ...(caso.canal ?? {})}, null, 2));
  const dir = path.join(pasta, 'videos', 'piloto');
  const arqRot = path.join(dir, 'roteiro.json');
  const rot = JSON.parse(fs.readFileSync(arqRot, 'utf-8'));
  caso.roteiro?.(rot);
  fs.writeFileSync(arqRot, JSON.stringify(rot, null, 2));
  return {raiz, pasta, video: abrirVideo(dir), roteiro: rot};
};

/** Para o `skip` de um teste que precisa do ffmpeg e do ffprobe: false se a máquina tem os dois, ou o motivo. */
export const semFfmpeg = ['ffmpeg', 'ffprobe'].every((p) => spawnSync(p, ['-version']).status === 0) ? false : 'esta máquina não tem ffmpeg';

/** Os nomes de mídia que o roteiro usa no fundo. */
export const midiasDoRoteiro = (rot) => [...new Set((rot.fundo ?? []).map((f) => f.midia).filter(Boolean))];

/** Compara com o esperado (ou grava, com ATUALIZAR=1). Devolve null se bate, ou a diferença em texto. */
export const conferirEsperado = (nome, valor) => {
  const arq = path.join(ESPERADO, nome);
  const texto = JSON.stringify(valor, null, 1) + '\n';
  if (ATUALIZAR || !fs.existsSync(arq)) {
    fs.mkdirSync(ESPERADO, {recursive: true});
    fs.writeFileSync(arq, texto);
    return null;
  }
  const antes = fs.readFileSync(arq, 'utf-8').replace(/\r\n/g, '\n');
  if (antes === texto) return null;
  const a = antes.split('\n');
  const b = texto.split('\n');
  const i = a.findIndex((l, k) => l !== b[k]);
  return `difere de testes/esperado/${nome} na linha ${i + 1}:\n  esperado: ${a[i]}\n  agora:    ${b[i]}`;
};

/**
 * Mídia sintética para renderizar o piloto sem arquivo de verdade: um padrão de teste com uma cor por arquivo, na
 * duração que o midia.json diz (feito uma vez no `banco`), e silêncio no lugar da voz. Nada disso vai para o git.
 */
export const prepararMidia = (video, banco) => {
  fs.mkdirSync(banco, {recursive: true});
  const durs = JSON.parse(fs.readFileSync(path.join(video.gerado, 'midia.json'), 'utf-8'));
  Object.entries(durs).forEach(([nome, dur], i) => {
    const arq = path.join(banco, nome);
    if (!fs.existsSync(arq)) ffmpeg('-f', 'lavfi', '-i', `testsrc2=size=1280x720:rate=30:duration=${Math.ceil(dur)}`, '-vf', `hue=h=${i * 50}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', arq);
    const destino = path.join(video.midia, nome);
    if (fs.existsSync(destino)) fs.rmSync(destino);
    fs.linkSync(arq, destino);
  });
  const tl = JSON.parse(fs.readFileSync(path.join(video.gerado, 'timeline.json'), 'utf-8'));
  fs.mkdirSync(path.join(video.gerado, 'narracao'), {recursive: true});
  for (const b of tl.beats) ffmpeg('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(Math.ceil(b.duracao + 1)), '-c:a', 'libmp3lame', '-q:a', '9', path.join(video.gerado, b.arquivo));
};

/**
 * Um vídeo só com animações, para a folha dos desenhos (motor/lib/desenhos.mjs): um diagrama com fundo que falta, foto
 * da Commons e o peixe, e uma cena com o tubarão (e uma nadadeira atrás dele, sem crédito) e o peixe de novo. O mapa e
 * as outras peças não entram. Com `compilado`, grava também o compilado, com a cena antes do diagrama.
 */
export const videoDeDesenhos = (raiz, {compilado = false} = {}) => {
  const dir = path.join(raiz, 'videos', 'desenhos');
  const midia = path.join(dir, 'midia');
  fs.mkdirSync(midia, {recursive: true});
  const des = path.join(FIXTURE, 'desenhos');
  fs.copyFileSync(path.join(des, 'peixe.svg'), path.join(midia, 'peixe.svg'));
  fs.copyFileSync(path.join(des, 'tubarao.svg'), path.join(midia, 'tubarao.svg'));
  fs.copyFileSync(path.join(des, 'peixe.svg'), path.join(midia, 'nadadeira.svg'));
  fs.writeFileSync(path.join(midia, 'foto.jpg'), 'não é desenho');
  fs.writeFileSync(path.join(midia, 'creditos.json'), JSON.stringify({'foto.jpg': {fonte: 'wikimedia', autor: 'X'}, 'peixe.svg': {fonte: 'própria'}, 'tubarao.svg': {fonte: 'Própria'}}));
  const fx = [
    {tipo: 'titulo', em: 0.5, ate: 3, linhas: ['Teste']},
    {tipo: 'diagrama', em: 'b2', ate: 'b2.fim', camadas: [{src: 'midia/fundo.svg'}, {src: 'midia/foto.jpg'}, {src: 'midia/peixe.svg'}]},
    {tipo: 'mapa', em: 'b3', ate: 'b3.fim', src: 'midia/base.svg', caixa: [0, 0, 10, 10]},
    {tipo: 'cena', em: 'b1', ate: 'b1.fim', atores: [{src: 'midia/tubarao.svg', sobre: [{src: 'midia/nadadeira.svg', atras: true}]}, {src: 'midia/peixe.svg'}]},
  ];
  fs.writeFileSync(path.join(dir, 'roteiro.json'), JSON.stringify({titulo: 'desenhos', fx}));
  const video = abrirVideo(dir);
  if (compilado) {
    const tempo = {b1: [2, 9], b2: [10, 18], b3: [20, 25]};
    const comp = fx.map((f) => (typeof f.em === 'string' ? {...f, em: tempo[f.em][0], ate: tempo[f.em][1]} : f));
    fs.writeFileSync(path.join(video.gerado, 'compilado.json'), JSON.stringify({total: 30, fx: comp}));
  }
  return video;
};

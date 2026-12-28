#!/usr/bin/env node
// Cria a pasta de um canal, pronta para abrir no Claude Code.
//
// Uso: node bin/novo-canal.mjs <pasta do canal> --nome "Nome do Canal" --idioma fr-FR [--nicho "…"] [--pais "França"]
//                              [--origem <link do canal ou vídeo modelo>] [--marca <marca.json>] [--fuso Europe/Paris] [--hora 19:30] [--sem-git] [--mesmo-assim]
// Exemplo: node bin/novo-canal.mjs C:\projetos\meu-canal --nome "Meu Canal" --idioma fr-FR --marca cache/marca/marca.json
//
// Cria: canal.json, CLAUDE.md do canal, motor.mjs (atalho para este motor), marca/, referencias/, pautas/, videos/
// as skills do canal em .claude/skills (pautas, produzir, niche-bending) e os agentes (checador-de-fatos, peca-nova, paises), e inicia um git
// local com o primeiro commit (--sem-git pula). Não publica nada.
// Sem kit/ no canal: peça nova vai para motor/remotion/kit/ (o render só enxerga o kit do motor).
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {arquivosDaMusica, conferirCara, EDICOES, vizinhos} from '../motor/lib/cara.mjs';
import {copiarMolde} from '../motor/lib/molde.mjs';

const args = process.argv.slice(2);
const alvo = args.find((a, i) => !a.startsWith('--') && !(args[i - 1] ?? '').startsWith('--'));
const op = (n) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
if (!alvo || !op('nome') || !op('idioma')) {
  console.error('Uso: node bin/novo-canal.mjs <pasta do canal> --nome "Nome" --idioma fr-FR [--nicho "…"] [--pais "…"] [--origem <link>] [--marca <marca.json>]');
  process.exit(1);
}
const pasta = path.resolve(alvo.replace(/^~(?=$|[\\/])/, os.homedir()));

// 1. onde não pode: nuvem sincronizada (reescreve arquivos enquanto o motor escreve), Área de Trabalho e Documentos
// (o OneDrive sincroniza as duas por padrão no Windows) e dentro do próprio motor.
const baixo = pasta.toLowerCase();
const proibidas = ['onedrive', 'google drive', 'googledrive', 'meu drive', 'my drive', 'dropbox', 'icloud', 'mobile documents', 'box sync'];
const casa = os.homedir().toLowerCase();
const recusar = (motivo) => {
  console.error(`Não crio o canal em ${pasta}: ${motivo}\nUse uma pasta comum, como ${path.join(path.parse(os.homedir()).root, 'projetos', path.basename(pasta))} (Windows) ou ~/projetos/${path.basename(pasta)} (Mac e Linux).`);
  process.exit(1);
};
if (proibidas.some((p) => baixo.includes(p))) recusar('fica dentro de uma pasta sincronizada com a nuvem.');
for (const d of ['desktop', 'área de trabalho', 'documents', 'documentos']) if (baixo.startsWith(path.join(casa, d))) recusar('Área de Trabalho e Documentos costumam ser sincronizados com a nuvem.');
if (baixo.startsWith(MOTOR.toLowerCase())) recusar('fica dentro da pasta do motor (o canal tem a pasta dele).');
if (fs.existsSync(pasta) && fs.readdirSync(pasta).length) recusar('a pasta já existe e não está vazia.');

// a marca não pode sair igual à de um canal que já existe nesta máquina (0.2.14; docs/CARA.md)
if (op('marca')) {
  const m = JSON.parse(fs.readFileSync(path.resolve(op('marca')), 'utf-8'));
  const falta = arquivosDaMusica(m.musica).filter((a) => !fs.existsSync(path.resolve(path.dirname(path.resolve(op('marca'))), a)));
  if (falta.length) {
    console.error(`Não criei o canal: não achei a música ${falta.join(', ')} (o caminho é relativo ao marca.json).`);
    process.exit(1);
  }
  const {linhas, parecida} = conferirCara(m, vizinhos({menos: pasta}));
  if (parecida && !args.includes('--mesmo-assim')) {
    console.error(`Não criei o canal: a marca está parecida com a de outro canal seu.\n${linhas.join('\n')}\nTroque o que se repete no marca.json ("node bin/cara.mjs sugerir" mostra combinações distantes) ou use --mesmo-assim.`);
    process.exit(1);
  }
}

// 2. pastas e canal.json
const linguas = JSON.parse(fs.readFileSync(path.join(MOTOR, 'motor', 'garimpo', 'linguas.json'), 'utf-8')).ordem;
const idioma = op('idioma');
const lingua = linguas.find((l) => l.local.toLowerCase() === idioma.toLowerCase() || l.codigo === idioma.slice(0, 2).toLowerCase());
for (const d of ['marca', 'referencias', 'pautas/garimpo', 'videos', '.claude/skills']) fs.mkdirSync(path.join(pasta, d), {recursive: true});
let marca = null;
let cta = null; // CTA do canal (etiqueta, pedido do narrador, tela final): vem do marca.json, escolhido na criação
let estilo = null; // estilo de sobreposição (docs/ROTEIRO.md, "Estilo"): vem do marca.json; sem ele, as peças de sempre
let musica = null; // a música e a edição do canal (docs/CARA.md): vêm do marca.json; sem elas, as de sempre
let edicao = null;
let print = null; // o jeito e a cor do print com marca-texto (docs/PRINT.md); false: o canal não usa
let tema = {local: idioma};
if (op('marca')) {
  const arq = path.resolve(op('marca'));
  const m = JSON.parse(fs.readFileSync(arq, 'utf-8'));
  tema = {...(m.tema ?? {}), local: m.tema?.local ?? idioma};
  marca = {nome: m.nome ?? op('nome'), slogan: m.slogan, simbolo: m.simbolo, ...(m.molde ? {molde: m.molde} : {})};
  musica = m.musica ?? null;
  const prontas = arquivosDaMusica(musica); // a música pronta do criador vai junto, para trilha/ do canal
  if (prontas.length) {
    fs.mkdirSync(path.join(pasta, 'trilha'), {recursive: true});
    const novas = prontas.map((a) => {
      fs.copyFileSync(path.resolve(path.dirname(arq), a), path.join(pasta, 'trilha', path.basename(a)));
      return `trilha/${path.basename(a)}`;
    });
    musica = {...musica, arquivo: Array.isArray(musica.arquivo) ? novas : novas[0]};
  }
  edicao = m.edicao ? Object.fromEntries(Object.entries(m.edicao).filter(([k]) => EDICOES[k])) : null;
  print = m.print ?? null;
  cta = m.cta ?? null;
  estilo = m.estilo ?? null;
  if (m.simbolo?.tipo === 'svg') {
    fs.copyFileSync(path.resolve(path.dirname(arq), m.simbolo.arquivo), path.join(pasta, 'marca', 'simbolo.svg'));
    marca.simbolo = {tipo: 'svg', arquivo: 'marca/simbolo.svg'};
  }
}
const pacote = JSON.parse(fs.readFileSync(path.join(MOTOR, 'package.json'), 'utf-8'));
const canal = {
  nome: op('nome'),
  handle: null,
  idioma,
  pais: op('pais') ?? lingua?.pais ?? null,
  nicho: op('nicho') ?? null,
  referencias: op('origem') ? [op('origem')] : [],
  horario: {hora: op('hora') ?? null, fuso: op('fuso') ?? null},
  voz: null,
  cta,
  ...(estilo ? {estilo} : {}),
  ...(musica ? {musica} : {}),
  ...(edicao ? {edicao} : {}),
  ...(print !== null ? {print} : {}),
  volMusica: 0.045,
  musicaAbaixoDaVoz: 30, // a trilha a 30 dB da voz, medida em cada vídeo (docs/ROTEIRO.md)
  musicaForaDaVoz: true, // e fora da faixa de frequência da fala
  marca: marca ?? {nome: op('nome'), slogan: null, simbolo: null},
  tema,
  motor: {caminho: MOTOR, versao: pacote.version},
};
fs.writeFileSync(path.join(pasta, 'canal.json'), JSON.stringify(canal, null, 2) + '\n');

// 3. molde: CLAUDE.md preenchido, atalho do motor, skills, agentes, .gitignore, fila de pautas, receita, config do garimpo.
// A lista mora em motor/lib/molde.mjs, a mesma do bin/atualizar.mjs.
copiarMolde(pasta, canal);

// 4. git local do canal (08/12/2026): o histórico das regras, das pautas e dos roteiros, e o "git diff" depois de um
// "atualizar". Só local: nada sobe para lugar nenhum. --sem-git pula; sem git na máquina, pula com um aviso.
let git = 'sem git (--sem-git)';
if (!args.includes('--sem-git')) {
  const g = (...a) => spawnSync('git', ['-C', pasta, ...a], {encoding: 'utf-8'});
  if (g('init', '-q').status !== 0) git = 'sem git: o git não está instalado (ou falhou)';
  else {
    g('add', '-A');
    const c = g('commit', '-q', '-m', `Canal criado pelo motor de canais ${pacote.version}`);
    git = c.status === 0 ? 'git iniciado, com o primeiro commit' : `git iniciado, sem commit (${(c.stderr || c.stdout).trim().split('\n').pop()}; configure user.name e user.email)`;
  }
}

console.log(`Canal criado em ${pasta}`);
console.log(`  ${git}`);
console.log(`  canal.json: ${canal.nome} · ${idioma} · ${canal.pais ?? '?'}${marca ? ' · com marca' : ' · marca a fazer'}`);
console.log(`  próximo: abra o Claude Code nessa pasta. Lá, "node motor.mjs marca" renderiza logo, banner e prancha.`);
console.log(`  falta também a receita de retenção e CTA (referencias/receita.md), do que os concorrentes do nicho fazem: docs/RETENCAO.md do motor`);

#!/usr/bin/env node
// Cria a pasta de um canal, pronta para abrir no Claude Code.
//
// Uso: node bin/novo-canal.mjs <pasta do canal> --nome "Nome do Canal" --idioma fr-FR [--nicho "…"] [--pais "França"]
//                              [--origem <link do canal ou vídeo modelo>] [--marca <marca.json>] [--fuso Europe/Paris] [--hora 19:30] [--sem-git]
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

// 2. pastas e canal.json
const linguas = JSON.parse(fs.readFileSync(path.join(MOTOR, 'motor', 'garimpo', 'linguas.json'), 'utf-8')).ordem;
const idioma = op('idioma');
const lingua = linguas.find((l) => l.local.toLowerCase() === idioma.toLowerCase() || l.codigo === idioma.slice(0, 2).toLowerCase());
for (const d of ['marca', 'referencias', 'pautas/garimpo', 'videos', '.claude/skills']) fs.mkdirSync(path.join(pasta, d), {recursive: true});
let marca = null;
let cta = null; // CTA do canal (etiqueta, pedido do narrador, tela final): vem do marca.json, escolhido na criação
let estilo = null; // estilo de sobreposição (docs/ROTEIRO.md, "Estilo"): vem do marca.json; sem ele, as peças de sempre
let tema = {local: idioma};
if (op('marca')) {
  const arq = path.resolve(op('marca'));
  const m = JSON.parse(fs.readFileSync(arq, 'utf-8'));
  tema = {...(m.tema ?? {}), local: m.tema?.local ?? idioma};
  marca = {nome: m.nome ?? op('nome'), slogan: m.slogan, simbolo: m.simbolo};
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
  volMusica: 0.045,
  marca: marca ?? {nome: op('nome'), slogan: null, simbolo: null},
  tema,
  motor: {caminho: MOTOR, versao: pacote.version},
};
fs.writeFileSync(path.join(pasta, 'canal.json'), JSON.stringify(canal, null, 2) + '\n');

// 3. molde: CLAUDE.md preenchido, atalho do motor, skills, agentes, .gitignore, fila de pautas, config do garimpo.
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

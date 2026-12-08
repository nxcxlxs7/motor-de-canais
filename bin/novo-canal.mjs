#!/usr/bin/env node
// Cria a pasta de um canal, pronta para abrir no Claude Code.
//
// Uso: node bin/novo-canal.mjs <pasta do canal> --nome "Nome do Canal" --idioma fr-FR [--nicho "…"] [--pais "França"]
//                              [--origem <link do canal ou vídeo modelo>] [--marca <marca.json>] [--fuso Europe/Paris] [--hora 19:30]
// Exemplo: node bin/novo-canal.mjs C:\projetos\meu-canal --nome "Meu Canal" --idioma fr-FR --marca cache/marca/marca.json
//
// Cria: canal.json, CLAUDE.md do canal, motor.mjs (atalho para este motor), marca/, referencias/, pautas/, videos/
// e as skills do canal em .claude/skills (pautas, produzir, niche-bending). Não faz git nem publica nada.
// Sem kit/ no canal: peça nova vai para motor/remotion/kit/ (o render só enxerga o kit do motor).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {MOTOR} from '../motor/lib/caminhos.mjs';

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

// 3. molde: CLAUDE.md preenchido, atalho do motor, skills, .gitignore, fila de pautas, config do garimpo
const MOLDE = path.join(MOTOR, 'molde');
const preencher = (txt) =>
  txt
    .replaceAll('{{nome}}', canal.nome)
    .replaceAll('{{idioma}}', `${lingua?.nome ?? idioma} (${idioma})`)
    .replaceAll('{{pais}}', canal.pais ?? '?')
    .replaceAll('{{nicho}}', canal.nicho ?? 'a definir')
    .replaceAll('{{referencias}}', canal.referencias.length ? canal.referencias.join(', ') : 'a definir')
    .replaceAll('{{horario}}', canal.horario.hora ? `${canal.horario.hora} (${canal.horario.fuso ?? 'fuso a definir'})` : 'a definir')
    .replaceAll('{{motor}}', MOTOR)
    .replaceAll('{{data}}', new Date().toLocaleDateString('sv-SE')); // AAAA-MM-DD na hora local (o toISOString é UTC)
const copiar = (de, para) => {
  for (const e of fs.readdirSync(de, {withFileTypes: true})) {
    const o = path.join(de, e.name);
    const d = path.join(para, e.name === 'gitignore' ? '.gitignore' : e.name);
    if (e.isDirectory()) {
      fs.mkdirSync(d, {recursive: true});
      copiar(o, d);
    } else if (/\.(md|mjs|json|txt)$/.test(e.name) || e.name === 'gitignore') fs.writeFileSync(d, preencher(fs.readFileSync(o, 'utf-8')));
    else fs.copyFileSync(o, d);
  }
};
copiar(MOLDE, pasta);
fs.copyFileSync(path.join(MOTOR, 'motor', 'garimpo', 'config.json'), path.join(pasta, 'pautas', 'garimpo', 'config.json'));

console.log(`Canal criado em ${pasta}`);
console.log(`  canal.json: ${canal.nome} · ${idioma} · ${canal.pais ?? '?'}${marca ? ' · com marca' : ' · marca a fazer'}`);
console.log(`  próximo: abra o Claude Code nessa pasta. Lá, "node motor.mjs marca" renderiza logo, banner e prancha.`);

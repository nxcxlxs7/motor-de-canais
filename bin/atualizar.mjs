#!/usr/bin/env node
// Atualiza um canal com o molde da versão atual do motor (08/12/2026; ideia de outro motor de vídeos, código nosso).
//
// Uso:  node bin/atualizar.mjs <pasta do canal> [--aplicar]      (do canal: node motor.mjs atualizar [--aplicar])
//
// Sem --aplicar é só o ensaio: mostra o que faria e não grava nada. Com --aplicar:
//   - copia o que falta no canal (skill ou agente novo);
//   - troca os arquivos do motor (skills, agentes, atalho) que o canal não mudou: se o arquivo do canal é igual a
//     alguma versão antiga do molde, ele é a cópia de antes e pode ir para a nova;
//   - NÃO toca no que o canal mudou (sai na lista "≠", para decidir com o dono) nem nos arquivos do dono
//     (CLAUDE.md, .gitignore, fila, config do garimpo); do CLAUDE.md, lista o que o molde novo tem e o canal não; no
//     .gitignore, só acrescenta no fim as linhas que faltam;
//   - grava a versão nova em canal.json › motor.versao.
// No fim, mostra as entradas do CHANGELOG.md entre a versão do canal e a do motor.
import fs from 'node:fs';
import path from 'node:path';
import {MOTOR} from '../motor/lib/caminhos.mjs';
import {arquivosDoMolde, conteudo, faltasNoClaude, normal, versoesAntigas, preencher} from '../motor/lib/molde.mjs';

const args = process.argv.slice(2);
const aplicar = args.includes('--aplicar');
const pasta = path.resolve(args.find((a) => !a.startsWith('--')) ?? '.');
const arqCanal = path.join(pasta, 'canal.json');
if (!fs.existsSync(arqCanal)) {
  console.error(`Não achei canal.json em ${pasta}. Uso: node bin/atualizar.mjs <pasta do canal> [--aplicar]`);
  process.exit(1);
}
const canal = JSON.parse(fs.readFileSync(arqCanal, 'utf-8'));
const versao = JSON.parse(fs.readFileSync(path.join(MOTOR, 'package.json'), 'utf-8')).version;
const deVersao = canal.motor?.versao ?? '0.0.0';

console.log(`Canal: ${canal.nome ?? path.basename(pasta)} (motor ${deVersao} → ${versao})${aplicar ? '' : '  [ensaio: nada é gravado]'}\n`);
const contagem = {igual: 0, atualizar: 0, novo: 0, mudado: 0};
const mudados = [];
const avisosDono = [];
for (const a of arquivosDoMolde()) {
  const destino = path.join(pasta, ...a.destino.split('/'));
  const novo = conteudo(a, canal);
  const existe = fs.existsSync(destino);
  if (!existe) {
    console.log(`  + novo        ${a.destino}`);
    contagem.novo++;
    if (aplicar) {
      fs.mkdirSync(path.dirname(destino), {recursive: true});
      fs.writeFileSync(destino, novo);
    }
    continue;
  }
  const atual = normal(fs.readFileSync(destino));
  if (a.doDono) {
    if (a.destino === 'CLAUDE.md') {
      const faltas = faltasNoClaude(normal(novo), atual);
      if (faltas.length) avisosDono.push(`CLAUDE.md: o molde tem e o canal não (junte à mão, com o dono, o que servir):\n${faltas.map((f) => `      - ${f}`).join('\n')}`);
    }
    if (a.destino === '.gitignore') {
      // linha de ignorar a mais não quebra nada: as que faltam entram no fim, sem mexer nas do canal
      const tem = new Set(atual.split('\n').map((l) => l.trim()));
      const faltam = normal(novo).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !tem.has(l));
      if (faltam.length) {
        console.log(`  + linhas      .gitignore: ${faltam.join(', ')}`);
        if (aplicar) fs.appendFileSync(destino, `\n# do molde do motor ${versao}\n${faltam.join('\n')}\n`);
      }
    }
    continue;
  }
  if (atual === normal(novo)) {
    contagem.igual++;
    continue;
  }
  const antigas = versoesAntigas(a.gitMolde).map((b) => normal(a.texto ? Buffer.from(preencher(b.toString('utf-8'), canal)) : b));
  if (antigas.includes(atual)) {
    console.log(`  ↑ atualizar   ${a.destino}`);
    contagem.atualizar++;
    if (aplicar) fs.writeFileSync(destino, novo);
  } else {
    console.log(`  ≠ mudado      ${a.destino} (o canal mexeu: fica como está)`);
    contagem.mudado++;
    mudados.push(a);
  }
}
console.log(`\n${contagem.igual} igual(is), ${contagem.atualizar} a atualizar, ${contagem.novo} novo(s), ${contagem.mudado} mudado(s) no canal`);
for (const m of mudados) console.log(`  para comparar: git diff --no-index "${path.join(pasta, ...m.destino.split('/'))}" "${m.origem}"`);
for (const a of avisosDono) console.log(`\n${a}`);

// o que mudou entre as versões, do CHANGELOG
const num = (v) => v.split('.').map(Number);
const maior = (a, b) => {
  const [x, y] = [num(a), num(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};
const log = path.join(MOTOR, 'CHANGELOG.md');
if (fs.existsSync(log) && maior(versao, deVersao)) {
  const partes = fs.readFileSync(log, 'utf-8').replace(/\r\n/g, '\n').split(/\n(?=## )/);
  const entre = partes.filter((p) => {
    const v = /^## (\d+\.\d+\.\d+)/.exec(p)?.[1];
    return v && maior(v, deVersao) && !maior(v, versao);
  });
  if (entre.length) console.log(`\nO que mudou desde a ${deVersao} (CHANGELOG.md do motor):\n\n${entre.join('\n').trim()}`);
}

if (aplicar) {
  canal.motor = {...(canal.motor ?? {}), caminho: canal.motor?.caminho ?? MOTOR, versao};
  fs.writeFileSync(arqCanal, JSON.stringify(canal, null, 2) + '\n');
  console.log(`\nAplicado. canal.json › motor.versao = ${versao}.`);
  if (fs.existsSync(path.join(pasta, '.git'))) console.log(`Para ver e guardar no git do canal: git diff, depois git add -A e git commit -m "motor ${versao}".`);
} else console.log(`\nEnsaio. Para aplicar: node motor.mjs atualizar --aplicar (da pasta do canal).`);

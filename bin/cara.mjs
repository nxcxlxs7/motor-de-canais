#!/usr/bin/env node
// A cara dos canais: música, edição e marca, para um canal não sair igual ao outro (docs/CARA.md).
//
// Uso:  node bin/cara.mjs                                    o placar: a cara de cada canal ao lado do motor e quem parece com quem
//       node bin/cara.mjs <pasta do canal | marca.json>      compara uma cara com a dos outros canais (sai com 1 se ficou parecida)
//       node bin/cara.mjs sugerir                            as combinações prontas, da mais distante dos seus canais para a mais próxima
//       node bin/cara.mjs versoes                            todas as versões de cada parte da edição e da marca, e as músicas
//       node bin/cara.mjs ouvir <pasta> [música…]            grava 45 s de cada música (ou só das pedidas) em .wav, para escolher ouvindo
// Compara só com os canais da sua máquina; nada sai dela.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';
import {CARAS, comparar, conferirCara, EDICOES, LIMITE, MOLDES, MUSICAS, pastaDosCanais, sugerir, vizinhos} from '../motor/lib/cara.mjs';

const [cmd, ...resto] = process.argv.slice(2);
const edicao = (c) => Object.keys(EDICOES).map((k) => `${k} ${c[k]}`).join(', ');

if (!cmd) {
  const canais = vizinhos();
  if (!canais.length) console.log(`Nenhum canal com marca em ${pastaDosCanais()}.`);
  for (const {cara} of canais) {
    console.log(`${cara.nome}\n  marca: fundo ${cara.fundo}, destaque ${cara.destaque}, título em ${cara.letra}, selo ${cara.selo}, banner ${cara.banner}`);
    console.log(`  edição: música ${cara.musica}, ${edicao(cara)}${cara.estilo ? `, estilo ${cara.estilo}` : ''}`);
  }
  if (canais.length > 1) console.log(`\nQuanto um parece com o outro (de ${LIMITE}% para cima, parecido):`);
  canais.forEach((a, i) =>
    canais.slice(i + 1).forEach((b) => {
      const c = comparar(a.cara, b.cara);
      console.log(`  ${a.cara.nome} × ${b.cara.nome}: marca ${c.marca.pct}%, edição ${c.edicao.pct}%${c.parecida ? '  ← parecidos' : ''}`);
    }),
  );
} else if (cmd === 'sugerir') {
  const canais = vizinhos();
  console.log(`Combinações prontas, da mais distante dos seus ${canais.length} canais para a mais próxima (as cores, as fontes e o símbolo são de cada canal):`);
  for (const s of sugerir(canais)) {
    console.log(`\n${s.nome}  (no máximo ${s.igual}% igual à edição de um canal seu${s.igual >= LIMITE ? '; parecida demais' : ''})\n  ${s.descricao}\n  combina com: ${s.combina}`);
    console.log(`  "musica": ${JSON.stringify(s.musica)},\n  "edicao": ${JSON.stringify(s.edicao)},\n  "molde": ${JSON.stringify(s.molde)}`);
  }
} else if (cmd === 'versoes') {
  for (const [titulo, tabela] of [['edicao', EDICOES], ['marca.molde', MOLDES]]) {
    for (const [parte, versoes] of Object.entries(tabela)) {
      console.log(`${titulo} › ${parte}`);
      for (const [v, d] of Object.entries(versoes)) console.log(`  ${v.padEnd(10)} ${d}`);
    }
  }
  console.log('musica');
  for (const [n, m] of Object.entries(MUSICAS)) console.log(`  ${n.padEnd(13)} ${m.descricao}; combina com ${m.combina}`);
  console.log(`combinações prontas: ${Object.keys(CARAS).join(', ')} (node bin/cara.mjs sugerir)`);
} else if (cmd === 'ouvir') {
  if (!resto[0]) {
    console.error('Uso: node bin/cara.mjs ouvir <pasta> [música…]');
    process.exit(1);
  }
  process.exit(spawnSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'trilha.py'), '--amostras', path.resolve(resto[0]), ...resto.slice(1)], {stdio: 'inherit'}).status ?? 1);
} else {
  const alvo = path.resolve(cmd);
  const arq = fs.existsSync(path.join(alvo, 'canal.json')) ? path.join(alvo, 'canal.json') : alvo;
  if (!fs.existsSync(arq) || fs.statSync(arq).isDirectory()) {
    console.error(`Não achei um canal.json nem um marca.json em "${cmd}". Os comandos: (nada), <canal | marca.json>, sugerir, versoes, ouvir.`);
    process.exit(1);
  }
  const canais = vizinhos({menos: path.dirname(arq)});
  const {linhas, parecida} = conferirCara(JSON.parse(fs.readFileSync(arq, 'utf-8')), canais);
  console.log(linhas.length ? linhas.join('\n') : 'nenhum outro canal com marca para comparar');
  if (parecida) console.log(`\nFicou parecida (${LIMITE}% ou mais). Troque o que se repete: "node bin/cara.mjs sugerir" mostra combinações distantes.`);
  process.exit(parecida ? 1 : 0);
}

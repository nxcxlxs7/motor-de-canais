#!/usr/bin/env node
// Mostra o que ocupa disco por causa do motor e apaga, só com --apagar, o que não serve mais.
//
// Uso:  node bin/limpar.mjs [<pasta de canal> ...] [--apagar]
//       (na pasta de um canal: node motor.mjs limpar [--apagar])
//
// Sem --apagar, só mostra. Com --apagar, apaga só o que é seguro:
//   - no Temp do sistema: as pastas que o Remotion e o Chrome deixam (cópias de clipes, pacote, perfil do navegador)
//     com mais de 1 dia; as mais novas podem ser de um render rodando agora (de outra sessão ou de outro projeto);
//   - em cada vídeo do canal: gerado/partes quando saida/final.mp4 já existe e é mais novo que as partes, e as pastas
//     temporárias (gerado/tmp-<pid>, gerado/.publico-<pid>) de processos que já terminaram.
// O que está em saida/ (o vídeo pronto, as versões antigas, celular.mp4) nunca é apagado aqui: só aparece na lista.
// O cache do vídeo de mapa (~/.motor/cache/mapa: tiles de satélite e buscas, para todos os vídeos) também só aparece:
// baixar de novo custa tempo e consultas aos serviços gratuitos. Para tirar, apague a pasta à mão.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {apagarPasta, RESTOS_DO_TEMP} from '../motor/lib/leve.mjs';

const args = process.argv.slice(2);
const apagar = args.includes('--apagar');
const pastas = args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(a));
if (!pastas.length && fs.existsSync(path.join(process.cwd(), 'canal.json'))) pastas.push(process.cwd());

const DIA = 24 * 3600 * 1000;
const agora = Date.now();
const tamanho = (p) => {
  try {
    const st = fs.statSync(p);
    if (!st.isDirectory()) return st.size;
    return fs.readdirSync(p).reduce((s, n) => s + tamanho(path.join(p, n)), 0);
  } catch {
    return 0;
  }
};
const fmt = (b) => (b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(1)} GB` : `${Math.round(b / 2 ** 20)} MB`);
const vivo = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};

let liberavel = 0;
let liberado = 0;
const tirar = (p, b) => {
  liberavel += b;
  if (apagar && apagarPasta(p)) liberado += b;
};

// 1. Temp do sistema
const tmp = os.tmpdir();
const restos = fs.readdirSync(tmp).filter((n) => RESTOS_DO_TEMP.test(n)).map((n) => {
  const p = path.join(tmp, n);
  const st = fs.statSync(p);
  const pid = Number((n.match(/^motor-(?:marca|tmp)-(\d+)$/) ?? [])[1]);
  const velho = pid ? !vivo(pid) : agora - st.mtimeMs > DIA;
  return {p, b: tamanho(p), velho};
});
const velhos = restos.filter((r) => r.velho);
console.log(`Temp do sistema (${tmp}): ${restos.length} pasta(s) do Remotion e do Chrome, ${fmt(restos.reduce((s, r) => s + r.b, 0))}`);
console.log(`  com mais de 1 dia (ou de processo que já terminou): ${velhos.length}, ${fmt(velhos.reduce((s, r) => s + r.b, 0))}`);
if (restos.length > velhos.length) console.log(`  recentes, ficam (podem ser de um render rodando agora): ${restos.length - velhos.length}`);
for (const r of velhos) tirar(r.p, r.b);

// 2. Cache do vídeo de mapa (docs/MAPA.md): só mostra
const cacheMapa = process.env.MOTOR_CACHE_MAPA || path.join(os.homedir(), '.motor', 'cache', 'mapa');
if (fs.existsSync(cacheMapa)) console.log(`\nCache do mapa (${cacheMapa}): ${fmt(tamanho(cacheMapa))}, comum a todos os vídeos de mapa (não apago)`);

// 3. Vídeos dos canais
for (const canal of pastas) {
  const videos = path.join(canal, 'videos');
  if (!fs.existsSync(videos)) {
    console.log(`\n${canal}: sem pasta videos/`);
    continue;
  }
  console.log(`\nCanal ${path.basename(canal)}:`);
  for (const v of fs.readdirSync(videos, {withFileTypes: true}).filter((e) => e.isDirectory())) {
    const dir = path.join(videos, v.name);
    const gerado = path.join(dir, 'gerado');
    const saida = path.join(dir, 'saida');
    const linhas = [];
    const partes = path.join(gerado, 'partes');
    if (fs.existsSync(partes)) {
      const b = tamanho(partes);
      const final = path.join(saida, 'final.mp4');
      const ultimaParte = Math.max(0, ...fs.readdirSync(partes).map((n) => fs.statSync(path.join(partes, n)).mtimeMs));
      const pronto = fs.existsSync(final) && fs.statSync(final).mtimeMs >= ultimaParte;
      linhas.push(`partes do render: ${fmt(b)}${pronto ? ' (o final já saiu: pode apagar)' : ' (sem final mais novo: ficam, servem para retomar)'}`);
      if (pronto) tirar(partes, b);
    }
    if (fs.existsSync(gerado)) {
      for (const n of fs.readdirSync(gerado)) {
        const m = n.match(/^(?:tmp|\.publico)-(\d+)$/);
        if (m && !vivo(Number(m[1]))) {
          const b = tamanho(path.join(gerado, n));
          linhas.push(`pasta temporária ${n} de um processo que terminou: ${fmt(b)}`);
          tirar(path.join(gerado, n), b);
        }
      }
    }
    if (fs.existsSync(saida)) {
      const grandes = fs.readdirSync(saida).filter((n) => /\.mp4$/.test(n)).map((n) => [n, fs.statSync(path.join(saida, n)).size]).filter(([, b]) => b > 50 * 2 ** 20);
      if (grandes.length) linhas.push(`saida (não apago, decisão sua): ${grandes.map(([n, b]) => `${n} ${fmt(b)}`).join(' · ')}`);
    }
    if (linhas.length) console.log(`  ${v.name}\n${linhas.map((l) => `    - ${l}`).join('\n')}`);
  }
}

console.log(`\nDá para liberar: ${fmt(liberavel)}.`);
if (apagar) console.log(`Liberado: ${fmt(liberado)}${liberado < liberavel ? ' (o resto está preso por algum programa aberto; rode de novo depois)' : ''}.`);
else if (liberavel) console.log('Nada foi apagado. Para apagar, rode de novo com --apagar.');
console.log(`Disco livre agora: ${fmt(fs.statfsSync(tmp).bavail * fs.statfsSync(tmp).bsize)}.`);

// Render leve: pasta pública só do vídeo, abas do Chrome e cache de vídeo pela RAM livre.
// Veio de um projeto anterior (scripts/render_leve.mjs, 26/11/2026), onde a public/ de 4,3 GB era copiada inteira a cada render.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {MOTOR} from './caminhos.mjs';

const GB = 2 ** 30;
const SONS = path.join(MOTOR, 'motor', 'assets', 'sons');

const arquivos = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => (e.isDirectory() ? arquivos(path.join(dir, e.name)) : [path.join(dir, e.name)])) : []);

/** Hardlink (não ocupa disco); se o sistema recusar (outro disco, por exemplo), copia. */
const ligar = (de, para) => {
  fs.mkdirSync(path.dirname(para), {recursive: true});
  try {
    fs.linkSync(de, para);
  } catch {
    fs.copyFileSync(de, para);
  }
};

/**
 * Monta a pasta pública que o Remotion copia para o bundle: só o que este vídeo usa.
 *   midia/<arquivo>      ← <vídeo>/midia
 *   narracao/<arquivo>   ← <vídeo>/gerado/narracao
 *   trilha.wav           ← <vídeo>/gerado/trilha.wav
 *   sons/<efeito>.wav    ← motor/assets/sons
 * Chame limpar() logo depois do bundle(): ele já copiou tudo para o Temp.
 * `texto` (0.2.34): os dados do vídeo em JSON. De midia/ só vai o arquivo citado neles: a pasta guarda também o que foi
 * baixado e não entrou, e passa de 2 GB. Sem ele (o Studio, onde o roteiro muda com a página aberta), vai a pasta toda.
 */
export const publicoDoVideo = (video, {texto = null} = {}) => {
  const dir = path.join(video.gerado, `.publico-${process.pid}`);
  const limpar = () => fs.rmSync(dir, {recursive: true, force: true});
  limpar();
  let bytes = 0;
  const conta = {foram: 0, total: 0};
  const por = (origem, destino) => {
    for (const f of arquivos(origem)) {
      if (path.basename(f).startsWith('cache-')) continue; // o cache da narração não vai para o vídeo
      if (destino === 'midia') {
        conta.total++;
        if (texto !== null && !texto.includes(path.relative(origem, f).replaceAll('\\', '/'))) continue;
        conta.foram++;
      }
      ligar(f, path.join(dir, destino, path.relative(origem, f)));
      bytes += fs.statSync(f).size;
    }
  };
  por(video.midia, 'midia');
  por(path.join(video.gerado, 'narracao'), 'narracao');
  por(SONS, 'sons');
  por(path.join(video.gerado, 'mapas'), 'mapas'); // vídeo de mapa: as imagens de satélite e os realces (motor/py/mapa_*.py)
  const trilha = path.join(video.gerado, 'trilha.wav');
  if (fs.existsSync(trilha)) {
    ligar(trilha, path.join(dir, 'trilha.wav'));
    bytes += fs.statSync(trilha).size;
  }
  process.on('exit', limpar);
  console.log(`pasta pública do vídeo: ${Math.round(bytes / 2 ** 20)} MB${conta.foram < conta.total ? ` (${conta.foram} dos ${conta.total} arquivos de midia/, os que entram)` : ''}`);
  return {dir, limpar};
};

/** RAM livre agora, em GB. */
export const ramLivre = () => os.freemem() / GB;

/** Abas do Chrome que cabem na RAM livre agora: ~1,5 GB por aba, deixando 2 GB para a máquina. RENDER_CONCORRENCIA fixa. */
export const abasPelaRam = (max = 4) => {
  if (process.env.RENDER_CONCORRENCIA) return Number(process.env.RENDER_CONCORRENCIA);
  return Math.max(1, Math.min(max, Math.floor((ramLivre() - 2) / 1.5)));
};

/** Cache de quadros do <OffthreadVideo>: 20% da RAM livre, entre 512 MB e 2 GB (o padrão do Remotion é metade). */
export const cacheDeVideo = () => {
  if (process.env.RENDER_CACHE_VIDEO_MB) return Number(process.env.RENDER_CACHE_VIDEO_MB) * 2 ** 20;
  return Math.round(Math.min(2 * GB, Math.max(512 * 2 ** 20, os.freemem() * 0.2)));
};

/** O bundle() deixa uma pasta no Temp: apagar no fim (e no erro). */
export const apagarPacote = (serveUrl) => {
  if (!serveUrl || !path.basename(serveUrl).startsWith('remotion-webpack-bundle-')) return;
  try {
    fs.rmSync(serveUrl, {recursive: true, force: true});
  } catch (e) {
    console.warn(`aviso: não deu para apagar a pasta temporária ${serveUrl} (${e.code ?? e.message})`);
  }
};

export const vivo = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};

/** Apaga uma pasta; se um arquivo estiver preso (Windows), tenta de novo e, no fim, desiste calado. */
export const apagarPasta = (dir) => {
  try {
    fs.rmSync(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 300});
    return true;
  } catch {
    return false;
  }
};

/** Pastas que o Remotion e o Chrome deixam no Temp: cópias dos clipes por parte, pacote, perfil do Chrome. */
export const RESTOS_DO_TEMP = /^(remotion-v[\d.]+-assets|remotion-webpack-bundle-|puppeteer_dev_chrome_profile-|motor-(marca|tmp)-)/;

/**
 * Pasta temporária só deste processo, como um contêiner descartável (pedido do dono, 01/12/2026): o Remotion, o
 * Chrome e o ffmpeg escrevem nela tudo o que é bruto (pacote, cópias dos clipes, áudio, perfil do navegador), e ela
 * some no fim, no erro e no Ctrl+C. O que fica é só o produto (saida/) e as partes prontas do render (para retomar se
 * cair). Motivo: no Windows o Remotion não consegue apagar a pasta dele no fim de cada parte (os clipes ficam presos)
 * e deixava de 15 a 180 MB por parte no Temp (147 pastas, 2,2 GB em 01/12/2026).
 * `base` vira `<base>-<pid>`; as de processos que já morreram são apagadas antes. Devolve a função que limpa.
 */
export const isolarTemp = (base) => {
  const pai = path.dirname(base);
  const prefixo = `${path.basename(base)}-`;
  fs.mkdirSync(pai, {recursive: true});
  for (const n of fs.readdirSync(pai)) {
    const pid = Number(n.slice(prefixo.length));
    if (n.startsWith(prefixo) && pid && pid !== process.pid && !vivo(pid)) apagarPasta(path.join(pai, n));
  }
  const dir = `${base}-${process.pid}`;
  fs.mkdirSync(dir, {recursive: true});
  const antes = {TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR};
  process.env.TEMP = dir;
  process.env.TMP = dir;
  process.env.TMPDIR = dir;
  let feito = false;
  const limpar = () => {
    if (feito) return;
    feito = true;
    for (const [k, v] of Object.entries(antes)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    apagarPasta(dir);
  };
  process.on('exit', limpar);
  for (const sinal of ['SIGINT', 'SIGTERM']) {
    process.once(sinal, () => {
      limpar();
      process.exit(130);
    });
  }
  return {dir, limpar};
};

/** Entre uma parte e outra do render: apaga as cópias de clipes que o Remotion já não usa (dentro da pasta isolada). */
export const varrerTemp = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const n of fs.readdirSync(dir)) if (/^remotion-v[\d.]+-assets/.test(n)) apagarPasta(path.join(dir, n));
};

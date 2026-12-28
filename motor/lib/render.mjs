// Render do vídeo, na própria máquina, em partes (cada parte num Chrome novo, para a memória não acumular).
// Veio de um projeto anterior (scripts/video_partes.mjs e contato.mjs), agora para qualquer vídeo do motor geral.
//   partes   <vídeo>/gerado/partes/pXX.mp4 (prontas são reaproveitadas se cair no meio; mudar PARTE no meio não dá)
//   saída    <vídeo>/saida/final.mp4 (-14 LUFS) e previa.mp4 (720p); celular.mp4 só com a opção "celular"
//   volume   com "musicaAbaixoDaVoz" (canal.json ou roteiro), o final sobe por igual até −14 LUFS e a trilha fica onde o
//            trilha.py a pôs; sem ela, o loudnorm de sempre (volume.mjs)
//   temp     tudo o que é bruto (pacote, cópias dos clipes, áudio, perfil do Chrome) vai para <vídeo>/gerado/tmp-<pid>,
//            que some no fim, no erro e no Ctrl+C (leve.mjs, isolarTemp); com o final conferido, as partes também somem
//            (opção "manter-partes" guarda)
//   fila     um render por vez no PC, de qualquer canal: quem chega com outro rodando espera a vez (fila.mjs)
// Ajustes: PARTE (quadros por parte, 2500), RENDER_CONCORRENCIA, SUB, RENDER_TIMEOUT (ms), RENDER_CACHE_VIDEO_MB.
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {duracao, ffmpeg, lerRoteiro, MOTOR, rodar} from './caminhos.mjs';
import {esperarVez} from './fila.mjs';
import {ehMapa, propsDoMapa} from './mapa.mjs';
import {abasPelaRam, apagarPacote, apagarPasta, cacheDeVideo, isolarTemp, publicoDoVideo, ramLivre, varrerTemp} from './leve.mjs';
import {acharPretos, avisosDePreto} from './preto.mjs';
import {abaixoDaVoz, filtroFinal} from './volume.mjs';

const ENTRADA = path.join(MOTOR, 'motor', 'remotion', 'index.ts');
// GL fixa o modo da placa de vídeo do Chrome. No Windows, 'angle' (o usado em todos os vídeos até aqui); nos outros
// sistemas, o Chrome escolhe (no Linux sem placa, use GL=swangle). As peças do kit não usam WebGL.
const gl = process.env.GL ?? (process.platform === 'win32' ? 'angle' : null);
const chromiumOptions = gl ? {gl} : {};

const lerCompilado = (video) => {
  const arq = path.join(video.gerado, 'compilado.json');
  if (!fs.existsSync(arq)) throw new Error('falta gerado/compilado.json: rode a etapa compilar antes');
  return JSON.parse(fs.readFileSync(arq, 'utf-8'));
};

/** Composições e dados do vídeo: o geral (Video e Som, com o compilado) ou o de mapa (Mapa e SomMapa, com geo e mapas). */
const entrada = (video) =>
  ehMapa(video) ? {id: 'Mapa', idSom: 'SomMapa', inputProps: propsDoMapa(video)} : {id: 'Video', idSom: 'Som', inputProps: {compilado: lerCompilado(video)}};

/** Bundle com a pasta pública só do que os dados do vídeo citam (`props`); a cópia temporária some no fim. */
const abrir = async (video, props) => {
  const publico = publicoDoVideo(video, {texto: JSON.stringify(props)});
  const serveUrl = await bundle({entryPoint: ENTRADA, publicDir: publico.dir});
  publico.limpar();
  process.on('exit', () => apagarPacote(serveUrl));
  return serveUrl;
};

/**
 * Pedaços de uma parte: o SUB pedido; senão, o de uma tentativa anterior com pedaços prontos (para aproveitá-los);
 * senão, 4 com menos de 4 GB livres e 1 com mais.
 */
const subDaParte = (saida) => {
  if (process.env.SUB) return Math.max(1, Number(process.env.SUB));
  const nome = path.basename(saida);
  for (const f of fs.readdirSync(path.dirname(saida))) {
    const m = f.startsWith(`${nome}.sub`) && f.match(/\.sub(\d+)\.s\d+\.mp4\.ok$/);
    if (m) return Number(m[1]);
  }
  return ramLivre() < 4 ? 4 : 1;
};

/** Antes de um trabalho longo: quanta RAM está livre e quantas abas isso dá. */
const avisarRam = () => {
  const livre = ramLivre();
  console.log(`RAM livre: ${livre.toFixed(1)} GB de ${(os.totalmem() / 2 ** 30).toFixed(0)} GB -> ${abasPelaRam(4)} aba(s) do Chrome`);
  if (livre < 4) console.log('  pouca RAM livre: o render sai mais lento (1 aba, pedaços menores). Fechar as sessões do Claude paradas, abas do Chrome e programas que não estão em uso antes do render acelera.');
};

/**
 * Render do vídeo inteiro. Opções: celular (gera também saida/celular.mp4), manterPartes (não apaga gerado/partes).
 * Roda como um contêiner descartável: pasta temporária só dele, apagada no fim (deu certo ou não).
 */
export const renderizar = async (video, opcoes = {}) => {
  const vez = await esperarVez(video); // um render por vez no PC, de qualquer canal (fila.mjs)
  try {
    const temp = isolarTemp(path.join(video.gerado, 'tmp'));
    avisarRam();
    try {
      await renderizarIsolado(video, opcoes, temp.dir);
    } finally {
      temp.limpar();
    }
  } finally {
    vez.sair();
  }
};

const renderizarIsolado = async (video, opcoes, tempDir) => {
  const inicio = Date.now();
  const {id, idSom, inputProps} = entrada(video);
  const partes = path.join(video.gerado, 'partes');
  fs.mkdirSync(partes, {recursive: true});
  const arq = (nome, ext = 'mp4') => path.join(video.saida, `${nome}.${ext}`);
  const TAM = Number(process.env.PARTE ?? 2500);
  const TIMEOUT = Number(process.env.RENDER_TIMEOUT ?? 180000);

  const serveUrl = await abrir(video, inputProps);
  const composition = await selectComposition({serveUrl, id, inputProps, chromiumOptions});
  const total = composition.durationInFrames;
  // se o vídeo mudou (duração ou conteúdo), as partes antigas não servem
  const assinatura = `${total}:${fs.statSync(path.join(video.gerado, 'compilado.json')).mtimeMs}`;
  const arqAss = path.join(partes, 'assinatura.txt');
  if (!fs.existsSync(arqAss) || fs.readFileSync(arqAss, 'utf-8') !== assinatura) {
    for (const f of fs.readdirSync(partes)) fs.rmSync(path.join(partes, f));
    fs.writeFileSync(arqAss, assinatura);
  }

  const lista = [];
  for (let a = 0, i = 0; a < total; a += TAM, i++) {
    const b = Math.min(total - 1, a + TAM - 1);
    const saida = path.join(partes, `p${String(i).padStart(2, '0')}.mp4`);
    lista.push(saida);
    if (fs.existsSync(saida) && fs.existsSync(`${saida}.ok`)) {
      console.log(`parte ${i + 1}: já pronta`);
      continue;
    }
    const t0 = Date.now();
    const SUB = subDaParte(saida);
    const passo = Math.ceil((b - a + 1) / SUB);
    const pedacos = [];
    for (let s = 0; s < SUB; s++) {
      const sa = a + s * passo;
      const sb = Math.min(b, sa + passo - 1);
      if (sa > sb) break;
      const sOut = SUB === 1 ? saida : `${saida}.sub${SUB}.s${s}.mp4`;
      pedacos.push(sOut);
      if (SUB > 1 && fs.existsSync(`${sOut}.ok`)) continue;
      const CONC = abasPelaRam(4);
      console.log(`  parte ${i + 1}${SUB > 1 ? `.${s + 1}/${SUB}` : ''}: ${CONC} aba(s), ${ramLivre().toFixed(1)} GB livres`);
      let ultimo = -1;
      await renderMedia({
        composition, serveUrl, inputProps, codec: 'h264', crf: 18, imageFormat: 'jpeg', jpegQuality: 92, muted: true,
        frameRange: [sa, sb], concurrency: CONC, offthreadVideoCacheSizeInBytes: cacheDeVideo(), timeoutInMilliseconds: TIMEOUT,
        chromiumOptions, outputLocation: sOut,
        onProgress: ({progress}) => {
          const pct = Math.floor(progress * 10);
          if (pct !== ultimo) {
            ultimo = pct;
            process.stdout.write(`  parte ${i + 1}${SUB > 1 ? `.${s + 1}` : ''}: ${pct * 10}%\n`);
          }
        },
      });
      if (SUB > 1) fs.writeFileSync(`${sOut}.ok`, '');
      varrerTemp(tempDir); // as cópias de clipes desta parte já não servem
    }
    if (SUB > 1) {
      const txtSub = `${saida}.lista.txt`;
      fs.writeFileSync(txtSub, pedacos.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
      ffmpeg('-f', 'concat', '-safe', '0', '-i', txtSub, '-c', 'copy', saida);
      fs.rmSync(txtSub, {force: true});
    }
    const nomeParte = path.basename(saida);
    for (const f of fs.readdirSync(partes)) if (f.startsWith(`${nomeParte}.s`)) fs.rmSync(path.join(partes, f), {force: true});
    fs.writeFileSync(`${saida}.ok`, '');
    console.log(`parte ${i + 1} (quadros ${a}-${b}) em ${Math.round((Date.now() - t0) / 1000)} s`);
  }

  // junta as partes (cópia direta) e grava o áudio uma vez só, pela composição só de som
  const txt = path.join(partes, 'lista.txt');
  fs.writeFileSync(txt, lista.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
  ffmpeg('-f', 'concat', '-safe', '0', '-i', txt, '-c', 'copy', arq('bruto'));
  const compSom = await selectComposition({serveUrl, id: idSom, inputProps, chromiumOptions});
  await renderMedia({composition: compSom, serveUrl, inputProps, codec: 'wav', outputLocation: arq('audio', 'wav'), chromiumOptions, timeoutInMilliseconds: TIMEOUT});
  apagarPacote(serveUrl);
  const linear = abaixoDaVoz(video.canal, lerRoteiro(video)) != null;
  ffmpeg('-i', arq('bruto'), '-i', arq('audio', 'wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', filtroFinal(arq('audio', 'wav'), linear), '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', arq('final'));
  fs.rmSync(arq('audio', 'wav'));
  fs.rmSync(arq('bruto'));
  if (opcoes.celular) ffmpeg('-i', arq('final'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', arq('celular'));
  ffmpeg('-i', arq('final'), '-vf', 'scale=720:-2', '-c:v', 'libx264', '-crf', '26', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', arq('previa'));
  // o produto saiu: confere a duração do final e só então apaga as partes (elas servem para retomar um render que caiu)
  const esperado = total / composition.fps;
  const obtido = duracao(arq('final'));
  let partesMsg = 'as partes ficam em gerado/partes';
  if (Math.abs(obtido - esperado) > 1) partesMsg = `ATENÇÃO: o final tem ${obtido.toFixed(1)} s e o vídeo ${esperado.toFixed(1)} s; as partes ficam em gerado/partes para conferir`;
  else if (!opcoes.manterPartes) {
    const mb = Math.round(fs.readdirSync(partes).reduce((s, f) => s + fs.statSync(path.join(partes, f)).size, 0) / 2 ** 20);
    partesMsg = apagarPasta(partes) ? `partes apagadas (${mb} MB)` : 'não deu para apagar gerado/partes (arquivo preso); o comando limpar apaga depois';
  }
  console.log(`${video.id}: pronto em ${Math.round((Date.now() - inicio) / 1000)} s -> ${path.relative(process.cwd(), video.saida) || video.saida} (${partesMsg})`);
  let pretos = null;
  try {
    pretos = avisosDePreto(acharPretos(arq('previa')), inputProps.compilado, esperado);
  } catch (e) {
    console.warn(`aviso: ${e.message} (o vídeo está pronto; só esta conferência não rodou)`);
  }
  if (pretos?.length) {
    console.log(`\nATENÇÃO: ${pretos.length} trecho(s) de tela preta no meio do vídeo. Veja cada um antes de entregar (se não for de propósito, troque o clipe ou o "desde" dele):`);
    for (const p of pretos) console.log(`  - ${p}`);
  } else if (pretos) console.log('nenhuma tela preta no meio do vídeo');
  // o vídeo entra na memória do canal (a conferência de variedade dos próximos compara com ele)
  const {registrar} = await import('./variedade.mjs');
  const memoria = registrar(video.dir);
  if (memoria) console.log(memoria);
  // e no registro de testes: o que ele mudou, para ler o resultado depois de publicado
  const {registrarFeito} = await import('./resultados.mjs');
  const feito = registrarFeito(video.dir);
  if (feito) console.log(feito);
};

/**
 * Remotion Studio com este vídeo, para ver e ajustar ao vivo (fica aberto até Ctrl+C). Depois de mexer no
 * roteiro.json, rode "compilar" e recarregue a página.
 */
export const studio = (video) => {
  let arq = path.join(video.gerado, 'compilado.json');
  if (!fs.existsSync(arq)) throw new Error('falta gerado/compilado.json: rode a etapa compilar antes');
  if (ehMapa(video)) {
    // a composição Mapa recebe {compilado, geo, mapas}: um arquivo só com os três (abra a composição "Mapa" no Studio)
    arq = path.join(video.gerado, 'studio-mapa.json');
    fs.writeFileSync(arq, JSON.stringify(propsDoMapa(video)));
  }
  const publico = publicoDoVideo(video); // fica enquanto o Studio estiver aberto (o process.on('exit') apaga)
  rodar(process.execPath, [path.join(MOTOR, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'), 'studio', ENTRADA, `--props=${arq}`, `--public-dir=${publico.dir}`]);
};

/**
 * Folha de quadros: alguns instantes do vídeo para revisar antes do render (saida/contato-N.jpg).
 * Sem segundos, 12 instantes espalhados. ESCALA (0,5), LOTE (6 por folha) e COLUNAS (3).
 */
export const contato = async (video, segundos) => {
  const temp = isolarTemp(path.join(video.gerado, 'tmp'));
  try {
    await contatoIsolado(video, segundos);
  } finally {
    temp.limpar();
  }
};

const contatoIsolado = async (video, segundos) => {
  const {id, inputProps} = entrada(video);
  const pasta = path.join(video.saida, 'quadros');
  fs.rmSync(pasta, {recursive: true, force: true});
  fs.mkdirSync(pasta, {recursive: true});
  const compilado = inputProps.compilado;
  const lista = segundos.length ? segundos : Array.from({length: 12}, (_, i) => ((i + 0.5) / 12) * compilado.total);
  // os clipes do fundo que nenhum destes quadros mostra ficam de fora da cópia (com folga para a fusão)
  const props = compilado.fundo ? {...inputProps, compilado: {...compilado, fundo: compilado.fundo.filter((p) => lista.some((s) => s > p.de - 3 && s < p.ate + 3))}} : inputProps;
  const serveUrl = await abrir(video, props);
  const browser = await openBrowser('chrome', {chromiumOptions});
  const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser, chromiumOptions});
  for (const [i, s] of lista.entries()) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round(s * composition.fps));
    await renderStill({composition, serveUrl, inputProps, frame, output: path.join(pasta, `q${String(i).padStart(2, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 85, scale: Number(process.env.ESCALA ?? 0.5), puppeteerInstance: browser, chromiumOptions});
    console.log(`quadro ${i + 1}/${lista.length}: ${s.toFixed(2)} s`);
  }
  await browser.close({silent: true});
  apagarPacote(serveUrl);
  const LOTE = Number(process.env.LOTE ?? 6);
  const COL = Number(process.env.COLUNAS ?? 3);
  for (let f = 0; f * LOTE < lista.length; f++) {
    const n = Math.min(LOTE, lista.length - f * LOTE);
    const folha = path.join(video.saida, `contato-${f + 1}.jpg`);
    ffmpeg('-start_number', String(f * LOTE), '-i', path.join(pasta, 'q%02d.jpg'), '-frames:v', '1', '-vf', `tile=${Math.min(COL, n)}x${Math.ceil(n / COL)}:padding=6:color=white`, '-q:v', '3', folha);
    console.log(`folha: ${folha} (${lista.slice(f * LOTE, f * LOTE + n).map((s) => s.toFixed(1)).join(', ')} s)`);
  }
};

// A folha dos desenhos de um vídeo (21/12/2026, pedido do dono): cada desenho das peças `cena` e `diagrama`, sozinho e
// ampliado, na ordem das cenas, para a revisão antes do render. Num vídeo sobre orcas, dois desenhos ruins passaram pela
// folha de quadros, onde saem pequenos e misturados ao resto: uma baleia que era uma bolha cinza, mais simples que as orcas
// da mesma cena, e uma mão do tamanho da orca, com a foca passando entre os dedos. Quem viu foi o dono, com o vídeo já
// programado. Aqui cada desenho aparece grande, sozinho, com as cenas em que entra; os da mesma cena ficam lado a lado,
// para comparar o acabamento.
//
// Entram as camadas (`diagrama`) e os atores e o que anda junto deles (`cena`) que são desenho do canal: crédito
// "fonte": "própria" no midia/creditos.json, ou sem crédito. Foto e filmagem com crédito de fora ficam de fora.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chrome, conectar} from './print.mjs';

export const POR_FOLHA = 6; // 3 × 2 numa folha de 1920 × 1080: cada desenho com uns 600 px de largura
const IMAGEM = /\.(svg|png|jpe?g|webp)$/i;
const lerJson = (arq) => JSON.parse(fs.readFileSync(arq, 'utf-8'));
const ehPropria = (c) => !c || /^pr[oó]pria$/i.test(String(c.fonte ?? '').trim());
const relogio = (s) => (typeof s === 'number' && Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : s === undefined ? '?' : String(s));

/** Os src de uma peça, na ordem em que ela desenha (camadas; atores e, de cada um, o que anda junto). */
const srcsDa = (f) =>
  f.tipo === 'diagrama'
    ? (f.camadas ?? []).map((c) => c.src)
    : (f.atores ?? []).flatMap((a) => [...(a.sobre ?? []).filter((s) => s.atras).map((s) => s.src), a.src, ...(a.sobre ?? []).filter((s) => !s.atras).map((s) => s.src)]);

/**
 * Os desenhos do vídeo. Lê o compilado (com os tempos em segundos) se ele for mais novo que o roteiro; senão, o roteiro.
 * `so`: só os arquivos cujo nome contém um destes textos.
 * Devolve {desenhos: [{nome, src, arquivo, cenas: [n…], semCredito}], cenas: [{n, tipo, em}], fora, faltam, deOnde}.
 */
export const listarDesenhos = (video, {so = []} = {}) => {
  const comp = path.join(video.gerado, 'compilado.json');
  const usarComp = fs.existsSync(comp) && fs.statSync(comp).mtimeMs >= fs.statSync(video.roteiro).mtimeMs;
  const base = lerJson(usarComp ? comp : video.roteiro);
  const arqCred = path.join(video.midia, 'creditos.json');
  const creditos = fs.existsSync(arqCred) ? lerJson(arqCred) : {};
  const pecas = (base.fx ?? []).filter((f) => f.tipo === 'cena' || f.tipo === 'diagrama');
  const ordem = usarComp ? [...pecas].sort((a, b) => a.em - b.em) : pecas;
  const cenas = [];
  const porSrc = new Map();
  const fora = new Set();
  const faltam = new Set();
  ordem.forEach((f, i) => {
    const n = i + 1;
    cenas.push({n, tipo: f.tipo, em: f.em, titulo: f.titulo});
    for (const src of srcsDa(f)) {
      if (typeof src !== 'string' || !IMAGEM.test(src)) continue;
      const nome = path.basename(src);
      if (!ehPropria(creditos[nome])) {
        fora.add(nome);
        continue;
      }
      const arquivo = path.resolve(video.dir, src);
      if (!fs.existsSync(arquivo)) {
        faltam.add(src);
        continue;
      }
      if (!porSrc.has(arquivo)) porSrc.set(arquivo, {nome, src, arquivo, cenas: [], semCredito: !creditos[nome]});
      const d = porSrc.get(arquivo);
      if (!d.cenas.includes(n)) d.cenas.push(n);
    }
  });
  const filtro = so.map((s) => s.toLowerCase());
  const desenhos = [...porSrc.values()].filter((d) => !filtro.length || filtro.some((s) => d.nome.toLowerCase().includes(s)));
  return {desenhos, cenas, fora: [...fora], faltam: [...faltam], deOnde: usarComp ? 'compilado' : 'roteiro'};
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const CORES = ['#22D3EE', '#F59E0B', '#A78BFA', '#34D399', '#F472B6', '#F87171'];

/** O HTML de uma folha: os desenhos em grade, cada um com o nome e as cenas, e uma faixa da cor da primeira cena. */
export const htmlDaFolha = ({desenhos, cenas}, {titulo, folha, folhas, porFolha = POR_FOLHA}) => {
  const cols = porFolha <= 4 ? 2 : 3;
  const linhas = Math.ceil(porFolha / cols);
  const daCena = new Map(cenas.map((c) => [c.n, c]));
  const quadro = (d) => {
    const c = daCena.get(d.cenas[0]);
    const onde = d.cenas.length === 1 ? `cena ${c.n} · ${c.tipo} · ${relogio(c.em)}` : `cenas ${d.cenas.map((n) => `${n} (${relogio(daCena.get(n).em)})`).join(', ')}`;
    return `<div class="t" style="border-top:6px solid ${CORES[(c.n - 1) % CORES.length]}">
<div class="i"><img src="${pathToFileURL(d.mostrar ?? d.arquivo).href}"></div>
<div class="r"><div class="n"><b>${esc(d.nome)}</b>${d.semCredito ? ' <em>sem crédito</em>' : ''}</div><div class="o">${esc(onde)}</div></div></div>`;
  };
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1920px;height:1080px;background:#16191d;color:#e8eaed;font-family:"Segoe UI",Arial,sans-serif;overflow:hidden}
.c{height:44px;line-height:44px;padding:0 18px;font-size:22px;color:#9aa4ae}.c b{color:#fff}
.g{display:grid;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${linhas},1fr);gap:12px;padding:0 12px 12px;box-sizing:border-box;height:1036px}
.t{display:flex;flex-direction:column;min-height:0;min-width:0;border-radius:6px;overflow:hidden;background:#262b31}
.i{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:10px;background:repeating-conic-gradient(#b4bcc5 0 25%,#a3abb4 0 50%) 0 0/28px 28px}
.i img{width:100%;height:100%;object-fit:contain}
.r{padding:6px 12px 8px;line-height:1.3}
.n{font-size:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.n em{color:#F87171;font-style:normal}
.o{color:#9fb3c8;font-size:18px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
</style></head><body><div class="c"><b>${esc(titulo)}</b> · desenhos, folha ${folha} de ${folhas} · a cor de cima é a cena · o fundo xadrez é só para ver o contorno</div>
<div class="g">${desenhos.map(quadro).join('\n')}</div></body></html>`;
};

/** Abre o Chrome do Remotion sem janela e devolve {abrir(url) → página, fechar}. */
const abrirChrome = async () => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-desenhos-'));
  const proc = spawn(await chrome(), ['--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--hide-scrollbars', '--mute-audio', '--disable-gpu', '--allow-file-access-from-files', 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
  const fechar = async (cdp) => {
    cdp?.fechar();
    proc.kill();
    await new Promise((ok) => (proc.exitCode !== null ? ok() : (proc.once('exit', ok), setTimeout(ok, 3000))));
    for (let i = 0; i < 12 && fs.existsSync(perfil); i++) {
      try {
        fs.rmSync(perfil, {recursive: true, force: true});
      } catch {
        await new Promise((ok) => setTimeout(ok, 400)); // o Windows solta os arquivos do Chrome um pouco depois
      }
    }
  };
  try {
    const endereco = await new Promise((ok, ruim) => {
      let s = '';
      const t = setTimeout(() => ruim(new Error('o Chrome não abriu em 20 s')), 20000);
      proc.stderr.on('data', (d) => {
        s += d;
        const m = /DevTools listening on (ws:\S+)/.exec(s);
        if (m) {
          clearTimeout(t);
          ok(m[1]);
        }
      });
      proc.on('exit', () => ruim(new Error('o Chrome fechou antes de abrir a página')));
    });
    const cdp = await conectar(endereco);
    const {targetId} = await cdp.pedir('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await cdp.pedir('Target.attachToTarget', {targetId, flatten: true});
    const p = (m, a) => cdp.pedir(m, a, sessionId);
    await p('Page.enable');
    await p('Emulation.setDeviceMetricsOverride', {width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false});
    const abrir = async (url) => {
      let carregou;
      const pronto = new Promise((ok) => (carregou = ok));
      const parar = cdp.ouvir((d) => d.sessionId === sessionId && d.method === 'Page.loadEventFired' && carregou());
      await p('Page.navigate', {url});
      await Promise.race([pronto, new Promise((ok) => setTimeout(ok, 15000))]);
      parar();
    };
    return {
      /** A caixa do que o SVG desenha, nas unidades dele (sem o vazio em volta), ou null. */
      caixa: async (arqSvg) => {
        await abrir(pathToFileURL(arqSvg).href);
        const {result} = await p('Runtime.evaluate', {expression: '(() => { const s = document.documentElement; if (!s.getBBox) return null; const b = s.getBBox(); return [b.x, b.y, b.width, b.height]; })()', returnByValue: true});
        const c = result?.value;
        return c && c[2] > 0 && c[3] > 0 ? c : null;
      },
      /** Abre o HTML e devolve o JPEG da tela, depois que todas as imagens decodificaram. */
      foto: async (arqHtml) => {
        await abrir(pathToFileURL(arqHtml).href);
        const {result} = await p('Runtime.evaluate', {expression: 'Promise.all([...document.images].map((i) => i.decode().then(() => i.naturalWidth > 0, () => false))).then((v) => v.filter((x) => !x).length)', awaitPromise: true, returnByValue: true});
        const {data} = await p('Page.captureScreenshot', {format: 'jpeg', quality: 88});
        return {jpg: Buffer.from(data, 'base64'), quebradas: result?.value ?? 0};
      },
      fechar: () => fechar(cdp),
    };
  } catch (e) {
    await fechar();
    throw e;
  }
};

/** Grava saida/desenhos-1.jpg, 2… (apaga as folhas da rodada anterior) e mostra o que olhar em cada uma. */
export const folhaDesenhos = async (video, {so = [], porFolha = POR_FOLHA} = {}) => {
  const lista = listarDesenhos(video, {so});
  for (const n of fs.readdirSync(video.saida)) if (/^desenhos-\d+\.jpg$/.test(n)) fs.rmSync(path.join(video.saida, n));
  const {desenhos} = lista;
  console.log(`${desenhos.length} desenho(s) em ${lista.cenas.length} cena(s) de animação (lido do ${lista.deOnde}${lista.deOnde === 'roteiro' ? '; os tempos saem em segundos depois do compilar' : ''})`);
  if (lista.fora.length) console.log(`de fora (foto ou filmagem com crédito): ${lista.fora.length}`);
  if (lista.faltam.length) console.log(`não achei: ${lista.faltam.join(', ')}`);
  const sem = desenhos.filter((d) => d.semCredito).map((d) => d.nome);
  if (sem.length) console.log(`sem crédito (registre "fonte": "própria" no midia/creditos.json): ${sem.join(', ')}`);
  if (!desenhos.length) return [];
  const folhas = Math.ceil(desenhos.length / porFolha);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-desenhos-html-'));
  const ch = await abrirChrome();
  const feitas = [];
  try {
    // cada SVG recortado no que ele desenha: camada de diagrama costuma ser uma tela inteira com o desenho num canto
    for (const [i, d] of desenhos.entries()) {
      if (!/\.svg$/i.test(d.arquivo)) continue;
      const c = await ch.caixa(d.arquivo).catch(() => null);
      const svg = fs.readFileSync(d.arquivo, 'utf-8');
      const raiz = /<svg\b[^>]*>/i.exec(svg);
      if (!c || !raiz) continue;
      const m = Math.max(c[2], c[3]) * 0.04;
      const tag = raiz[0].replace(/\s(viewBox|width|height|preserveAspectRatio)\s*=\s*("[^"]*"|'[^']*')/gi, '').replace(/\/?>$/, (f) => ` viewBox="${[c[0] - m, c[1] - m, c[2] + 2 * m, c[3] + 2 * m].map((v) => +v.toFixed(2)).join(' ')}"${f}`);
      d.mostrar = path.join(tmp, `${i}-${d.nome}`);
      fs.writeFileSync(d.mostrar, svg.slice(0, raiz.index) + tag + svg.slice(raiz.index + raiz[0].length));
    }
    for (let i = 0; i < folhas; i++) {
      const html = path.join(tmp, `folha-${i + 1}.html`);
      fs.writeFileSync(html, htmlDaFolha({desenhos: desenhos.slice(i * porFolha, (i + 1) * porFolha), cenas: lista.cenas}, {titulo: video.id, folha: i + 1, folhas, porFolha}));
      const {jpg, quebradas} = await ch.foto(html);
      const arq = path.join(video.saida, `desenhos-${i + 1}.jpg`);
      fs.writeFileSync(arq, jpg);
      if (quebradas) console.log(`  folha ${i + 1}: ${quebradas} desenho(s) não abriram no navegador (arquivo com defeito?)`);
      feitas.push(arq);
    }
  } finally {
    await ch.fechar();
    fs.rmSync(tmp, {recursive: true, force: true});
  }
  console.log(`folhas: ${feitas.map((f) => path.relative(video.dir, f)).join(', ')}`);
  console.log(
    'Olhe cada folha (Read) e refaça o desenho que falhar em uma destas: parece o bicho da foto de referência (proporção, cabeça, nadadeiras, marcas)?' +
      ' Mão e corpo humano estão na escala certa e segurando de verdade? Os da mesma cena (mesma cor em cima) têm o mesmo acabamento?' +
      ' Dá para entender a cena sem a fala? Conte braços, mãos, olhos e nadadeiras.',
  );
  return feitas;
};

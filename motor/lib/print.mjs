// O print de uma fonte com marca-texto (0.2.14; pedido do dono, 14/12/2026: "o narrador fala x assunto e isso tem em algum
// site (somente fontes confiáveis, como sites do governo e jornalismo sério) e mostra o print da informação passando por um
// marca-texto"). Aqui: quem é fonte confiável, a captura da página real e o que o compilar confere. A peça que desenha é
// motor/remotion/kit/pecas_print.tsx; o comando, bin/print.mjs. Formato em docs/PRINT.md.
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {MOTOR, python} from './caminhos.mjs';

/** O trecho marcado é citação: curto. O print fica na tela o bastante para ler, e não mais que isso. */
export const LIMITES = {trecho: [12, 320], tela: [3.5, 14], porMinuto: 0.5};

/* ------------------------------------------------------------------ fonte confiável */

const TABELA = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fontes-confiaveis.json'), 'utf-8'));
/** Finais de endereço que só governo, justiça, forças armadas e universidades podem ter. */
const FINAIS = [
  [/(^|\.)(gov|gob|gouv|govt|gub)(\.[a-z]{2})?$/, 'governo'],
  [/(^|\.)(mil|jus|leg)(\.[a-z]{2})?$/, 'governo'],
  [/(^|\.)(edu|ac)(\.[a-z]{2})?$/, 'ciencia'],
];
const ROTULO = {governo: 'governo', organismo: 'organismo internacional', ciencia: 'ciência e universidade', jornalismo: 'jornalismo', canal: 'lista do canal'};
const debaixo = (host, dominio) => host === dominio || host.endsWith(`.${dominio}`);

/** Que tipo de fonte é esta página: {tipo, rotulo, host}, com tipo null se o site não está entre as confiáveis. */
export const fonteConfiavel = (url, doCanal = []) => {
  let host;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error();
    host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  } catch {
    return {tipo: null, host: String(url)};
  }
  const achou = (tipo) => ({tipo, rotulo: ROTULO[tipo], host});
  for (const tipo of ['governo', 'organismo', 'ciencia', 'jornalismo']) if (TABELA[tipo].some((d) => debaixo(host, d))) return achou(tipo);
  for (const [re, tipo] of FINAIS) if (re.test(host)) return achou(tipo);
  if (doCanal.some((d) => typeof d === 'string' && debaixo(host, d.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').replace(/\/.*$/, '')))) return achou('canal');
  return {tipo: null, host};
};
export const recusa = (host) => `"${host}" não está entre as fontes confiáveis (governo, organismos, ciência e jornalismo sério: motor/lib/fontes-confiaveis.json). Ache o mesmo fato numa delas; para este canal aceitar o site, o dono decide e ele entra em canal.json › fontesConfiaveis`;

/* ------------------------------------------------------------------ captura */

/** O Chrome que o Remotion já baixou para o render. */
export const chrome = async () => {
  const {ensureBrowser} = await import('@remotion/renderer');
  const b = await ensureBrowser({logLevel: 'error'});
  return b.path ?? b.executablePath;
};

/** Uma conversa mínima com o Chrome pelo protocolo de depuração (WebSocket do próprio Node). */
export const conectar = async (endereco) => {
  const ws = new WebSocket(endereco);
  await new Promise((ok, ruim) => {
    ws.onopen = ok;
    ws.onerror = () => ruim(new Error('o Chrome não respondeu'));
  });
  let n = 0;
  const espera = new Map();
  const ouvintes = new Set();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const e = espera.get(d.id);
      espera.delete(d.id);
      if (d.error) e?.ruim(new Error(d.error.message));
      else e?.ok(d.result);
    } else for (const f of ouvintes) f(d);
  };
  return {
    pedir: (method, params = {}, sessionId) =>
      new Promise((ok, ruim) => {
        const id = ++n;
        // uma página presa num laço não responde nunca: cada pedido espera no máximo 25 s
        const t = setTimeout(() => {
          espera.delete(id);
          ruim(new Error(`a página parou de responder (${method})`));
        }, 25000);
        const fim = (f) => (v) => (clearTimeout(t), f(v));
        espera.set(id, {ok: fim(ok), ruim: fim(ruim)});
        ws.send(JSON.stringify({id: n, method, params, ...(sessionId ? {sessionId} : {})}));
      }),
    ouvir: (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    fechar: () => ws.close(),
  };
};

/**
 * Roda dentro da página: acha o trecho no texto que está na tela, e devolve as linhas dele, o recorte do parágrafo e o do
 * título. Não muda o texto da página; só esconde o que flutua por cima (aviso de cookies, menu preso, propaganda fixa).
 */
const NA_PAGINA = (trecho) => {
  const igual = (c) => ({'’': "'", '‘': "'", 'ʼ': "'", '“': '"', '”': '"', '„': '"', '«': '"', '»': '"', '–': '-', '—': '-', '‑': '-'})[c] ?? c;
  const esconder = (e) => {
    e.style.setProperty('transition', 'none', 'important'); // sem isto, o menu preso some devagar e sai meio apagado na foto
    e.style.setProperty('visibility', 'hidden', 'important');
  };
  for (const e of document.querySelectorAll('body *')) {
    const p = getComputedStyle(e).position;
    if (p === 'fixed' || p === 'sticky') esconder(e);
  }
  const FORA = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'SELECT', 'OPTION', 'IFRAME']);
  const bloco = (n) => {
    let e = n.parentElement;
    while (e && /^(inline|contents|ruby)/.test(getComputedStyle(e).display)) e = e.parentElement;
    return e ?? document.body;
  };
  const pos = []; // cada letra do texto corrido → [nó, índice]
  let txt = '';
  let antes = null;
  const anda = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = anda.nextNode(); n; n = anda.nextNode()) {
    const pai = n.parentElement;
    if (!pai || FORA.has(pai.tagName) || !n.data.trim()) continue;
    const st = getComputedStyle(pai);
    if (st.visibility === 'hidden' || st.display === 'none' || !pai.getClientRects().length) continue;
    const b = bloco(n);
    if (antes && antes !== b && !txt.endsWith(' ')) {
      txt += ' ';
      pos.push(null);
    }
    antes = b;
    for (let i = 0; i < n.data.length; i++) {
      const c = n.data[i];
      if (c === '\u00ad' || c === '\u200b') continue;
      if (/\s/.test(c)) {
        if (txt.endsWith(' ')) continue;
        txt += ' ';
      } else txt += igual(c);
      pos.push([n, i]);
    }
  }
  const procura = [...trecho.replace(/[\u00ad\u200b]/g, '').replace(/\s+/g, ' ').trim()].map(igual).join('');
  const linhasDe = (retangulos) => {
    const linhas = [];
    for (const r of retangulos) {
      if (r.width < 1 || r.height < 4) continue;
      const l = linhas.find((x) => Math.abs((x.y0 + x.y1) / 2 - (r.top + r.bottom) / 2) < Math.min(x.y1 - x.y0, r.height) * 0.5);
      if (l) Object.assign(l, {x0: Math.min(l.x0, r.left), x1: Math.max(l.x1, r.right), y0: Math.min(l.y0, r.top), y1: Math.max(l.y1, r.bottom)});
      else linhas.push({x0: r.left, x1: r.right, y0: r.top, y1: r.bottom});
    }
    return linhas.sort((a, b) => a.y0 - b.y0);
  };
  const base = txt.toLowerCase();
  const alvo = procura.toLowerCase();
  const letra = /[\p{L}\p{N}]/u;
  let achado = null;
  for (let i = base.indexOf(alvo); i >= 0; i = base.indexOf(alvo, i + 1)) {
    const a = pos[i];
    const z = pos[i + alvo.length - 1];
    if (!a || !z) continue;
    if (letra.test(base[i - 1] ?? ' ') && letra.test(alvo[0])) continue; // no meio de outra palavra
    if (letra.test(base[i + alvo.length] ?? ' ') && letra.test(alvo.at(-1))) continue;
    const faixa = document.createRange();
    faixa.setStart(a[0], a[1]);
    faixa.setEnd(z[0], z[1] + 1);
    const linhas = linhasDe(faixa.getClientRects());
    if (!linhas.length) continue;
    const emTitulo = !!a[0].parentElement.closest('h1,h2,h3,title');
    const candidato = {faixa, linhas, bl: bloco(a[0]), texto: txt.slice(i, i + alvo.length), emTitulo};
    if (!achado || (achado.emTitulo && !emTitulo)) achado = candidato;
    if (!emTitulo) break;
  }
  // o que ainda cobre o trecho (aviso de cookies montado à parte do resto da página): some da foto, sem aceitar nada
  for (const l of achado?.linhas ?? []) {
    for (let k = 0; k < 6; k++) {
      const e = document.elementFromPoint((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2);
      if (!e || e === document.body || e === document.documentElement || achado.bl.contains(e) || e.contains(achado.bl)) break;
      esconder(e);
    }
  }
  const meta = (...nomes) => {
    for (const n of nomes) {
      const v = document.querySelector(`meta[property="${n}"],meta[name="${n}"],meta[itemprop="${n}"]`)?.content?.trim();
      if (v) return v;
    }
    return null;
  };
  const sx = scrollX;
  const sy = scrollY;
  const h1 = [...document.querySelectorAll('h1')].find((h) => h.getClientRects().length && h.innerText.trim().length > 3);
  const info = {
    site: meta('og:site_name', 'application-name'),
    titulo: (h1?.innerText ?? meta('og:title') ?? document.title).replace(/\s+/g, ' ').trim(),
    data: (meta('article:published_time', 'datePublished', 'date', 'DC.date', 'dcterms.date') ?? document.querySelector('article time[datetime],main time[datetime],time[datetime]')?.getAttribute('datetime') ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null,
    largura: document.documentElement.clientWidth,
    altura: document.documentElement.scrollHeight,
  };
  if (!achado) return {...info, achou: false, letras: txt.length, comeco: txt.slice(0, 160)};
  // o parágrafo: o bloco do trecho, cortado a 2 linhas de folga se for comprido
  const alturaLinha = Math.max(...achado.linhas.map((l) => l.y1 - l.y0)) * 1.45;
  const cima = achado.linhas[0].y0;
  const baixo = achado.linhas.at(-1).y1;
  const r = document.createRange();
  r.selectNodeContents(achado.bl);
  const todas = linhasDe(r.getClientRects());
  const perto = todas.filter((l) => l.y1 > cima - 2.4 * alturaLinha && l.y0 < baixo + 2.4 * alturaLinha);
  const caixa = (ls) => ({x: Math.min(...ls.map((l) => l.x0)) + sx, y: ls[0].y0 + sy, x1: Math.max(...ls.map((l) => l.x1)) + sx, y1: Math.max(...ls.map((l) => l.y1)) + sy});
  let topo = null;
  if (h1 && !h1.contains(achado.bl) && !achado.bl.contains(h1)) {
    const rh = document.createRange();
    rh.selectNodeContents(h1);
    const lh = linhasDe(rh.getClientRects());
    if (lh.length && lh.length <= 6) topo = caixa(lh);
  }
  // a segunda foto, com o trecho pintado, confere que o marca-texto cai em cima das letras certas (conferirMarcas)
  CSS.highlights.set('motor-print', new Highlight(achado.faixa));
  const folha = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, folha];
  window.__motorPintar = (sim) => folha.replaceSync(sim ? '::highlight(motor-print){background-color:#ff00ff}' : '');
  return {...info, achou: true, texto: achado.texto, corpo: caixa(perto), topo, linhas: achado.linhas.map((l) => ({x: l.x0 + sx, y: l.y0 + sy, x1: l.x1 + sx, y1: l.y1 + sy}))};
};

const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Roda uma conta sobre as fotos numa aba em branco do mesmo Chrome (o Node não abre PNG). A conta recebe antes o leitor de imagem. */
const naAbaEmBranco = async (cdp, conta, ...args) => {
  const ler = async (s) => {
    const i = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], {type: 'image/png'}));
    const c = new OffscreenCanvas(i.width, i.height).getContext('2d', {willReadFrequently: true});
    c.drawImage(i, 0, 0);
    return c.getImageData(0, 0, i.width, i.height);
  };
  const {targetId} = await cdp.pedir('Target.createTarget', {url: 'about:blank'});
  try {
    const {sessionId} = await cdp.pedir('Target.attachToTarget', {targetId, flatten: true});
    const r = await cdp.pedir('Runtime.evaluate', {expression: `(${conta})(${[`(${ler})`, ...args.map((a) => JSON.stringify(a))].join(',')})`, returnByValue: true, awaitPromise: true}, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  } finally {
    await cdp.pedir('Target.closeTarget', {targetId}).catch(() => {});
  }
};

/**
 * As duas fotos (sem e com o trecho pintado) só podem diferir dentro das linhas medidas, e cada linha tem de diferir: é a
 * prova de que o marca-texto do vídeo cai nas letras do trecho, e não numa linha vizinha.
 */
const conferirMarcas = (cdp, limpa, pintada, linhas) => {
  const conta = async (ler, a, b, linhas) => {
    const [x, y] = [await ler(a), await ler(b)];
    if (x.width !== y.width || x.height !== y.height) return false;
    const dentro = linhas.map(() => 0);
    let fora = 0;
    let n = 0;
    for (let v = 0; v < x.height; v += 3) {
      for (let u = 0; u < x.width; u += 3) {
        const k = (v * x.width + u) * 4;
        if (Math.abs(x.data[k] - y.data[k]) + Math.abs(x.data[k + 1] - y.data[k + 1]) + Math.abs(x.data[k + 2] - y.data[k + 2]) < 90) continue;
        n++;
        const i = linhas.findIndex((l) => u >= l.x - 8 && u <= l.x + l.l + 8 && v >= l.y - 14 && v <= l.y + l.a + 14);
        if (i < 0) fora++;
        else dentro[i]++;
      }
    }
    return n > 0 && fora / n < 0.03 && dentro.every((q, i) => q > (0.35 * linhas[i].l * linhas[i].a) / 9);
  };
  return naAbaEmBranco(cdp, conta, limpa.toString('base64'), pintada.toString('base64'), linhas);
};

/** A cor de trás da foto: a mais comum na beirada dela (o fundo declarado na página nem sempre é o que se vê). */
const fundoDaFoto = (cdp, png) =>
  naAbaEmBranco(
    cdp,
    async (ler, a) => {
      const {data, width: l, height: h} = await ler(a);
      const n = new Map();
      for (let v = 0; v < h; v += 2) {
        for (let u = 0; u < l; u += v < 6 || v > h - 7 ? 2 : l - 1) {
          const k = (v * l + u) * 4;
          const c = `${data[k]},${data[k + 1]},${data[k + 2]}`;
          n.set(c, (n.get(c) ?? 0) + 1);
        }
      }
      return [...n].sort((x, y) => y[1] - x[1])[0][0].split(',').map(Number);
    },
    png.toString('base64'),
  );

const MARGEM = 8; // px da página em volta do texto: pouco, para não pegar um pedaço da linha vizinha (a folga quem dá é a folha, na cor da página)
const ESCALA = 3; // a página é estreita (uma coluna) e o print sai 3× maior, para a letra ficar nítida no vídeo

/** Fotografa a página: devolve os dados e as imagens (PNG) do título e do parágrafo. `largura`: a da janela (px). */
export const capturarPagina = async (url, trecho, {largura = 760, espera = 1500} = {}) => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-print-'));
  const exe = await chrome();
  const proc = spawn(exe, ['--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--hide-scrollbars', '--mute-audio', '--disable-gpu', 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
  let cdp;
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
    cdp = await conectar(endereco);
    const {targetId} = await cdp.pedir('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await cdp.pedir('Target.attachToTarget', {targetId, flatten: true});
    const p = (m, a) => cdp.pedir(m, a, sessionId);
    await p('Page.enable');
    await p('Network.enable');
    await p('Emulation.setDeviceMetricsOverride', {width: largura, height: 1400, deviceScaleFactor: ESCALA, mobile: false});
    await p('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: 'light'}, {name: 'prefers-reduced-motion', value: 'reduce'}]});
    let status = 0;
    let tipo = '';
    let carregou;
    const pronto = new Promise((ok) => (carregou = ok));
    cdp.ouvir((d) => {
      if (d.sessionId !== sessionId) return;
      if (d.method === 'Network.responseReceived' && d.params.type === 'Document' && !d.params.response.url.startsWith('about:')) {
        if (!status) tipo = d.params.response.mimeType;
        status ||= d.params.response.status;
      }
      if (d.method === 'Page.loadEventFired') carregou();
    });
    const nav = await p('Page.navigate', {url});
    if (nav.errorText && !/ERR_ABORTED/.test(nav.errorText)) throw new Error(`não abriu (${nav.errorText})`);
    await Promise.race([pronto, new Promise((ok) => setTimeout(ok, 25000))]);
    if (status >= 400) throw new Error(`o site respondeu ${status}`);
    if (/pdf/.test(tipo)) return {pdf: true};
    await dormir(espera);
    const rodar = async (f, ...args) => {
      const r = await p('Runtime.evaluate', {expression: `(${f})(${args.map((a) => JSON.stringify(a)).join(',')})`, returnByValue: true, awaitPromise: true});
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    // desce a página e volta: o texto e as fontes que só carregam quando aparecem
    await rodar(async () => {
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 24000); y += 1200) {
        scrollTo(0, y);
        await new Promise((ok) => setTimeout(ok, 40));
      }
      scrollTo(0, 0);
      await Promise.race([document.fonts.ready, new Promise((ok) => setTimeout(ok, 4000))]);
    });
    let d = await rodar(NA_PAGINA, trecho);
    if (!d.achou) return d;
    // a foto sai do que está na janela, sem esticar a página: esticar mudava o texto de lugar depois da medida
    const foto = async (c) => {
      const x = Math.max(0, c.x - MARGEM);
      const y = Math.max(0, c.y - MARGEM / 4);
      const clip = {x, y, width: Math.min(d.largura, c.x1 + MARGEM) - x, height: c.y1 + MARGEM / 4 - y, scale: 1};
      const {data} = await p('Page.captureScreenshot', {format: 'png', clip, captureBeyondViewport: false});
      const png = Buffer.from(data, 'base64');
      return {png, clip, l: Math.round(clip.width * ESCALA), a: Math.round(clip.height * ESCALA)};
    };
    const irPara = async (y) => {
      await rodar((v) => scrollTo({top: v, behavior: 'instant'}), Math.max(0, y - 200));
      await dormir(350);
    };
    for (let vez = 0; vez < 4; vez++) {
      await irPara(d.corpo.y);
      d = await rodar(NA_PAGINA, trecho); // mede de novo, já no lugar da foto
      if (!d.achou) return d;
      await dormir(150);
      const corpo = await foto(d.corpo);
      const linhas = d.linhas.map((l) => ({x: (l.x - corpo.clip.x) * ESCALA, y: (l.y - corpo.clip.y) * ESCALA, l: (l.x1 - l.x) * ESCALA, a: (l.y1 - l.y) * ESCALA}));
      await rodar(() => window.__motorPintar(true));
      const pintado = await foto(d.corpo);
      await rodar(() => window.__motorPintar(false));
      const certo = await conferirMarcas(cdp, corpo.png, pintado.png, linhas);
      if (!certo) {
        await dormir(800);
        continue;
      }
      let topo = null;
      if (d.topo) {
        await irPara(d.topo.y);
        const de_novo = await rodar(NA_PAGINA, trecho);
        topo = de_novo.topo ? await foto(de_novo.topo) : null;
      }
      for (const f of [corpo, topo]) if (f) f.fundo = await fundoDaFoto(cdp, f.png);
      return {...d, corpo, topo, linhas};
    }
    throw new Error('a página muda de lugar enquanto é fotografada: o marca-texto não cairia no trecho (use --pdf com a página salva em PDF)');
  } finally {
    cdp?.fechar();
    proc.kill();
    await new Promise((ok) => (proc.exitCode !== null ? ok() : (proc.once('exit', ok), setTimeout(ok, 3000))));
    for (let i = 0; i < 12 && fs.existsSync(perfil); i++) {
      try {
        fs.rmSync(perfil, {recursive: true, force: true});
      } catch {
        await dormir(400); // o Windows solta os arquivos do Chrome um pouco depois
      }
    }
  }
};

/** O mesmo para um PDF (motor/py/print_pdf.py): a página desenhada e as linhas do trecho. */
export const capturarPdf = (url, trecho, pasta) => {
  const r = spawnSync(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'print_pdf.py'), url, trecho, pasta], {encoding: 'utf-8'});
  if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim().split('\n').pop());
  return JSON.parse(r.stdout);
};

/* ------------------------------------------------------------------ no compilar */

const JEITOS = ['folha', 'cheia', 'recorte'];

/**
 * O que a peça "print" recebe: lê midia/print-<nome>.json e confere de novo a fonte. O `jeito` e a `cor` do marca-texto
 * vêm do roteiro ou, sem eles, do canal.json › print.
 */
export const propsDoPrint = (video, f, onde, avisos) => {
  const doCanal = video.canal.print;
  if (doCanal === false) avisos.push(`${onde}: este canal não usa print (canal.json › print: false)`);
  const {jeito = doCanal?.jeito ?? 'folha', cor = doCanal?.cor} = f;
  if (!JEITOS.includes(jeito)) avisos.push(`${onde}: não existe o jeito "${jeito}" (${JEITOS.join(', ')})`);
  const arq = path.join(video.midia, `print-${f.print}.json`);
  if (!f.print || !fs.existsSync(arq)) {
    avisos.push(`${onde}: o print "${f.print ?? ''}" não existe em midia/ (node motor.mjs ${video.id} print <nome> <link> "<trecho>")`);
    return {};
  }
  const d = JSON.parse(fs.readFileSync(arq, 'utf-8'));
  const c = fonteConfiavel(d.url, video.canal.fontesConfiaveis);
  if (!c.tipo) avisos.push(`${onde}: ${recusa(c.host)}`);
  for (const p of ['corpo', 'topo']) if (d[p] && !fs.existsSync(path.join(video.midia, d[p].arquivo))) avisos.push(`${onde}: ${d[p].arquivo} não existe em midia/`);
  // o fato narrado sai da pesquisa: a página do print tem de ser uma das fontes do vídeo
  const arqFontes = path.join(video.dir, 'fatos', 'fontes.json');
  if (fs.existsSync(arqFontes) && !JSON.parse(fs.readFileSync(arqFontes, 'utf-8')).some((x) => mesmaPagina(x.url, d.url))) avisos.push(`${onde}: a página do print (${d.url}) ficou fora das fontes do vídeo; ponha o link no fato da pesquisa.md e rode a etapa fontes`);
  return {jeito, ...(cor ? {cor} : {}), dados: {fonte: {host: d.fonte.host, tipo: d.fonte.tipo}, site: d.site, data: d.data, pagina: d.pagina, texto: d.texto, corpo: d.corpo, topo: d.topo, linhas: d.linhas}};
};
const mesmaPagina = (a, b) => {
  const limpa = (u) => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/#.*$/, '').replace(/\/$/, '').toLowerCase();
  return limpa(a) === limpa(b);
};

/** As regras de uso: tempo para ler, sem estacionar na tela, e sem virar vídeo de prints. */
export const conferirPrints = (fx, total, avisos) => {
  const prints = fx.map((f, i) => [f, i]).filter(([f]) => f.tipo === 'print');
  const s1 = (x) => x.toFixed(1).replace('.', ',');
  for (const [f, i] of prints) {
    if (!Number.isFinite(f.em) || !Number.isFinite(f.ate)) {
      if (f.ate === undefined) avisos.push(`fx[${i}] print: "ate" vazio (até quando fica na tela)`);
      continue;
    }
    const d = f.ate - f.em;
    const [min, max] = LIMITES.tela;
    const ler = Math.min(max, Math.max(min, 1.6 + (f.dados?.texto?.length ?? 0) / 22));
    if (d < ler - 0.05) avisos.push(`fx[${i}] print: fica ${s1(d)} s na tela; para ler o trecho marcado são uns ${s1(ler)} s`);
    if (d > max) avisos.push(`fx[${i}] print: fica ${s1(d)} s na tela (até ${max} s; depois disso a imagem parece parada)`);
    if (f.realce?.em !== undefined && !(f.realce.em >= f.em && f.realce.em < f.ate - 0.6)) avisos.push(`fx[${i}] print: o marca-texto (realce.em) cai fora do tempo da peça`);
    const outra = fx.findIndex((x, k) => k !== i && x.tipo !== 'print' && Number.isFinite(x.em) && Number.isFinite(x.ate) && x.em < f.ate - 0.3 && x.ate > f.em + 0.3);
    if (outra >= 0) avisos.push(`fx[${i}] print e fx[${outra}] ${fx[outra].tipo} ficam na tela ao mesmo tempo; o print fica sozinho`);
  }
  const limite = Math.max(2, Math.round((total / 60) * LIMITES.porMinuto));
  if (prints.length > limite) avisos.push(`${prints.length} prints em ${s1(total / 60)} min: passa de ${limite}; deixe os dos fatos de que o público duvidaria`);
};

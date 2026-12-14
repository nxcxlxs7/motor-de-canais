// A captura do print numa página de verdade, com o Chrome do render (npm run test:quadros). A página é servida aqui
// mesmo, sem internet, e tem o que atrapalha nas reais: menu preso, aviso de cookies por cima, trecho partido em negrito
// e em link, hífen invisível, fundo escuro e texto que muda de lugar depois que a página abre.
import assert from 'node:assert/strict';
import http from 'node:http';
import {after, before, test} from 'node:test';
import {capturarPagina} from '../motor/lib/print.mjs';

const TRECHO = 'A taxa de 2026 é de 870 euros por casa, e não por pessoa';
const pagina = (estilo, extra = '') => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>T</title><meta property="og:site_name" content="Jornal de Teste"><meta property="article:published_time" content="2026-03-05T10:00:00Z">
<style>body{margin:0;font:18px/1.5 sans-serif;${estilo}}header{position:fixed;top:0;left:0;right:0;height:90px;background:#c00;transition:all .4s}main{padding:120px 40px}</style></head><body><header>menu preso</header>
<main><h1>Quanto custa a casa</h1><div id="anuncio"></div>${'<p>Um parágrafo de enchimento, só para a página ter altura e o trecho ficar longe do começo dela.</p>'.repeat(30)}
<p>Antes do trecho há outra frase. A <b>taxa de 2026</b> é de <a href="#">870&nbsp;eu&shy;ros</a> por casa, e não por pes&shy;soa. Depois vem mais texto, para o parágrafo ter várias linhas e a marca não cair na linha errada.</p>
${'<p>Outro parágrafo.</p>'.repeat(20)}</main>${extra}</body></html>`;
const COOKIES = `<div id="aviso"></div><script>const r=document.getElementById('aviso').attachShadow({mode:'open'});r.innerHTML='<div style="position:fixed;inset:0;background:#fff;z-index:9">Aceita os cookies?</div>'</script>`;
const PAGINAS = {
  '/clara': pagina('color:#222;background:#fff', COOKIES),
  '/escura': pagina('color:#eee;background-image:linear-gradient(#101c30,#101c30)'),
  '/anda': pagina('color:#222', `<script>setTimeout(()=>{document.getElementById('anuncio').style.height='260px'},2300)</script>`),
};

let servidor;
let base;
before(async () => {
  servidor = http.createServer((q, r) => {
    const p = PAGINAS[q.url];
    r.writeHead(p ? 200 : 404, {'content-type': 'text/html'});
    r.end(p ?? 'nada');
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

for (const nome of Object.keys(PAGINAS)) {
  test(`captura: página ${nome.slice(1)}, com a marca nas letras do trecho`, {timeout: 90_000}, async () => {
    const d = await capturarPagina(base + nome, TRECHO); // a própria captura compara as fotos com e sem o trecho pintado
    assert.equal(d.achou, true);
    assert.equal(d.titulo, 'Quanto custa a casa');
    assert.equal(d.site, 'Jornal de Teste');
    assert.equal(d.data, '2026-03-05');
    assert.ok(d.linhas.length >= 1 && d.linhas.length <= 3);
    assert.ok(d.corpo.png.length > 2000 && d.topo.png.length > 1000);
    assert.deepEqual(d.corpo.fundo, nome === '/escura' ? [16, 28, 48] : [255, 255, 255]);
  });
}

test('captura: trecho que não está na página, e página que não existe', {timeout: 90_000}, async () => {
  assert.equal((await capturarPagina(base + '/clara', 'A taxa de 2026 é de 970 euros por casa')).achou, false);
  await assert.rejects(capturarPagina(base + '/sumiu', TRECHO), /respondeu 404/);
});

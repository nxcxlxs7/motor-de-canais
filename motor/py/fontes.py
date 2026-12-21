"""Cópias das fontes de um vídeo, para a checagem de fatos (08/12/2026).

Uso:  python -I fontes.py <pasta do vídeo> [--url <URL> ...] [--texto <URL> <arquivo.txt>] [--artigo <URL> <DOI>]
                         [--de-novo]
      (do canal: node motor.mjs <vídeo> fontes ...)

Lê os links da pesquisa.md do vídeo (e os de --url), baixa cada página ou PDF e guarda o texto em
fatos/fontes/NN.txt, com a lista em fatos/fontes.json. A checagem cita trechos dessas cópias, e o código
(bin/fatos.mjs) confere que cada trecho está mesmo lá: o agente não consegue "confirmar" de memória.

- O número de cada fonte não muda entre rodadas; link novo entra no fim. O que já baixou não baixa de novo
  (--de-novo baixa tudo outra vez).
- Página que só abre com JavaScript, ou que bloqueia o download, fica "falhou". Nesse caso, copie o texto
  da página pelo navegador para um .txt e registre: --texto <URL> <arquivo.txt> (vira uma fonte "manual").
- Artigo científico cuja revista bloqueia (verificação anti-robô, 403): se o link tem o DOI, o mesmo artigo vem
  do Europe PMC, o texto completo quando é de acesso aberto lá, senão o título e o resumo (aprendizado de
  16/12/2026, com duas revistas de biologia). Link sem o DOI: --artigo <URL> <DOI, PMCID ou PMID>. A cópia diz
  de onde veio o texto; a URL da fonte continua a da revista.
- PDF precisa do pypdf (está no requirements.txt do motor).
"""
from __future__ import annotations

import argparse
import datetime as dt
import gzip
import html
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from html.parser import HTMLParser
from pathlib import Path

LINK = re.compile(r"https?://[^\s<>\"'`\])]+")
MAX_BYTES = 25 * 1024 * 1024
MIN_TEXTO = 400  # menos que isso é página vazia (JavaScript) ou bloqueio
AGENTE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
PULAR = {"script", "style", "noscript", "svg", "template", "iframe", "head", "nav", "aside", "form", "button", "select"}
PRINCIPAL = {"main", "article"}  # se a página tem, fica só o que está dentro (sem menu, rodapé, barra lateral)
BLOCO = {"p", "div", "br", "li", "tr", "td", "th", "h1", "h2", "h3", "h4", "h5", "h6", "section", "article",
         "header", "footer", "blockquote", "pre", "table", "ul", "ol", "dd", "dt", "figcaption", "caption", "title"}
DOI = re.compile(r"10\.\d{4,9}/[^\s?#&\"'<>]+")
EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest"


class Texto(HTMLParser):
    """HTML → texto corrido, uma linha por bloco, sem script, estilo nem cabeçalho (o <title> fica)."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.partes: list[str] = []
        self.pular = 0
        self.titulo = ""
        self.no_titulo = False
        self.principal = 0
        self.do_principal: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag == "title":
            self.no_titulo = True
        elif tag in PULAR:
            self.pular += 1
        if tag in BLOCO:
            self.partes.append("\n")

    def handle_endtag(self, tag):
        if tag == "title":
            self.no_titulo = False
        elif tag in PULAR and self.pular:
            self.pular -= 1
        if tag in BLOCO:
            self.partes.append("\n")

    def handle_data(self, data):
        if self.no_titulo:
            self.titulo += data
        elif not self.pular:
            self.partes.append(data)

    def texto(self) -> str:
        bruto = "".join(self.partes)
        linhas = [re.sub(r"[ \t ]+", " ", l).strip() for l in bruto.split("\n")]
        corpo = "\n".join(l for l in linhas if l)
        return (f"{self.titulo.strip()}\n\n" if self.titulo.strip() else "") + corpo


def links_da_pesquisa(pesquisa: Path) -> list[str]:
    if not pesquisa.exists():
        return []
    vistos: list[str] = []
    for m in LINK.finditer(pesquisa.read_text(encoding="utf-8", errors="replace")):
        url = m.group(0).rstrip(".,;:!?*_")
        if url not in vistos:
            vistos.append(url)
    return vistos


def descomprimir(dados: bytes, codificacao: str) -> bytes:
    if codificacao == "gzip":
        return gzip.decompress(dados)
    if codificacao == "deflate":
        return zlib.decompress(dados)
    return dados


def texto_do_pdf(dados: bytes) -> str:
    try:
        from pypdf import PdfReader
    except ImportError as e:
        raise RuntimeError("falta o pypdf para ler PDF: rode node bin/instalar.mjs no motor") from e
    leitor = PdfReader(io.BytesIO(dados))
    paginas = []
    for i, p in enumerate(leitor.pages, 1):
        paginas.append(f"[página {i}]\n{p.extract_text() or ''}")
    return "\n\n".join(paginas)


def baixar(url: str) -> tuple[str, str]:
    """Devolve (tipo, texto). Levanta RuntimeError com o motivo se não deu."""
    req = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Accept": "text/html,application/pdf,*/*;q=0.8",
                                               "Accept-Language": "en,*;q=0.5", "Accept-Encoding": "gzip, deflate"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            dados = r.read(MAX_BYTES + 1)
            tipo_http = (r.headers.get("Content-Type") or "").lower()
            dados = descomprimir(dados, (r.headers.get("Content-Encoding") or "").lower())
            charset = r.headers.get_content_charset()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"o site respondeu {e.code}") from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise RuntimeError(f"não conectou ({getattr(e, 'reason', e)})") from e
    if len(dados) > MAX_BYTES:
        raise RuntimeError("arquivo maior que 25 MB")
    if dados[:5] == b"%PDF-" or "pdf" in tipo_http:
        return "pdf", texto_do_pdf(dados)
    if not charset:
        m = re.search(rb"<meta[^>]+charset=[\"']?([\w-]+)", dados[:4096], re.I)
        charset = m.group(1).decode("ascii", "replace") if m else "utf-8"
    try:
        bruto = dados.decode(charset, errors="replace")
    except LookupError:
        bruto = dados.decode("utf-8", errors="replace")
    if "html" in tipo_http or re.search(r"<html|<body|<p[\s>]", bruto[:5000], re.I):
        p = Texto()
        p.feed(bruto)
        return "html", p.texto()
    return "texto", html.unescape(bruto)


def do_europe_pmc(caminho: str) -> bytes:
    """Bytes de uma consulta ao Europe PMC (público, sem chave); servidor ocupado ganha uma nova tentativa."""
    for tentativa in (1, 2):
        req = urllib.request.Request(EPMC + caminho, headers={"User-Agent": AGENTE, "Accept-Encoding": "gzip, deflate"})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return descomprimir(r.read(MAX_BYTES), (r.headers.get("Content-Encoding") or "").lower())
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and tentativa == 1:
                time.sleep(6)
                continue
            raise RuntimeError(f"o Europe PMC respondeu {e.code}") from e
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            if tentativa == 1:
                time.sleep(6)
                continue
            raise RuntimeError(f"o Europe PMC não conectou ({getattr(e, 'reason', e)})") from e
    raise RuntimeError("o Europe PMC não respondeu")


def texto_jats(xml: str) -> str:
    """Texto completo do Europe PMC (XML JATS) → texto corrido, uma linha por parágrafo ou título, sem as referências."""
    fora = ("ref-list|table-wrap-foot|fn-group|journal-meta|article-id|article-categories|contrib-group|aff|author-notes"
            "|pub-date|history|permissions|funding-group|kwd-group|counts|custom-meta-group|self-uri|related-article"
            "|volume|issue|elocation-id|fpage|lpage")
    xml = re.sub(rf"<({fora})\b[^>]*?(/>|>.*?</\1>)", "", xml, flags=re.S)
    xml = re.sub(r"</?(p|title|article-title|sec|abstract|caption|label|tr|th|td|list-item)\b[^>]*>", "\n", xml)
    texto = html.unescape(re.sub(r"<[^>]+>", "", xml))
    linhas = [re.sub(r"[ \t\u00a0]+", " ", l).strip() for l in texto.split("\n")]
    return "\n".join(l for l in linhas if l)


def doi_do_link(url: str) -> str | None:
    m = DOI.search(urllib.parse.unquote(url))
    return m.group(0).rstrip(".,;:)") if m else None


def europe_pmc(ident: str) -> tuple[str, str, str]:
    """O artigo pelo Europe PMC: (tipo, texto, de onde). ident: DOI, PMCID (PMC123) ou PMID (só número). O texto
    completo quando o artigo é de acesso aberto lá; senão a referência, o título e o resumo."""
    ident = ident.strip()
    if re.fullmatch(r"(?i)pmc\d+", ident):
        consultas = [f"PMCID:{ident.upper()}"]
    elif ident.isdigit():
        consultas = [f"EXT_ID:{ident} AND SRC:MED"]
    else:
        # link de revista com o DOI no caminho: o que vem depois dele (/12345/titulo-do-artigo) sai aos poucos
        partes = ident.split("/")
        consultas = [f'DOI:"{"/".join(partes[:i])}"' for i in range(len(partes), 1, -1)]
    achou: list = []
    for q in consultas:
        dados = json.loads(do_europe_pmc(f"/search?query={urllib.parse.quote(q)}&format=json&resultType=core&pageSize=1"))
        achou = dados.get("resultList", {}).get("result", [])
        if achou:
            break
    if not achou:
        raise RuntimeError(f"o Europe PMC não tem {ident}")
    a = achou[0]
    nome = a.get("pmcid") or (f"PMID {a['pmid']}" if a.get("pmid") else str(a.get("id", ident)))
    if a.get("pmcid") and a.get("inEPMC") == "Y":
        try:
            texto = texto_jats(do_europe_pmc(f"/{a['pmcid']}/fullTextXML").decode("utf-8", "replace"))
            if len(texto) >= MIN_TEXTO:
                return "europepmc", texto, f"{nome}, texto completo"
        except RuntimeError:
            pass  # fica o resumo
    resumo = re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", " ", a.get("abstractText") or ""))).strip()
    if not resumo:
        raise RuntimeError(f"o Europe PMC tem {nome}, mas sem o texto nem o resumo")
    revista = (a.get("journalInfo") or {}).get("journal", {}).get("title") or a.get("journalTitle") or ""
    ref = ". ".join(x for x in (a.get("authorString", "").rstrip("."), a.get("pubYear", ""), revista, f"doi:{a['doi']}" if a.get("doi") else "") if x)
    return "europepmc-resumo", f"{a.get('title', '').strip()}\n{ref}\n\n{resumo}", f"{nome}, só o resumo"


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Cópias das fontes de um vídeo (checagem de fatos).")
    ap.add_argument("video")
    ap.add_argument("--url", action="append", default=[], help="link a mais (pode repetir)")
    ap.add_argument("--texto", nargs=2, metavar=("URL", "ARQUIVO"), help="registra o texto salvo à mão de uma página")
    ap.add_argument("--artigo", nargs=2, action="append", default=[], metavar=("URL", "DOI"),
                    help="artigo de revista que bloqueia e cujo link não traz o DOI: o DOI, PMCID ou PMID dele (Europe PMC)")
    ap.add_argument("--de-novo", action="store_true", help="baixa outra vez o que já baixou")
    a = ap.parse_args()

    video = Path(a.video).resolve()
    pasta = video / "fatos" / "fontes"
    pasta.mkdir(parents=True, exist_ok=True)
    arq_lista = video / "fatos" / "fontes.json"
    lista: list[dict] = json.loads(arq_lista.read_text(encoding="utf-8")) if arq_lista.exists() else []
    por_url = {f["url"]: f for f in lista}

    novos = links_da_pesquisa(video / "pesquisa.md") + a.url + ([a.texto[0]] if a.texto else []) + [u for u, _ in a.artigo]
    if not novos and not lista:
        print(f"Nenhum link: a pesquisa.md de {video.name} não tem URL. Ponha a fonte de cada fato (o link da página que diz, não a home).")
        return 1
    for url in novos:
        if url not in por_url:
            f = {"n": len(lista) + 1, "url": url, "status": "novo"}
            lista.append(f)
            por_url[url] = f
    for url, ident in a.artigo:
        por_url[url]["artigo"] = ident

    agora = dt.datetime.now().strftime("%Y-%m-%d %H:%M")
    for f in lista:
        destino = pasta / f"{f['n']:02d}.txt"
        f["arquivo"] = f"fatos/fontes/{destino.name}"
        if a.texto and f["url"] == a.texto[0]:
            texto = Path(a.texto[1]).read_text(encoding="utf-8", errors="replace")
            destino.write_text(f"URL: {f['url']}\nCópia manual em {agora}\n\n{texto}", encoding="utf-8")
            f.update(status="manual", tipo="manual", caracteres=len(texto), baixado=agora, motivo=None)
            continue
        if f["status"] in ("ok", "manual") and destino.exists() and not a.de_novo:
            continue
        try:
            tipo, texto = baixar(f["url"])
            if len(texto.strip()) < MIN_TEXTO:
                raise RuntimeError("página quase sem texto (precisa de JavaScript ou bloqueou)")
            destino.write_text(f"URL: {f['url']}\nBaixado em {agora}\n\n{texto}", encoding="utf-8")
            f.update(status="ok", tipo=tipo, caracteres=len(texto), baixado=agora, motivo=None)
            f.pop("via", None)
        except Exception as e:  # noqa: BLE001 — um link ruim não para os outros
            ident = f.get("artigo") or doi_do_link(f["url"])
            if not ident:
                f.update(status="falhou", motivo=str(e), baixado=agora)
                continue
            try:
                tipo, texto, via = europe_pmc(ident)
            except Exception as e2:  # noqa: BLE001
                f.update(status="falhou", motivo=f"{e}; pelo Europe PMC: {e2}", baixado=agora)
                continue
            destino.write_text(f"URL: {f['url']}\nTexto do mesmo artigo pelo Europe PMC ({via}) em {agora}; o site da revista: {e}\n\n{texto}",
                               encoding="utf-8")
            f.update(status="ok", tipo=tipo, caracteres=len(texto), baixado=agora, motivo=None, via=f"Europe PMC ({via})")
    arq_lista.write_text(json.dumps(lista, ensure_ascii=False, indent=2), encoding="utf-8")

    ok = [f for f in lista if f["status"] in ("ok", "manual")]
    print(f"{len(ok)} de {len(lista)} fonte(s) com cópia em fatos/fontes/:")
    for f in lista:
        estado = f"{f['tipo']}, {f['caracteres']} caracteres" if f["status"] in ("ok", "manual") else f"FALHOU: {f['motivo']}"
        if f.get("via"):
            estado += f", via {f['via']}"
        print(f"  {f['n']:>2}. {f['url'][:90]}  ({estado})")
    if len(ok) < len(lista):
        print('\nPara uma que falhou: abra no navegador, copie o texto para um .txt e rode "fontes --texto <URL> <arquivo.txt>",'
              " ou ache outra fonte do mesmo fato. Artigo de revista com o DOI fora do link:"
              ' "fontes --artigo <URL> <DOI>" (o Europe PMC traz o texto ou o resumo).')
    return 0


if __name__ == "__main__":
    sys.exit(main())

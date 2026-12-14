"""O print de um PDF com marca-texto (0.2.14; docs/PRINT.md). Quem chama é o motor/lib/print.mjs.

Uso:  python -I print_pdf.py <URL ou arquivo.pdf> "<trecho>" <pasta>

Acha o trecho no PDF, desenha a página (pypdfium2) e recorta o parágrafo em <pasta>/corpo.png. Escreve um JSON com as
linhas do trecho em px da imagem, o número da página e o título do documento.
"""
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

IGUAIS = str.maketrans({"’": "'", "‘": "'", "ʼ": "'", "“": '"', "”": '"', "„": '"', "«": '"', "»": '"', "–": "-", "—": "-", "‑": "-"})
ESCALA = 4.0  # 72 dpi × 4


def achar(txt: str, trecho: str) -> tuple[int, int] | None:
    """Onde está o trecho no texto da página, sem ligar para espaço, quebra de linha, hífen de quebra e aspas."""
    letras, onde = [], []
    for i, c in enumerate(txt):
        if c.isspace() or c in "\u00ad\u200b\ufffe\x02":
            continue
        letras.append(c.translate(IGUAIS).lower())
        onde.append(i)
    corrido = "".join(letras)
    alvo = re.sub(r"\s+", "", trecho).translate(IGUAIS).lower()
    k = corrido.find(alvo)
    if k < 0:
        return None
    return onde[k], onde[k + len(alvo) - 1] + 1


def linhas(caixas: list[tuple[float, float, float, float]]) -> list[list[float]]:
    """Junta as caixas das letras em linhas: [x0, y0, x1, y1], com y para baixo."""
    r: list[list[float]] = []
    for x0, y0, x1, y1 in caixas:
        if x1 - x0 < 0.1 or y1 - y0 < 0.5:
            continue
        for l in r:
            if y0 < l[3] - 1 and y1 > l[1] + 1:
                l[0], l[1], l[2], l[3] = min(l[0], x0), min(l[1], y0), max(l[2], x1), max(l[3], y1)
                break
        else:
            r.append([x0, y0, x1, y1])
    return sorted(r, key=lambda l: l[1])


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    import pypdfium2 as pdfium

    url, trecho, pasta = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    if re.match(r"https?://", url):
        with urllib.request.urlopen(urllib.request.Request(url, headers={"Accept": "application/pdf,*/*"}), timeout=60) as r:
            dados = r.read(60 * 1024 * 1024)
    else:
        dados = Path(url).read_bytes()
    pdf = pdfium.PdfDocument(io.BytesIO(dados))
    for n in range(len(pdf)):
        pagina = pdf[n]
        tp = pagina.get_textpage()
        txt = tp.get_text_range()
        # get_text_range conta as letras como o PDF; as caixas saem pelo mesmo índice
        achado = achar(txt, trecho) if len(txt) == tp.count_chars() else achar("".join(tp.get_text_range(i, 1) or " " for i in range(tp.count_chars())), trecho)
        if not achado:
            continue
        larg, alt = pagina.get_size()

        def caixa(i: int) -> tuple[float, float, float, float]:
            e, b, d, c = tp.get_charbox(i)
            return e, alt - c, d, alt - b

        marcadas = linhas([caixa(i) for i in range(*achado)])
        todas = linhas([caixa(i) for i in range(tp.count_chars())])
        h = max(l[3] - l[1] for l in marcadas)
        cima, baixo = marcadas[0][1] - 4 * h, marcadas[-1][3] + 4 * h
        perto = [l for l in todas if l[3] > cima and l[1] < baixo and l[0] < marcadas[0][2] + 40 and l[2] > marcadas[0][0] - 40]
        m = 12
        topo, base = min(l[1] for l in perto), max(l[3] for l in perto)
        # a margem para no meio do espaço até a linha vizinha: senão sobra um pedaço dela no recorte
        antes = max([l[3] for l in todas if l not in perto and l[3] <= topo + 1], default=0)
        depois = min([l[1] for l in todas if l not in perto and l[1] >= base - 1], default=alt)
        x0, y0 = max(0, min(l[0] for l in perto) - m), max(0, topo - m / 2, (antes + topo) / 2)
        x1, y1 = min(larg, max(l[2] for l in perto) + m), min(alt, base + m / 2, (depois + base) / 2)
        img = pagina.render(scale=ESCALA).to_pil().convert("RGB").crop(tuple(round(v * ESCALA) for v in (x0, y0, x1, y1)))
        img.save(pasta / "corpo.png")
        meta = pdf.get_metadata_dict()
        # a caixa das letras do PDF é justa; o marca-texto pega um pouco acima e abaixo
        print(json.dumps({
            "achou": True, "pagina": n + 1, "paginas": len(pdf), "titulo": (meta.get("Title") or "").strip() or None, "texto": re.sub(r"\s+", " ", trecho).strip(),
            "corpo": {"l": img.width, "a": img.height, "fundo": [255, 255, 255]},
            "linhas": [{"x": (l[0] - x0) * ESCALA, "y": (l[1] - y0 - 0.12 * h) * ESCALA, "l": (l[2] - l[0]) * ESCALA, "a": (l[3] - l[1] + 0.24 * h) * ESCALA} for l in marcadas],
        }, ensure_ascii=False))
        return
    print(json.dumps({"achou": False, "paginas": len(pdf)}))


if __name__ == "__main__":
    main()

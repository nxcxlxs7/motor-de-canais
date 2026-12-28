"""Capa do YouTube (1280x720) de um vídeo: imagem de base, texto curto em 1 ou 2 linhas com cores e, se pedir, círculo,
seta, faixa e selo.

Uso:
  capa.py <pasta do vídeo>
      lê <vídeo>/capa.json e faz todas as versões: saida/Capa<Vídeo>1.png, 2, 3… e saida/capas-folha.jpg
  capa.py <pasta do vídeo> <imagem> "<linha 1>" ["<linha 2>"] [--texto topo] [--escala 0.8] [--ancora baixo] [--pb] [--n 4]
      uma versão só, sem JSON (no número livre seguinte, ou no --n)

O formato do capa.json está em docs/CAPA.md. Caminhos relativos valem a partir da pasta do vídeo (depois, da do canal).
Padrões: Impact, branco e vermelho, texto no lado mais escuro; um canal muda os padrões em canal.json › capa.
Na pasta de um canal: node motor.mjs <vídeo> capa …
"""
import io
import json
import os
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageFont, ImageOps

W, H = 1280, 720
MOTOR = Path(__file__).resolve().parents[2]
UA = {"User-Agent": "motor-de-canais/0.1 (capas; uso pessoal)"}
CORES_NOMES = {"branco": "#FFFFFF", "vermelho": "#E61E24", "amarelo": "#FFD400", "preto": "#000000"}
PADRAO = {
    "fonte": None,          # None: Impact; sem Impact na máquina, a fonte de título do tema (Google Fonts)
    "cores": ["#FFFFFF", "#E61E24"],  # cor da linha 1, da linha 2 (e do *destaque* e do anel do círculo)
    "texto": "auto",        # topo | esquerda | direita | baixo | auto (o lado mais escuro da imagem)
    "tamanho": 120,         # px da fonte; encolhe até caber na larguraMax
    "larguraMax": None,     # None: 1000 no topo e embaixo, 640 nos lados
    "margem": 48,
    "entrelinha": 0.08,     # espaço entre as linhas, em fração do tamanho
    "sombra": True,
    "contorno": 0,          # px de contorno preto nas letras
    "deslocarTexto": [0, 0],
    "escala": 1.0,          # 1 = a imagem cobre o quadro; menor = imagem menor, com fundo preto em volta
    "ancora": "centro",     # onde a imagem encosta: topo, baixo, esquerda, direita, centro (ex.: baixo-direita)
    "deslocar": [0, 0],
    "borda": 0.12,          # as bordas da imagem dentro do quadro somem no preto (fração do lado; 0 = corte seco)
    "pb": False,            # imagem em preto e branco
}
CHAVES = set(PADRAO) | {"imagem", "linhas", "circulo", "seta", "faixa", "selo", "n"}
CHAVES_CIRCULO = {"imagem", "lugar", "diametro", "anel", "cor", "foco", "zoom", "pb", "posicao"}
CHAVES_SETA = {"de", "ate", "curva", "cor", "grossura", "borda"}
CHAVES_PLACA = {"texto", "cor", "letra", "fonte", "tamanho", "borda", "lugar", "posicao"}
PLACAS = {  # o texto pequeno numa caixa colorida: a faixa embaixo e o selo no canto de cima
    "faixa": {"cor": "#E61E24", "letra": "#FFFFFF", "tamanho": 50, "borda": 0, "lugar": "baixo-esquerda"},
    "selo": {"cor": "#E61E24", "letra": "#FFFFFF", "tamanho": 42, "borda": 4, "lugar": "topo-direita"},
}
DURACAO = (1090, 630, W, H)  # o canto em que o YouTube escreve a duração do vídeo
FUNDO = 30            # luminância acima disto já não é fundo preto (é o bicho, a água, a luz)
AVISO_SOBRE = 0.12    # fração do texto sobre o que não é fundo a partir da qual a capa avisa


def sair(msg: str) -> None:
    print(f"erro: {msg}", file=sys.stderr)
    sys.exit(1)


# ---------- canal, caminhos e cores ----------

def achar_canal(video: Path) -> tuple[Path | None, dict]:
    acima = video.parent
    if acima.name == "videos" and (acima.parent / "canal.json").exists():
        return acima.parent, json.loads((acima.parent / "canal.json").read_text(encoding="utf-8"))
    return None, {}


def resolver(p: str, video: Path, canal_dir: Path | None) -> Path:
    q = Path(p)
    if q.is_absolute():
        if q.exists():
            return q
        sair(f"não achei {q}")
    tentativas = [video / q] + ([canal_dir / q] if canal_dir else [])  # o atalho roda da pasta do motor: cwd não serve
    for t in tentativas:
        if t.exists():
            return t
    sair(f"não achei {p} (procurei em {', '.join(str(t.parent) for t in tentativas)})")


def cor(v, tema: dict) -> tuple:
    if isinstance(v, (list, tuple)):
        return tuple(int(c) for c in v[:3])
    s = str(v)
    t = (tema.get("cores") or {}).get(s)
    try:
        return ImageColor.getrgb(t or CORES_NOMES.get(s) or s)
    except ValueError:
        sair(f'cor desconhecida "{s}": use #RRGGBB ou um nome de canal.json › tema.cores')


# ---------- fonte ----------

def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def pastas_fontes() -> list[Path]:
    ps = [MOTOR / "cache" / "fontes"]
    if sys.platform == "win32":
        ps += [Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"]
        if os.environ.get("LOCALAPPDATA"):
            ps.append(Path(os.environ["LOCALAPPDATA"]) / "Microsoft" / "Windows" / "Fonts")
    elif sys.platform == "darwin":
        ps += [Path.home() / "Library" / "Fonts", Path("/Library/Fonts"), Path("/System/Library/Fonts"), Path("/System/Library/Fonts/Supplemental")]
    else:
        ps += [Path.home() / ".fonts", Path.home() / ".local" / "share" / "fonts", Path("/usr/share/fonts"), Path("/usr/local/share/fonts")]
    return [p for p in ps if p.is_dir()]


def fonte_local(nome: str) -> Path | None:
    alvo = _norm(nome)
    achadas = {}
    for pasta in pastas_fontes():
        for raiz, _, arqs in os.walk(pasta):
            for a in arqs:
                if a.lower().endswith((".ttf", ".otf")):
                    n = _norm(Path(a).stem)
                    for nota, nome_ok in enumerate((alvo, alvo + "regular", alvo + "wght")):
                        if n == nome_ok and nota not in achadas:
                            achadas[nota] = Path(raiz) / a
    return achadas[min(achadas)] if achadas else None


def fonte_google(nome: str) -> Path | None:
    """Baixa a fonte do Google Fonts uma vez, para cache/fontes (a marca usa as mesmas fontes, na hora do render)."""
    familia, _, peso = nome.partition(":")
    destino = MOTOR / "cache" / "fontes" / f"{familia.replace(' ', '')}-{peso or 'Regular'}.ttf"
    if destino.exists():
        return destino
    url = "https://fonts.googleapis.com/css2?family=" + urllib.parse.quote_plus(familia) + (f":wght@{peso}" if peso else "")
    try:
        # sem navegador conhecido no User-Agent, o Google Fonts responde com o .ttf (o Pillow não lê woff2)
        css = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/4.0"}), timeout=30).read().decode()
        m = re.search(r"url\((https://fonts\.gstatic\.com/[^)]+\.ttf)\)", css)
        if not m:
            return None
        dado = urllib.request.urlopen(urllib.request.Request(m.group(1), headers=UA), timeout=60).read()
    except Exception as erro:
        print(f"  a fonte {nome} não veio do Google Fonts ({erro})")
        return None
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(dado)
    print(f"  fonte {nome} baixada do Google Fonts para {destino}")
    return destino


def achar_fonte(pedida: str | None, canal: dict, video: Path, canal_dir: Path | None) -> Path:
    titulo = ((canal.get("tema") or {}).get("fontes") or {}).get("titulo")
    nomes = [pedida] if pedida else ["Impact", titulo]
    for nome in filter(None, nomes):
        if Path(nome).suffix.lower() in (".ttf", ".otf"):
            return resolver(nome, video, canal_dir)
        achada = fonte_local(nome) or (fonte_google(nome) if _norm(nome) != "impact" else None)
        if achada:
            if not pedida and nome != "Impact":
                print(f"  sem Impact nesta máquina: uso a fonte de título do canal ({nome})")
            return achada
    sair(f"não achei a fonte {' nem '.join(filter(None, nomes))}. Ponha em canal.json › capa.fonte o nome de uma fonte "
         "do Google Fonts (ex.: Anton) ou o caminho de um .ttf")


# ---------- imagem de base ----------

def abrir_imagem(p: Path, pb: bool) -> Image.Image:
    im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
    return ImageOps.grayscale(im).convert("RGB") if pb else im


def rampa(n: int) -> np.ndarray:
    t = np.linspace(0, 1, n, dtype=np.float32)
    return t * t * (3 - 2 * t)


def base(v: dict, video: Path, canal_dir: Path | None, avisos: list) -> Image.Image:
    im = abrir_imagem(resolver(v["imagem"], video, canal_dir), v["pb"])
    r = max(W / im.width, H / im.height) * float(v["escala"])
    if r > 1.6:
        avisos.append(f"imagem pequena ({im.width}×{im.height}): ampliada {r:.1f}×, pode borrar")
    nw, nh = max(1, round(im.width * r)), max(1, round(im.height * r))
    im = im.resize((nw, nh), Image.LANCZOS)
    anc = set(str(v["ancora"]).split("-"))
    x = 0 if "esquerda" in anc else W - nw if "direita" in anc else (W - nw) // 2
    y = 0 if "topo" in anc else H - nh if "baixo" in anc else (H - nh) // 2
    x, y = x + int(v["deslocar"][0]), y + int(v["deslocar"][1])
    mascara = np.ones((nh, nw), np.float32)
    f = min(round(min(nw, nh) * float(v["borda"])), nw // 2, nh // 2)
    if f > 1:  # só as bordas que ficam dentro do quadro; as que saem dele já estão cortadas
        if x > 0:
            mascara[:, :f] *= rampa(f)[None, :]
        if x + nw < W:
            mascara[:, -f:] *= rampa(f)[::-1][None, :]
        if y > 0:
            mascara[:f, :] *= rampa(f)[:, None]
        if y + nh < H:
            mascara[-f:, :] *= rampa(f)[::-1][:, None]
    tela = Image.new("RGB", (W, H), "black")
    tela.paste(im, (x, y), Image.fromarray((mascara * 255).astype(np.uint8), "L"))
    return tela


def circulo(tela: Image.Image, c: dict, cores: list, tema: dict, video: Path, canal_dir: Path | None) -> None:
    desconhecidas = set(c) - CHAVES_CIRCULO
    if desconhecidas:
        sair(f"chave desconhecida no circulo: {', '.join(sorted(desconhecidas))}")
    if "imagem" not in c:
        sair("o circulo precisa de imagem")
    im = abrir_imagem(resolver(c["imagem"], video, canal_dir), bool(c.get("pb")))
    d = int(c.get("diametro", 240))
    anel = int(c.get("anel", 8))
    cor_anel = cor(c["cor"], tema) if "cor" in c else cores[min(1, len(cores) - 1)]
    fx, fy = c.get("foco", [0.5, 0.5])
    lado = min(im.width, im.height) / max(float(c.get("zoom", 1)), 1.0)
    x0 = min(max(fx * im.width - lado / 2, 0), im.width - lado)
    y0 = min(max(fy * im.height - lado / 2, 0), im.height - lado)
    S = 4  # desenha 4× maior e reduz: borda do círculo lisa
    D = d * S
    quadro = im.crop((round(x0), round(y0), round(x0 + lado), round(y0 + lado))).resize((D, D), Image.LANCZOS)
    mascara = Image.new("L", (D, D), 0)
    ImageDraw.Draw(mascara).ellipse((0, 0, D - 1, D - 1), fill=255)
    camada = Image.new("RGBA", (D, D), (0, 0, 0, 0))
    camada.paste(quadro, (0, 0), mascara)
    if anel > 0:
        ImageDraw.Draw(camada).ellipse((0, 0, D - 1, D - 1), outline=cor_anel, width=anel * S)
    camada = camada.resize((d, d), Image.LANCZOS)
    if "posicao" in c:  # centro do círculo em px
        x, y = round(c["posicao"][0] - d / 2), round(c["posicao"][1] - d / 2)
    else:
        lugar = set(str(c.get("lugar", "baixo-esquerda")).split("-"))
        m = 40
        x = W - m - d if "direita" in lugar else m
        y = m if "topo" in lugar else H - m - d
    tela.paste(camada, (x, y), camada)


def seta(tela: Image.Image, s: dict, tema: dict) -> None:
    """Uma seta curva que engrossa até a ponta, com borda branca: aponta a coisa que o texto diz."""
    desconhecidas = set(s) - CHAVES_SETA
    if desconhecidas:
        sair(f"chave desconhecida na seta: {', '.join(sorted(desconhecidas))}")
    if "de" not in s or "ate" not in s:
        sair('a seta precisa de "de" e "ate", em px da capa (1280×720): [x, y]')
    S = 3  # desenha 3× maior e reduz: borda lisa
    a, b = np.array(s["de"], float) * S, np.array(s["ate"], float) * S
    comprimento = float(np.hypot(*(b - a)))
    if comprimento < 40 * S:
        sair("a seta está curta demais: de e ate a menos de 40 px")
    grossura = float(s.get("grossura", 26)) * S
    lado = np.array([-(b - a)[1], (b - a)[0]]) / comprimento
    meio = (a + b) / 2 + lado * float(s.get("curva", 0.25)) * comprimento
    t = np.linspace(0, 1, 80)[:, None]
    linha = (1 - t) ** 2 * a + 2 * t * (1 - t) * meio + t ** 2 * b
    ponta = min(grossura * 2.6, comprimento * 0.45)  # comprimento da cabeça
    resto = np.hypot(*(linha - b).T)
    corpo = linha[resto > ponta * 0.85]
    direcao = np.gradient(corpo, axis=0)
    direcao /= np.hypot(*direcao.T)[:, None]
    normal = np.stack([-direcao[:, 1], direcao[:, 0]], 1)
    largura = (np.linspace(0.3, 1, len(corpo)) * grossura / 2)[:, None]
    fim = (b - corpo[-1]) / np.hypot(*(b - corpo[-1]))
    aba = np.array([-fim[1], fim[0]]) * grossura * 1.25
    base_cabeca = b - fim * ponta
    pontos = [*(corpo + normal * largura), base_cabeca + aba, b, base_cabeca - aba, *(corpo - normal * largura)[::-1]]
    forma = Image.new("L", (W * S, H * S), 0)
    ImageDraw.Draw(forma).polygon([tuple(p) for p in pontos], fill=255)
    borda = int(s.get("borda", 5))
    fora = forma
    if borda > 0:  # a borda acompanha o desenho: um traço redondo em volta
        fora = forma.copy()
        fechado = [tuple(p) for p in [*pontos, pontos[0], pontos[1]]]
        ImageDraw.Draw(fora).line(fechado, fill=255, width=borda * 2 * S, joint="curve")
    forma, fora = forma.resize((W, H), Image.LANCZOS), fora.resize((W, H), Image.LANCZOS)
    tela.paste((255, 255, 255), (0, 0), fora)
    tela.paste(cor(s.get("cor", "#E61E24"), tema), (0, 0), forma)


def placa(tela: Image.Image, tipo: str, p, tema: dict, fonte_arq: Path) -> tuple:
    """A faixa ou o selo: texto curto numa caixa de cantos redondos. Devolve a caixa ocupada (x0, y0, x1, y1)."""
    p = {**PLACAS[tipo], **({"texto": p} if isinstance(p, str) else p)}
    desconhecidas = set(p) - CHAVES_PLACA
    if desconhecidas:
        sair(f"chave desconhecida em {tipo}: {', '.join(sorted(desconhecidas))}")
    texto = str(p.get("texto") or "").strip()
    if not texto:
        sair(f"{tipo} sem texto")
    tam, borda = int(p["tamanho"]), int(p["borda"])
    fonte = ImageFont.truetype(str(fonte_arq), tam)
    while fonte.getlength(texto) > W - 140 and tam > 24:
        tam -= 2
        fonte = ImageFont.truetype(str(fonte_arq), tam)
    e, _, d, _ = fonte.getbbox(texto)
    _, topo, _, pe = fonte.getbbox("H")  # a altura da maiúscula: acento e cedilha não tiram o texto do centro
    larg, alt = round(d - e + tam * 0.96), round((pe - topo) + tam * 0.62)
    if "posicao" in p:  # centro da caixa, em px
        x, y = round(p["posicao"][0] - larg / 2), round(p["posicao"][1] - alt / 2)
    else:
        lugar, m = set(str(p["lugar"]).split("-")), 28
        x = W - m - larg if "direita" in lugar else m if "esquerda" in lugar else (W - larg) // 2
        y = m if "topo" in lugar else H - m - alt
    raio = round(tam * 0.2)
    sombra = Image.new("L", (W, H), 0)
    ImageDraw.Draw(sombra).rounded_rectangle((x + 4, y + 6, x + larg + 4, y + alt + 6), raio, fill=130)
    tela.paste((0, 0, 0), (0, 0), sombra.filter(ImageFilter.GaussianBlur(3)))
    des = ImageDraw.Draw(tela)
    letra = cor(p["letra"], tema)
    des.rounded_rectangle((x, y, x + larg, y + alt), raio, fill=cor(p["cor"], tema), outline=letra if borda else None, width=borda)
    des.text((x + (larg - (d - e)) / 2 - e, y + (alt - (pe - topo)) / 2 - topo), texto, font=fonte, fill=letra)
    return x, y, x + larg, y + alt


def encosta(a: tuple, b: tuple) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


# ---------- texto ----------

def segmentos(linha: str, cor_linha: tuple, cor_outra: tuple) -> list[tuple[str, tuple]]:
    """"BUCHI *PERFETTI?*": o trecho entre asteriscos sai na outra cor."""
    return [(p, cor_outra if i % 2 else cor_linha) for i, p in enumerate(linha.split("*")) if p]


def arrumar_texto(v: dict, fonte_arq: Path, onde: str, avisos: list):
    """Tamanho (encolhe até caber) e a posição de cada linha: [(x, y, linha)] com a origem do desenho (âncora "la")."""
    linhas = v["linhas"]
    larg_max = v["larguraMax"] or (1000 if onde in ("topo", "baixo") else 640)
    contorno = int(v["contorno"])
    tam = int(v["tamanho"])
    while True:
        fonte = ImageFont.truetype(str(fonte_arq), tam)
        caixas = [fonte.getbbox(l.replace("*", ""), stroke_width=contorno) for l in linhas]
        largura = max(b[2] - b[0] for b in caixas)
        if largura <= larg_max or tam <= 40:
            break
        tam -= 2
    if largura > larg_max:
        avisos.append(f"o texto não coube em {larg_max} px nem com 40 px de fonte: corte palavras")
    elif tam < 80:
        avisos.append(f"texto longo: a fonte encolheu para {tam} px (o alvo é 2 ou 3 palavras)")
    gap = round(float(v["entrelinha"]) * tam)
    altura = sum(b[3] - b[1] for b in caixas) + gap * (len(linhas) - 1)
    m = int(v["margem"])
    y = H - m - altura if onde == "baixo" else m
    dx, dy = int(v["deslocarTexto"][0]), int(v["deslocarTexto"][1])
    pos = []
    for linha, (l, t, r, b) in zip(linhas, caixas):
        w = r - l
        x = m if onde == "esquerda" else W - m - w if onde == "direita" else (W - w) // 2
        pos.append((x - l + dx, y - t + dy, linha))
        y += (b - t) + gap
    return fonte, tam, pos


def mascara_texto(fonte, pos, contorno: int) -> Image.Image:
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for x, y, linha in pos:
        d.text((x, y), linha.replace("*", ""), font=fonte, fill=255, stroke_width=contorno, stroke_fill=255)
    return m


def sobre_o_bicho(lum: np.ndarray, mascara: Image.Image) -> float:
    """Fração do texto (com uma folga em volta) que cai sobre o que não é fundo preto."""
    area = np.asarray(mascara.filter(ImageFilter.MaxFilter(9))) > 0
    return float((lum[area] > FUNDO).mean()) if area.any() else 0.0


def escrever(tela: Image.Image, fonte, pos, cores: list, v: dict) -> None:
    contorno = int(v["contorno"])
    if v["sombra"]:
        tam = fonte.size
        sombra = Image.new("L", (W, H), 0)
        ds = ImageDraw.Draw(sombra)
        off = (round(tam * 0.03), round(tam * 0.045))
        for x, y, linha in pos:
            ds.text((x + off[0], y + off[1]), linha.replace("*", ""), font=fonte, fill=200, stroke_width=contorno, stroke_fill=200)
        tela.paste((0, 0, 0), (0, 0), sombra.filter(ImageFilter.GaussianBlur(max(2, tam * 0.045))))
    d = ImageDraw.Draw(tela)
    for i, (x, y, linha) in enumerate(pos):
        cor_linha = cores[min(i, len(cores) - 1)]
        cor_outra = cores[1] if len(cores) > 1 and cor_linha == cores[0] else cores[0]
        limpo, feito = linha.replace("*", ""), 0
        for trecho, c in segmentos(linha, cor_linha, cor_outra):
            # a posição de cada trecho é a largura do que vem antes na linha inteira (mantém o espaçamento da fonte)
            d.text((x + fonte.getlength(limpo[:feito]), y), trecho, font=fonte, fill=c, stroke_width=contorno, stroke_fill=(0, 0, 0))
            feito += len(trecho)


# ---------- uma capa ----------

def fazer(v: dict, canal: dict, video: Path, canal_dir: Path | None, fonte_arq: Path) -> tuple[Image.Image, str, list]:
    avisos = []
    desconhecidas = set(v) - CHAVES
    if desconhecidas:
        sair(f"chave desconhecida: {', '.join(sorted(desconhecidas))} (as que valem estão em docs/CAPA.md)")
    if not v.get("imagem"):
        sair("falta a imagem")
    linhas = v.get("linhas")
    if isinstance(linhas, str):
        linhas = linhas.split("\n")
    linhas = [l.strip() for l in (linhas or []) if l.strip()]
    if not linhas:
        sair("faltam as linhas do texto")
    if len(linhas) > 3:
        avisos.append(f"{len(linhas)} linhas: capa lê melhor com 1 ou 2")
    if len(" ".join(linhas).replace("*", "").split()) > 5:
        avisos.append("mais de 5 palavras: o alvo é 2 ou 3 (docs/TITULOS-E-CAPAS.md)")
    v = {**v, "linhas": linhas}
    tema = canal.get("tema") or {}
    cores = [cor(c, tema) for c in v["cores"]] or [(255, 255, 255)]

    tela = base(v, video, canal_dir, avisos)
    if v.get("circulo"):
        circulo(tela, v["circulo"], cores, tema, video, canal_dir)
    lum = np.asarray(tela.convert("L"), dtype=np.int16)

    onde = str(v["texto"])
    if onde not in ("topo", "esquerda", "direita", "baixo", "auto"):
        sair(f'texto "{onde}": use topo, esquerda, direita, baixo ou auto')
    if onde == "auto":  # o lado em que o texto cobre menos o bicho; empate fica com o topo
        notas = {}
        for lado in ("topo", "esquerda", "direita"):
            fonte, _, pos = arrumar_texto(v, fonte_arq, lado, [])
            notas[lado] = sobre_o_bicho(lum, mascara_texto(fonte, pos, int(v["contorno"])))
        onde = min(notas, key=lambda k: (round(notas[k], 2), ("topo", "esquerda", "direita").index(k)))
    fonte, tam, pos = arrumar_texto(v, fonte_arq, onde, avisos)
    sobre = sobre_o_bicho(lum, mascara_texto(fonte, pos, int(v["contorno"])))
    if sobre > AVISO_SOBRE:
        avisos.append(f"o texto cai sobre a imagem ({sobre:.0%} dele não está no preto): confira se tapa o bicho")
    escrever(tela, fonte, pos, cores, v)
    setas = v.get("seta") or []
    for s in setas if isinstance(setas, list) else [setas]:
        seta(tela, s, tema)
    area_texto = mascara_texto(fonte, pos, int(v["contorno"])).getbbox()
    for tipo in PLACAS:
        if not v.get(tipo):
            continue
        p = v[tipo]
        propria = p.get("fonte") if isinstance(p, dict) else None
        caixa = placa(tela, tipo, p, tema, achar_fonte(propria, canal, video, canal_dir) if propria else fonte_arq)
        if area_texto and encosta(caixa, area_texto):
            avisos.append(f"{tipo} em cima do texto: mude o lugar ou use posicao")
        if encosta(caixa, DURACAO):
            avisos.append(f"{tipo} no canto de baixo à direita: o YouTube escreve a duração do vídeo ali")
    return tela, f"texto {onde}, {tam} px, {sobre:.0%} sobre a imagem", avisos


# ---------- folha ----------

def imagem_referencia(ref: str, video: Path, canal_dir: Path | None) -> tuple[str, Image.Image] | None:
    """A capa do modelo: um arquivo, ou o id/link de um vídeo do YouTube (baixa a capa dele, como o garimpo capas)."""
    for base_dir in filter(None, (video, canal_dir)):
        if (base_dir / ref).is_file():
            return Path(ref).name, Image.open(base_dir / ref).convert("RGB")
    if Path(ref).is_absolute() and Path(ref).is_file():
        return Path(ref).name, Image.open(ref).convert("RGB")
    m = re.search(r"(?:v=|youtu\.be/|shorts/)([\w-]{11})", ref) or re.fullmatch(r"([\w-]{11})", ref)
    if not m:
        print(f"  referência {ref}: não é arquivo nem vídeo do YouTube")
        return None
    for nome in ("maxresdefault", "hqdefault"):
        try:
            dado = urllib.request.urlopen(urllib.request.Request(f"https://i.ytimg.com/vi/{m.group(1)}/{nome}.jpg", headers=UA), timeout=30).read()
        except Exception:
            continue
        im = Image.open(io.BytesIO(dado)).convert("RGB")
        if nome == "hqdefault":  # 480x360 com faixas pretas em cima e embaixo
            im = im.crop((0, 45, 480, 315))
        return m.group(1), im
    print(f"  a capa de {m.group(1)} não carregou")
    return None


def fonte_rotulo():
    for nome in ("arial.ttf", "Arial.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(nome, 18)
        except OSError:
            pass
    return ImageFont.load_default()


def folha(itens: list[tuple[str, Image.Image]], destino: Path) -> None:
    tw, th, faixa = 640, 360, 26
    colunas = 2 if len(itens) > 1 else 1
    linhas = (len(itens) + colunas - 1) // colunas
    f = Image.new("RGB", (tw * colunas, (th + faixa) * linhas), "black")
    d = ImageDraw.Draw(f)
    rot = fonte_rotulo()
    for i, (rotulo, im) in enumerate(itens):
        x, y = (i % colunas) * tw, (i // colunas) * (th + faixa)
        f.paste(ImageOps.fit(im, (tw, th), Image.LANCZOS), (x, y + faixa))
        d.text((x + 8, y + 3), rotulo, fill="yellow", font=rot)
    f.save(destino, quality=88)


# ---------- linha de comando ----------

def numero(s: str):
    try:
        return int(s)
    except ValueError:
        try:
            return float(s)
        except ValueError:
            return s


def versao_rapida(args: list[str]) -> tuple[dict, int | None]:
    v, posicionais, i = {}, [], 0
    while i < len(args):
        a = args[i]
        if a.startswith("--"):
            chave = a[2:]
            if chave == "pb":
                v["pb"] = True
            elif i + 1 < len(args):
                v[chave] = numero(args[i + 1])
                i += 1
            else:
                sair(f"{a} sem valor")
        else:
            posicionais.append(a)
        i += 1
    if len(posicionais) < 2:
        sair('uso: capa <imagem> "<linha 1>" ["<linha 2>"] [--texto topo] [--escala 0.8] [--ancora baixo] [--pb] [--n 4]')
    v["imagem"], v["linhas"] = posicionais[0], posicionais[1:]
    return v, v.pop("n", None)


# ---------- a frase que o canal já usou ----------

MEMORIA = "capas.json"
LEIA = ("As frases das capas deste canal (motor: motor/py/capa.py), gravadas a cada 'capa'. Servem para avisar a frase que volta: "
        "num canal, ela rende menos a cada vez (docs/TITULOS-E-CAPAS.md). É do canal: o apagar-sobras não mexe aqui.")


def frase(linhas) -> str:
    """O texto da capa só com as palavras ("DON'T *GO IN.*" -> "don't go in"), para comparar."""
    linhas = linhas.split("\n") if isinstance(linhas, str) else (linhas or [])
    t = unicodedata.normalize("NFKC", " ".join(linhas)).replace("’", "'").casefold()
    return " ".join(re.findall(r"[^\W_]+(?:'[^\W_]+)*", t))


def lembrar(canal_dir: Path, video: str, frases: list[str], tudo: bool) -> list[str]:
    """Põe as frases deste vídeo na memória do canal e devolve os avisos das que já estão em capa de outro vídeo.
    `tudo`: são todas as versões (do capa.json) e tomam o lugar das que o vídeo tinha; senão, somam."""
    arq = canal_dir / MEMORIA
    try:
        capas = json.loads(arq.read_text(encoding="utf-8")).get("capas", []) if arq.exists() else []
    except (json.JSONDecodeError, AttributeError):
        return [f"não consegui ler {arq}: a frase não foi comparada com a das outras capas do canal"]
    novas = list(dict.fromkeys(f for f in frases if f))
    avisos = []
    for f in novas:
        outros = [c["video"] for c in capas if c["video"] != video and f in c["frases"]]
        if len(outros) == 1:
            avisos.append(f'"{f}" já está numa capa de {outros[0]}: na 2ª vez no mesmo canal, a frase costuma render menos')
        elif outros:
            avisos.append(f'"{f}" já está em capas de {len(outros)} vídeos do canal ({", ".join(outros[-4:])}): troque a frase e mantenha o gatilho')
    meu = next((c for c in capas if c["video"] == video), None)
    if meu is None:
        capas.append(meu := {"video": video, "frases": []})
    meu["data"] = date.today().isoformat()
    meu["frases"] = novas if tudo else list(dict.fromkeys([*meu["frases"], *novas]))
    arq.write_text(json.dumps({"_leia": LEIA, "capas": capas}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return avisos


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    if len(sys.argv) < 2:
        sair(__doc__)
    video = Path(sys.argv[1]).resolve()
    if not video.is_dir():
        sair(f"não achei a pasta do vídeo {video}")
    canal_dir, canal = achar_canal(video)
    saida = video / "saida"
    saida.mkdir(parents=True, exist_ok=True)
    nome = "".join(p[:1].upper() + p[1:] for p in re.split(r"[^0-9A-Za-z]+", video.name) if p)
    padrao = {**PADRAO, **(canal.get("capa") or {})}

    referencias = []
    if len(sys.argv) > 2:  # uma versão, pela linha de comando
        v, n = versao_rapida(sys.argv[2:])
        if n is None:
            feitos = [int(m.group(1)) for a in saida.iterdir() if (m := re.fullmatch(rf"Capa{re.escape(nome)}(\d+)\.png", a.name))]
            n = max(feitos, default=0) + 1
        versoes = [(int(n), {**padrao, **v})]
    else:
        arq = video / "capa.json"
        if not arq.exists():
            sair(f"falta {arq}. Exemplo:\n"
                 '{"referencia": "<id do vídeo modelo>", "versoes": [{"imagem": "saida/ia/<imagem>.png", "linhas": ["LINHA 1", "LINHA 2"]}]}\n'
                 "(formato em docs/CAPA.md) ou, para uma versão só: capa <imagem> \"LINHA 1\" \"LINHA 2\"")
        cfg = json.loads(arq.read_text(encoding="utf-8"))
        referencias = cfg.pop("referencia", [])
        referencias = [referencias] if isinstance(referencias, str) else referencias
        lista = cfg.pop("versoes", None) or [{}]
        comum = {**padrao, **cfg}
        versoes = []
        for i, v in enumerate(lista):
            v = {**comum, **v}
            versoes.append((int(v.pop("n", i + 1)), v))

    fonte_cache = {}
    feitas, total_avisos = [], 0
    for n, v in versoes:
        chave_fonte = v.get("fonte")
        if chave_fonte not in fonte_cache:
            fonte_cache[chave_fonte] = achar_fonte(chave_fonte, canal, video, canal_dir)
        tela, resumo, avisos = fazer(v, canal, video, canal_dir, fonte_cache[chave_fonte])
        destino = saida / f"Capa{nome}{n}.png"
        tela.save(destino, optimize=True)
        print(f"capa {n}: {destino.relative_to(video)} ({resumo})")
        for a in avisos:
            print(f"  aviso: {a}")
        total_avisos += len(avisos)
        feitas.append((f"capa {n}", tela))

    itens = []
    for ref in referencias:
        achada = imagem_referencia(str(ref), video, canal_dir)
        if achada:
            itens.append((f"modelo · {achada[0]}", achada[1]))
    if len(feitas) + len(itens) > 1:
        destino = saida / "capas-folha.jpg"
        folha(itens + feitas, destino)
        print(f"folha: {destino.relative_to(video)} ({len(itens)} do modelo, {len(feitas)} nossas)")
    if canal_dir:
        repetidas = lembrar(canal_dir, video.name, [frase(v.get("linhas")) for _, v in versoes], tudo=len(sys.argv) == 2)
        for a in repetidas:
            print(f"  aviso: {a}")
        total_avisos += len(repetidas)
    print(f"{len(feitas)} capa(s), {total_avisos} aviso(s)")


if __name__ == "__main__":
    main()

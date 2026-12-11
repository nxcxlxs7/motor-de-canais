"""Imagens de satélite (estilo canal de geografia) para o vídeo de mapa: a biblioteca que o mapa_imagens.py usa.

Junta três fontes abertas na projeção Web Mercator:
  - cor da terra: Sentinel-2 cloudless 2016 (EOX, CC BY 4.0)
  - relevo e profundidade do mar: Terrain Tiles (Mapzen/AWS, dados SRTM, GMTED, ETOPO1)
  - contorno da água: OpenStreetMap via OpenFreeMap (ODbL)
Os tiles baixados ficam em ~/.motor/cache/mapa/tiles (MOTOR_CACHE_MAPA troca a pasta), para todos os vídeos.
Veio do motor de mapa de um canal de geografia (10/12/2026).
"""

import concurrent.futures as cf
import io
import json
import math
import os
import sys
import time
import urllib.request
from pathlib import Path

import mapbox_vector_tile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None

# cache de tiles e de buscas, comum a todos os vídeos (os tiles não mudam: a imagem do satélite é de 2016)
BASE_CACHE = Path(os.environ.get('MOTOR_CACHE_MAPA') or Path.home() / '.motor' / 'cache' / 'mapa')
CACHE = BASE_CACHE / 'tiles'
UA = {'User-Agent': 'motor-mapas/1.0 (mapas de video; poucas consultas)'}
# AGUA_REAL: do zoom indicado para cima, rios e lagos ficam com a cor do satélite, sem o azul (roteiro "mapa": {"aguaReal": 12})
AGUA_REAL = None

URL_S2 = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'
URL_DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
URL_TILEJSON = 'https://tiles.openfreemap.org/planet'


def merc(lon, lat):
    x = (lon + 180.0) / 360.0
    s = math.sin(math.radians(lat))
    y = 0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)
    return x, y


def lat_de_y(y):
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y))))


def _do_cache(destino: Path):
    """O tile guardado (ou None). Ler marca a data: o podar_cache tira primeiro o que não é usado há mais tempo."""
    if destino.exists() and destino.stat().st_size > 0:
        try:
            os.utime(destino)
        except OSError:
            pass
        return destino.read_bytes()
    return None


def baixar(url, destino: Path, tentativas=4):
    guardado = _do_cache(destino)
    if guardado is not None:
        return guardado
    destino.parent.mkdir(parents=True, exist_ok=True)
    erro = None
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as r:
                dados = r.read()
            destino.write_bytes(dados)
            return dados
        except urllib.error.HTTPError as e:
            if e.code == 404:
                destino.write_bytes(b'')
                return b''
            erro = e
        except Exception as e:  # noqa: BLE001
            erro = e
        time.sleep(1.5 * (i + 1))
    raise RuntimeError(f'falhou {url}: {erro}')


_URL_MVT = None


def url_mvt():
    global _URL_MVT
    if _URL_MVT is None:
        req = urllib.request.Request(URL_TILEJSON, headers=UA)
        with urllib.request.urlopen(req, timeout=40) as r:
            _URL_MVT = json.loads(r.read())['tiles'][0]
    return _URL_MVT


def tile(fonte, z, x, y):
    if fonte == 's2':
        return baixar(URL_S2.format(z=z, x=x, y=y), CACHE / 's2' / str(z) / str(x) / f'{y}.jpg')
    if fonte == 'dem':
        return baixar(URL_DEM.format(z=z, x=x, y=y), CACHE / 'dem' / str(z) / str(x) / f'{y}.png')
    if fonte == 'mvt':
        # tile já no cache não precisa do endereço: assim o motor roda mesmo com o OpenFreeMap fora do ar
        destino = CACHE / 'mvt' / str(z) / str(x) / f'{y}.pbf'
        if destino.exists():
            return _do_cache(destino) or b''
        return baixar(url_mvt().format(z=z, x=x, y=y), destino)
    raise ValueError(fonte)


def faixa_tiles(bbox, z):
    lon0, lat0, lon1, lat1 = bbox
    x0, y0 = merc(lon0, lat1)
    x1, y1 = merc(lon1, lat0)
    n = 2 ** z
    return (int(math.floor(x0 * n)), int(math.floor(y0 * n)), int(math.floor(x1 * n)), int(math.floor(y1 * n))), (x0, y0, x1, y1)


def baixar_todos(fonte, z, tx0, ty0, tx1, ty1):
    pedidos = [(x, y) for x in range(tx0, tx1 + 1) for y in range(ty0, ty1 + 1)]
    res = {}
    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(tile, fonte, z, x, y): (x, y) for x, y in pedidos}
        for i, f in enumerate(cf.as_completed(futs)):
            res[futs[f]] = f.result()
    return res


def mosaico_rgb(z, tx0, ty0, tx1, ty1):
    tiles = baixar_todos('s2', z, tx0, ty0, tx1, ty1)
    img = Image.new('RGB', ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256), (20, 40, 60))
    for (x, y), dados in tiles.items():
        if dados:
            img.paste(Image.open(io.BytesIO(dados)).convert('RGB'), ((x - tx0) * 256, (y - ty0) * 256))
    return img


def mosaico_dem(z, tx0, ty0, tx1, ty1):
    tiles = baixar_todos('dem', z, tx0, ty0, tx1, ty1)
    arr = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for (x, y), dados in tiles.items():
        if not dados:
            continue
        a = np.asarray(Image.open(io.BytesIO(dados)).convert('RGB'), np.float32)
        arr[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return arr


def mascaras_agua(zv, faixa_v, tam, origem, escala):
    """Rasteriza a camada 'water' (OpenMapTiles). Devolve (oceano, interior) em 0..1, já no tamanho final.

    faixa_v: tiles vetoriais (zoom zv); origem: pixel global (no zoom zv, 4096 por tile) do canto do mosaico;
    escala: pixels do mosaico final por unidade de 4096 avos de tile vetorial.
    """
    tx0, ty0, tx1, ty1 = faixa_v
    tiles = baixar_todos('mvt', zv, tx0, ty0, tx1, ty1)
    ss = 2  # superamostragem para borda suave
    W, H = tam
    oce = Image.new('L', (W * ss, H * ss), 0)
    inte = Image.new('L', (W * ss, H * ss), 0)
    d_oce, d_int = ImageDraw.Draw(oce), ImageDraw.Draw(inte)
    for (x, y), dados in tiles.items():
        if not dados:
            continue
        camadas = mapbox_vector_tile.decode(dados, default_options={'y_coord_down': True})
        agua = camadas.get('water')
        if not agua:
            continue
        ext = agua.get('extent', 4096)
        k = escala * ss * 4096 / ext
        ox = ((x * 4096) - origem[0]) * escala * ss
        oy = ((y * 4096) - origem[1]) * escala * ss
        for f in agua['features']:
            g = f['geometry']
            classe = f['properties'].get('class', '')
            if classe in ('swimming_pool', 'dock', 'pond') and zv < 12:
                continue
            desenho = d_oce if classe == 'ocean' else d_int
            polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']] if g['type'] == 'Polygon' else []
            for poly in polys:
                for i, anel in enumerate(poly):
                    pts = [(ox + px * k, oy + py * k) for px, py in anel]
                    if len(pts) >= 3:
                        desenho.polygon(pts, fill=255 if i == 0 else 0)
    oce = oce.resize((W, H), Image.LANCZOS)
    inte = inte.resize((W, H), Image.LANCZOS)
    return np.asarray(oce, np.float32) / 255, np.asarray(inte, np.float32) / 255


def sombreado(dem, z, lat_c, exag=2.2, azimute=315, altura=42):
    cel = 40075016.686 * math.cos(math.radians(lat_c)) / (256 * 2 ** z)
    gy, gx = np.gradient(dem, cel)
    declive = np.arctan(exag * np.hypot(gx, gy))
    aspecto = np.arctan2(gy, -gx)
    zen = math.radians(90 - altura)
    az = math.radians((360 - azimute + 90) % 360)
    hs = math.cos(zen) * np.cos(declive) + math.sin(zen) * np.sin(declive) * np.cos(az - aspecto)
    return np.clip(hs, 0, 1)


def _caixa(a, r, eixo):
    pad = [(0, 0)] * a.ndim
    pad[eixo] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=eixo, dtype=np.float64)
    n = a.shape[eixo]
    hi = [slice(None)] * a.ndim
    lo = [slice(None)] * a.ndim
    hi[eixo] = slice(2 * r + 1, 2 * r + 1 + n)
    lo[eixo] = slice(0, n)
    return ((c[tuple(hi)] - c[tuple(lo)]) / (2 * r + 1)).astype(np.float32)


def desfoque(a, sigma):
    """Desfoque quase gaussiano (3 passadas de caixa) para matrizes float."""
    if sigma <= 0:
        return a
    r = max(1, int(round((math.sqrt(4 * sigma * sigma + 1) - 1) / 2)))
    for _ in range(3):
        a = _caixa(_caixa(a, r, 0), r, 1)
    return a


def rampa(v, paradas):
    """paradas: [(valor, (r,g,b)), ...] em ordem crescente de valor."""
    xs = np.array([p[0] for p in paradas], np.float32)
    out = np.zeros(v.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(v, xs, np.array([p[1][c] for p in paradas], np.float32))
    return out


# Profundidade (m, negativa) -> azul do mar. Raso claro, plataforma média, fundo marinho escuro.
OCEANO = [(-5200, (7, 26, 52)), (-3000, (10, 35, 68)), (-1200, (14, 50, 92)), (-200, (22, 74, 122)),
          (-60, (30, 92, 142)), (-15, (40, 110, 160)), (0, (54, 128, 176))]
LAGOA = (30, 86, 136)
LAGOA_BEIRA = (52, 120, 166)


def compor(rgb, dem, oce, inte, z, lat_c, bat):
    terra = np.asarray(rgb, np.float32) / 255
    # tons do S2 puxados para o verde fechado dos mapas de relevo
    lum = terra.mean(axis=2, keepdims=True)
    terra = lum + (terra - lum) * 0.9
    terra = np.clip(terra * np.array([0.95, 1.0, 0.86]) * 1.12, 0, 1) ** 1.05
    exag = float(np.clip(2.5 * 1.6 ** (10 - z), 1.5, 10))
    hs = sombreado(dem, z, lat_c, exag=exag)
    plano = math.cos(math.radians(90 - 42))
    sombra = np.clip(1 + 1.1 * (hs - plano), 0.45, 1.35)[..., None]
    terra = np.clip(terra * sombra, 0, 1) * 255

    prof = np.minimum(bat, 0)
    mar = rampa(prof, OCEANO)
    # relevo do fundo calculado na escala da batimetria (igual em todas as camadas)
    hs_mar = sombreado(np.minimum(bat, 0), z, lat_c, exag=6)
    mar *= np.clip(1 + 0.3 * (hs_mar - plano), 0.85, 1.12)[..., None]

    # lagoas e rios: azul médio, mais claro perto da margem
    beira = np.asarray(Image.fromarray((255 * (1 - inte)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(2, 2 ** (z - 9)))), np.float32) / 255
    beira = np.clip(beira * 1.6, 0, 1)[..., None]
    lag = np.array(LAGOA, np.float32) * (1 - beira) + np.array(LAGOA_BEIRA, np.float32) * beira

    # faixa clara de água rasa junto da areia
    mpp = 156543.03 * math.cos(math.radians(lat_c)) / 2 ** z
    terra_m = 1 - np.clip(oce + inte, 0, 1)
    praia = desfoque(terra_m.astype(np.float32), max(1.0, 450 / mpp) / 2)
    kb = (np.clip(praia * 1.8, 0, 1) * 0.22)[..., None]
    mar = mar * (1 - kb) + np.array([112, 176, 206], np.float32) * kb

    # água interior colada ao mar (canal da barra, desembocaduras) vai pegando a cor do mar
    r = max(1.5, 1200 / mpp)
    perto = desfoque(oce.astype(np.float32), r / 2)
    k = np.clip(perto * 2.2, 0, 1)[..., None]
    lag = lag * (1 - k) + mar * k

    w_oce = oce[..., None]
    w_int = np.clip(inte, 0, 1)[..., None] * (1 - w_oce)
    # AGUA_REAL (ou a variável de ambiente): do zoom indicado para cima, rios e lagos ficam com a cor do satélite, sem o
    # azul (num encontro de rios, o azul escondia a água escura de um ao lado da barrenta do outro)
    agua_real = AGUA_REAL if AGUA_REAL is not None else os.environ.get('AGUA_REAL')
    if agua_real and z >= float(agua_real):
        w_int = w_int * 0
    out = terra * (1 - w_oce - w_int) + mar * w_oce + lag * w_int
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def montar(pasta: Path, m):
    """Monta a imagem m = {id, bbox, z, niveis, zdem, zvet} em pasta/<id>-z<n>.jpg; devolve os níveis com os limites."""
    id_, bbox, z = m['id'], m['bbox'], m['z']
    (tx0, ty0, tx1, ty1), (x0, y0, x1, y1) = faixa_tiles(bbox, z)
    print(f'[{id_}] z{z}: {tx1 - tx0 + 1}x{ty1 - ty0 + 1} tiles', flush=True)
    rgb = mosaico_rgb(z, tx0, ty0, tx1, ty1)
    W, H = rgb.size

    zd = min(z, m.get('zdem', 11))
    (dx0, dy0, dx1, dy1), _ = faixa_tiles(bbox, zd)
    dem = mosaico_dem(zd, dx0, dy0, dx1, dy1)
    # recorta/reamostra o DEM para o mesmo quadro do mosaico RGB
    f = 2 ** (z - zd)
    ox, oy = tx0 * 256 - dx0 * 256 * f, ty0 * 256 - dy0 * 256 * f
    dem_img = Image.fromarray(dem).resize((dem.shape[1] * f, dem.shape[0] * f), Image.BICUBIC) if f > 1 else Image.fromarray(dem)
    dem = np.asarray(dem_img, np.float32)[oy:oy + H, ox:ox + W]

    # profundidade do mar: sempre de um zoom baixo (os dados do fundo são grosseiros e, nos zooms altos,
    # o mar vem zerado), reamostrada só na janela do mosaico
    zb = min(z, m.get('zbat', 8))
    (bx0, by0, bx1, by1), _ = faixa_tiles(bbox, zb)
    bat = mosaico_dem(zb, bx0, by0, bx1, by1)
    fb = 2 ** (z - zb)
    caixa = ((tx0 * 256) / fb - bx0 * 256, (ty0 * 256) / fb - by0 * 256)
    bat = np.asarray(Image.fromarray(bat).resize((W, H), Image.BILINEAR, box=(caixa[0], caixa[1], caixa[0] + W / fb, caixa[1] + H / fb)), np.float32)
    bat = desfoque(bat, max(1.0, fb * 0.6))  # sem as facetas da interpolação

    zv = min(m.get('zvet', z - 1), 14)
    (vx0, vy0, vx1, vy1), _ = faixa_tiles(bbox, zv)
    # pixel global no zoom z do canto do mosaico, convertido para unidades de 4096 avos no zoom zv
    fator = 2 ** (z - zv)  # pixels do zoom z por pixel do zoom zv
    origem = (tx0 * 256 / fator * 16, ty0 * 256 / fator * 16)
    escala = fator / 16  # pixels do mosaico por unidade (4096 por tile = 16 por pixel de 256)
    oce, inte = mascaras_agua(zv, (vx0, vy0, vx1, vy1), (W, H), origem, escala)

    lat_c = (bbox[1] + bbox[3]) / 2
    img = compor(rgb, dem, oce, inte, z, lat_c, bat)

    # recorta para a bbox pedida
    n = 2 ** z * 256
    cx0, cy0 = int(round(x0 * n - tx0 * 256)), int(round(y0 * n - ty0 * 256))
    cx1, cy1 = int(round(x1 * n - tx0 * 256)), int(round(y1 * n - ty0 * 256))
    img = img.crop((cx0, cy0, cx1, cy1))
    lim = {'x0': (tx0 * 256 + cx0) / n, 'y0': (ty0 * 256 + cy0) / n, 'x1': (tx0 * 256 + cx1) / n, 'y1': (ty0 * 256 + cy1) / n}

    pasta.mkdir(parents=True, exist_ok=True)

    saida = {}
    for nivel in sorted(set([z] + m.get('niveis', [])), reverse=True):
        k = 2 ** (z - nivel)
        im = img if k == 1 else img.resize((max(1, round(img.width / k)), max(1, round(img.height / k))), Image.LANCZOS)
        arq = f'mapas/{id_}-z{nivel}.jpg'  # caminho na pasta pública do vídeo (gerado/mapas vira public/mapas)
        im.save(pasta / f'{id_}-z{nivel}.jpg', quality=90, optimize=True)
        saida[str(nivel)] = {'arq': arq, 'w': im.width, 'h': im.height, **lim}
        print(f'  -> {arq} {im.width}x{im.height}', flush=True)
    return saida


def podar_cache(limite_gb: float):
    """Se os tiles passam de limite_gb, tira os usados há mais tempo até ficar em 80% do limite. Devolve (antes, depois)."""
    arqs = []
    for raiz, _, nomes in os.walk(CACHE):
        for n in nomes:
            p = os.path.join(raiz, n)
            try:
                st = os.stat(p)
            except OSError:
                continue
            arqs.append((st.st_mtime, st.st_size, p))
    total = atual = sum(a[1] for a in arqs)
    if total <= limite_gb * 2 ** 30:
        return total, total
    for _, tam, p in sorted(arqs):
        if atual <= limite_gb * 2 ** 30 * 0.8:
            break
        try:
            os.remove(p)
            atual -= tam
        except OSError:
            pass
    return total, atual

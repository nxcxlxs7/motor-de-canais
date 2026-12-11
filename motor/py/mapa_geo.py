"""Busca sozinho os lugares e as formas que o roteiro do motor usa e grava <pasta>/geo.json.

Uso:  python -I motor/py/mapa_geo.py <pasta do vídeo> [id ...]   (ou: node bin/motor.mjs <vídeo> geo)

Grava <vídeo>/gerado/geo.json. Os caminhos de arquivo do roteiro ("lista", "geojson") são relativos à pasta do vídeo.
No roteiro ou no canal.json, "mapa": {"pais": "Brasil", "lingua": "pt-BR"} completa as buscas de lugar sem "q"
(nome + ", Brasil") e escolhe a língua dos nomes; sem "pais", a busca vai só com o nome.

No roteiro:
  "lugares": {"brasilia": {"nome": "Brasília", "q": "Brasília, DF, Brasil"}, "x": {"nome": "X", "lon": -47.9, "lat": -15.8}}
  "formas": {
    "df":      {"ibge": "uf:DF"},            estado (também "uf:53"), "pais", "ufs", "regiao:5", "mun:5300108"
    "norte":   {"ibge": "meso:3102"},        mesorregião (junta os municípios dela)
    "semi":    {"ibge": "muns", "lista": "midia/x.txt"}   união de municípios (lista ou arquivo de códigos)
    "bioma":   {"geojson": "midia/x.geojson"}   polígono de um GeoJSON da pasta do vídeo (recorte já pronto)
    "paraguai":{"ne": "pais:PRY"},           Natural Earth: "pais:<ISO3>" (+ "escala": 10 = malha mais fina), "rio:<nome>", "lago:<nome>"
    "altopy":  {"ne": "dep:PRY:Alto Paraná"} departamento/província de outro país; {"ne": "dep:PRY", "nomes": [...]} junta vários
    "eua48":   {"ne": "pais:USA", "dentro": [-130, 23, -60, 50]}   qualquer polígono: "dentro" guarda só os pedaços com o meio na caixa
    "terra":   {"ne": "paises"}              todos os países (sem a Antártida), para a miniatura de mapa chapado ("fundo": "plano")
    "divisas": {"ne": "divisas:BRA,ARG,PRY"} linhas das divisas de estados/províncias desses países (sem o litoral), para riscar o mapa
    "fronts":  {"ne": "fronteiras:BRA,ARG"}  linhas das fronteiras secas que tocam esses países (sem o litoral)
    "paranoa": {"agua": [-47.83, -15.79]},   realce da água em volta da semente (lago, lagoa, baía)
    "rio":     {"mvt": "waterway", "nome": "Rio Paranoá", "bbox": [o, s, l, n], "z": 10}
               (+ "juntar": [lon, lat] da nascente: emenda os pedaços numa linha só, no sentido do rio; "salto" = falha máxima
                em graus; "fim": [lon, lat] da foz = não volta atrás nos braços do rio e termina nesse ponto)
    "br040":   {"mvt": "transportation_name", "ref": "BR-040", "bbox": [...], "z": 8}
    "via":     {"osm": "way[\\"railway\\"=\\"rail\\"]", "bbox": [...]}   (Overpass)
    "linha":   {"pts": [[lon, lat], ...], "fechar": false}
  }
Lugares sem lon/lat são geocodificados no Nominatim (OpenStreetMap). As buscas ficam em ~/.motor/cache/mapa/geo, para
todos os vídeos. Veio do motor de mapa de um canal de geografia (10/12/2026).
"""

import gzip
import hashlib
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mapa_sat as ms  # noqa: E402

VIDEO = Path('.')  # pasta do vídeo (main)
CACHE = ms.BASE_CACHE / 'geo'
UA = ms.UA
CONFIG = {}  # "mapa" do roteiro ou do canal.json: pais, lingua
IBGE = 'https://servicodados.ibge.gov.br/api/v4/malhas/{caminho}?formato=application/vnd.geo+json&qualidade={q}'
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{arq}.geojson'
UF = {'RO': 11, 'AC': 12, 'AM': 13, 'RR': 14, 'PA': 15, 'AP': 16, 'TO': 17, 'MA': 21, 'PI': 22, 'CE': 23, 'RN': 24, 'PB': 25,
      'PE': 26, 'AL': 27, 'SE': 28, 'BA': 29, 'MG': 31, 'ES': 32, 'RJ': 33, 'SP': 35, 'PR': 41, 'SC': 42, 'RS': 43, 'MS': 50,
      'MT': 51, 'GO': 52, 'DF': 53}


def baixar_json(url, destino: Path, dados=None):
    if destino.exists() and destino.stat().st_size > 0:
        return json.loads(destino.read_text(encoding='utf-8'))
    destino.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, data=dados, headers=UA)
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                bruto = r.read()
            if bruto[:2] == b'\x1f\x8b':  # o IBGE responde comprimido mesmo sem pedir
                bruto = gzip.decompress(bruto)
            txt = bruto.decode('utf-8')
            destino.write_text(txt, encoding='utf-8')
            return json.loads(txt)
        except Exception as e:  # noqa: BLE001
            erro = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f'falhou {url}: {erro}')


# ------------------------------------------------------------------ simplificação
def douglas(pts, tol):
    n = len(pts)
    if n < 3:
        return [list(p) for p in pts]
    a = np.asarray(pts, float)
    manter = np.zeros(n, bool)
    manter[0] = manter[-1] = True
    pilha = [(0, n - 1)]
    while pilha:
        i, j = pilha.pop()
        if j <= i + 1:
            continue
        p, d = a[i], a[j] - a[i]
        L = math.hypot(d[0], d[1])
        seg = a[i + 1:j] - p
        dist = np.hypot(seg[:, 0], seg[:, 1]) if L < 1e-12 else np.abs(d[0] * seg[:, 1] - d[1] * seg[:, 0]) / L
        k = int(np.argmax(dist))
        if dist[k] > tol:
            m = i + 1 + k
            manter[m] = True
            pilha += [(i, m), (m, j)]
    return a[manter].tolist()


def r5(pts):
    return [[round(p[0], 5), round(p[1], 5)] for p in pts]


def simplificar(pts, tol, fechado=False):
    pts = [list(p) for p in pts]
    if fechado and len(pts) > 3:
        i = max(range(len(pts)), key=lambda k: math.dist(pts[0], pts[k]))
        a = douglas(pts[:i + 1], tol)
        b = douglas(pts[i:], tol)
        return r5(a[:-1] + b)
    return r5(douglas(pts, tol))


def caixa(aneis):
    xs = [p[0] for a in aneis for p in a]
    ys = [p[1] for a in aneis for p in a]
    return [round(min(xs), 5), round(min(ys), 5), round(max(xs), 5), round(max(ys), 5)]


def encadear(segs, tol=0.004):
    segs = [list(s) for s in segs if len(s) >= 2]
    linhas = []
    while segs:
        atual = segs.pop(0)
        mudou = True
        while mudou:
            mudou = False
            for i, s in enumerate(segs):
                if math.dist(atual[-1], s[0]) < tol:
                    atual += s[1:]
                elif math.dist(atual[0], s[-1]) < tol:
                    atual = s[:-1] + atual
                elif math.dist(atual[-1], s[-1]) < tol:
                    atual += s[::-1][1:]
                elif math.dist(atual[0], s[0]) < tol:
                    atual = s[::-1][:-1] + atual
                else:
                    continue
                segs.pop(i)
                mudou = True
                break
        linhas.append(atual)
    comp = lambda l: sum(math.dist(l[i], l[i + 1]) for i in range(len(l) - 1))  # noqa: E731
    return sorted(linhas, key=comp, reverse=True)


def aneis_geojson(gj, minimo=8):
    aneis = []
    feats = gj['features'] if gj.get('type') == 'FeatureCollection' else [gj]
    for f in feats:
        g = f['geometry'] if 'geometry' in f else f
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']] if g['type'] == 'Polygon' else []
        for p in polys:
            if len(p[0]) >= minimo:
                aneis.append(p[0])
    return aneis


def linhas_geojson(gj):
    out = []
    for f in gj['features']:
        g = f['geometry']
        if g is None:
            continue
        if g['type'] == 'LineString':
            out.append(g['coordinates'])
        elif g['type'] == 'MultiLineString':
            out += g['coordinates']
    return out


# ------------------------------------------------------------------ fontes
def lugar(id_, spec, cache):
    if 'lon' in spec and 'lat' in spec:
        return {'lon': spec['lon'], 'lat': spec['lat'], 'nome': spec.get('nome', id_)}
    pais = CONFIG.get('pais')
    q = spec.get('q') or (f"{spec.get('nome', id_)}, {pais}" if pais else spec.get('nome', id_))
    if q not in cache:
        params = {'q': q, 'format': 'jsonv2', 'limit': 1, **({'accept-language': CONFIG['lingua']} if CONFIG.get('lingua') else {})}
        url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(params)
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            res = json.loads(r.read())
        time.sleep(1.1)  # regra do Nominatim: no máximo 1 consulta por segundo
        if not res:
            raise SystemExit(f'Não achei o lugar "{q}" ({id_}): ponha "lon" e "lat" no roteiro.')
        cache[q] = {'lon': round(float(res[0]['lon']), 5), 'lat': round(float(res[0]['lat']), 5), 'osm': res[0].get('display_name', '')}
        print(f'  lugar {id_}: {cache[q]["lon"]}, {cache[q]["lat"]} ({cache[q]["osm"][:70]})', flush=True)
    c = cache[q]
    return {'lon': c['lon'], 'lat': c['lat'], 'nome': spec.get('nome', id_)}


def _codigos(lista):
    """Lista de códigos de município: no próprio roteiro ou num arquivo (um código por linha; # comenta)."""
    if isinstance(lista, str):
        txt = (VIDEO / lista).read_text(encoding='utf-8')
        lista = [ln.split('#')[0].strip() for ln in txt.splitlines()]
    return sorted({str(c).strip() for c in lista if str(c).strip()})


def uniao_municipios(codigos, tol, q='intermediaria', minimo=0.002):
    """Junta os polígonos dos municípios (malha do IBGE) num contorno só, com os buracos (municípios de fora no meio)."""
    from shapely.geometry import Polygon, shape
    from shapely.ops import unary_union
    codigos = set(codigos)
    geoms, achados = [], set()
    for uf in sorted({c[:2] for c in codigos}):
        url = IBGE.format(caminho=f'estados/{uf}', q=q) + '&intrarregiao=municipio'
        gj = baixar_json(url, CACHE / 'ibge' / f'estados_{uf}_municipios-{q}.json')
        for f in gj['features']:
            c = str(f['properties'].get('codarea'))
            if c in codigos:
                geoms.append(shape(f['geometry']).buffer(0))
                achados.add(c)
    faltam = codigos - achados
    if faltam:
        raise SystemExit(f'municípios que não estão na malha do IBGE: {sorted(faltam)[:10]}')
    # fecha as frestas entre municípios vizinhos antes de juntar
    u = unary_union([g.buffer(0.0008, join_style='mitre') for g in geoms]).buffer(-0.0008, join_style='mitre')
    polys = list(u.geoms) if u.geom_type == 'MultiPolygon' else [u]
    aneis = []
    for p in sorted(polys, key=lambda p: -p.area):
        if p.area < minimo:
            continue
        aneis.append(simplificar(list(p.exterior.coords), tol, True))
        for i in p.interiors:
            if Polygon(i).area >= minimo:
                aneis.append(simplificar(list(i.coords), tol, True))
    return aneis


def forma_ibge(spec):
    alvo = spec['ibge']
    q = spec.get('qualidade', 'intermediaria')
    if alvo.startswith('meso:') or alvo == 'muns':
        # mesorregião (a API v4 não tem mais a malha delas) ou lista de municípios: junta os municípios
        if alvo == 'muns':
            codigos = _codigos(spec['lista'])
        else:
            url = f'https://servicodados.ibge.gov.br/api/v1/localidades/mesorregioes/{alvo[5:]}/municipios'
            codigos = [str(m['id']) for m in baixar_json(url, CACHE / 'ibge' / f'meso_{alvo[5:]}_municipios.json')]
        aneis = uniao_municipios(codigos, spec.get('tol', 0.004), q)
        return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}
    if alvo == 'pais':
        caminho, tol = 'paises/BR', 0.02
    elif alvo == 'ufs':
        caminho, tol = 'paises/BR?intrarregiao=UF', 0.015
    elif alvo.startswith('uf:'):
        v = alvo[3:]
        caminho, tol = f'estados/{UF.get(v.upper(), v)}', 0.004
    elif alvo.startswith('regiao:'):
        caminho, tol = f'regioes/{alvo[7:]}', 0.01
    elif alvo.startswith('mun:'):
        caminho, tol = f'municipios/{alvo[4:]}', 0.001
    else:
        raise SystemExit(f'ibge desconhecido: {alvo}')
    url = IBGE.format(caminho=caminho, q=q).replace('?intrarregiao=UF?', '?intrarregiao=UF&')
    nome = caminho.replace('/', '_').replace('?', '_').replace('=', '_')
    gj = baixar_json(url, CACHE / 'ibge' / f'{nome}-{q}.json')
    aneis = [simplificar(a, spec.get('tol', tol), True) for a in aneis_geojson(gj, 20 if alvo in ('pais', 'ufs') else 8)]
    return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}


def _sem_acento(s):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', s or '') if unicodedata.category(c) != 'Mn').lower()


def _casa(valor, *nomes):
    """'=Nome' compara o nome inteiro; sem '=', basta conter (sem acento, sem maiúscula)."""
    exato = valor.startswith('=')
    v = _sem_acento(valor.lstrip('='))
    return any((_sem_acento(n) == v) if exato else (v in _sem_acento(n)) for n in nomes if n)


def uniao_feats(feats, tol, minimo=0.002):
    """Junta os polígonos de várias features num contorno só (com buracos), como em uniao_municipios."""
    from shapely.geometry import Polygon, shape
    from shapely.ops import unary_union
    u = unary_union([shape(f['geometry']).buffer(0.0008, join_style='mitre') for f in feats]).buffer(-0.0008, join_style='mitre')
    polys = list(u.geoms) if u.geom_type == 'MultiPolygon' else [u]
    aneis = []
    for p in sorted(polys, key=lambda p: -p.area):
        if p.area < minimo:
            continue
        aneis.append(simplificar(list(p.exterior.coords), tol, True))
        for i in p.interiors:
            if Polygon(i).area >= minimo:
                aneis.append(simplificar(list(i.coords), tol, True))
    return aneis


def forma_ne(spec):
    tipo, _, valor = spec['ne'].partition(':')
    if tipo == 'pais':
        # "escala": 10 usa a malha de 1:10 milhões (mais fiel de perto); o padrão continua a de 1:50 milhões
        arq, nome = ('ne_10m_admin_0_countries', 'paises10.json') if spec.get('escala') == 10 else ('ne_50m_admin_0_countries', 'paises50.json')
        gj = baixar_json(NE.format(arq=arq), CACHE / 'ne' / nome)
        feats = [f for f in gj['features'] if valor in (f['properties'].get('ISO_A3'), f['properties'].get('ADM0_A3'), f['properties'].get('NAME'))]
        aneis = [simplificar(a, spec.get('tol', 0.02), True) for a in aneis_geojson({'type': 'FeatureCollection', 'features': feats})]
        return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}
    if tipo == 'grupo':
        # vários países num contorno só: "grupo:DEU,FRA,ESP" (ex.: a rede elétrica da Europa continental, ep. do apagão)
        gj = baixar_json(NE.format(arq='ne_50m_admin_0_countries'), CACHE / 'ne' / 'paises50.json')
        cods = set(valor.split(','))
        feats = [f for f in gj['features'] if cods & {f['properties'].get('ISO_A3'), f['properties'].get('ADM0_A3')}]
        achados = {c for c in cods if any(c in (f['properties'].get('ISO_A3'), f['properties'].get('ADM0_A3')) for f in feats)}
        if achados != cods:
            raise SystemExit(f'ne: não achei {sorted(cods - achados)}')
        aneis = uniao_feats(feats, spec.get('tol', 0.03), spec.get('minimo', 0.05))
        return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}
    if tipo == 'paises':
        # todos os países de uma vez (cada um um anel), para o fundo de mapa chapado da miniatura ("fundo": "plano");
        # "paises" tira só a Antártida; "paises:ATA,GRL" tira os códigos da lista
        gj = baixar_json(NE.format(arq='ne_50m_admin_0_countries'), CACHE / 'ne' / 'paises50.json')
        fora = set(valor.split(',')) if valor else {'ATA'}
        feats = [f for f in gj['features'] if not fora & {f['properties'].get('ISO_A3'), f['properties'].get('ADM0_A3')}]
        aneis = [simplificar(a, spec.get('tol', 0.03), True) for a in aneis_geojson({'type': 'FeatureCollection', 'features': feats}, spec.get('minimo', 8))]
        return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}
    if tipo in ('divisas', 'fronteiras'):
        # só as linhas de terra (sem o litoral), para riscar o mapa da miniatura como nos canais de mapa:
        # "divisas:BRA,ARG" = divisas internas (estados, províncias); "fronteiras:BRA,ARG" = fronteiras entre países que tocam a lista
        cods = set(valor.split(','))
        if tipo == 'divisas':
            gj = baixar_json(NE.format(arq='ne_10m_admin_1_states_provinces_lines'), CACHE / 'ne' / 'adm1_linhas10.json')
            de = lambda f: {f['properties'].get('ADM0_A3')}  # noqa: E731
        else:
            gj = baixar_json(NE.format(arq='ne_10m_admin_0_boundary_lines_land'), CACHE / 'ne' / 'fronteiras10.json')
            de = lambda f: {f['properties'].get('ADM0_A3_L'), f['properties'].get('ADM0_A3_R')}  # noqa: E731
        feats = [f for f in gj['features'] if cods & de(f)]
        achados = set().union(*(de(f) for f in feats)) & cods if feats else set()
        if achados != cods:
            raise SystemExit(f'ne: sem {tipo} para {sorted(cods - achados)}')
        linhas = [simplificar(l, spec.get('tol', 0.01)) for l in linhas_geojson({'features': feats})]
        return {'tipo': 'linha', 'linhas': linhas, 'bbox': caixa(linhas)}
    if tipo == 'dep':
        # 1º nível de outro país (departamento, província, estado): "dep:PRY:Alto Paraná"; com "nomes": [...] junta vários
        pais, _, nome = valor.partition(':')
        gj = baixar_json(NE.format(arq='ne_10m_admin_1_states_provinces'), CACHE / 'ne' / 'adm1_10.json')
        nomes = spec.get('nomes') or ([nome] if nome else [])
        props = lambda f: (f['properties'].get('name'), f['properties'].get('name_pt'), f['properties'].get('name_es'))  # noqa: E731
        feats = [f for f in gj['features'] if f['properties'].get('adm0_a3') == pais and (not nomes or any(_casa(n, *props(f)) for n in nomes))]
        if not feats:
            raise SystemExit(f'ne: nada encontrado para {spec}')
        if nomes:
            achados = {n for n in nomes if any(_casa(n, *props(f)) for f in feats)}
            if achados != set(nomes):
                raise SystemExit(f'ne: não achei {sorted(set(nomes) - achados)} em {pais}')
        tol = spec.get('tol', 0.004)
        if len(feats) > 1:
            aneis = uniao_feats(feats, tol)
        else:
            aneis = [simplificar(a, tol, True) for a in aneis_geojson({'type': 'FeatureCollection', 'features': feats})]
        return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}
    if tipo == 'rio':
        gj = baixar_json(NE.format(arq='ne_10m_rivers_lake_centerlines'), CACHE / 'ne' / 'rios10.json')
        feats = [f for f in gj['features'] if _casa(valor, f['properties'].get('name'), f['properties'].get('name_pt'), f['properties'].get('name_en'))]
        linhas = [simplificar(l, spec.get('tol', 0.01)) for l in encadear(linhas_geojson({'features': feats}), 0.02)]
        return {'tipo': 'linha', 'linhas': linhas, 'bbox': caixa(linhas)}
    if tipo == 'lago':
        gj = baixar_json(NE.format(arq='ne_10m_lakes'), CACHE / 'ne' / 'lagos10.json')
        feats = [f for f in gj['features'] if _casa(valor, f['properties'].get('name'), f['properties'].get('name_pt'))]
        aneis = [simplificar(a, spec.get('tol', 0.005), True) for a in aneis_geojson({'type': 'FeatureCollection', 'features': feats})]
        return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}
    raise SystemExit(f'ne desconhecido: {spec["ne"]}')


def forma_mvt(spec):
    import mapbox_vector_tile
    z = spec.get('z', 9)
    (tx0, ty0, tx1, ty1), _ = ms.faixa_tiles(spec['bbox'], z)
    tiles = ms.baixar_todos('mvt', z, tx0, ty0, tx1, ty1)
    n = 2 ** z
    segs = []
    for (x, y), dados in tiles.items():
        if not dados:
            continue
        cam = mapbox_vector_tile.decode(dados, default_options={'y_coord_down': True}).get(spec['mvt'])
        if not cam:
            continue
        ext = cam.get('extent', 4096)
        for f in cam['features']:
            p = f['properties']
            if 'nome' in spec and p.get('name') not in (spec['nome'] if isinstance(spec['nome'], list) else [spec['nome']]):
                continue
            if 'ref' in spec and spec['ref'] not in (p.get('ref') or ''):
                continue
            g = f['geometry']
            ls = g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']] if g['type'] == 'LineString' else []
            for ln in ls:
                segs.append([((x + u / ext) / n * 360 - 180, ms.lat_de_y((y + v / ext) / n)) for u, v in ln])
    linhas = encadear(segs, spec.get('emenda', 0.01))
    if not linhas:
        raise SystemExit(f'nada encontrado no mvt para {spec}')
    if 'juntar' in spec:
        # rio inteiro numa linha só: parte do ponto dado (nascente) e vai emendando o pedaço mais perto, já virado
        # no sentido certo; pula represas e falhas de até "salto" graus e deixa de fora os pedaços que não encaixam
        atual = list(spec['juntar'])
        fim = spec.get('fim')  # foz: só aceita pedaço que chega mais perto dela (sem voltar em braços do rio)
        resto = [l for l in linhas if len(l) >= 2]
        cadeia = []
        salto = spec.get('salto', 0.35)
        while resto:
            d, i, inv = min((min((math.dist(atual, l[0]), k, False), (math.dist(atual, l[-1]), k, True)) for k, l in enumerate(resto)))
            if cadeia and d > salto:
                break
            l = resto.pop(i)
            l = l[::-1] if inv else l
            if fim and cadeia and math.dist(l[-1], fim) >= math.dist(atual, fim):
                continue
            if cadeia:  # pedaços que se sobrepõem: começa do ponto do novo pedaço mais perto da ponta atual
                j = min(range(len(l)), key=lambda k: math.dist(atual, l[k]))
                l = l[j + 1:] if math.dist(atual, l[j]) < 1e-9 else l[j:]
            cadeia += l
            if cadeia:
                atual = cadeia[-1]
        cadeia += [list(p) for p in spec.get('via', [])]  # trecho final que o mapa vetorial não tem
        if fim:
            cadeia.append(list(fim))
        return {'tipo': 'linha', 'linhas': [simplificar(cadeia, spec.get('tol', 0.002))], 'bbox': caixa([cadeia])}
    L0 = sum(math.dist(linhas[0][i], linhas[0][i + 1]) for i in range(len(linhas[0]) - 1))
    linhas = [l for l in linhas if sum(math.dist(l[i], l[i + 1]) for i in range(len(l) - 1)) > L0 * spec.get('minimo', 0.08)]
    linhas = [simplificar(l, spec.get('tol', 0.002)) for l in linhas]
    return {'tipo': 'linha', 'linhas': linhas, 'bbox': caixa(linhas)}


def forma_geojson(spec):
    """Polígono de um GeoJSON da pasta do vídeo (ex.: recorte já pronto de um mapa oficial), com os buracos."""
    gj = json.loads((VIDEO / spec['geojson']).read_text(encoding='utf-8'))
    feats = gj['features'] if gj.get('type') == 'FeatureCollection' else [gj]
    # "onde": {"propriedade": valor ou [valores]} escolhe só as feições que batem (ex.: um campo de petróleo, a faixa de uma cidade)
    for k, v in (spec.get('onde') or {}).items():
        vs = v if isinstance(v, list) else [v]
        feats = [f for f in feats if (f.get('properties') or {}).get(k) in vs]
    if not feats:
        raise SystemExit(f'geojson {spec["geojson"]}: nenhuma feição com {spec.get("onde")}')
    aneis = uniao_feats(feats, spec.get('tol', 0.004), spec.get('minimo', 0.002))
    return {'tipo': 'poligono', 'aneis': aneis, 'bbox': caixa(aneis)}


def forma_osm(spec):
    o, s, l, n = spec['bbox']
    q = f'[out:json][timeout:120];({spec["osm"]}({s},{o},{n},{l}););out geom;'
    # o cache é pela consulta (e não pelo id da forma): o mesmo id em dois vídeos pode ser outra coisa
    chave = hashlib.sha1(q.encode('utf-8')).hexdigest()[:16]
    gj = baixar_json('https://overpass-api.de/api/interpreter', CACHE / 'osm' / f'{chave}.json', urllib.parse.urlencode({'data': q}).encode())
    segs = []
    for el in gj.get('elements', []):
        if el.get('geometry'):
            segs.append([(p['lon'], p['lat']) for p in el['geometry']])
        for m in el.get('members', []):
            if m.get('geometry'):
                segs.append([(p['lon'], p['lat']) for p in m['geometry']])
    linhas = [simplificar(x, spec.get('tol', 0.002), spec.get('poligono', False)) for x in encadear(segs, 0.0005)]
    if spec.get('poligono'):
        return {'tipo': 'poligono', 'aneis': linhas, 'bbox': caixa(linhas)}
    return {'tipo': 'linha', 'linhas': linhas, 'bbox': caixa(linhas)}


def mascara_bbox(bbox, z):
    """Máscaras de água (oceano, interior) de uma caixa no zoom z, já recortadas; devolve também os limites Mercator."""
    (tx0, ty0, tx1, ty1), (x0, y0, x1, y1) = ms.faixa_tiles(bbox, z)
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    zv = min(z, 14)
    (vx0, vy0, vx1, vy1), _ = ms.faixa_tiles(bbox, zv)
    fator = 2 ** (z - zv)
    origem = (tx0 * 256 / fator * 16, ty0 * 256 / fator * 16)
    oce, inte = ms.mascaras_agua(zv, (vx0, vy0, vx1, vy1), (W, H), origem, fator / 16)
    n = 2 ** z * 256
    cx0, cy0 = int(round(x0 * n - tx0 * 256)), int(round(y0 * n - ty0 * 256))
    cx1, cy1 = int(round(x1 * n - tx0 * 256)), int(round(y1 * n - ty0 * 256))
    lim = {'x0': (tx0 * 256 + cx0) / n, 'y0': (ty0 * 256 + cy0) / n, 'x1': (tx0 * 256 + cx1) / n, 'y1': (ty0 * 256 + cy1) / n}
    return oce[cy0:cy1, cx0:cx1], inte[cy0:cy1, cx0:cx1], lim


def forma_agua(spec, id_):
    lon, lat = spec['agua']
    r = spec.get('raio', 0.25)
    z = spec.get('z', 12)
    for _ in range(6):
        bbox = [lon - r, lat - r * 0.75, lon + r, lat + r * 0.75]
        oce, inte, lim = mascara_bbox(bbox, z)
        agua = np.clip(oce + inte, 0, 1) if spec.get('mar') else inte
        h, w = agua.shape
        binm = Image.fromarray(((agua > 0.5) * 255).astype(np.uint8))
        if spec.get('abrir', 3):
            k = spec.get('abrir', 3)
            binm = binm.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k))
        arr = np.asarray(binm)
        mx, my = ms.merc(lon, lat)
        sx = int((mx - lim['x0']) / (lim['x1'] - lim['x0']) * w)
        sy = int((my - lim['y0']) / (lim['y1'] - lim['y0']) * h)
        if arr[sy, sx] < 128:
            ys, xs = np.where(arr > 128)
            if len(xs) == 0:
                raise SystemExit(f'{id_}: não há água perto da semente {spec["agua"]}')
            i = int(np.argmin((xs - sx) ** 2 + (ys - sy) ** 2))
            if math.hypot(xs[i] - sx, ys[i] - sy) > 60:
                raise SystemExit(f'{id_}: a semente {spec["agua"]} está longe da água (ajuste a coordenada)')
            sx, sy = int(xs[i]), int(ys[i])
        img = binm.copy()
        ImageDraw.floodfill(img, (sx, sy), 100)
        reg = np.asarray(img) == 100
        borda = reg[0, :].any() or reg[-1, :].any() or reg[:, 0].any() or reg[:, -1].any()
        if borda and not spec.get('cortar'):
            r *= 2
            z -= 1
            continue
        break
    reg_img = Image.fromarray((reg * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    alpha = np.clip(np.asarray(reg_img, np.float32) / 255 * agua * 1.15, 0, 1)
    ys, xs = np.where(alpha > 0.02)
    x0, x1 = max(0, xs.min() - 6), min(w, xs.max() + 7)
    y0, y1 = max(0, ys.min() - 6), min(h, ys.max() + 7)
    a = alpha[y0:y1, x0:x1]
    cor = spec.get('cor', [94, 200, 242])
    rgba = np.zeros(a.shape + (4,), np.uint8)
    rgba[..., 0], rgba[..., 1], rgba[..., 2] = cor
    rgba[..., 3] = (a * 255).astype(np.uint8)
    arq = f'mapas/realce-{id_}.png'  # caminho na pasta pública do vídeo (gerado/mapas vira public/mapas)
    (VIDEO / 'gerado' / 'mapas').mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(VIDEO / 'gerado' / arq, optimize=True)
    L = {
        'x0': lim['x0'] + x0 / w * (lim['x1'] - lim['x0']),
        'x1': lim['x0'] + x1 / w * (lim['x1'] - lim['x0']),
        'y0': lim['y0'] + y0 / h * (lim['y1'] - lim['y0']),
        'y1': lim['y0'] + y1 / h * (lim['y1'] - lim['y0']),
    }
    bb = [round(L['x0'] * 360 - 180, 5), round(ms.lat_de_y(L['y1']), 5), round(L['x1'] * 360 - 180, 5), round(ms.lat_de_y(L['y0']), 5)]
    print(f'  realce {id_}: {rgba.shape[1]}x{rgba.shape[0]} (z{z})', flush=True)
    return {'tipo': 'img', 'arq': arq, **{k: round(v, 8) for k, v in L.items()}, 'bbox': bb}


def main():
    global VIDEO
    for fluxo in (sys.stdout, sys.stderr):
        fluxo.reconfigure(encoding='utf-8')
    if len(sys.argv) < 2:
        sys.exit('Uso: python motor/py/mapa_geo.py <pasta do vídeo> [id ...]')
    VIDEO = Path(sys.argv[1]).resolve()
    so = set(sys.argv[2:])
    rot = json.loads((VIDEO / 'roteiro.json').read_text(encoding='utf-8'))
    canal_json = VIDEO.parent.parent / 'canal.json'
    canal = json.loads(canal_json.read_text(encoding='utf-8')) if VIDEO.parent.name == 'videos' and canal_json.exists() else {}
    CONFIG.update({**(canal.get('mapa') or {}), **(rot.get('mapa') or {})})
    destino = VIDEO / 'gerado' / 'geo.json'
    antigo = json.loads(destino.read_text(encoding='utf-8')) if destino.exists() else {'lugares': {}, 'formas': {}, 'specs': {}}
    arq_cache = CACHE / 'nominatim.json'
    CACHE.mkdir(parents=True, exist_ok=True)
    cache = json.loads(arq_cache.read_text(encoding='utf-8')) if arq_cache.exists() else {}

    lugares = {}
    for id_, spec in rot.get('lugares', {}).items():
        lugares[id_] = lugar(id_, spec, cache)
        arq_cache.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding='utf-8')

    formas, specs = {}, {}
    for id_, spec in rot.get('formas', {}).items():
        chave = json.dumps(spec, sort_keys=True)
        if id_ in antigo.get('formas', {}) and antigo.get('specs', {}).get(id_) == chave and (not so or id_ not in so):
            formas[id_] = antigo['formas'][id_]
        else:
            print(f'forma {id_}...', flush=True)
            if 'ibge' in spec:
                formas[id_] = forma_ibge(spec)
            elif 'ne' in spec:
                formas[id_] = forma_ne(spec)
            elif 'mvt' in spec:
                formas[id_] = forma_mvt(spec)
            elif 'osm' in spec:
                formas[id_] = forma_osm(spec)
            elif 'agua' in spec:
                formas[id_] = forma_agua(spec, id_)
            elif 'geojson' in spec:
                formas[id_] = forma_geojson(spec)
            elif 'imagem' in spec:
                # imagem já em Mercator presa ao mapa pela caixa: {"imagem": "midia/x.jpg", "bbox": [o, s, l, n]} (caminho na pasta pública)
                o, s_, l, n = spec['bbox']
                (x0, y1), (x1, y0) = ms.merc(o, s_), ms.merc(l, n)
                formas[id_] = {'tipo': 'img', 'arq': spec['imagem'], 'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1, 'bbox': [o, s_, l, n],
                               **({'mascara': spec['mascara']} if spec.get('mascara') else {})}
            elif 'pts' in spec:
                pts = r5(spec['pts'])
                formas[id_] = {'tipo': 'poligono', 'aneis': [pts], 'bbox': caixa([pts])} if spec.get('fechar') else {'tipo': 'linha', 'linhas': [pts], 'bbox': caixa([pts])}
            else:
                raise SystemExit(f'forma {id_}: não sei de onde buscar ({spec})')
            if 'dentro' in spec and formas[id_]['tipo'] == 'poligono':
                # "dentro": [o, s, l, n] guarda só os pedaços cujo meio cai na caixa (ex.: EUA sem Alasca e Havaí)
                o, s, l, n = spec['dentro']
                f = formas[id_]
                f['aneis'] = [a for a in f['aneis'] if o <= (min(p[0] for p in a) + max(p[0] for p in a)) / 2 <= l and s <= (min(p[1] for p in a) + max(p[1] for p in a)) / 2 <= n]
                if not f['aneis']:
                    raise SystemExit(f'forma {id_}: nada dentro de {spec["dentro"]}')
                f['bbox'] = caixa(f['aneis'])
        specs[id_] = chave
        f = formas[id_]
        n = sum(len(a) for a in f.get('aneis', f.get('linhas', [])))
        if 'ibge' in spec or 'ne' in spec or 'mvt' in spec or 'osm' in spec:
            print(f'  {id_}: {f["tipo"]}, {n} pontos, caixa {f["bbox"]}', flush=True)

    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps({'lugares': lugares, 'formas': formas, 'specs': specs}, ensure_ascii=False), encoding='utf-8')
    print(f'ok: {len(lugares)} lugares, {len(formas)} formas -> {destino}')


if __name__ == '__main__':
    main()

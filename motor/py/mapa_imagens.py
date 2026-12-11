"""Descobre quais imagens de satélite a câmera vai precisar e monta só essas.

Uso:  python -I motor/py/mapa_imagens.py <pasta do vídeo>   (ou: node bin/motor.mjs <vídeo> mapas)

Lê <vídeo>/gerado/camera.json (amostras t, cx, cy, z que o compilador grava). Para cada amostra, a tela precisa da camada
de zoom L = arredondado(z), cobrindo a tela com folga (e a L-1 logo depois da troca, enquanto a L ainda está entrando). As telas de cada nível são agrupadas em poucas caixas e cada
caixa vira uma imagem (mapa_sat.montar). Caixas que não mudaram são reaproveitadas.
Grava <vídeo>/gerado/mapas.json (formato de camadasDe() em motor/remotion/mapa/Satelite.tsx) e as imagens em
<vídeo>/gerado/mapas/. Veio do motor de mapa de um canal de geografia (10/12/2026).
"""

import json
import math
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mapa_sat as ms  # noqa: E402

W, H = 1920, 1080
FOLGA = 0.2
MAX_PX = 3600
ZMIN, ZMAX = 3, 15


def area(r):
    return max(0.0, r[2] - r[0]) * max(0.0, r[3] - r[1])


def uniao(a, b):
    return [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]


def inter(a, b):
    return max(0.0, min(a[2], b[2]) - max(a[0], b[0])) * max(0.0, min(a[3], b[3]) - max(a[1], b[1]))


def cabe(r, L):
    s = 256 * 2 ** L
    return (r[2] - r[0]) * s <= MAX_PX and (r[3] - r[1]) * s <= MAX_PX


def agrupar(rects, L):
    grupos = []
    for r in rects:
        for i, g in enumerate(grupos):
            u = uniao(g, r)
            if cabe(u, L) and area(u) <= 1.35 * (area(g) + area(r) - inter(g, r)):
                grupos[i] = u
                break
        else:
            grupos.append(list(r))
    mudou = True
    while mudou:
        mudou = False
        for i in range(len(grupos)):
            for j in range(i + 1, len(grupos)):
                a, b = grupos[i], grupos[j]
                u = uniao(a, b)
                if cabe(u, L) and area(u) <= 1.25 * (area(a) + area(b) - inter(a, b)):
                    grupos[i] = u
                    del grupos[j]
                    mudou = True
                    break
            if mudou:
                break
    return grupos


def lonlat(x, y):
    return x * 360 - 180, ms.lat_de_y(y)


def main():
    for fluxo in (sys.stdout, sys.stderr):
        fluxo.reconfigure(encoding='utf-8')
    if len(sys.argv) < 2:
        sys.exit('Uso: python motor/py/mapa_imagens.py <pasta do vídeo>')
    video = Path(sys.argv[1]).resolve()
    rot = json.loads((video / 'roteiro.json').read_text(encoding='utf-8'))
    canal_json = video.parent.parent / 'canal.json'
    canal = json.loads(canal_json.read_text(encoding='utf-8')) if video.parent.name == 'videos' and canal_json.exists() else {}
    config = {**(canal.get('mapa') or {}), **(rot.get('mapa') or {})}
    if config.get('aguaReal') is not None:
        ms.AGUA_REAL = config['aguaReal']
    pasta = video / 'gerado'
    amostras = json.loads((pasta / 'camera.json').read_text(encoding='utf-8'))['amostras']
    niveis = {}
    for _, cx, cy, z in amostras:
        L = max(ZMIN, min(ZMAX, math.floor(z + 0.5)))
        s = 256 * 2 ** z
        hw, hh = W / 2 / s * (1 + FOLGA), H / 2 / s * (1 + FOLGA)
        r = [max(0.0, cx - hw), max(0.0, cy - hh), min(1.0, cx + hw), min(1.0, cy + hh)]
        niveis.setdefault(L, []).append(r)
        # logo depois de trocar de nível, a camada de baixo ainda aparece (entra opaca só 0,25 de zoom depois)
        if z < L - 0.25 and L - 1 >= ZMIN:
            niveis.setdefault(L - 1, []).append(r)

    destino = pasta / 'mapas.json'
    arq_pedidos = pasta / 'mapas-pedidos.json'
    antigos = json.loads(destino.read_text(encoding='utf-8')) if destino.exists() else {}
    pedidos_antigos = json.loads(arq_pedidos.read_text(encoding='utf-8')) if arq_pedidos.exists() else {}
    pub = pasta  # os "arq" são mapas/<id>.jpg: a pasta gerado/mapas vira public/mapas no render
    tudo, pedidos = {}, {}

    # Reaproveitamento: cada amostra da câmera que já cabe numa imagem pronta do mesmo nível usa essa imagem; só as
    # amostras que sobram viram imagens novas. Mexer nos tempos (narração nova, cena ajustada) muda as amostras e o
    # agrupamento de leve; antes disto o mapas montava tudo de novo (~40 min num vídeo de ~110 imagens).
    def cobre(c, r, L):
        # a folga de cada amostra é FOLGA × meia tela; aceitar 40% dela de fora ainda deixa ~12% de margem na tela
        s = 256 * 2 ** (L + 0.5)
        mx, my = W / 2 / s * FOLGA * 0.4, H / 2 / s * FOLGA * 0.4
        return c['x0'] <= r[0] + mx and c['y0'] <= r[1] + my and c['x1'] >= r[2] - mx and c['y1'] >= r[3] - my

    prontas = {}
    for ia, nv in antigos.items():
        if len(nv) == 1:
            (nivel, c), = nv.items()
            if (pub / c['arq']).exists():
                prontas.setdefault(int(nivel), []).append(ia)

    novas = cobertas = 0
    for L in sorted(niveis):
        faltam = []
        for r in niveis[L]:
            cand = [ia for ia in prontas.get(L, []) if cobre(antigos[ia][str(L)], r, L)]
            if not cand:
                faltam.append(r)
                continue
            usar = next((ia for ia in cand if ia in tudo), cand[0])  # prefere uma que já entrou (menos imagens)
            if usar not in tudo:
                tudo[usar] = antigos[usar]
                pedidos[usar] = pedidos_antigos.get(usar, '')
            cobertas += 1
        # as imagens antigas deste nível que ninguém usou podem ser sobrescritas a partir daqui
        for k, (x0, y0, x1, y1) in enumerate(agrupar(faltam, L)):
            base = f'z{L}' if k == 0 else f'z{L}-{k + 1}'
            novo, n = base, 2
            while novo in tudo:
                novo, n = f'{base}-n{n}', n + 1
            lon0, lat1 = lonlat(x0, y0)
            lon1, lat0 = lonlat(x1, y1)
            bbox = [round(lon0, 5), round(lat0, 5), round(lon1, 5), round(lat1, 5)]
            m = {'id': novo, 'bbox': bbox, 'z': L, 'niveis': [], 'zdem': min(L, 11), 'zvet': min(L, 14)}
            tudo[novo] = ms.montar(pasta / 'mapas', m)
            pedidos[novo] = json.dumps([L, bbox])
            novas += 1
            destino.write_text(json.dumps({**antigos, **tudo}, indent=1), encoding='utf-8')
    # tira do mapas.json (e do disco) as imagens que a câmera não usa mais
    usados = {c['arq'] for nv in tudo.values() for c in nv.values()}
    for id_, nv in antigos.items():
        for c in nv.values():
            if c['arq'] not in usados:
                (pub / c['arq']).unlink(missing_ok=True)
    destino.write_text(json.dumps(tudo, indent=1), encoding='utf-8')
    arq_pedidos.write_text(json.dumps(pedidos, indent=1), encoding='utf-8')
    px = sum(c['w'] * c['h'] for nv in tudo.values() for c in nv.values())
    # o cache de tiles é de todos os vídeos: com limite (roteiro ou canal.json "mapa": {"cacheGB": 8}, ou MOTOR_CACHE_MAPA_GB)
    limite = float(config.get('cacheGB') or os.environ.get('MOTOR_CACHE_MAPA_GB') or 8)
    antes, depois = ms.podar_cache(limite)
    if depois < antes:
        print(f'cache de tiles passou de {limite:g} GB: {antes / 2 ** 30:.1f} GB -> {depois / 2 ** 30:.1f} GB (saíram os usados há mais tempo)')
    print(f'ok: {len(tudo)} imagens ({px / 1e6:.0f} megapixels), {novas} nova(s); {cobertas} amostras da câmera em imagens prontas '
          f'-> {destino}')


if __name__ == '__main__':
    main()

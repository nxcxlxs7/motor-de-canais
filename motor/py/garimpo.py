"""Garimpo de hits gringos: acha vídeos da semana que fazem várias vezes a média do próprio canal.

Uso (de qualquer pasta; o python é o do .venv do motor):
  garimpo.py rodar [--pasta <dir>]
      roda as buscas da config e grava o relatório do dia. A pasta guarda config.json, estado.json e relatorios/:
      a de um canal é <canal>/pautas/garimpo; sem --pasta, a da descoberta (~/.motor/garimpo). Sem config.json
      na pasta, começa com a do motor (motor/garimpo/config.json).
  garimpo.py checar "<busca>" ["<outra busca>" ...] [--janela ano|mes|semana|tudo] [--original <id do canal>] [--detalhe]
      procura um tema em outro idioma (a busca já vai escrita na língua) e lista o que existe, com views;
      --detalhe lê o canal de cada resultado: razão do vídeo, inscritos e idade (uns 30 s por busca)
  garimpo.py idiomas <buscas.json> [--janela mes] [--original <id do canal>] [--detalhe]
      confere um título em cada idioma, na ordem do RPM (motor/garimpo/linguas.json). buscas.json:
      {"titulo": "<título original>", "fr": ["busca curta", "outra"], "de": [...], ...}; idioma fora do arquivo é pulado
  garimpo.py canal <@handle | id | link> [--n 120]
      lista os vídeos longos recentes do canal pela razão, para achar os formatos que se repetem
  garimpo.py capas <saída.jpg> <id> [<id> ...]
      junta as capas dos vídeos numa folha (para olhar as capas antes de usar um formato)

Saída da rodada: <pasta>/relatorios/AAAA-MM-DD.md e .json; estado.json guarda o que já foi visto e os canais que
já tiveram hit (esses são revistos a cada rodada, mesmo fora das buscas). Veio de um projeto anterior (scripts/garimpo.py).

Como funciona: para cada busca, o YouTube devolve os vídeos mais vistos da semana (filtro "esta semana" + "por views").
Para cada canal que aparece, lê os 30 vídeos mais recentes (inscritos, views e data aproximada) e calcula a mediana.
Hit = vídeo com pelo menos min_views e razao_min vezes a mediana dos outros vídeos do canal.
As views vêm sempre com a interface em inglês: em outras línguas o yt-dlp lê "58 k" como 58.
"""
import json
import re
import statistics
import subprocess
import sys
import time
import urllib.parse
from datetime import date, datetime, timezone
from pathlib import Path

MOTOR_GARIMPO = Path(__file__).resolve().parent.parent / "garimpo"  # config de exemplo e linguas.json
PASTA = Path.home() / ".motor" / "garimpo"  # trocada por --pasta na rodada
# filtros da busca do YouTube (protobuf em base64): ordem por views + data de envio + só vídeos
FILTRO_VIEWS = {"semana": "CAMSBAgDEAE=", "mes": "CAMSBAgEEAE="}
FILTRO_RELEVANCIA = {"semana": "EgQIAxAB", "mes": "EgQIBBAB", "ano": "EgQIBRAB", "tudo": "EgIQAQ=="}


def ytdlp(url: str, n: int) -> dict:
    args = [sys.executable, "-m", "yt_dlp", "--flat-playlist", "-J", "--playlist-end", str(n),
            "--extractor-args", "youtube:lang=en", "--extractor-args", "youtubetab:approximate_date", url]
    for tentativa in range(3):
        r = subprocess.run(args, capture_output=True, text=True, encoding="utf-8")
        if r.returncode == 0 and r.stdout.strip():
            return json.loads(r.stdout)
        time.sleep(3 * (tentativa + 1))
    print(f"  falhou: {url} ({r.stderr.strip()[-160:]})", flush=True)
    return {"entries": []}


def busca(q: str, sp: str, n: int) -> list[dict]:
    url = "https://www.youtube.com/results?" + urllib.parse.urlencode({"search_query": q, "sp": sp})
    for tentativa in range(3):
        ents = [e for e in ytdlp(url, n).get("entries", []) if e and e.get("id")]
        # às vezes o YouTube devolve a busca num formato em que o yt-dlp não lê views nem canal: repetir
        if not ents or sum(1 for e in ents if e.get("channel_id")) >= len(ents) / 2:
            return ents
        time.sleep(2 * (tentativa + 1))
    print(f"  aviso: a busca \"{q}\" veio sem views e sem canal em 3 tentativas", flush=True)
    return ents


def url_canal(x: str) -> str:
    """Aceita o id (UC...), o @handle ou o link do canal e devolve a aba de vídeos longos."""
    if x.startswith("http"):
        return x.rstrip("/") if x.rstrip("/").endswith("/videos") else x.rstrip("/") + "/videos"
    if x.startswith("@"):
        return f"https://www.youtube.com/{x}/videos"
    return f"https://www.youtube.com/channel/{x}/videos"


def canal(cid: str, cache: dict, n: int = 30) -> dict:
    """Inscritos e views, data aproximada e duração dos n vídeos longos mais recentes do canal."""
    chave = (cid, n)
    if chave not in cache:
        d = ytdlp(url_canal(cid), n)
        vids = {e["id"]: {"views": e.get("view_count"), "ts": e.get("timestamp"), "titulo": e.get("title"), "dur": e.get("duration")}
                for e in d.get("entries", []) if e and e.get("id")}
        cache[chave] = {"nome": d.get("channel") or "", "handle": d.get("uploader_id") or "", "id": d.get("channel_id") or cid,
                        "inscritos": d.get("channel_follower_count"), "videos": vids}
    return cache[chave]


def ingles(titulo: str) -> bool:
    letras = [c for c in titulo if c.isalpha()]
    return bool(letras) and sum(c.isascii() for c in letras) / len(letras) > 0.9


def excluido(e: dict, cfg: dict) -> bool:
    t = (e.get("title") or "").lower()
    if any(re.search(rf"(?<!\w){re.escape(p.lower())}(?!\w)", t) for p in cfg["excluir_titulo"]):
        return True
    if (e.get("channel") or "") in cfg["excluir_canal"]:
        return True
    dur = e.get("duration") or 0
    return not (cfg["duracao_min_s"] <= dur <= cfg["duracao_max_s"]) or not ingles(e.get("title") or "")


def avaliar(vid: str, views: int, c: dict) -> tuple[float | None, float | None]:
    """Razão das views do vídeo pela mediana dos outros vídeos do canal, e a mediana."""
    outros = [v["views"] for k, v in c["videos"].items() if k != vid and v["views"]]
    if len(outros) < 5:
        return None, None
    med = statistics.median(outros)
    return (views / med if med else None), med


def dias(ts) -> int | None:
    if not ts:
        return None
    return (datetime.now(timezone.utc) - datetime.fromtimestamp(ts, timezone.utc)).days


def k(n) -> str:
    if n is None:
        return "?"
    return f"{n / 1e6:.1f} mi" if n >= 1e6 else f"{round(n / 1e3)} mil" if n >= 1e3 else str(n)


def rodar(args: list[str]) -> None:
    global PASTA
    _, ops = opcoes(args, ("--pasta",))
    if ops.get("--pasta"):
        PASTA = Path(ops["--pasta"]).resolve()
    PASTA.mkdir(parents=True, exist_ok=True)
    if not (PASTA / "config.json").exists():
        (PASTA / "config.json").write_text((MOTOR_GARIMPO / "config.json").read_text(encoding="utf-8"), encoding="utf-8")
        print(f"config.json novo em {PASTA} (copiado do motor): ajuste os nichos e as buscas", flush=True)
    cfg = json.loads((PASTA / "config.json").read_text(encoding="utf-8"))
    arq_estado = PASTA / "estado.json"
    estado = json.loads(arq_estado.read_text(encoding="utf-8")) if arq_estado.exists() else {"vistos": {}, "canais": {}}
    hoje = date.today().isoformat()
    cache: dict = {}
    candidatos: dict = {}  # id do vídeo -> dados
    for nicho, buscas in cfg["nichos"].items():
        for q in buscas:
            ents = busca(q, FILTRO_VIEWS["semana"], cfg["por_busca"])
            bons = [e for e in ents if (e.get("view_count") or 0) >= cfg["min_views"] and e.get("channel_id") and not excluido(e, cfg)]
            print(f"[{nicho}] {q}: {len(ents)} vídeos, {len(bons)} acima do piso", flush=True)
            for e in bons:
                candidatos.setdefault(e["id"], {"id": e["id"], "titulo": e["title"], "canal_id": e["channel_id"], "views": e["view_count"], "dur": e.get("duration"), "nicho": nicho, "buscas": []})["buscas"].append(q)
    # canais que já tiveram hit: revê os vídeos dos últimos 10 dias mesmo que não tenham aparecido nas buscas
    for cid, info in estado["canais"].items():
        c = canal(cid, cache)
        for vid, v in c["videos"].items():
            if vid not in candidatos and v["views"] and v["views"] >= cfg["min_views"] and (dias(v["ts"]) or 99) <= 10:
                candidatos[vid] = {"id": vid, "titulo": v.get("titulo") or vid, "canal_id": cid, "views": v["views"], "dur": None, "nicho": info.get("nicho", "vigiado"), "buscas": ["canal vigiado"]}
    print(f"{len(candidatos)} candidatos de {len({c['canal_id'] for c in candidatos.values()})} canais; lendo os canais...", flush=True)
    hits = []
    for cand in candidatos.values():
        c = canal(cand["canal_id"], cache)
        razao, med = avaliar(cand["id"], cand["views"], c)
        if razao is None or razao < cfg["razao_min"] or (c["inscritos"] or 0) > cfg.get("max_inscritos", 10**9):
            continue
        v = c["videos"].get(cand["id"], {})
        visto = estado["vistos"].get(cand["id"])
        hits.append({**cand, "razao": round(razao, 1), "mediana": med, "inscritos": c["inscritos"], "canal": c["nome"], "handle": c["handle"],
                     "idade_dias": dias(v.get("ts")), "novo": visto is None, "visto_em": visto["primeira_vez"] if visto else None})
    hits.sort(key=lambda h: -h["razao"])
    for h in hits:
        estado["vistos"].setdefault(h["id"], {"primeira_vez": hoje, "titulo": h["titulo"]})["views"] = h["views"]
        info = estado["canais"].setdefault(h["canal_id"], {"nome": h["canal"], "nicho": h["nicho"], "hits": []})
        if h["id"] not in info["hits"]:
            info["hits"].append(h["id"])
        info["inscritos"] = h["inscritos"]
        info["mediana"] = h["mediana"]
    estado["ultima_rodada"] = hoje
    arq_estado.write_text(json.dumps(estado, ensure_ascii=False, indent=1), encoding="utf-8")
    (PASTA / "relatorios").mkdir(exist_ok=True)
    (PASTA / "relatorios" / f"{hoje}.json").write_text(json.dumps(hits, ensure_ascii=False, indent=1), encoding="utf-8")
    (PASTA / "relatorios" / f"{hoje}.md").write_text(relatorio(hoje, hits, cfg, len(candidatos)), encoding="utf-8")
    print(f"{len(hits)} hits ({sum(h['novo'] for h in hits)} novos) -> {PASTA / 'relatorios' / f'{hoje}.md'}")


def linha(h: dict) -> str:
    idade = f"{h['idade_dias']} d" if h["idade_dias"] is not None else "?"
    canal = f"[{h['canal']}](https://www.youtube.com/{h['handle']})" if h["handle"] else f"[{h['canal']}](https://www.youtube.com/channel/{h['canal_id']})"
    return f"| {h['razao']}× | {k(h['views'])} | {idade} | [{h['titulo']}](https://www.youtube.com/watch?v={h['id']}) | {canal} | {k(h['inscritos'])} | {k(h['mediana'])} |"


def relatorio(hoje: str, hits: list, cfg: dict, n_cand: int) -> str:
    cab = "| Razão | Views | Idade | Vídeo | Canal | Inscritos | Mediana do canal |\n|---|---|---|---|---|---|---|"
    partes = [f"# Garimpo {hoje}", "",
              f"{n_cand} candidatos da semana; {len(hits)} fazem {cfg['razao_min']}× ou mais a mediana do canal (mínimo {k(cfg['min_views'])} views).",
              "Razão = views do vídeo ÷ mediana dos últimos 30 vídeos do canal. Idade aproximada (o YouTube só diz \"há 3 dias\").", ""]
    for nicho in list(cfg["nichos"]) + ["vigiado"]:
        novos = [h for h in hits if h["nicho"] == nicho and h["novo"]]
        velhos = [h for h in hits if h["nicho"] == nicho and not h["novo"]]
        if not novos and not velhos:
            continue
        partes += [f"## {nicho.capitalize()}", ""]
        if novos:
            partes += ["**Novos**", "", cab, *[linha(h) for h in novos], ""]
        if velhos:
            partes += ["**Já vistos antes (ainda subindo)**", "", cab, *[linha(h) for h in velhos], ""]
    partes += ["## Próximo passo", "", "Para cada hit bom: `garimpo.py idiomas <buscas.json>` confere o título traduzido em cada idioma, na ordem do RPM."]
    return "\n".join(partes) + "\n"


def opcoes(args: list[str], com_valor: tuple[str, ...]) -> tuple[list[str], dict]:
    """Separa os argumentos soltos das opções (--nome valor, ou --nome sozinho)."""
    soltos, ops, i = [], {}, 0
    while i < len(args):
        if args[i].startswith("--"):
            if args[i] in com_valor:
                ops[args[i]] = args[i + 1]
                i += 2
            else:
                ops[args[i]] = True
                i += 1
        else:
            soltos.append(args[i])
            i += 1
    return soltos, ops


def mmss(s) -> str:
    s = int(s or 0)
    return f"{s // 60}:{s % 60:02d}"


def checar(args: list[str]) -> None:
    """Uma ou mais buscas (cada uma já escrita na língua de destino). Com --detalhe, lê o canal de cada resultado."""
    buscas, ops = opcoes(args, ("--janela", "--original", "--top"))
    janela = ops.get("--janela", "ano")
    original = ops.get("--original")
    top = int(ops.get("--top", 20))
    cache: dict = {}
    for q in buscas:
        ents = busca(q, FILTRO_RELEVANCIA[janela], 20)[:top]
        print(f"\nBusca \"{q}\" ({janela}), {len(ents)} resultados, por relevância:")
        if ops.get("--detalhe"):
            print("   views  razão  inscritos  idade    dur  id           canal                          título")
        else:
            print("   views     dur  id           canal                          título")
        for e in ents:
            marca = "  <- canal original (dublado)" if original and e.get("channel_id") == original else ""
            nome = (e.get("channel") or "?")[:30]
            if ops.get("--detalhe"):
                c = canal(e["channel_id"], cache) if e.get("channel_id") else {"inscritos": None, "videos": {}}
                razao, _ = avaliar(e["id"], e.get("view_count") or 0, c)
                ts = c["videos"].get(e["id"], {}).get("ts")
                idade = f"{dias(ts)} d" if ts else "+30 v" if c["videos"] else "?"  # +30 v: fora dos 30 mais recentes do canal
                rz = f"{razao:.1f}×" if razao else "?"
                print(f"{k(e.get('view_count')):>8}  {rz:>5}  {k(c['inscritos']):>9}  {idade:>5}  {mmss(e.get('duration')):>5}  {e['id']}  {nome:<30} {e.get('title')}{marca}")
            else:
                print(f"{k(e.get('view_count')):>8}  {mmss(e.get('duration')):>6}  {e['id']}  {nome:<30} {e.get('title')}{marca}")


def ler_canal(args: list[str]) -> None:
    """Lista os vídeos longos recentes de um canal pela razão (views ÷ mediana do canal), para achar os formatos que repetem."""
    soltos, ops = opcoes(args, ("--n",))
    n = int(ops.get("--n", 120))
    c = canal(soltos[0], {}, n)
    linhas = []
    for vid, v in c["videos"].items():
        razao, med = avaliar(vid, v["views"] or 0, c)
        linhas.append((razao or 0, vid, v))
    med = statistics.median([v["views"] for v in c["videos"].values() if v["views"]] or [0])
    print(f"{c['nome']} ({c['handle'] or c['id']}) · {k(c['inscritos'])} inscritos · {len(c['videos'])} vídeos longos lidos · mediana {k(med)} views")
    print("Razão = views ÷ mediana dos outros vídeos lidos. Os vídeos de poucos dias ainda estão subindo.")
    print(" razão     views  idade    dur  id           título")
    for razao, vid, v in sorted(linhas, key=lambda x: -x[0]):
        idade = f"{dias(v['ts'])} d" if v["ts"] else "?"
        print(f"{razao:>5.1f}×  {k(v['views']):>8}  {idade:>5}  {mmss(v['dur']):>5}  {vid}  {v['titulo']}")


def capas(args: list[str]) -> None:
    """Junta as capas (mqdefault, 320 px) de vários vídeos numa folha só, com o id em cada uma."""
    import io
    import urllib.request
    from PIL import Image, ImageDraw, ImageFont
    saida, ids = Path(args[0]), args[1:]
    W, H, colunas = 320, 180, 3
    linhas = (len(ids) + colunas - 1) // colunas
    folha = Image.new("RGB", (W * colunas, (H + 26) * linhas), "black")
    try:
        fonte = ImageFont.truetype("arial.ttf", 18)
    except OSError:  # Mac e Linux nem sempre têm a Arial
        fonte = ImageFont.load_default()
    for i, vid in enumerate(ids):
        x, y = (i % colunas) * W, (i // colunas) * (H + 26)
        try:
            dado = urllib.request.urlopen(urllib.request.Request(f"https://i.ytimg.com/vi/{vid}/mqdefault.jpg", headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
            folha.paste(Image.open(io.BytesIO(dado)).convert("RGB").resize((W, H)), (x, y + 26))
        except Exception as erro:
            print(f"  capa de {vid} não carregou ({erro})")
        ImageDraw.Draw(folha).text((x + 6, y + 3), f"{i + 1} · {vid}", fill="yellow", font=fonte)
    saida.parent.mkdir(parents=True, exist_ok=True)
    folha.save(saida, quality=85)
    print(f"{len(ids)} capas -> {saida}")


def idiomas(args: list[str]) -> None:
    """Confere o mesmo título em cada idioma, na ordem do RPM, e mostra o que já existe em cada um.

    Quem decide se o idioma está livre é quem lê (a regra: o título traduzido já publicado, com quaisquer views,
    tira o idioma; tema igual com título bem diferente não tira). O script só busca e mostra, em ordem.
    """
    soltos, ops = opcoes(args, ("--janela", "--original", "--top"))
    pedidos = json.loads(Path(soltos[0]).read_text(encoding="utf-8"))
    ordem = json.loads((MOTOR_GARIMPO / "linguas.json").read_text(encoding="utf-8"))["ordem"]
    janela = ops.get("--janela", "mes")
    print(f"Título: {pedidos.get('titulo', '?')}\nOrdem do RPM: {' > '.join(l['codigo'] for l in ordem)}  (janela: {janela})")
    for lingua in ordem:
        buscas = pedidos.get(lingua["codigo"])
        if not buscas:
            continue
        print(f"\n=== {lingua['codigo']} · {lingua['nome']} ({lingua['pais']})")
        extra = ["--janela", janela, "--top", ops.get("--top", "8")] + (["--original", ops["--original"]] if ops.get("--original") else []) + (["--detalhe"] if ops.get("--detalhe") else [])
        checar(list(buscas) + extra)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    comandos = {"rodar": rodar, "checar": checar, "idiomas": idiomas, "canal": ler_canal, "capas": capas}
    if len(sys.argv) > 1 and sys.argv[1] in comandos:
        comandos[sys.argv[1]](sys.argv[2:])
    else:
        sys.exit(__doc__)

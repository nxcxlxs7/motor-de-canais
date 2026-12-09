"""Garimpo de hits gringos: acha vídeos da semana que fazem várias vezes a média do próprio canal.

Uso (de qualquer pasta; o python é o do .venv do motor):
  garimpo.py rodar [--pasta <dir>]
      roda as buscas da config e grava o relatório do dia. A pasta guarda config.json, estado.json e relatorios/:
      a de um canal é <canal>/pautas/garimpo; sem --pasta, a da descoberta (~/.motor/garimpo). Sem config.json
      na pasta, começa com a do motor (motor/garimpo/config.json).
  garimpo.py checar "<busca>" ["<outra busca>" ...] [--janela ano|mes|semana|tudo] [--original <id do canal>] [--detalhe]
                    [--lingua de] [--titulo "<título traduzido>"] [--titulo-original "<título do gringo>"]
      procura um tema em outro idioma (a busca já vai escrita na língua) e lista o que existe, com views;
      --detalhe lê o canal de cada resultado: razão do vídeo, inscritos e idade (uns 30 s por busca);
      --lingua mede a concorrência do tema (baixa, média, alta) e confere a língua do áudio do que conta; --titulo também
      busca o título inteiro e marca os parecidos; --titulo-original acha os vídeos da língua que aparecem com título em inglês
  garimpo.py idiomas <buscas.json> [--janela ano] [--original <id do canal>] [--detalhe] [--saida <ranking.json>]
      confere um hit em cada idioma de motor/garimpo/linguas.json e ordena os países: título livre primeiro; entre os
      livres, a ordem do RPM, com a concorrência do tema empurrando o país para trás. buscas.json:
      {"titulo": "<título original>", "de": {"titulo": "<título traduzido>", "buscas": ["busca curta", "outra"]}, ...};
      idioma fora do arquivo é pulado
  garimpo.py canal <@handle | id | link> [--n 120]
      lista os vídeos longos recentes do canal pela razão, para achar os formatos que se repetem
  garimpo.py capas <saída.jpg> <id> [<id> ...]
      junta as capas dos vídeos numa folha (para olhar as capas antes de usar um formato)
  garimpo.py legenda <vídeo> [--saida <arq.txt>]
      o texto falado do vídeo (a legenda do autor ou a automática da língua original), com o minuto a cada ~30 s
  garimpo.py comentarios <vídeo> [--n 300] [--saida <arq.txt>]
      os comentários mais curtidos (sem respostas); [?] marca os que perguntam: o que o público ficou querendo
  garimpo.py mecanismos <canal> [<canal> ...] [--n 200] [--min 3] [--top 30]
      palavras e expressões (1 a 3 palavras) que se repetem nos títulos e quanto os vídeos com elas fazem sobre a
      mediana do canal: os "mecanismos" que puxam views num canal ou num nicho (vários canais)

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
import unicodedata
import urllib.parse
from datetime import date, datetime, timezone
from pathlib import Path

MOTOR_GARIMPO = Path(__file__).resolve().parent.parent / "garimpo"  # config de exemplo e linguas.json
PASTA = Path.home() / ".motor" / "garimpo"  # trocada por --pasta na rodada
# filtros da busca do YouTube (protobuf em base64): ordem por views + data de envio + só vídeos
FILTRO_VIEWS = {"semana": "CAMSBAgDEAE=", "mes": "CAMSBAgEEAE="}
FILTRO_RELEVANCIA = {"semana": "EgQIAxAB", "mes": "EgQIBBAB", "ano": "EgQIBRAB", "tudo": "EgIQAQ=="}


def ytdlp(url: str, n: int, lang: str = "en") -> dict:
    args = [sys.executable, "-m", "yt_dlp", "--flat-playlist", "-J", "--playlist-end", str(n),
            "--extractor-args", f"youtube:lang={lang}", "--extractor-args", "youtubetab:approximate_date", url]
    for tentativa in range(3):
        r = subprocess.run(args, capture_output=True, text=True, encoding="utf-8")
        if r.returncode == 0 and r.stdout.strip():
            return json.loads(r.stdout)
        time.sleep(3 * (tentativa + 1))
    print(f"  falhou: {url} ({r.stderr.strip()[-160:]})", flush=True)
    return {"entries": []}


def busca(q: str, sp: str, n: int, lang: str = "en") -> list[dict]:
    url = "https://www.youtube.com/results?" + urllib.parse.urlencode({"search_query": q, "sp": sp})
    for tentativa in range(3):
        ents = [e for e in ytdlp(url, n, lang).get("entries", []) if e and e.get("id")]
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
        for tentativa in range(3):
            d = ytdlp(url_canal(cid), n)
            ents = [e for e in d.get("entries", []) if e and e.get("id")]
            # às vezes a lista inteira vem sem views (falha passageira): repetir. Lista com parte das views é outra
            # coisa: o yt-dlp não lê as views de alguns vídeos de certos canais, e repetir não muda (07/12/2026)
            if not ents or any(e.get("view_count") for e in ents):
                break
            time.sleep(4 * (tentativa + 1))
        else:
            print(f"  aviso: o canal {cid} veio sem nenhuma view em 3 tentativas", flush=True)
        vids ={e["id"]: {"views": e.get("view_count"), "ts": e.get("timestamp"), "titulo": e.get("title"), "dur": e.get("duration")}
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


# --- Concorrência por idioma (09/12/2026) ---------------------------------------------------------------------------
# Regra do dono: "o garimpo tem que mirar onde tem pouca concorrência e onde tal título/modelo de vídeo não foi
# aplicado; óbvio que ele deve mirar nos países com maior RPM". O título já aplicado tira o país. Entre os livres vale
# a ordem do RPM (linguas.json), e a concorrência do tema empurra o país para trás: média, 1 posição; alta, 3.
# Tudo aqui é medido no título (palavras), sem modelo: o "≈" (título parecido) é um aviso, e quem lê confirma.
VAZIAS_LINGUA = {  # palavras que não dizem o tema (sem acento, como palavras() devolve)
    "en": set("the a an of and or to in on at is are was were be why how what when who this that these those you your "
              "it its for with from by as not no can will about im i my me but have has had".split()),
    "de": set("der die das den dem des und oder ist sind war warum wie was wer wenn ein eine einen einem einer nicht kein "
              "keine mit fur auf im in an zu von vom zum zur es sie er wir ihr sich so auch nur noch ich bin habe hat haben du mein meine dein aber".split()),
    "fr": set("le la les l un une des du de d et ou est sont etait pourquoi comment quoi qui que quand ce cet cette ces "
              "en au aux dans sur pour par avec sans pas ne il elle ils elles on vous nous se sa son ses leur a suis mais plus tout tous".split()),
    "it": set("il lo la i gli le l un una uno di del dello della dei degli delle e o ed sono era perche come cosa chi che "
              "quando questo questa in a al alla da dal per con su non si ci senza ho sei ma piu molto".split()),
    "es": set("el la los las lo un una unos unas de del y o es son era por que como cuando quien este esta estos en a al "
              "para con sin sobre no se su sus tengo estoy tiene pero mas muy".split()),
    "pt": set("o a os as um uma uns umas de do da dos das e ou sao era por que como quando quem este esta isso em no na "
              "nos nas ao para com sem sobre nao se seu sua tenho estou tem mas mais muito".split()),
}
GENERICAS = set("years year yrs ans jahre jahren jahr anni anno anos ano".split())  # em "58 anos", quem diz o tema é o número
PESO_NOTA = {"baixa": 0, "média": 1, "alta": 3}  # quantas posições da ordem do RPM cada nota custa


def palavras(t: str) -> list[str]:
    """Minúsculas, sem acento, só letras e números ("Pourquoi les voitures..." -> ["pourquoi", "les", "voitures"])."""
    t = unicodedata.normalize("NFKD", (t or "").lower().replace("ß", "ss"))
    return re.findall(r"[a-z0-9]+", "".join(c for c in t if not unicodedata.combining(c)))


def lingua_do_titulo(t: str, lingua: str) -> str:
    """"en" quando o título tem mais palavras vazias do inglês que da língua pedida; senão, a própria língua.

    Vídeo em inglês na busca de outra língua não é concorrente dela (em 27/11/2026, dois "concorrentes" franceses
    eram canais americanos). Título sem palavra vazia nenhuma conta como da língua: na dúvida, conta concorrência.
    """
    if lingua == "en" or lingua not in VAZIAS_LINGUA:
        return lingua
    so_en, so_lo = VAZIAS_LINGUA["en"] - VAZIAS_LINGUA[lingua], VAZIAS_LINGUA[lingua] - VAZIAS_LINGUA["en"]
    p = palavras(t)
    return "en" if sum(w in so_en for w in p) > sum(w in so_lo for w in p) else lingua


def chaves(t: str, lingua: str) -> set[str]:
    """As palavras que dizem o tema, cortadas em 5 letras (voiture/voitures, invendu/invendues) e com os números."""
    vazias = VAZIAS_LINGUA.get(lingua, set()) | VAZIAS_LINGUA["en"] | GENERICAS
    return {w if w.isdigit() else w[:5] for w in palavras(t) if w.isdigit() or (len(w) >= 3 and w not in vazias)}


def cobre(pedido: str, titulo: str, lingua: str, minimo: float = 0.6) -> bool:
    """O título tem pelo menos 60% das palavras do tema do pedido (uma busca ou o título traduzido)."""
    q = chaves(pedido, lingua)
    return bool(q) and len(q & chaves(titulo, lingua)) / len(q) >= minimo


def nota(n_tema: int, soma: int, maior: int) -> str:
    """Concorrência do tema num idioma, pelos vídeos do tema achados nas buscas (no máximo --top por busca).
    n_tema conta só os de mil views ou mais: vídeo minúsculo não é concorrência (e é onde a marcação por palavras
    mais erra: no teste de 09/12/2026, uma resenha de livro e um jogo com "58" e "pleite" no título)."""
    if n_tema >= 8 or maior >= 500_000 or soma >= 1_500_000:
        return "alta"
    if n_tema >= 3 or maior >= 50_000 or soma >= 150_000:
        return "média"
    return "baixa"


AUDIO: dict = {}  # id do vídeo -> língua do áudio ("en", "de-de"...; "" quando o YouTube não informa)


def lingua_audio(vid: str) -> str:
    """A língua do áudio, como o YouTube informa (uma consulta por vídeo, guardada durante a rodada)."""
    if vid not in AUDIO:
        r = subprocess.run([sys.executable, "-m", "yt_dlp", "--skip-download", "--no-warnings", "--print", "%(language)s",
                            f"https://www.youtube.com/watch?v={vid}"], capture_output=True, text=True, encoding="utf-8")
        linhas = (r.stdout or "").strip().splitlines()
        AUDIO[vid] = "" if r.returncode or not linhas or linhas[-1].strip() in ("NA", "None") else linhas[-1].strip().lower()
    return AUDIO[vid]


def do_tema(t: str, lingua: str, buscas: list[str], titulo: str | None = None) -> bool:
    """Cobre 60% de uma busca, ou divide 2 palavras com o conjunto das buscas (uma delas, pelo menos, não é número):
    as buscas dizem a mesma promessa com palavras diferentes ("58 años y en la ruina", "58 años sin ahorros")."""
    qs = [q for q in buscas if q != titulo]
    if any(cobre(q, t, lingua) for q in qs):
        return True
    comum = chaves(t, lingua) & set().union(*(chaves(q, lingua) for q in qs)) if qs else set()
    return len(comum) >= 2 and any(not w.isdigit() for w in comum)


def parecido(titulo: str | None, t: str, lingua: str) -> bool:
    return bool(titulo) and len(chaves(titulo, lingua)) >= 2 and cobre(titulo, t, lingua)


def marcar(ents: list[dict], lingua: str | None, buscas: list[str], titulo: str | None, original: str | None,
           titulo_original: str | None = None) -> dict:
    """Marca cada resultado (sem repetir vídeo): {id: (marca, observação)}.

    ≈ título parecido com o traduzido · + do tema (cobre uma das buscas) · · fora do tema · x não conta.
    O YouTube mostra o título na língua da interface quando ele foi traduzido (pelo dono ou pelo próprio YouTube). No
    teste de 09/12/2026, com a interface em inglês, canais alemães e espanhóis apareciam com título em inglês e um canal
    americano com título em italiano. Por isso a busca vem na língua do país (buscar_na_lingua), o título que ainda vem
    em inglês é comparado com o título original, e todo ≈ e + tem a língua do áudio conferida: áudio de outra língua não
    conta (dublagem automática e título traduzido não fazem um canal daquela língua). Sem a língua, só a relevância.
    """
    marcas: dict = {}
    for e in ents:
        vid, t = e["id"], e.get("title") or ""
        if vid in marcas:
            continue
        if original and e.get("channel_id") == original:
            marcas[vid] = ("x", "canal original")
            continue
        if not lingua:
            marcas[vid] = ("+" if any(cobre(q, t, "") for q in buscas) else "·", "")
            continue
        no_idioma = lingua_do_titulo(t, lingua) == lingua
        if no_idioma:
            m = "≈" if parecido(titulo, t, lingua) else "+" if do_tema(t, lingua, buscas, titulo) else "·"
        else:
            m = ("≈" if parecido(titulo_original, t, "en") else
                 "+" if titulo_original and cobre(titulo_original, t, "en", 0.5) else "x")
        obs = "" if no_idioma else "título em inglês"
        if m in "≈+" and lingua != "en":
            a = lingua_audio(vid)
            if a and not a.startswith(lingua):
                m, obs = "x", f"áudio em {a}"
            elif a:
                obs = "" if no_idioma else f"título em inglês, áudio em {a}"
            elif not no_idioma:
                m, obs = "x", "título em inglês, áudio não informado"
            else:
                obs = "áudio não informado"
        marcas[vid] = (m, obs)
    return marcas


def concorrencia(ents: list[dict], marcas: dict, cache: dict | None = None) -> dict:
    """Mede o tema num idioma pelas marcas (todas as buscas dele juntas, sem repetir vídeo)."""
    unicos = {e["id"]: e for e in ents}
    tema = [unicos[v] for v, (m, _) in marcas.items() if m in "≈+"]
    views = [e.get("view_count") or 0 for e in tema]
    canais = {e.get("channel_id") for e in tema if e.get("channel_id")}
    grandes = None
    if cache is not None:  # só com --detalhe, quando os canais já foram lidos
        grandes = sum(1 for c in canais if (canal(c, cache)["inscritos"] or 0) >= 100_000)
    return {"lidos": len(unicos), "fora": sum(m == "x" for m, _ in marcas.values()), "tema": len(tema),
            "soma": sum(views), "maior": max(views, default=0), "canais": len(canais), "grandes": grandes,
            "parecidos": [unicos[v] for v, (m, _) in marcas.items() if m == "≈"],
            "mil": sum(v >= 1000 for v in views), "nota": nota(sum(v >= 1000 for v in views), sum(views), max(views, default=0))}


def resumo(m: dict) -> str:
    g = f", {m['grandes']} com 100 mil inscritos ou mais" if m["grandes"] else ""
    return (f"concorrência {m['nota']}: {m['tema']} vídeo(s) do tema, {m['mil']} com mil views ou mais (maior {k(m['maior'])}, soma {k(m['soma'])}), "
            f"{m['canais']} canal(is){g}; {m['fora']} não conta(m) (outra língua ou o original dublado)")


def buscar_na_lingua(q: str, sp: str, top: int, lingua: str | None) -> list[dict]:
    """A busca como quem mora no país a vê: a lista e os títulos vêm da interface na língua (o título que o dono do
    vídeo traduziu aparece traduzido); as views vêm da busca em inglês, que o yt-dlp lê certo em qualquer caso."""
    en = busca(q, sp, 20)
    if not lingua or lingua == "en":
        return en[:top]
    views = {e["id"]: e.get("view_count") for e in en}
    local = busca(q, sp, 20, lingua)[:top] or en[:top]
    for e in local:
        if views.get(e["id"]) is not None:
            e["view_count"] = views[e["id"]]
    return local


def pesquisar(buscas: list[str], janela: str, top: int, original: str | None, detalhe: bool, cache: dict,
              lingua: str | None = None, titulo: str | None = None, titulo_original: str | None = None) -> tuple[list, dict]:
    """Roda as buscas (e o título traduzido inteiro), marca cada resultado e mostra as tabelas."""
    pedidos = list(buscas) + ([titulo] if titulo and titulo not in buscas else [])
    grupos = [(q, buscar_na_lingua(q, FILTRO_RELEVANCIA[janela], top, lingua)) for q in pedidos]
    todos = [e for _, ents in grupos for e in ents]
    marcas = marcar(todos, lingua, buscas, titulo, original, titulo_original)
    for q, ents in grupos:
        rotulo = " (o título traduzido inteiro)" if q == titulo else ""
        print(f"\nBusca \"{q}\"{rotulo} ({janela}), {len(ents)} resultados, por relevância:")
        if detalhe:
            print("     views  razão  inscritos  idade    dur  id           canal                          título")
        else:
            print("     views     dur  id           canal                          título")
        for e in ents:
            m, obs = marcas[e["id"]]
            fim = "  <- canal original (dublado)" if obs == "canal original" else f"  ({obs})" if obs else ""
            nome = (e.get("channel") or "?")[:30]
            if detalhe:
                c = canal(e["channel_id"], cache) if e.get("channel_id") else {"inscritos": None, "videos": {}}
                razao, _ = avaliar(e["id"], e.get("view_count") or 0, c)
                ts = c["videos"].get(e["id"], {}).get("ts")
                idade = f"{dias(ts)} d" if ts else "+30 v" if c["videos"] else "?"  # +30 v: fora dos 30 mais recentes do canal
                rz = f"{razao:.1f}×" if razao else "?"
                print(f"{m} {k(e.get('view_count')):>8}  {rz:>5}  {k(c['inscritos']):>9}  {idade:>5}  {mmss(e.get('duration')):>5}  {e['id']}  {nome:<30} {e.get('title')}{fim}")
            else:
                print(f"{m} {k(e.get('view_count')):>8}  {mmss(e.get('duration')):>6}  {e['id']}  {nome:<30} {e.get('title')}{fim}")
    return todos, marcas


def checar(args: list[str]) -> None:
    """Uma ou mais buscas (cada uma já escrita na língua de destino). Com --detalhe, lê o canal de cada resultado.
    Com --lingua, mede a concorrência do tema; com --titulo (o título traduzido), também procura o título parecido;
    --titulo-original (o do gringo) acha os vídeos da língua que aparecem com o título em inglês."""
    buscas, ops = opcoes(args, ("--janela", "--original", "--top", "--lingua", "--titulo", "--titulo-original"))
    janela = ops.get("--janela", "ano")
    lingua, titulo, original = ops.get("--lingua"), ops.get("--titulo"), ops.get("--original")
    cache: dict = {}
    ents, marcas = pesquisar(buscas, janela, int(ops.get("--top", 20)), original, bool(ops.get("--detalhe")), cache,
                             lingua, titulo, ops.get("--titulo-original"))
    print("\nMarcas: ≈ título parecido com o traduzido · + do tema · · fora do tema · x não conta (outra língua ou o original dublado)")
    if lingua:
        m = concorrencia(ents, marcas, cache if ops.get("--detalhe") else None)
        print(resumo(m))
        if titulo:
            print(f"título: {len(m['parecidos'])} parecido(s) com o traduzido (≈); quem lê confere se é o mesmo título")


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


def id_video(x: str) -> str:
    """Id de 11 caracteres a partir do id, do link watch?v=, youtu.be/ ou /shorts/."""
    m = re.search(r"(?:v=|youtu\.be/|/shorts/|/live/)([\w-]{11})", x)
    return m.group(1) if m else x.strip()


def info_video(vid: str, extra: list[str] | None = None) -> dict:
    """Dados completos de um vídeo (yt-dlp -J, sem baixar), com 3 tentativas."""
    args = [sys.executable, "-m", "yt_dlp", "-J", "--skip-download", "--no-warnings", *(extra or []), f"https://www.youtube.com/watch?v={vid}"]
    for tentativa in range(3):
        r = subprocess.run(args, capture_output=True, text=True, encoding="utf-8")
        if r.returncode == 0 and r.stdout.strip():
            return json.loads(r.stdout)
        time.sleep(5 * (tentativa + 1))
    sys.exit(f"Não consegui ler o vídeo {vid}: {r.stderr.strip()[-300:]}")


def baixar_texto(url: str) -> str:
    """GET simples; o YouTube responde 429 quando se pede legenda rápido demais: espera e tenta de novo."""
    import urllib.error
    import urllib.request
    for espera in (0, 8, 20, 45):
        time.sleep(espera)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            return urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
        except urllib.error.HTTPError as erro:
            if erro.code != 429:
                raise
    sys.exit("O YouTube recusou a legenda (429, pedidos demais): espere uns minutos e rode de novo.")


def vtt_para_texto(vtt: str, cada: int = 30) -> str:
    """Legenda VTT em texto corrido, com [m:ss] a cada `cada` segundos. A automática repete cada linha ao rolar: sai."""
    saida, vistos, ultimo = [], set(), -cada
    for ln in vtt.splitlines():
        m = re.match(r"(\d+):(\d\d):(\d\d)\.\d+ -->", ln) or re.match(r"(\d\d):(\d\d)\.\d+ -->", ln)
        if m:
            g = [int(x) for x in m.groups()]
            s = g[0] * 3600 + g[1] * 60 + g[2] if len(g) == 3 else g[0] * 60 + g[1]
            if s - ultimo >= cada:
                saida.append(f"\n[{s // 60}:{s % 60:02d}] ")
                ultimo = s
            continue
        if not ln.strip() or ln.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")) or ln.strip().isdigit():
            continue
        txt = re.sub(r"<[^>]+>", "", ln).strip()
        if txt and txt not in vistos:
            vistos.add(txt)
            saida.append(txt + " ")
    return "".join(saida).strip() + "\n"


def escrever(texto: str, ops: dict) -> None:
    if ops.get("--saida"):
        arq = Path(ops["--saida"])
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(texto, encoding="utf-8")
        print(f"{len(texto)} caracteres -> {arq}")
    else:
        print(texto)


def legenda(args: list[str]) -> None:
    """O texto falado de um vídeo: a legenda do autor na língua do vídeo ou, sem ela, a automática original."""
    soltos, ops = opcoes(args, ("--saida",))
    vid = id_video(soltos[0])
    d = info_video(vid)
    lingua = (d.get("language") or "").split("-")[0].lower()
    manuais, autos = d.get("subtitles") or {}, d.get("automatic_captions") or {}
    escolha = None
    for fonte, chaves in (("do autor", [c for c in manuais if lingua and c.split("-")[0].lower() == lingua and c != "live_chat"]),
                          ("automática", [c for c in autos if c.endswith("-orig") and (not lingua or c.split("-")[0].lower() == lingua)]),
                          ("automática", [c for c in autos if lingua and c.lower() == lingua]),
                          ("automática", [c for c in autos if c.endswith("-orig")])):
        if chaves:
            escolha = (fonte, chaves[0], (manuais if fonte == "do autor" else autos)[chaves[0]])
            break
    if not escolha:
        sys.exit(f"O vídeo {vid} não tem legenda (nem automática). Língua informada: {d.get('language') or '?'}.")
    fonte, chave_leg, formatos = escolha
    url = next((f["url"] for f in formatos if f.get("ext") == "vtt"), None)
    if not url:
        sys.exit(f"A legenda {chave_leg} do vídeo {vid} não vem em VTT.")
    cab = (f"# {d.get('title')}\n{d.get('channel')} · {k(d.get('view_count'))} views · {mmss(d.get('duration'))} · "
           f"publicado em {d.get('upload_date') or '?'} · https://www.youtube.com/watch?v={vid}\nLegenda {fonte} ({chave_leg}).\n\n")
    escrever(cab + vtt_para_texto(baixar_texto(url)), ops)


def comentarios(args: list[str]) -> None:
    """Os comentários mais curtidos de um vídeo (só os de primeiro nível), do mais curtido para o menos."""
    soltos, ops = opcoes(args, ("--n", "--saida"))
    vid = id_video(soltos[0])
    n = int(ops.get("--n", 300))
    d = info_video(vid, ["--write-comments", "--extractor-args", f"youtube:comment_sort=top;max_comments={n},{n},0,0"])
    lista = [c for c in (d.get("comments") or []) if c.get("parent", "root") == "root" and (c.get("text") or "").strip()]
    lista.sort(key=lambda c: -(c.get("like_count") or 0))
    pergunta = lambda t: bool(re.search(r"[?¿]", re.sub(r"https?://\S+", "", t)))  # o "?" de um link não é pergunta
    linhas = [f"# Comentários: {d.get('title')}",
              f"{d.get('channel')} · {k(d.get('view_count'))} views · {k(d.get('comment_count'))} comentários no total · https://www.youtube.com/watch?v={vid}",
              f"{len(lista)} lidos (os mais curtidos, sem as respostas); {sum(pergunta(c['text']) for c in lista)} perguntam [?]; [canal] = o dono do canal.", "",
              " likes  comentário"]
    for c in lista:
        txt = re.sub(r"\s+", " ", c["text"]).strip()
        marcas = ("[fixado] " if c.get("is_pinned") else "") + ("[canal] " if c.get("author_is_uploader") else "") + ("[?] " if pergunta(txt) else "")
        linhas.append(f"{k(c.get('like_count') or 0):>6}  {marcas}{txt[:400]}{'…' if len(txt) > 400 else ''}")
    escrever("\n".join(linhas) + "\n", ops)


# palavras que sozinhas não dizem nada: não abrem nem fecham uma expressão (inglês, português, espanhol, francês,
# alemão e italiano, que são as línguas dos canais do motor)
VAZIAS = set("""
a an the of to in on at for from by with and or but is are was were be been it its this that these those as into than
then so if not no yes you your we our they their he his she her i my me them what why how who when where which
will would can could should do does did has have had just only even still ever never more most very about after before
over under up down out off all any every each one two three vs
o os as um uma uns umas de do da dos das no na nos nas em por para pelo pela com sem e ou mas que se é foi são ser à às ao aos
seu sua seus suas ele ela eles elas isso esse essa este esta isto aqui ali como quando onde quem porque mais menos
muito muita já ainda nunca sempre
el la los las un una unos unas del al y en con sin por para es fue son su sus lo le se que como cuando donde quien
porqué más menos muy ya
le les une des du au aux et ou en dans sur pour par avec sans est sont été ce cette ces qui quoi comment quand où
plus moins très son sa ses leur leurs il elle ils elles on ne pas
der die das ein eine einer eines einem einen und oder in im am an auf für mit ohne von vom zu zum zur ist sind war
wurde den dem des wie was wer wann wo warum nicht kein keine mehr sehr noch nur auch sich es er sie wir ihr
il lo la gli le uno una dei degli delle di da del della e o in con senza per su è sono era che come quando dove chi
perché più meno molto
""".split())


def palavras_titulo(t: str) -> list[str]:
    t = t.lower().replace("’", "'")
    t = re.sub(r"\b(\w)\.(\w)\.", r"\1\2", t)  # U.S. -> us
    return [re.sub(r"'s$", "", w) for w in re.findall(r"[\w][\w'\-]*", t)]


def mecanismos(args: list[str]) -> None:
    """Expressões que se repetem nos títulos e a força delas: razão mediana dos vídeos que as usam (cada vídeo sobre a
    mediana do próprio canal). Com vários canais, junta tudo: dá o mapa do nicho."""
    soltos, ops = opcoes(args, ("--n", "--min", "--top"))
    n, minimo, top = int(ops.get("--n", 200)), int(ops.get("--min", 3)), int(ops.get("--top", 30))
    cache: dict = {}
    vids: dict = {}  # id -> (razão, views, título, canal)
    for x in soltos:
        c = canal(x, cache, n)
        lidos = 0
        for vid, v in c["videos"].items():
            razao, _ = avaliar(vid, v["views"] or 0, c)
            if razao is not None and v.get("titulo") and v["views"]:
                vids[vid] = (razao, v["views"], v["titulo"], c["nome"])
                lidos += 1
        falta = len(c["videos"]) - lidos
        dica = f" (o YouTube não mandou as views de {falta}; um --n maior costuma trazer mais)" if falta > len(c["videos"]) / 3 else ""
        print(f"{c['nome']} ({c['handle'] or c['id']}): {lidos} vídeos longos com views{dica}", flush=True)
    if not vids:
        sys.exit("Nenhum vídeo lido.")
    grupos: dict = {}  # expressão -> set de vídeos
    for vid, (_, _, titulo, _) in vids.items():
        ws = palavras_titulo(titulo)
        for tam in (1, 2, 3):
            for i in range(len(ws) - tam + 1):
                g = ws[i:i + tam]
                if g[0] in VAZIAS or g[-1] in VAZIAS or g[0].isdigit():
                    continue
                if tam == 1 and (len(g[0]) < 3 or g[0].isdigit()):
                    continue
                grupos.setdefault(" ".join(g), set()).add(vid)
    grupos = {g: s for g, s in grupos.items() if len(s) >= minimo}
    # "mustang" e "p-51 mustang" nos mesmos vídeos: fica só a expressão maior
    por_conjunto: dict = {}
    for g, s in grupos.items():
        por_conjunto.setdefault(frozenset(s), []).append(g)
    final = []
    for s, gs in por_conjunto.items():
        for g in gs:
            if not any(g != h and f" {g} " in f" {h} " for h in gs):
                rs = sorted(vids[v][0] for v in s)
                final.append({"g": g, "n": len(s), "razao": statistics.median(rs), "hits": sum(r >= 2 for r in rs),
                              "views": sum(vids[v][1] for v in s), "canais": len({vids[v][3] for v in s}),
                              "ex": [vids[v][2] for v in sorted(s, key=lambda v: -vids[v][0])[:2]]})
    total_hits = sum(r >= 2 for r, *_ in vids.values())
    print(f"\n{len(vids)} vídeos · {total_hits} fazem 2× a mediana do canal ou mais · expressões em {minimo} vídeos ou mais")
    print("Razão = views do vídeo ÷ mediana dos outros vídeos do canal; a coluna é a razão mediana dos vídeos com a expressão.")
    varios = len(soltos) > 1

    def tabela(itens: list, titulo: str) -> None:
        print(f"\n{titulo}\n razão  vídeos  ≥2×     views {' canais' if varios else ''}  expressão · melhores títulos")
        for x in itens:
            ex = " | ".join(t[:70] for t in x["ex"])
            print(f"{x['razao']:>5.1f}×  {x['n']:>6}  {x['hits']:>3}  {k(x['views']):>8} {str(x['canais']).rjust(7) if varios else ''}  {x['g']} · {ex}")

    tabela(sorted(final, key=lambda x: (-x["razao"], -x["n"]))[:top], "Mais fortes (as que puxam views):")
    tabela(sorted(final, key=lambda x: (-x["n"], -x["razao"]))[:15], "Mais usadas (onde o canal insiste):")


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


def estado_titulo(x: dict) -> int:
    """0 título livre, 1 não conferido (sem o título traduzido no buscas.json), 2 com título parecido (≈)."""
    return 2 if x["parecidos"] else 0 if x["titulo"] else 1


def ordenar(linhas: list[dict]) -> list[dict]:
    """Título livre primeiro; entre os iguais, a posição no RPM mais o peso da concorrência; no empate, o RPM."""
    return sorted(linhas, key=lambda x: (estado_titulo(x), x["pos"] + PESO_NOTA[x["nota"]], x["pos"]))


def idiomas(args: list[str]) -> None:
    """Confere o mesmo hit em cada idioma de linguas.json e ordena os países: título livre primeiro; entre os livres, a
    ordem do RPM, com a concorrência do tema empurrando o país para trás (média: 1 posição; alta: 3).

    buscas.json: {"titulo": "<título original>", "de": {"titulo": "<título traduzido>", "buscas": ["…", "…"]}, …}
    (a forma antiga, "de": ["…", "…"], ainda vale, mas sem o título traduzido o título não é conferido nesse idioma).
    Quem decide se o idioma está livre é quem lê (a regra: o título traduzido já publicado, com quaisquer views, tira o
    idioma; tema igual com título bem diferente não tira). O script busca, marca o que parece o título e mede o tema.
    """
    soltos, ops = opcoes(args, ("--janela", "--original", "--top", "--saida"))
    pedidos = json.loads(Path(soltos[0]).read_text(encoding="utf-8"))
    ordem = json.loads((MOTOR_GARIMPO / "linguas.json").read_text(encoding="utf-8"))["ordem"]
    janela = ops.get("--janela", "ano")
    original, detalhe, top = ops.get("--original"), bool(ops.get("--detalhe")), int(ops.get("--top", "8"))
    print(f"Título: {pedidos.get('titulo', '?')}\nOrdem do RPM: {' > '.join(l['codigo'] for l in ordem)}  (janela: {janela})")
    cache: dict = {}
    linhas = []
    for pos, lingua in enumerate(ordem):
        pedido = pedidos.get(lingua["codigo"])
        if not pedido:
            continue
        buscas = pedido.get("buscas", []) if isinstance(pedido, dict) else list(pedido)
        titulo = pedido.get("titulo") if isinstance(pedido, dict) else None
        print(f"\n=== {lingua['codigo']} · {lingua['nome']} ({lingua['pais']})")
        ents, marcas = pesquisar(buscas, janela, top, original, detalhe, cache, lingua["codigo"], titulo, pedidos.get("titulo"))
        m = concorrencia(ents, marcas, cache if detalhe else None)
        print(f"\n  {lingua['codigo']}: {resumo(m)}")
        linhas.append({"pos": pos, "lingua": lingua, "titulo": titulo, **m})

    ranking = ordenar(linhas)
    estado = estado_titulo
    print("\n=== Ranking: título livre primeiro; entre os livres, a ordem do RPM, e a concorrência empurra o país para trás"
          f" (média: {PESO_NOTA['média']} posição; alta: {PESO_NOTA['alta']})")
    rotulo = {0: "título livre", 1: "título não conferido", 2: "título ≈ parecido"}
    for i, x in enumerate(ranking, 1):
        print(f"{i}. {x['lingua']['codigo']} · {x['lingua']['pais']:<12} {rotulo[estado(x)]:<20} {resumo(x)}")
        for e in x["parecidos"]:
            print(f"     ≈ {k(e.get('view_count'))} views · {e.get('channel') or '?'} · https://www.youtube.com/watch?v={e['id']} · {e.get('title')}")
    print("\nO ≈ é parecido pelas palavras, não certeza: se for o mesmo título traduzido, o país está tomado (com quaisquer"
          " views); tema igual com título bem diferente não tira. Na dúvida, abra o link.")
    if ops.get("--saida"):
        Path(ops["--saida"]).write_text(json.dumps([{"lingua": x["lingua"]["codigo"], "pais": x["lingua"]["pais"],
            "titulo": rotulo[estado(x)], "nota": x["nota"], "tema": x["tema"], "mil": x["mil"], "maior": x["maior"], "soma": x["soma"],
            "canais": x["canais"], "grandes": x["grandes"], "fora": x["fora"],
            "parecidos": [{"id": e["id"], "titulo": e.get("title"), "views": e.get("view_count"), "canal": e.get("channel")}
                          for e in x["parecidos"]]} for x in ranking], ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"ranking -> {ops['--saida']}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    comandos = {"rodar": rodar, "checar": checar, "idiomas": idiomas, "canal": ler_canal, "capas": capas,
                "legenda": legenda, "comentarios": comentarios, "mecanismos": mecanismos}
    if len(sys.argv) > 1 and sys.argv[1] in comandos:
        comandos[sys.argv[1]](sys.argv[2:])
    else:
        sys.exit(__doc__)

"""Garimpo de hits gringos: acha vídeos da semana que fazem várias vezes a média do próprio canal.

Uso (de qualquer pasta; o python é o do .venv do motor):
  garimpo.py rodar [--pasta <dir>]
      roda as buscas da config e grava o relatório do dia. A pasta guarda config.json, estado.json e relatorios/:
      a de um canal é <canal>/pautas/garimpo; sem --pasta, a da descoberta (~/.motor/garimpo). Sem config.json
      na pasta, começa com a do motor (motor/garimpo/config.json).
  garimpo.py novos ["<busca>" ...] [--pasta <dir>] [--dias 30] [--min-views 50000] [--por-dia 5000] [--por-busca 30]
      canais novos para modelar (10/12/2026): vídeos do último mês com 50 mil+ views nas buscas (sem buscas, as da
      config), e de cada canal a idade (vídeo longo mais antigo), o ritmo, os estouros (rápido, lento ou subindo, pelas
      views por dia) e o veredito: consistente, promissor, cedo para dizer, de olho ou um estouro só ("acertou agora"
      marca o canal que acabou de achar o formato). Os de um estouro só entram na vigia. Grava
      <pasta>/relatorios/AAAA-MM-DD-novos.md e .json
  garimpo.py vigia [--pasta <dir>] [--tirar <@handle | id>]
      relê os canais da vigia (<pasta>/vigia.json): estouro novo, o canal sai e aparece como "acertou de novo"; 8 semanas
      sem, sai. O rodar faz o mesmo toda vez (o garimpo agendado da semana) e põe na vigia os canais novos dos hits
  garimpo.py checar "<busca>" ["<outra busca>" ...] [--janela ano|mes|semana|tudo] [--original <id do canal>] [--detalhe]
                    [--lingua de] [--titulo "<título traduzido>"] [--titulo-original "<título do gringo>"]
      procura um tema em outro idioma (a busca já vai escrita na língua) e lista o que existe, com views;
      --detalhe lê o canal de cada resultado: razão do vídeo, inscritos e idade (uns 30 s por busca);
      --lingua mede a concorrência do tema (baixa, média, alta) e confere a língua do áudio do que conta; --titulo também
      busca o título inteiro e marca os parecidos; --titulo-original acha os vídeos da língua que aparecem com título em inglês
  garimpo.py idiomas <buscas.json> [--janela ano] [--original <id do canal>] [--detalhe] [--saida <ranking.json>]
      confere um hit em cada idioma de motor/garimpo/linguas.json e ordena os países: título livre primeiro; entre os
      livres, a nota (o RPM dividido pela concorrência: os canais do nicho no país). buscas.json:
      {"titulo": "<título original>", "de": {"titulo": "<título traduzido>", "buscas": ["busca curta", "outra"]}, ...};
      idioma fora do arquivo é pulado
  garimpo.py paises <hit> [--pasta <dir>] [--linguas de,fr-CH | todos] [--janela ano] [--top 8]
      os países de um hit com o agente "paises" (10/12/2026), em <pasta>/paises/<id>/. Conta o país, não só a língua:
      cada país de linguas.json é conferido com o título dele, e a versão de um país não tira os vizinhos da mesma língua
      (--linguas de = só a Alemanha; de-AT = a Áustria; todos = todos). Cada chamada faz a etapa seguinte: lê o hit
      (hit.json); confere o buscas.json do agente e busca o título de cada país (idiomas.json); confere o paises.json do
      agente (cada ≈ decidido, cada cópia com o país dela); lê as views e a data de cada cópia pequena (só a que pegou,
      com 10 mil views ou mais, tira o país; com menos e até 7 dias, é "a ver"); faz as buscas do tema só nas línguas
      com país não tomado (a concorrência e a procura) e grava o ranking em paises.md. Código 0: algum país livre ou a
      ver; 1: nenhum; 2: falta um arquivo do agente; 3: o arquivo do agente tem problema; 4: o YouTube recusou (rode de
      novo depois: continua de onde parou)
  garimpo.py canal <@handle | id | link> [--n 120] [--json]
      lista os vídeos longos recentes do canal pela razão, para achar os formatos que se repetem (--json: a lista crua)
  garimpo.py datas <id> [<id> ...]
      a data exata de cada vídeo, em JSON (a lista do canal só diz "2 weeks ago"); usado pelo registro de testes
  garimpo.py capas <saída.jpg> <id> [<id> ...]
      junta as capas dos vídeos numa folha (para olhar as capas antes de usar um formato)
  garimpo.py legenda <vídeo> [--saida <arq.txt>]
      o texto falado do vídeo (a legenda do autor ou a automática da língua original), com o minuto a cada ~30 s
  garimpo.py modelo <vídeo> --pasta <pasta do vídeo>
      o vídeo modelado, para o estudo da estrutura (docs/ESTRUTURA.md): modelo.txt (a legenda) e modelo-dados.json
      (duração, língua, capítulos e os trechos mais repetidos, que o YouTube só mostra em vídeo com muitas views)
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
O yt-dlp é atualizado (pip install -U) uma vez por dia, antes da primeira consulta ao YouTube: o YouTube muda e a
versão antiga para de funcionar. Sem internet, segue com a que tem; MOTOR_SEM_ATUALIZAR=1 desliga.
"""
import hashlib
import json
import os
import re
import statistics
import subprocess
import sys
import time
import unicodedata
import urllib.parse
from datetime import date, datetime, timezone
from importlib import metadata
from pathlib import Path

MOTOR_GARIMPO = Path(__file__).resolve().parent.parent / "garimpo"  # config de exemplo e linguas.json
PASTA = Path.home() / ".motor" / "garimpo"  # trocada por --pasta na rodada
# filtros da busca do YouTube (protobuf em base64): ordem por views + data de envio + só vídeos
FILTRO_VIEWS = {"semana": "CAMSBAgDEAE=", "mes": "CAMSBAgEEAE="}
FILTRO_RELEVANCIA = {"semana": "EgQIAxAB", "mes": "EgQIBBAB", "ano": "EgQIBRAB", "tudo": "EgIQAQ=="}


CONFERIDO = Path.home() / ".motor" / "yt-dlp.json"  # {pasta do Python: dia em que o yt-dlp dele foi conferido}
_em_dia = False


def versao_ytdlp() -> str:
    try:
        return metadata.version("yt-dlp")
    except metadata.PackageNotFoundError:
        return "nenhum"


def em_dia() -> None:
    """Uma vez por dia, antes da primeira consulta ao YouTube, atualiza o yt-dlp (pip install -U).

    O YouTube muda e o yt-dlp para de funcionar até sair a versão nova (sai a cada 2 ou 3 semanas, às vezes em
    horas quando quebra). O instalar só instala o que falta, então sem isto o motor ficava na versão do dia em que
    foi instalado. Sem internet, avisa e segue com a que tem; MOTOR_SEM_ATUALIZAR=1 desliga.
    """
    global _em_dia
    if _em_dia:
        return
    _em_dia = True
    if os.environ.get("MOTOR_SEM_ATUALIZAR"):
        return
    hoje, chave = date.today().isoformat(), str(Path(sys.prefix).resolve())
    try:
        dias_conferidos = json.loads(CONFERIDO.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        dias_conferidos = {}
    if dias_conferidos.get(chave) == hoje:
        return
    antes = versao_ytdlp()
    try:
        r = subprocess.run([sys.executable, "-m", "pip", "install", "-U", "-q", "--disable-pip-version-check", "yt-dlp"],
                           capture_output=True, text=True, encoding="utf-8", timeout=300)
        ok, erro = r.returncode == 0, (r.stderr or "").strip()
    except (OSError, subprocess.TimeoutExpired) as e:
        ok, erro = False, str(e)
    if not ok:  # sem a marca do dia: tenta de novo na próxima consulta
        print(f"Aviso: não deu para atualizar o yt-dlp; segue com o {antes}. ({erro[-160:]})", file=sys.stderr, flush=True)
        return
    dias_conferidos[chave] = hoje
    CONFERIDO.parent.mkdir(parents=True, exist_ok=True)
    CONFERIDO.write_text(json.dumps(dias_conferidos, indent=1), encoding="utf-8")
    depois = versao_ytdlp()
    if depois != antes:
        print(f"yt-dlp atualizado: {antes} → {depois}", file=sys.stderr, flush=True)


class YouTubeRecusou(Exception):
    """O YouTube pediu para confirmar que não é robô (ou disse que são pedidos demais): insistir só piora."""


RECUSA = re.compile(r"not a bot|HTTP Error 429|too many requests", re.I)  # "Sign in to confirm your age" não é recusa


def yt(args: list[str]) -> subprocess.CompletedProcess:
    """Toda consulta ao YouTube passa por aqui: o yt-dlp em dia e a saída em UTF-8. Recusa do YouTube vira erro.

    O PYTHONUTF8 e o errors="replace": no Windows, o yt-dlp escrevia o erro na codificação do sistema, e o apóstrofo de
    "confirm you’re not a bot" derrubava a leitura; a mensagem se perdia, e a recusa passava por busca vazia (19/12/2026)."""
    em_dia()
    r = subprocess.run([sys.executable, "-m", "yt_dlp", *args], capture_output=True, text=True, encoding="utf-8", errors="replace",
                       env={**os.environ, "PYTHONUTF8": "1"})
    if r.returncode and RECUSA.search(r.stderr or ""):
        raise YouTubeRecusou((r.stderr or "").strip().splitlines()[-1][-200:])
    return r


def ytdlp(url: str, n: int, lang: str = "en") -> dict:
    args = ["--flat-playlist", "-J", "--playlist-end", str(n),
            "--extractor-args", f"youtube:lang={lang}", "--extractor-args", "youtubetab:approximate_date", url]
    for tentativa in range(3):
        r = yt(args)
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
    # vigia (10/12/2026): relê os canais de um estouro só; depois, os canais novos dos hits de hoje (lista de menos
    # de 30 vídeos, o mais antigo com até IDADE_NOVOS dias, pela data exata na dúvida) que têm um estouro só entram
    print("vigia: relendo os canais de olho...", flush=True)
    r_vigia = vigiar(PASTA, cache)
    novos_canais = []
    for cid in {h["canal_id"] for h in hits}:
        c = canal(cid, cache)
        idades = [dias(v["ts"]) for v in c["videos"].values() if v.get("ts")]
        if len(c["videos"]) < 30 and idades and max(idades) <= IDADE_NOVOS:
            acertar_idade(c, IDADE_NOVOS)
            a = avaliar_canal(c, MIN_VIEWS_NOVOS, False)
            if a["idade_dias"] <= IDADE_NOVOS:
                novos_canais.append(a)
    vigia = ler_vigia(PASTA)
    entrada = por_na_vigia(vigia, novos_canais, hoje, MIN_VIEWS_NOVOS, MIN_VIEWS_NOVOS / 10)
    gravar_vigia(PASTA, vigia)
    r_vigia["entraram"], r_vigia["cortados"] = entrada["entraram"], entrada["cortados"]
    r_vigia["acertaram"] += entrada["acertaram"]
    (PASTA / "relatorios").mkdir(exist_ok=True)
    (PASTA / "relatorios" / f"{hoje}.json").write_text(json.dumps(hits, ensure_ascii=False, indent=1), encoding="utf-8")
    md = relatorio(hoje, hits, cfg, len(candidatos)) + "\n" + "\n".join(secao_vigia(r_vigia)) + "\n"
    (PASTA / "relatorios" / f"{hoje}.md").write_text(md, encoding="utf-8")
    print(f"{len(hits)} hits ({sum(h['novo'] for h in hits)} novos); vigia: {len(r_vigia['acertaram'])} acertaram de novo, "
          f"{len(r_vigia['entraram'])} entraram, {len(vigia['canais'])} no total -> {PASTA / 'relatorios' / f'{hoje}.md'}")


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


# --- Canais novos com estouros (10/12/2026) -------------------------------------------------------------------------
# Pedido do dono: "o garimpo tem que focar em achar canais com pouco tempo de vida, 1 mês, pra gente modelar este
# canal [...] canais que tiveram estouros recentes, 50k+ de views, tem que avaliar também o canal por inteiro: se ele
# teve apenas 1 estouro e está postando vídeos todos os dias há 1 mês e não acertou mais nada, fica complicado de
# modelar". O "rodar" acha vídeos que fazem várias vezes a mediana de canais de qualquer idade (bom para a pauta da
# semana de um canal que já existe); o "novos" acha o canal para modelar inteiro.
#
# Velocidade (10/12/2026, noite). Regra do dono: "as 50k de views, isso varia. Se um canal postou um vídeo faz 5 dias e
# ele está com 50k, pode ser uma boa escolha; se o canal tem um mês de vida e somente 1 único vídeo postado há 3 semanas
# bateu 50k e o restante no máximo 100 views, esse canal não é bom para modelar, mas podemos ficar de olho". Cada
# estouro tem um ritmo (views por dia desde a postagem): rápido, lento (50 mil+ devagar) ou subindo (menos de 50 mil,
# mas em até 7 dias e no ritmo de quem passa dos 50 mil em 10). Um estouro só, lento ou sem puxar os vídeos seguintes,
# é "de olho": não se modela, vai para a vigia (vigia.json), que relê o canal toda semana.
ORDEM_VEREDITO = ["consistente", "promissor", "cedo para dizer", "de olho", "um estouro só"]
VIGIAR = ("cedo para dizer", "de olho", "um estouro só")  # um estouro, sem prova ainda: a vigia relê toda semana
VIGIA_SEMANAS, VIGIA_MAX = 8, 30  # sem estouro novo em 8 semanas, sai; mais de 30 canais, saem os mais antigos
MIN_VIEWS_NOVOS = 50000
# idade máxima do canal novo: "1 mês" na regra do dono; em 10/12/2026 o padrão estava em 45 (folga para a data aproximada
# do YouTube) e ele cobrou: "mas eu pedi por 30 dias". Desde então são 30, com a data exata na dúvida (acertar_idade)
IDADE_NOVOS = 30

# Público mais velho (10/12/2026). Pedido do dono: "preferência em achar canais focados para o público mais velho, é um
# público mais fácil de fisgar e mais fiel (assiste completo, comenta)", sem se limitar a ele: é preferência na ordem,
# não filtro. Dois sinais: os títulos do canal (a interface em inglês traduz o título de quase todo canal) e os
# comentários mais curtidos do maior estouro, na língua do canal (quem comenta diz a idade, a aposentadoria, os netos).
IDADE = r"(?:5[5-9]|[6-9]\d)"
TITULO_VELHO = re.compile(
    rf"\b(?:over|after|at|past|turning|aged?|from|before|under)\s+{IDADE}\b|\b{IDADE}\s*\+|\b{IDADE}[- ](?:year|yr)s?[- ]olds?\b"
    r"|\bborn (?:before|in|between) 19[2-6]\d|\b19[456]0s\b"
    r"|\b(?:seniors?|retir\w*|pension\w*|pensioners?|social security|medicare|medicaid|grand(?:parents?|kids|children|ma|pa)"
    r"|boomers?|elderly|older (?:adults|people|americans|drivers|women|men)|nest egg|rmds?|annuit\w*|state pension|aarp|widow\w*"
    r"|nursing homes?|assisted living|downsiz\w*|old age)\b", re.I)
COMENTARIO_VELHO = re.compile(
    rf"\b(?:i'?m|i am|am|at|turned|turning|aged?|ich bin|tengo|tenho|j'ai|ho)\s+{IDADE}\b|\b{IDADE}\s*(?:years?|yrs|y/?o|anos|años|ans|jahre|anni)\b"
    r"|\b(?:retired|retirees?|retirement|my pension|social security|medicare|grand(?:kids|children|son|daughter)s?"
    r"|aposentad[oa]s?|netos?|netas?|jubilad[oa]s?|nietos?|retraitée?s?|petits?-enfants?|rentner\w*|enkel\w*|pensionat[oi]|nipot[ei]"
    r"|great[- ]grand\w*|my late (?:husband|wife)|i remember when|back in (?:my|the) day|in the (?:50s|60s|70s)"
    r"|(?:born in|class of|since)\s+19[3-6]\d)\b|^\s*19[3-6]\d\b", re.I)  # "1950 vintage here!", "Born in 1965"
VELHO_TITULOS, VELHO_COMENTARIOS = 0.25, 0.10  # medidos em 10/12/2026: canais de idosos 0,33 a 1,0 nos títulos e 0,12 a
# 0,24 nos comentários; oceano, jogo e cinema, 0 a 0,03


def fracao(textos: list[str], padrao: re.Pattern) -> float:
    textos = [t for t in textos if t]
    return round(sum(bool(padrao.search(t)) for t in textos) / len(textos), 2) if textos else 0.0


def ler_estouro(vid: str, n: int = 100) -> dict:
    """Do maior estouro: a língua do áudio, as views, os comentários e likes, e os n comentários mais curtidos."""
    r = yt(["-J", "--skip-download", "--no-warnings", "--write-comments",
            "--extractor-args", f"youtube:comment_sort=top;max_comments={n},{n},0,0",
            f"https://www.youtube.com/watch?v={vid}"])
    try:
        d = json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else {}
    except json.JSONDecodeError:
        d = {}
    lingua = (d.get("language") or "").lower()
    if lingua:
        AUDIO[vid] = lingua
    textos = [c.get("text") or "" for c in (d.get("comments") or []) if c.get("parent", "root") == "root"]
    return {"lingua": lingua, "views": d.get("view_count"), "comentarios": d.get("comment_count"), "likes": d.get("like_count"),
            "textos": textos}


def veredito(n_videos: int, n_estouros: int) -> str:
    """O canal inteiro: quantos estouros em quantos vídeos (3 em 52 vídeos é acerto raro, não formato provado)."""
    taxa = n_estouros / n_videos if n_videos else 0
    if (n_estouros >= 3 and taxa >= 0.1) or (n_estouros == 2 and n_videos <= 6):
        return "consistente"
    if n_estouros >= 2:
        return "promissor"
    if n_estouros == 1 and n_videos < 10:
        return "cedo para dizer"
    return "um estouro só" if n_estouros == 1 else "sem estouro"


def ritmo(v: dict) -> float | None:
    """Views por dia desde a postagem (a data do YouTube é aproximada: "2 weeks ago" vale 14 dias)."""
    idade = dias(v.get("ts"))
    return None if idade is None or v.get("views") is None else v["views"] / max(idade, 1)


def tipo_estouro(v: dict, min_views: int, por_dia: float) -> str | None:
    """rápido (min_views+ no ritmo de por_dia), lento (min_views+ abaixo do ritmo), subindo (menos de min_views, mas em
    até 7 dias, com um quinto dele e no ritmo) ou None. Sem data, o vídeo de min_views+ conta como antes (rápido)."""
    views, r = v.get("views") or 0, ritmo(v)
    if views >= min_views:
        return "lento" if r is not None and r < por_dia else "rápido"
    if r is not None and dias(v.get("ts")) <= 7 and views >= min_views / 5 and r >= por_dia:
        return "subindo"
    return None


def julgar(vids: list[dict], estouros: list[dict], min_views: int) -> tuple[str, bool, str]:
    """O veredito com a velocidade: (veredito, acertou agora, motivo do "de olho").

    Um estouro só que é lento, ou que não puxou os vídeos seguintes (2 ou mais depois dele, com 3 dias ou mais, e a
    mediana abaixo de um vigésimo de min_views), vira "de olho". "Acertou agora": os estouros são os vídeos mais novos
    (com no máximo um vídeo entre eles) e os 3 ou mais de antes ficaram abaixo de um vigésimo de min_views: o canal
    acabou de achar o formato."""
    v = veredito(len(vids), len(estouros))
    motivo = ""
    datados = sorted([x for x in vids if x.get("ts")], key=lambda x: -x["ts"])  # o mais novo primeiro
    if v == "cedo para dizer":
        e = estouros[0]
        depois = [x for x in datados if e.get("ts") and x["ts"] > e["ts"] and (dias(x["ts"]) or 0) >= 3 and x.get("views") is not None]
        med = statistics.median(x["views"] for x in depois) if depois else None
        if e["tipo"] == "lento":
            v, motivo = "de olho", f"o único estouro é lento: {k(e['views'])} em {dias(e['ts'])} dias ({k(round(ritmo(e)))}/dia)"
        elif len(depois) >= 2 and med < min_views / 20:
            v, motivo = "de olho", f"o estouro não puxou os seguintes: {len(depois)} vídeos depois dele, mediana {k(round(med))}"
    agora = False
    ids = {x["id"] for x in estouros}
    if v != "de olho" and ids and ids <= {x["id"] for x in datados[:len(ids) + 1]}:
        primeiro = min(x["ts"] for x in datados if x["id"] in ids)
        antes = [x["views"] for x in datados if x["ts"] < primeiro and x.get("views") is not None]
        agora = len(antes) >= 3 and statistics.median(antes) < min_views / 20
    return v, agora, motivo


def avaliar_canal(c: dict, min_views: int, cortada: bool, por_dia: float | None = None) -> dict:
    """Idade (pelo vídeo longo mais antigo da lista), ritmo, estouros e veredito de um canal lido por canal().
    por_dia: o ritmo de um estouro rápido (padrão: min_views em 10 dias)."""
    por_dia = por_dia or min_views / 10
    vids = [{"id": k_, **v} for k_, v in c["videos"].items()]
    for v in vids:
        v["tipo"] = tipo_estouro(v, min_views, por_dia)
    idades = [dias(v["ts"]) for v in vids if v.get("ts")]
    idade = max(idades) if idades else None
    estouros = sorted([v for v in vids if v["tipo"]], key=lambda v: -(v["views"] or 0))
    views = [v["views"] for v in vids if v.get("views")]
    semanas = max((idade or 7) / 7, 1)
    v, agora, motivo = julgar(vids, estouros, min_views)
    return {"id": c["id"], "nome": c["nome"], "handle": c["handle"], "inscritos": c["inscritos"], "idade_dias": idade,
            "lista_cortada": cortada, "videos": len(vids), "por_semana": round(len(vids) / semanas, 1),
            "estouros": len(estouros), "estouro_ids": [x["id"] for x in estouros], "taxa": round(len(estouros) / len(vids), 2) if vids else 0,
            "mediana": round(statistics.median(views)) if views else None, "soma": sum(views),
            "top": [{"id": x["id"], "titulo": x.get("titulo"), "views": x["views"], "idade_dias": dias(x.get("ts")), "dur": x.get("dur"),
                     "por_dia": round(ritmo(x)) if ritmo(x) is not None else None, "tipo": x["tipo"]} for x in estouros[:5]],
            "veredito": v, "acertou_agora": agora, "motivo": motivo,
            "titulos_velho": fracao([x.get("titulo") or "" for x in vids], TITULO_VELHO)}


def data_exata(vid: str) -> int | None:
    """A data exata de um vídeo (timestamp); None se o YouTube não responder."""
    for tentativa in range(2):
        r = yt(["--skip-download", "--no-warnings", "--print", "%(timestamp)s", f"https://www.youtube.com/watch?v={vid}"])
        saida = r.stdout.strip().splitlines()[-1:] if r.returncode == 0 else []
        if saida and saida[0].isdigit():
            return int(saida[0])
        time.sleep(4 * (tentativa + 1))
    return None


def datas(args: list[str]) -> None:
    """A data exata de cada vídeo ({id: timestamp}, em JSON), para o registro de testes (bin/resultados.mjs). Se o YouTube
    recusar no meio, imprime as que já leu e sai com o código 4."""
    achadas, recusa = {}, None
    for i in range(0, len(args), 10):  # dez por consulta: abrir o yt-dlp para cada vídeo levava 3 s a mais em cada um
        time.sleep(2 if i else 0)
        try:
            r = yt(["--skip-download", "--no-warnings", "--ignore-errors", "--print", "%(id)s %(timestamp)s",
                    *(f"https://www.youtube.com/watch?v={vid}" for vid in args[i:i + 10])])
        except YouTubeRecusou as erro:
            recusa = erro
            break
        for linha_ in r.stdout.splitlines():
            vid, _, ts = linha_.strip().partition(" ")
            if ts.isdigit():
                achadas[vid] = int(ts)
    print(json.dumps(achadas), flush=True)
    if recusa:
        raise recusa


def acertar_idade(c: dict, dias_max: int) -> bool | None:
    """A lista do canal traz a data aproximada: "1 month ago" vale de 30 a 59 dias, "2 weeks ago" de 14 a 20. Quando a
    idade do canal (o vídeo longo mais antigo da lista) fica em dúvida em volta de dias_max, lê a data exata desse vídeo
    e grava no canal. True: leu; False: não precisava; None: o YouTube não respondeu (fica a aproximada)."""
    datados = [(k_, v) for k_, v in c["videos"].items() if v.get("ts")]
    if not datados:
        return False
    # o mais antigo; no empate (todos "1 month ago"), o último da lista, que o YouTube ordena do mais novo ao mais velho
    vid, v = max(reversed(datados), key=lambda x: -x[1]["ts"])
    aprox = dias(v["ts"])
    margem = 29 if aprox >= 30 else 6 if aprox >= 7 else 0
    if not aprox <= dias_max < aprox + margem:
        return False
    ts = data_exata(vid)
    if ts is None:
        return None
    v["ts"], v["data_exata"] = ts, True
    return True


def ler_novo(cid: str, dias_max: int) -> tuple[dict | None, dict]:
    """Lê o canal em dois passos: 40 vídeos dizem se ele é velho (o mais antigo passa de dias_max); se os 40 são
    todos recentes (canal que posta muito), lê 150 para contar todos."""
    cache: dict = {}
    c = canal(cid, cache, 40)
    idades = [dias(v["ts"]) for v in c["videos"].values() if v.get("ts")]
    if len(c["videos"]) >= 40 and idades and max(idades) <= dias_max:
        c = canal(cid, cache, 150)
        return c, {"cortada": len(c["videos"]) >= 150}
    return c, {"cortada": False}


def novos(args: list[str]) -> None:
    from concurrent.futures import ThreadPoolExecutor
    global PASTA
    buscas, ops = opcoes(args, ("--pasta", "--dias", "--min-views", "--por-busca", "--por-dia"))
    if ops.get("--pasta"):
        PASTA = Path(ops["--pasta"]).resolve()
    PASTA.mkdir(parents=True, exist_ok=True)
    arq_cfg = PASTA / "config.json" if (PASTA / "config.json").exists() else MOTOR_GARIMPO / "config.json"
    cfg = json.loads(arq_cfg.read_text(encoding="utf-8"))
    dias_max = int(ops.get("--dias", IDADE_NOVOS))
    min_views = int(ops.get("--min-views", MIN_VIEWS_NOVOS))
    por_dia = int(ops.get("--por-dia", min_views // 10))  # estouro rápido: min_views em 10 dias
    por_busca = int(ops.get("--por-busca", 30))
    pedidos = [("busca", q) for q in buscas] or [(nicho, q) for nicho, qs in cfg["nichos"].items() for q in qs]
    # 1. vídeos do último mês com min_views ou mais (o YouTube ordena por views; "semana" pega o que acabou de subir)
    canais: dict = {}  # id do canal -> buscas e vídeos que o trouxeram
    for nicho, q in pedidos:
        vistos = 0
        for janela in ("semana", "mes"):
            for e in busca(q, FILTRO_VIEWS[janela], por_busca):
                if (e.get("view_count") or 0) < min_views or not e.get("channel_id") or excluido(e, cfg):
                    continue
                vistos += 1
                info = canais.setdefault(e["channel_id"], {"nichos": set(), "buscas": set()})
                info["nichos"].add(nicho)
                info["buscas"].add(q)
        print(f"[{nicho}] {q}: {vistos} vídeo(s) com {k(min_views)}+ no último mês", flush=True)
    print(f"{len(canais)} canais; lendo cada um (idade, ritmo e estouros)...", flush=True)
    # 2. cada canal: idade pelo vídeo longo mais antigo; só fica o que tem até dias_max
    def um(cid):
        try:
            return cid, *ler_novo(cid, dias_max)
        except Exception as erro:  # um canal que falha não derruba a rodada
            print(f"  {cid}: {erro}", flush=True)
            return cid, None, {}
    achados, candidatos, fora = [], [], {"velhos": 0, "grandes": 0, "postam demais": 0}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for cid, c, extra in pool.map(um, canais):
            if not c or not c["videos"]:
                continue
            a = avaliar_canal(c, min_views, extra.get("cortada", False), por_dia)
            if a["idade_dias"] is None or a["idade_dias"] > dias_max:
                fora["velhos"] += 1
            elif (a["inscritos"] or 0) > cfg.get("max_inscritos", 10**9):
                fora["grandes"] += 1  # TV, jornal, marca: o que interessa é a fórmula de um canal pequeno
            elif a["lista_cortada"]:
                fora["postam demais"] += 1  # 150 vídeos longos no mês: redação, não canal para modelar
            elif a["estouros"]:
                candidatos.append((cid, c, extra))
    # 3. a data da lista é aproximada ("1 month ago" vale de 30 a 59 dias): na dúvida, a data exata do vídeo mais antigo
    with ThreadPoolExecutor(max_workers=4) as pool:
        lidas = list(pool.map(lambda x: acertar_idade(x[1], dias_max), candidatos))
    sem_data = sum(1 for x in lidas if x is None)
    passaram = 0
    for (cid, c, extra), lida in zip(candidatos, lidas):
        a = avaliar_canal(c, min_views, extra.get("cortada", False), por_dia)
        if a["idade_dias"] > dias_max:
            fora["velhos"] += 1
            passaram += 1
            continue
        a["idade_aprox"] = lida is None
        a["nichos"] = sorted(canais[cid]["nichos"])
        a["buscas"] = sorted(canais[cid]["buscas"])
        achados.append(a)
    if any(lidas):
        print(f"  data exata de {sum(1 for x in lidas if x)} canal(is) com a data em dúvida: {passaram} passaram de {dias_max} dias", flush=True)
    if sem_data:
        print(f"  {sem_data} canal(is) sem a data exata (o YouTube não respondeu): ficou a aproximada", flush=True)
    # o maior estouro de cada canal: a língua do áudio (o título vem em inglês na interface inglesa, mesmo de um canal
    # coreano) e os comentários mais curtidos (quem comenta diz a idade): o sinal do público mais velho
    with ThreadPoolExecutor(max_workers=4) as pool:
        for a, e in zip(achados, pool.map(lambda a: ler_estouro(a["top"][0]["id"]), achados)):
            a["lingua"] = e["lingua"]
            a["comentarios_velho"] = fracao(e["textos"], COMENTARIO_VELHO)
            a["comentarios_lidos"] = len(e["textos"])
            a["publico_velho"] = a["titulos_velho"] >= VELHO_TITULOS or (len(e["textos"]) >= 20 and a["comentarios_velho"] >= VELHO_COMENTARIOS)
    # dentro de cada veredito, o público mais velho vem primeiro (preferência do dono, não filtro)
    # dentro do veredito, depois do público mais velho, o canal que acabou de achar o formato
    achados.sort(key=lambda a: (ORDEM_VEREDITO.index(a["veredito"]) if a["veredito"] in ORDEM_VEREDITO else 9,
                                not a.get("publico_velho"), not a.get("acertou_agora"), -a["estouros"], -a["soma"]))
    hoje = date.today().isoformat()
    vigia = ler_vigia(PASTA)  # os de um estouro só entram na vigia; os que já estavam e melhoraram saem
    r_vigia = por_na_vigia(vigia, achados, hoje, min_views, por_dia)
    gravar_vigia(PASTA, vigia)
    (PASTA / "relatorios").mkdir(exist_ok=True)
    base = PASTA / "relatorios" / f"{hoje}-novos"
    base.with_suffix(".json").write_text(json.dumps(achados, ensure_ascii=False, indent=1), encoding="utf-8")
    base.with_suffix(".md").write_text(relatorio_novos(hoje, achados, dias_max, min_views, len(canais), fora, por_dia, r_vigia), encoding="utf-8")
    contagem = {v: sum(a["veredito"] == v for a in achados) for v in ORDEM_VEREDITO}
    print(f"{len(achados)} canais com até {dias_max} dias e estouro de {k(min_views)}+ ({', '.join(f'{n} {v}' for v, n in contagem.items() if n)}; "
          f"{sum(bool(a.get('publico_velho')) for a in achados)} do público mais velho; {sum(bool(a.get('acertou_agora')) for a in achados)} acertaram agora; "
          f"vigia: {len(r_vigia['entraram'])} entraram, {len(vigia['canais'])} no total) -> {base.with_suffix('.md')}")


def link_canal(a: dict) -> str:
    return f"https://www.youtube.com/{a['handle']}" if a.get("handle") else f"https://www.youtube.com/channel/{a['id']}"


def linha_estouro(t: dict) -> str:
    ritmo_ = f" · {k(t['por_dia'])}/dia ({t['tipo']})" if t.get("por_dia") is not None and t.get("tipo") else ""
    return f"- {k(t['views'])} · {t['idade_dias']} d{ritmo_} · {mmss(t['dur'])} · [{t['titulo']}](https://www.youtube.com/watch?v={t['id']})"


def relatorio_novos(hoje: str, achados: list, dias_max: int, min_views: int, n_canais: int, fora: dict | None = None,
                    por_dia: float | None = None, r_vigia: dict | None = None) -> str:
    por_dia = por_dia or min_views / 10
    partes = [f"# Canais novos com estouros, {hoje}", "",
              f"{n_canais} canais apareceram com vídeos de {k(min_views)}+ views no último mês; {len(achados)} têm até {dias_max} dias "
              f"(pelo vídeo longo mais antigo; quando a lista do YouTube só diz \"1 month ago\", que vale de 30 a 59 dias, o garimpo lê a data exata dele).",
              "Ficaram de fora: " + ", ".join(f"{n} {m}" for m, n in (fora or {}).items() if n) + " (grandes = acima de max_inscritos; "
              "postam demais = 150 vídeos longos no mês, redação ou TV)." if fora and any(fora.values()) else "",
              f"Estouro = vídeo com {k(min_views)}+ views (**rápido**: {k(por_dia)}+ views por dia desde a postagem; **lento**: abaixo disso) "
              f"ou **subindo** (menos de {k(min_views)}, mas com até 7 dias, {k(min_views // 5)}+ e {k(por_dia)}+ por dia). "
              "Veredito: **consistente** (3 estouros ou mais em 10% dos vídeos ou mais, ou 2 em até 6 vídeos), **promissor** (2 ou mais, sem a taxa), "
              "**cedo para dizer** (1 rápido em menos de 10 vídeos: pode ser boa escolha), **de olho** (1 só, lento ou sem puxar os vídeos "
              "seguintes: não se modela, vai para a vigia), **um estouro só** (1 em 10 vídeos ou mais: posta muito e acertou uma vez). "
              "**Acertou agora**: os estouros são os vídeos mais novos e os de antes ficaram parados (o canal acabou de achar o formato).",
              f"**Público mais velho** (preferência do dono: fisga mais fácil, assiste até o fim, comenta): {round(100 * VELHO_TITULOS)}% dos títulos "
              f"do canal falam de idade, aposentadoria, netos..., ou {round(100 * VELHO_COMENTARIOS)}% dos comentários mais curtidos do maior estouro "
              "dizem a idade de quem comenta. Vem primeiro dentro de cada veredito; os outros canais continuam na lista.", ""]
    for v in ORDEM_VEREDITO:
        grupo = [a for a in achados if a["veredito"] == v]
        if not grupo:
            continue
        partes += [f"## {v.capitalize()} ({len(grupo)})", ""]
        for a in grupo:
            idade = f"{a['idade_dias']} dias" + (" (data aproximada)" if a.get("idade_aprox") else "")
            lingua = f" · áudio: {a['lingua']}" if a.get("lingua") else ""
            partes.append(f"### [{a['nome']}]({link_canal(a)})" + (" · público mais velho" if a.get("publico_velho") else "")
                          + (" · acertou agora" if a.get("acertou_agora") else ""))
            partes.append(f"{k(a['inscritos'])} inscritos · {idade} · {a['videos']} vídeos longos ({a['por_semana']}/semana) · "
                          f"{a['estouros']} estouro(s) ({round(100 * a['taxa'])}% dos vídeos) · mediana {k(a['mediana'])} · "
                          f"achado em: {', '.join(a['buscas'])}{lingua} · sinais de público velho: {round(100 * a.get('titulos_velho', 0))}% dos títulos, "
                          f"{round(100 * a.get('comentarios_velho', 0))}% de {a.get('comentarios_lidos', 0)} comentários")
            if a.get("motivo"):
                partes.append(f"De olho: {a['motivo']}.")
            partes.append("")
            partes += [linha_estouro(t) for t in a["top"]]
            partes.append("")
    if r_vigia:
        partes += secao_vigia(r_vigia)
    partes += ["## Próximo passo", "",
               "Para cada canal escolhido: `garimpo.py canal <@handle> --n 120` (os formatos) e `garimpo.py idiomas <buscas.json>` "
               "nos estouros dele (os países onde o título ainda está livre, com pouca concorrência e RPM alto)."]
    return "\n".join(partes) + "\n"


# --- Vigia (10/12/2026) ---------------------------------------------------------------------------------------------
# Pedido do dono: "podemos ficar de olho, inclusive daria para fazer um agente que fica de olho em canais do nicho
# específico para cada canal/criador". É código, não agente (medir views é conta). Cada pasta do garimpo (a de um
# canal, pautas/garimpo, ou a da descoberta, ~/.motor/garimpo) tem a sua vigia.json: os canais de um estouro só que o
# novos e o rodar acharam nas buscas daquele nicho. O rodar (o garimpo agendado da semana) e o comando vigia releem
# cada um: com estouro novo, o canal sai da vigia e aparece no relatório ("acertou de novo"); 8 semanas sem, sai.


def ler_vigia(pasta: Path) -> dict:
    try:
        v = json.loads((pasta / "vigia.json").read_text(encoding="utf-8"))
        return v if isinstance(v.get("canais"), dict) else {"canais": {}}
    except (OSError, ValueError, AttributeError):
        return {"canais": {}}


def gravar_vigia(pasta: Path, vigia: dict) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "vigia.json").write_text(json.dumps(vigia, ensure_ascii=False, indent=1), encoding="utf-8")


def por_na_vigia(vigia: dict, achados: list[dict], hoje: str, min_views: int, por_dia: float) -> dict:
    """Os canais de um estouro só entram (ou têm os dados renovados); os que estavam e agora têm veredito melhor saem.
    Passou de VIGIA_MAX, saem os mais antigos."""
    entraram, promovidos = [], []
    for a in achados:
        if a["veredito"] in VIGIAR:
            info = vigia["canais"].get(a["id"])
            if info is None:
                entraram.append(a)
                info = vigia["canais"][a["id"]] = {"desde": hoje, "estouros": a["estouro_ids"], "min_views": min_views, "por_dia": por_dia}
            info.update({"nome": a["nome"], "handle": a["handle"], "veredito": a["veredito"], "motivo": a.get("motivo", ""),
                         "visto": hoje, "videos": a["videos"]})
        elif a["id"] in vigia["canais"]:
            a["desde"] = vigia["canais"].pop(a["id"])["desde"]
            promovidos.append(a)
    sobra = sorted(vigia["canais"], key=lambda c: vigia["canais"][c]["desde"])[:max(0, len(vigia["canais"]) - VIGIA_MAX)]
    for c in sobra:
        del vigia["canais"][c]
    return {"entraram": entraram, "acertaram": promovidos, "seguem": [], "sairam": [], "cortados": len(sobra)}


def vigiar(pasta: Path, cache: dict, hoje: date | None = None) -> dict:
    """Relê cada canal da vigia (60 vídeos longos): estouro que não estava lá, sai e vai para o relatório; 8 semanas
    sem, sai. Canal que falha na leitura fica para a próxima."""
    from concurrent.futures import ThreadPoolExecutor
    hoje = hoje or date.today()
    vigia = ler_vigia(pasta)
    r = {"entraram": [], "acertaram": [], "seguem": [], "sairam": [], "cortados": 0}
    if not vigia["canais"]:
        return r

    def um(cid):
        try:
            return cid, canal(cid, cache, 60)
        except Exception as erro:  # um canal que falha não derruba a rodada
            print(f"  vigia, {cid}: {erro}", flush=True)
            return cid, None
    with ThreadPoolExecutor(max_workers=4) as pool:
        lidos = list(pool.map(um, list(vigia["canais"])))
    for cid, c in lidos:
        info = vigia["canais"][cid]
        if not c or not c["videos"]:
            r["seguem"].append({"id": cid, **info})
            continue
        a = avaliar_canal(c, info.get("min_views", MIN_VIEWS_NOVOS), False, info.get("por_dia"))
        a["desde"] = info["desde"]
        a["novos_estouros"] = [i for i in a["estouro_ids"] if i not in info["estouros"]]
        if a["novos_estouros"]:
            r["acertaram"].append(a)
            del vigia["canais"][cid]
        elif (hoje - date.fromisoformat(info["desde"])).days >= 7 * VIGIA_SEMANAS:
            r["sairam"].append(a)
            del vigia["canais"][cid]
        else:
            info.update({"nome": a["nome"], "handle": a["handle"], "veredito": a["veredito"], "visto": hoje.isoformat(), "videos": a["videos"]})
            r["seguem"].append({**a, **info})
    gravar_vigia(pasta, vigia)
    return r


def secao_vigia(r: dict) -> list[str]:
    """A parte do relatório (rodar e novos) sobre a vigia."""
    partes = ["## Vigia: canais de um estouro só", ""]
    if r["acertaram"]:
        partes += ["**Acertaram de novo** (saem da vigia; agora valem como canal para modelar):", ""]
        for a in r["acertaram"]:
            partes.append(f"- [{a['nome']}]({link_canal(a)}) · {a['veredito']} · {a['estouros']} estouro(s) em {a['videos']} vídeos · "
                          f"na vigia desde {a.get('desde', '?')}")
            novos_ = set(a.get("novos_estouros") or [])
            partes += ["  " + linha_estouro(t) for t in a["top"] if not novos_ or t["id"] in novos_]
        partes.append("")
    if r["entraram"]:
        partes += ["**Entraram:** " + "; ".join(f"[{a['nome']}]({link_canal(a)}) ({a['veredito']}" + (f": {a['motivo']}" if a.get("motivo") else "") + ")"
                                               for a in r["entraram"]), ""]
    if r["seguem"]:
        partes += [f"**Seguem na vigia ({len(r['seguem'])}):** " + ", ".join(f"[{a.get('nome') or a['id']}]({link_canal(a)})" for a in r["seguem"]), ""]
    if r["sairam"]:
        partes += [f"**Saíram** ({VIGIA_SEMANAS} semanas sem estouro novo): " + ", ".join(a["nome"] for a in r["sairam"]), ""]
    if r.get("cortados"):
        partes += [f"{r['cortados']} canal(is) mais antigo(s) saíram para a vigia não passar de {VIGIA_MAX}.", ""]
    if len(partes) == 2:
        partes += ["Nenhum canal na vigia.", ""]
    return partes


def vigia_cmd(args: list[str]) -> None:
    global PASTA
    _, ops = opcoes(args, ("--pasta", "--tirar"))
    if ops.get("--pasta"):
        PASTA = Path(ops["--pasta"]).resolve()
    if ops.get("--tirar"):
        vigia, alvo = ler_vigia(PASTA), ops["--tirar"].rstrip("/").split("/")[-1]
        achou = [c for c, i in vigia["canais"].items() if alvo in (c, i.get("handle"))]
        if not achou:
            sys.exit(f"{alvo} não está na vigia ({len(vigia['canais'])} canais)")
        for c in achou:
            del vigia["canais"][c]
        gravar_vigia(PASTA, vigia)
        print(f"{alvo}: saiu da vigia ({len(vigia['canais'])} canais ficam)")
        return
    r = vigiar(PASTA, {})
    print("\n".join(secao_vigia(r)))
    print(f"Vigia: {len(r['acertaram'])} acertaram de novo, {len(r['seguem'])} seguem, {len(r['sairam'])} saíram ({PASTA / 'vigia.json'})")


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
    # 17/12/2026: as línguas novas de linguas.json (sem acento: å vira a, ø vira o, ł vira l)
    "nl": set("de het een en of is zijn was waren waarom hoe wat wie wanneer dit dat deze die in op aan te van voor met "
              "door als niet geen er ze hij zij wij we jij je jouw mijn ik heb heeft hebben maar ook nog meer zo om bij uit naar".split()),
    "sv": set("och eller ar var varfor hur vad vem nar en ett den det de dessa i pa av for med fran till som inte ingen "
              "han hon vi ni du jag min mitt har hade men ocksa bara mer sa om att sig sin".split()),
    "no": set("og eller er var hvorfor hvordan hva hvem nar en et ei den det de disse i pa av for med fra til som ikke "
              "ingen han hun vi dere du jeg min mitt har hadde men ogsa bare mer sa om at seg sin".split()),
    "da": set("og eller er var hvorfor hvordan hvad hvem nar en et den det de disse i pa af for med fra til som ikke "
              "ingen han hun vi du jeg min mit har havde men ogsa kun mere sa om at sig sin".split()),
    "fi": set("ja tai on oli ovat miksi miten mita kuka kun se ne tama nama etta ei en mutta myos vain jos han he me te "
              "sina mina minun sinun kanssa ilman".split()),
    "pl": set("i lub jest sa byl byla dlaczego jak co kto kiedy ten ta to te w we na z ze do od dla przez po o nie bez "
              "sie jego jej ich my wy ty ja moj mam ma ale tez tylko juz czy".split()),
    "cs": set("a nebo je jsou byl byla proc jak co kdo kdyz ten ta to tyto v ve na s se z ze do od pro pres po o ne bez "
              "jeho jeji jejich my vy ty ja muj mam ma ale take jen uz".split()),
    "ro": set("si sau este sunt era de ce cum cine cand acest aceasta in la pe cu din pentru prin nu fara se sa ca un o "
              "unei unui lui ei ale al mai dar doar".split()),
    "el": set("ο η το οι τα του της των τον την και η ειναι ηταν γιατι πως τι ποιος οταν αυτο αυτη αυτα σε στο στη στην "
              "στον στα με απο για ως δεν μη θα να που ενα μια ενας".split()),
    # coreano: os pares de letras das partículas e terminações mais comuns (a palavra vem com elas coladas)
    "ko": set("하는 들이 에서 으로 하고 있는 없는 에게 까지 부터 이다 니다 습니 합니 했다 하기 해서 한다 된다 되는 이유".split()),
}
GENERICAS = set("years year yrs ans jahre jahren jahr anni anno anos ano jaar jaren ar aar vuotta vuoden lat lata let ani "
                "χρονια χρονων ετων 歳 세".split())  # em "58 anos", quem diz o tema é o número
# A escrita de cada língua de alfabeto próprio: título com ela é da língua; sem ela, só é inglês se tiver palavra do inglês
ESCRITA = {"ja": re.compile(r"[\u3040-\u30ff]"), "ko": re.compile(r"[\uac00-\ud7af]"), "el": re.compile(r"[\u0370-\u03ff]")}
# Japonês, chinês e coreano: escrita sem espaço (ou com a partícula colada na palavra); as palavras viram pares de letras
CJK = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af]")
TROCA = str.maketrans({"ß": "ss", "ø": "o", "æ": "ae", "œ": "oe", "ł": "l", "đ": "d", "ð": "d", "þ": "th", "ı": "i"})
APELIDO = {"nb": "no", "nn": "no"}  # o YouTube diz "nb" (bokmål) para o áudio em norueguês


def lingua_base(a: str) -> str:
    """"de-DE" -> "de"; "nb-NO" -> "no" (a língua como linguas.json a chama)."""
    b = (a or "").split("-")[0].lower()
    return APELIDO.get(b, b)


def nota_final(rpm: float, canais: int) -> float:
    """Entre os países com o título livre: o RPM dividido pela concorrência, os canais do nicho no país (com vídeo do tema
    de mil views ou mais). Sem canal, o RPM inteiro; com 3, a metade; com 6, um terço (pedido do dono, 17/12/2026: "a
    ordem do com melhor RPM e o com menor concorrência, o país com menos canais do mesmo nicho")."""
    return round((rpm or 0) / (1 + (canais or 0) / 3), 2)


def classe(c: str) -> str:
    o = ord(c)
    if 0x3040 <= o <= 0x309F:
        return "hiragana"
    if 0xAC00 <= o <= 0xD7AF:
        return "hangul"
    if 0x30A0 <= o <= 0x30FF or 0x3400 <= o <= 0x9FFF or 0xF900 <= o <= 0xFAFF:
        return "cjk"
    return "outra"


def palavras(t: str) -> list[str]:
    """Minúsculas, sem acento, só letras e números ("Pourquoi les voitures..." -> ["pourquoi", "les", "voitures"]), em
    qualquer alfabeto. Japonês e coreano viram pares de letras de cada trecho ("年金生活" -> "年金", "金生", "生活"); o
    hiragana, que no japonês é a gramática, sai."""
    t = unicodedata.normalize("NFKD", (t or "").lower().translate(TROCA))
    t = unicodedata.normalize("NFC", "".join(c for c in t if not unicodedata.combining(c)))  # o coreano se recompõe
    saida = []
    for w in re.findall(r"[^\W_]+", t):
        if not CJK.search(w):
            saida.append(w)
            continue
        trecho, tipo = "", None
        for c in w + " ":
            tc = classe(c) if c != " " else None
            if tc == tipo:
                trecho += c
                continue
            if tipo == "outra":
                saida.append(trecho)
            elif tipo in ("cjk", "hangul"):
                saida += [trecho] if len(trecho) == 1 else [trecho[i:i + 2] for i in range(len(trecho) - 1)]
            trecho, tipo = c, tc
    return saida


def lingua_do_titulo(t: str, lingua: str) -> str:
    """"en" quando o título tem mais palavras vazias do inglês que da língua pedida; senão, a própria língua.

    Vídeo em inglês na busca de outra língua não é concorrente dela (em 27/11/2026, dois "concorrentes" franceses
    eram canais americanos). Título sem palavra vazia nenhuma conta como da língua: na dúvida, conta concorrência.
    """
    if lingua in ESCRITA:
        return lingua if ESCRITA[lingua].search(t or "") or not set(palavras(t)) & VAZIAS_LINGUA["en"] else "en"
    if lingua == "en" or lingua not in VAZIAS_LINGUA:
        return lingua
    so_en, so_lo = VAZIAS_LINGUA["en"] - VAZIAS_LINGUA[lingua], VAZIAS_LINGUA[lingua] - VAZIAS_LINGUA["en"]
    p = palavras(t)
    return "en" if sum(w in so_en for w in p) > sum(w in so_lo for w in p) else lingua


def chaves(t: str, lingua: str) -> set[str]:
    """As palavras que dizem o tema, cortadas em 5 letras (voiture/voitures, invendu/invendues) e com os números; os
    pares de letras do japonês e do coreano entram inteiros."""
    vazias = VAZIAS_LINGUA.get(lingua, set()) | VAZIAS_LINGUA["en"] | GENERICAS
    saida = set()
    for w in palavras(t):
        if w.isdigit():
            saida.add(w)
        elif w in vazias:
            continue
        elif CJK.search(w):
            saida.add(w)
        elif len(w) >= 3:
            saida.add(w[:5])
    return saida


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
SOBRE: dict = {}  # id do vídeo -> o começo da descrição e as tags (de que país o vídeo fala)
FICHA: dict = {}  # id do vídeo -> {"views", "data"}: as views certas e o dia da publicação (AAAAMMDD), da página do vídeo


def ler_video(vid: str) -> None:
    """A língua do áudio, a descrição, as tags, as views e o dia da publicação, numa consulta por vídeo, guardados
    durante a rodada."""
    r = yt(["--skip-download", "--no-warnings", "--print", "%(language)s", "--print", "%(description)j", "--print", "%(tags)j",
            "--print", "%(view_count)s", "--print", "%(upload_date)s", f"https://www.youtube.com/watch?v={vid}"])
    linhas = [] if r.returncode else (r.stdout or "").strip().splitlines()[-5:]
    audio, desc, tags, views, data = linhas if len(linhas) == 5 else ("", "null", "null", "", "")
    FICHA[vid] = {"views": int(views) if views.strip().isdigit() else None,
                  "data": data.strip() if re.fullmatch(r"\d{8}", data.strip()) else None}

    def ler(x):
        try:
            return json.loads(x)
        except json.JSONDecodeError:
            return None
    desc, tags = ler(desc), ler(tags)
    AUDIO.setdefault(vid, "" if audio.strip() in ("NA", "None") else audio.strip().lower())
    texto = " ".join(desc.split())[:240] if isinstance(desc, str) else ""
    SOBRE[vid] = texto + (f" · tags: {', '.join(map(str, tags[:8]))}" if isinstance(tags, list) and tags else "")


def lingua_audio(vid: str) -> str:
    """A língua do áudio, como o YouTube informa."""
    if vid not in AUDIO:
        ler_video(vid)
    return AUDIO[vid]


def sobre(vid: str) -> str:
    if vid not in SOBRE:
        ler_video(vid)
    return SOBRE[vid]


def ficha(vid: str) -> dict:
    """As views e o dia da publicação, pela página do vídeo (a busca não traz a data, e as views da busca na língua do
    país podem vir erradas: na interface em francês, "19 k" já veio como 19)."""
    if vid not in FICHA:
        ler_video(vid)
    return FICHA[vid]


def quantas(comuns: set[str]) -> int:
    """Quantas palavras há nos pares de letras do japonês e do coreano: os pares encadeados ("駐車" + "車場", de "駐車場")
    são uma palavra só. Contados como duas, um vídeo que só dizia "estacionamento" entrava como do tema (19/12/2026)."""
    pares = [w for w in comuns if CJK.search(w)]
    return len(comuns) - sum(any(o != w and o[-1] == w[0] for o in pares) for w in pares)


def do_tema(t: str, lingua: str, buscas: list[str], titulo: str | None = None) -> bool:
    """Cobre 60% de uma busca, ou divide 2 palavras com o conjunto das buscas (uma delas, pelo menos, não é número):
    as buscas dizem a mesma promessa com palavras diferentes ("58 años y en la ruina", "58 años sin ahorros")."""
    qs = [q for q in buscas if q != titulo]
    if any(cobre(q, t, lingua) for q in qs):
        return True
    comum = chaves(t, lingua) & set().union(*(chaves(q, lingua) for q in qs)) if qs else set()
    return quantas(comum) >= 2 and any(not w.isdigit() for w in comum)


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
            if a and lingua_base(a) != lingua:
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
    canais_mil = {e.get("channel_id") for e in tema if e.get("channel_id") and (e.get("view_count") or 0) >= 1000}
    grandes = None
    if cache is not None:  # só com --detalhe, quando os canais já foram lidos
        grandes = sum(1 for c in canais if (canal(c, cache)["inscritos"] or 0) >= 100_000)
    return {"lidos": len(unicos), "fora": sum(m == "x" for m, _ in marcas.values()), "tema": len(tema),
            "soma": sum(views), "maior": max(views, default=0), "canais": len(canais), "canais_mil": len(canais_mil), "grandes": grandes,
            "parecidos": [unicos[v] for v, (m, _) in marcas.items() if m == "≈"],
            "mil": sum(v >= 1000 for v in views), "nota": nota(sum(v >= 1000 for v in views), sum(views), max(views, default=0))}


def resumo(m: dict) -> str:
    g = f", {m['grandes']} com 100 mil inscritos ou mais" if m["grandes"] else ""
    return (f"concorrência {m['nota']}: {m['tema']} vídeo(s) do tema, {m['mil']} com mil views ou mais (maior {k(m['maior'])}, soma {k(m['soma'])}), "
            f"{m['canais']} canal(is), {m['canais_mil']} com vídeo do tema de mil views ou mais{g}; {m['fora']} não conta(m) (outra língua ou o original dublado)")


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
              lingua: str | None = None, titulo: str | None = None, titulo_original: str | None = None,
              so_titulo: bool = False) -> tuple[list, dict]:
    """Roda as buscas (e o título traduzido inteiro), marca cada resultado e mostra as tabelas. so_titulo: busca só o
    título traduzido (a primeira etapa do paises), mas marca pelas buscas também."""
    pedidos = ([] if so_titulo and titulo else list(buscas)) + ([titulo] if titulo and titulo not in buscas else [])
    if so_titulo and titulo in buscas:
        pedidos = [titulo]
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
    if ops.get("--json"):  # para o motor (bin/variedade.mjs semear): a lista, sem a tabela
        print(json.dumps({"id": c["id"], "nome": c["nome"], "handle": c["handle"], "videos": [
            {"id": vid, "titulo": v["titulo"], "views": v["views"], "ts": v["ts"], "dur": v["dur"]} for vid, v in c["videos"].items()]},
            ensure_ascii=False))
        return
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
    args = ["-J", "--skip-download", "--no-warnings", *(extra or []), f"https://www.youtube.com/watch?v={vid}"]
    for tentativa in range(3):
        r = yt(args)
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


def achar_legenda(d: dict, vid: str) -> tuple[str, str, str]:
    """(fonte, chave, VTT) da legenda do autor na língua do vídeo ou, sem ela, da automática original."""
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
    return fonte, chave_leg, baixar_texto(url)


def cabecalho_legenda(d: dict, vid: str, fonte: str, chave: str) -> str:
    return (f"# {d.get('title')}\n{d.get('channel')} · {k(d.get('view_count'))} views · {mmss(d.get('duration'))} · "
            f"publicado em {d.get('upload_date') or '?'} · https://www.youtube.com/watch?v={vid}\nLegenda {fonte} ({chave}).\n\n")


def legenda(args: list[str]) -> None:
    """O texto falado de um vídeo: a legenda do autor na língua do vídeo ou, sem ela, a automática original."""
    soltos, ops = opcoes(args, ("--saida",))
    vid = id_video(soltos[0])
    d = info_video(vid)
    fonte, chave, vtt = achar_legenda(d, vid)
    escrever(cabecalho_legenda(d, vid, fonte, chave) + vtt_para_texto(vtt), ops)


def picos_repetidos(mapa: list[dict] | None, n: int = 5, longe: float = 45.0) -> list[dict]:
    """Os trechos mais repetidos (o gráfico que o YouTube mostra na barra, só em vídeo com muitas views): os n maiores
    picos, longe um do outro. O começo sai: todo mundo passa por ele, e o pico ali não diz nada."""
    if not mapa:
        return []
    fim = mapa[-1]["end_time"]
    picos: list[dict] = []
    for x in sorted((x for x in mapa if x["start_time"] > max(20.0, fim * 0.04)), key=lambda x: -x["value"]):
        if len(picos) < n and all(abs(x["start_time"] - p["em"]) > longe for p in picos):
            picos.append({"em": round(x["start_time"]), "forca": round(x["value"], 2)})
    return sorted(picos, key=lambda p: p["em"])


def trecho_em(vtt: str, em: float, antes: int = 25, depois: int = 15) -> str:
    """O que se fala em volta de um instante (o pico vem logo depois do que fez a pessoa voltar)."""
    partes = re.findall(r"\[(\d+):(\d\d)\] (.*)", vtt_para_texto(vtt, 5))
    return " ".join(t.strip() for m, s, t in partes if em - antes <= int(m) * 60 + int(s) <= em + depois)


def modelo(args: list[str]) -> None:
    """O vídeo modelado, para o estudo da estrutura (docs/ESTRUTURA.md): grava na pasta do vídeo o modelo.txt (a
    legenda, a mesma do comando legenda) e o modelo-dados.json (duração, língua, capítulos e os trechos mais repetidos)."""
    soltos, ops = opcoes(args, ("--pasta",))
    vid = id_video(soltos[0])
    pasta = Path(ops.get("--pasta") or ".")
    d = info_video(vid)
    fonte, chave, vtt = achar_legenda(d, vid)
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "modelo.txt").write_text(cabecalho_legenda(d, vid, fonte, chave) + vtt_para_texto(vtt), encoding="utf-8")
    dados = {"id": vid, "titulo": d.get("title"), "canal": d.get("channel"), "views": d.get("view_count"), "duracao": d.get("duration"),
             "lingua": (d.get("language") or chave).split("-")[0].lower(), "legenda": f"{fonte} ({chave})",
             "capitulos": [{"em": round(c["start_time"]), "titulo": c.get("title")} for c in d.get("chapters") or []],
             "repetidos": [{**p, "trecho": trecho_em(vtt, p["em"])} for p in picos_repetidos(d.get("heatmap"))]}
    (pasta / "modelo-dados.json").write_text(json.dumps(dados, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{dados['titulo']} ({dados['canal']}, {k(dados['views'])} views, {mmss(dados['duracao'])})")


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
    """Título livre primeiro; entre os iguais, a nota (o RPM dividido pela concorrência); no empate, o RPM."""
    return sorted(linhas, key=lambda x: (estado_titulo(x), -nota_final(x.get("rpm", 0), x.get("canais_mil", 0)), x["pos"]))


def linguas_do_motor() -> list[dict]:
    """motor/garimpo/linguas.json: os idiomas, do RPM maior para o menor."""
    return json.loads((MOTOR_GARIMPO / "linguas.json").read_text(encoding="utf-8"))["ordem"]


def us(v) -> str:
    return f"{v:.2f}".replace(".", ",") if isinstance(v, (int, float)) else "?"


def idiomas(args: list[str]) -> None:
    """Confere o mesmo hit em cada idioma de linguas.json e ordena os países: título livre primeiro; entre os livres, a
    nota (o RPM dividido pela concorrência, os canais do nicho no país).

    buscas.json: {"titulo": "<título original>", "de": {"titulo": "<título traduzido>", "buscas": ["…", "…"]}, …}
    (a forma antiga, "de": ["…", "…"], ainda vale, mas sem o título traduzido o título não é conferido nesse idioma).
    Quem decide se o país está livre é quem lê (a regra: a versão daquele país já publicada tira o país se pegou, com 10
    mil views ou mais; com menos e mais de 7 dias, não pegou; com menos e até 7 dias, o dono decide. A cópia na mesma
    língua sobre outro país não tira, nem tema igual com título bem diferente). O script busca,
    marca o que parece o título e mede o tema. Só o país principal de cada língua; os outros são do comando paises.
    """
    soltos, ops = opcoes(args, ("--janela", "--original", "--top", "--saida"))
    pedidos = json.loads(Path(soltos[0]).read_text(encoding="utf-8"))
    ordem = linguas_do_motor()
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
        linhas.append({"pos": pos, "lingua": lingua, "titulo": titulo, "rpm": lingua.get("rpm", 0), **m})

    ranking = ordenar(linhas)
    estado = estado_titulo
    print("\n=== Ranking: título livre primeiro; entre os livres, a nota: o RPM (US$ por mil views) dividido pela concorrência"
          " (sem canal do nicho, o RPM inteiro; com 3, a metade; com 6, um terço)")
    rotulo = {0: "título livre", 1: "título não conferido", 2: "título ≈ parecido"}
    for i, x in enumerate(ranking, 1):
        print(f"{i}. {x['lingua']['codigo']} · {x['lingua']['pais']:<14} {rotulo[estado(x)]:<20} RPM {us(x['rpm'])} · "
              f"nota {us(nota_final(x['rpm'], x['canais_mil']))} · {resumo(x)}")
        for e in x["parecidos"]:
            print(f"     ≈ {k(e.get('view_count'))} views · {e.get('channel') or '?'} · https://www.youtube.com/watch?v={e['id']} · {e.get('title')}")
    print("\nO ≈ é parecido pelas palavras, não certeza: se for o mesmo título traduzido, sobre este país ou sem país nenhum,"
          " o país está tomado se a cópia pegou (10 mil views ou mais); com menos e mais de 7 dias, não pegou e não tira; com"
          " menos e até 7 dias, o dono decide. Cópia sobre outro país não tira, nem tema igual com título bem diferente. Na"
          " dúvida, abra o link.")
    if ops.get("--saida"):
        Path(ops["--saida"]).write_text(json.dumps([{"lingua": x["lingua"]["codigo"], "pais": x["lingua"]["pais"],
            "titulo": rotulo[estado(x)], "nota": x["nota"], "tema": x["tema"], "mil": x["mil"], "maior": x["maior"], "soma": x["soma"],
            "canais": x["canais"], "canais_mil": x["canais_mil"], "rpm": x["rpm"], "nota_final": nota_final(x["rpm"], x["canais_mil"]),
            "grandes": x["grandes"], "fora": x["fora"],
            "parecidos": [{"id": e["id"], "titulo": e.get("title"), "views": e.get("view_count"), "canal": e.get("channel")}
                          for e in x["parecidos"]]} for x in ranking], ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"ranking -> {ops['--saida']}")


# --- Países de um hit, com o agente "paises" (10/12/2026) ------------------------------------------------------------
# Pedido do dono: "um agente que cuida da checagem do garimpo". Vale a regra da casa, a mesma do checador de fatos: o
# agente faz o que pede leitura (traduzir o título, escrever as buscas, dizer se cada ≈ é o mesmo título e de que país
# ele fala) e este código confere o que dá para conferir sem modelo. Tudo fica em <pasta>/paises/<id do hit>/:
#   hit.json       o código: título, canal, língua do áudio e os países a conferir (os códigos de linguas.json)
#   buscas.json    o agente: {"pais_do_hit": "Estados Unidos",
#                             "de": {"titulo": {"Alemanha": "…", "Áustria": "…"}, "buscas": ["…", "…", "…"]},
#                             "fr": {"titulo": "<sem país: o mesmo em todos>", "buscas": […]}, …}
#   idiomas.json   o código: as buscas de cada país, cada resultado com a marca dele, e a nota de concorrência
#   paises.json    o agente, por língua: {"rodada": "<a do idiomas.json>",
#                             "de": {"copias": [{"id": "…", "pais": "Alemanha", "motivo": "…"}],
#                                    "descartados": [{"id": "…", "motivo": "…"}], "nota": "…"}, "fr": {…}}
#   paises.md e resultado.json   o código: o ranking dos países e o link de cada cópia e de cada ≈ descartado
# Conta o país, não só a língua (regra do dono, 17/12/2026: "o título é direcionado para um país x e a gente faz uma
# versão para um país y: 'aposentados vivendo nos Estados Unidos', a nossa adaptação fica 'aposentados vivendo na
# Irlanda'"): quem diz se o país está livre é o código, pelo país de cada cópia. A cópia sobre o país tira o país; a que
# não fala de país nenhum serve para todos e tira todos os da língua; a que fala de outro país não tira: 🟡, o dono
# decide. Por isso a língua do hit também entra, sem o país dele.
# A cópia que não pegou (regra do dono, 21/12/2026): toda cópia é citada, com quaisquer views, mas só a que pegou tira o
# país. Cópia pequena de alguém não impediu a seguinte de estourar, na mesma língua, mais de uma vez. Com PEGOU views ou
# mais, tira (🔴). Com menos e mais de CEDO_DIAS dias, não pegou e não tira (vai na linha do país). Com menos e até
# CEDO_DIAS dias, ou sem a data, ainda não dá para saber: 🟡 "a ver", o dono decide. As views e a data são as da página do
# vídeo, no dia da conferência.
ESTADOS = ("livre", "tomado")  # o que o agente pode escrever no "estado" da língua (pela regra antiga: a cópia tira)
A_VER = "a ver"
PEGOU = 10_000
CEDO_DIAS = 7
# A procura (21/12/2026): língua sem concorrente pode ser língua sem público. Com um vídeo do tema de PROCURA views ou
# mais na língua (≈ ou +, nas buscas do tema), "com procura"; sem nenhum, "sem prova". Entre os livres, os com procura vêm
# primeiro; entre eles, a nota (o RPM dividido pela concorrência).
PROCURA = 10_000
NENHUM = "nenhum"
NAO_MEDIDO_PAISES = ["se a tradução é a melhor para ir ao ar",
                     "se cada ≈ descartado é mesmo outro título, e de que país cada cópia fala (quem diz é o agente; o link está no paises.md)",
                     "vídeo com o título traduzido que as buscas não trouxeram",
                     "a concorrência em cada país da mesma língua: ela é medida uma vez por língua (no YouTube, a busca com o país "
                     "trocado traz quase os mesmos vídeos)",
                     "o RPM do nicho (o de linguas.json é a média de todos os nichos, de pagamentos informados por criadores)",
                     "o tamanho do público de cada país: país pequeno tem menos concorrência e também menos gente para assistir",
                     f"se a cópia que não pegou vai pegar depois (a régua, {PEGOU // 1000} mil views e {CEDO_DIAS} dias, é a do "
                     "dono, ainda não medida nos nossos canais)",
                     "a procura de cada país: ela é medida uma vez por língua, pelo maior vídeo do tema que as buscas trouxeram"]
APELIDO_PAIS = {"eua": "estados unidos", "usa": "estados unidos", "estados unidos da america": "estados unidos", "holanda": "paises baixos",
                "inglaterra": "reino unido", "gra-bretanha": "reino unido", "escocia": "reino unido", "pais de gales": "reino unido",
                "coreia": "coreia do sul", "republica tcheca": "tchequia"}


def nome_pais(p) -> str:
    """"Áustria" -> "austria"; "EUA" -> "estados unidos"."""
    t = unicodedata.normalize("NFKD", str(p or "").strip().lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return APELIDO_PAIS.get(t, t)


def paises_da_copia(c: dict) -> list[str]:
    """O campo "pais" de uma cópia: um país, uma lista deles ou "nenhum"."""
    v = c.get("pais")
    return [nome_pais(p) for p in (v if isinstance(v, list) else re.split(r",|/| e ", str(v or ""))) if nome_pais(p)]


def alvos_do_motor() -> list[dict]:
    """Os países de linguas.json, cada um com o código dele ("de" = Alemanha, "de-AT" = Áustria), do RPM maior para o menor."""
    alvos = []
    for l in linguas_do_motor():
        alvos.append({c: l[c] for c in ("codigo", "nome", "pais", "rpm")})
        alvos += [{"codigo": o["codigo"], "nome": l["nome"], "pais": o["pais"], "rpm": o["rpm"]} for o in l.get("outros", [])]
    return sorted(alvos, key=lambda a: -a["rpm"])


def por_lingua(codigos: list[str]) -> dict[str, list[str]]:
    """["de", "de-AT", "fr"] -> {"de": ["de", "de-AT"], "fr": ["fr"]}"""
    grupos: dict = {}
    for c in codigos:
        grupos.setdefault(lingua_base(c), []).append(c)
    return grupos


def titulo_do_pais(p: dict, alvo: dict) -> str:
    """O título de um país no buscas.json: {"Alemanha": "…", "Áustria": "…"} ou um texto só, o mesmo em todos."""
    t = p.get("titulo")
    if isinstance(t, dict):
        t = next((v for k_, v in t.items() if nome_pais(k_) == nome_pais(alvo["pais"])), "")
    return t.strip() if isinstance(t, str) else ""


def alvos_do_hit(hit: dict, buscas: dict) -> tuple[list[str], list[str], list[str]]:
    """Os países a conferir sem o do próprio hit, os problemas e os avisos. Na língua do hit, o título já foi publicado:
    para o país dele ou, se não fala de país nenhum, para todos os da língua."""
    codigos, lingua = hit["linguas"], hit.get("lingua") or ""
    mesma = [c for c in codigos if lingua_base(c) == lingua] if lingua else codigos
    if not mesma or not lingua and "pais_do_hit" not in buscas:
        return codigos, [], []
    pais = nome_pais(buscas.get("pais_do_hit"))
    if not pais:
        return codigos, ['falta o "pais_do_hit" no buscas.json: o país de que o vídeo do hit fala, ou "nenhum" (o hit é da mesma '
                         f"língua de {', '.join(mesma)}, e o país dele não se confere)"], []
    alvos = {a["codigo"]: a for a in alvos_do_motor()}
    if pais == NENHUM:
        if not lingua:
            return codigos, [], ["o YouTube não informa a língua do hit, e ele não fala de país nenhum: a língua dele não saiu da conferência"]
        return [c for c in codigos if c not in mesma], [], [f"o hit não fala de país nenhum: o título já serve para {', '.join(mesma)}, que saem"]
    fora = [c for c in mesma if nome_pais(alvos[c]["pais"]) == pais]
    return [c for c in codigos if c not in fora], [], []


def rodada_de(hit: dict, buscas: dict, janela: str, top: int) -> str:
    """A impressão das buscas de uma rodada: mudou uma busca, um título ou um idioma, as buscas são feitas de novo e o
    paises.json da rodada anterior deixa de valer."""
    pedido = {"linguas": hit["linguas"], "janela": janela, "top": top, **{l: buscas.get(l) for l in por_lingua(hit["linguas"])}}
    return hashlib.sha1(json.dumps(pedido, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:12]


def validar_buscas(hit: dict, buscas: dict) -> tuple[list[str], list[str]]:
    """Problemas (o agente conserta) e avisos do buscas.json."""
    prob, avis = [], []
    alvos = {a["codigo"]: a for a in alvos_do_motor()}
    grupos = por_lingua(hit["linguas"])
    for l, codigos in grupos.items():
        p = buscas.get(l)
        if not isinstance(p, dict):
            prob.append(f'{l}: falta no buscas.json ({{"titulo": "<título traduzido>", "buscas": ["…", "…", "…"]}})')
            continue
        titulos = {c: titulo_do_pais(p, alvos[c]) for c in codigos}
        bs = [b.strip() for b in (p.get("buscas") or []) if isinstance(b, str) and b.strip()]
        sem = [alvos[c]["pais"] for c, t in titulos.items() if not t]
        if sem:
            prob.append(f"{l}: sem o título traduzido" + (f" de {', '.join(sem)}" if isinstance(p.get("titulo"), dict) else ""))
        for t in sorted({t for t in titulos.values() if t}):
            if l != "en" and lingua_do_titulo(t, l) == "en":
                prob.append(f'{l}: o título "{t}" parece estar em inglês; traduza como iria ao ar no país')
        if len(bs) < 2:
            prob.append(f"{l}: {len(bs)} busca(s); faça 3, cada uma dizendo a promessa com outras palavras")
        for b in bs:
            if l in ("ja", "ko") and len(b.replace(" ", "")) > 20:
                prob.append(f'{l}: a busca "{b}" tem {len(b.replace(" ", ""))} letras; use até 20 (frase longa traz lixo)')
            elif len(b.split()) > 6:
                prob.append(f'{l}: a busca "{b}" tem {len(b.split())} palavras; use de 2 a 5 (frase longa traz lixo)')
            elif l != "en" and lingua_do_titulo(b, l) == "en":
                prob.append(f'{l}: a busca "{b}" parece estar em inglês; escreva na língua do país')
    for l in buscas:
        if l != "pais_do_hit" and l not in grupos:
            avis.append(f"{l}: fora das línguas deste hit ({', '.join(grupos)}); ignorado")
    return prob, avis


PAUSA = float(os.environ.get("MOTOR_PAUSA_BUSCAS", "5"))  # segundos entre um idioma e outro: menos pedidos seguidos


def medir_lingua(hit: dict, a: dict, pos: int, p: dict, janela: str, top: int, completa: bool) -> dict:
    """Um país do hit. Primeira etapa: só o título traduzido (acha a cópia, se houver). Completa: as buscas do agente
    também (a concorrência do tema), feita uma vez por língua e só onde algum país ficou livre."""
    lingua, titulo = lingua_base(a["codigo"]), titulo_do_pais(p, a)
    print(f"\n=== {a['codigo']} · {a['nome']} ({a['pais']}) · título traduzido: {titulo}"
          f"{'' if completa else ' · só o título'}", flush=True)
    ents, marcas = pesquisar(p["buscas"], janela, top, hit.get("canal_id"), False, {}, lingua, titulo, hit["titulo"],
                             so_titulo=not completa)
    m = concorrencia(ents, marcas)
    unicos = {e["id"]: e for e in ents}
    return {"codigo": a["codigo"], "nome": a["nome"], "pais": a["pais"], "pos": pos, "rpm": a["rpm"],
            "etapa": 2 if completa else 1, "traduzido": titulo, "buscas": p["buscas"],
            **{c: m[c] for c in ("nota", "tema", "mil", "maior", "soma", "canais", "canais_mil", "fora")},
            "resultados": [{"id": v, "titulo": unicos[v].get("title"), "views": unicos[v].get("view_count"),
                            "canal": unicos[v].get("channel"), "marca": mk, "obs": obs, "sobre": sobre(v) if mk == "≈" else ""}
                           for v, (mk, obs) in marcas.items()]}


def medir_paises(hit: dict, buscas: dict, janela: str, top: int, ordem: list[dict], idiomas: dict, gravar,
                 completas: tuple | list = ()) -> None:
    """Mede os países que faltam (primeira etapa) e os de `completas` (as buscas completas), na ordem do RPM, e grava o
    idiomas.json a cada um: se o YouTube recusar no meio, a próxima chamada continua de onde parou. Países da mesma língua
    com o mesmo título (o que não fala de país) dividem a busca."""
    pos = {a["codigo"]: (i, a) for i, a in enumerate(ordem)}
    feitos = {x["codigo"]: x for x in idiomas["linguas"]}
    fila = [c for c in hit["linguas"] if c not in feitos] + [c for c in completas if feitos.get(c, {}).get("etapa", 2) == 1]
    buscou = False
    for c in sorted(fila, key=lambda c: pos[c][0]):
        i, a = pos[c]
        p = buscas[lingua_base(c)]
        igual = None if c in completas else next((x for x in feitos.values() if lingua_base(x["codigo"]) == lingua_base(c)
                                                  and x["traduzido"] == titulo_do_pais(p, a)), None)
        if igual:
            feitos[c] = {**igual, "codigo": c, "pais": a["pais"], "pos": i, "rpm": a["rpm"], "etapa": 1}
        else:
            if buscou:
                time.sleep(PAUSA)
            feitos[c], buscou = medir_lingua(hit, a, i, p, janela, top, c in completas), True
        idiomas["linguas"] = sorted(feitos.values(), key=lambda x: x["pos"])
        gravar("idiomas.json", idiomas)


def juntar(xs: list[dict]) -> dict:
    """Os resultados dos países de uma língua, por vídeo, com a marca mais forte que ele teve."""
    res: dict = {}
    for x in xs:
        for r in x["resultados"]:
            if r["id"] not in res or "≈+·x".index(r["marca"]) < "≈+·x".index(res[r["id"]]["marca"]):
                res[r["id"]] = r
    return res


def idade_copia(r: dict, quando: str | None = None) -> int | None:
    """Dias entre a publicação de um resultado (r["data"], AAAAMMDD) e o dia em que as views dele foram lidas."""
    d = str(r.get("data") or "")
    if not re.fullmatch(r"\d{8}", d):
        return None
    try:
        ref = date.fromisoformat(str(r.get("lido") or quando or "")[:10])
    except ValueError:
        ref = date.today()
    return max((ref - date(int(d[:4]), int(d[4:6]), int(d[6:]))).days, 0)


def situacao_copia(r: dict, quando: str | None = None) -> str:
    """"pegou" (tira o país), "não pegou" (menos de PEGOU views com mais de CEDO_DIAS dias: não tira) ou A_VER (menos de
    PEGOU views e até CEDO_DIAS dias, ou sem a data ou sem as views: o dono decide)."""
    v, idade = r.get("views"), idade_copia(r, quando)
    if v is not None and v >= PEGOU:
        return "pegou"
    return "não pegou" if v is not None and idade is not None and idade > CEDO_DIAS else A_VER


def ler_copias(idiomas: dict, paises: dict) -> bool:
    """As views e a data de cada cópia citada que a busca deu com menos de PEGOU views, pela página do vídeo (uma consulta
    por cópia, uma vez só: fica no idiomas.json, com o dia). Devolve se mudou alguma coisa."""
    mudou, hoje = False, date.today().isoformat()
    for x in idiomas["linguas"]:
        d = paises.get(lingua_base(x["codigo"]))
        citadas = {c.get("id") for c in (d.get("copias") or []) if isinstance(c, dict)} if isinstance(d, dict) else set()
        for r in x["resultados"]:
            if r["id"] not in citadas or r.get("lido") or (r.get("views") or 0) >= PEGOU:
                continue
            f = ficha(r["id"])
            r.update({"views": f["views"] if f["views"] is not None else r.get("views"), "data": f["data"], "lido": hoje})
            mudou = True
    return mudou


def conferir_paises(idiomas: dict, paises: dict) -> dict:
    """Confere o paises.json do agente contra o idiomas.json da rodada e diz que países estão livres. Sem modelo: todo ≈
    decidido, todo vídeo citado está nos resultados daquela língua, toda cópia diz o país dela, nenhuma é de outra língua
    nem o original, a rodada é a das buscas atuais. O estado de cada país sai do país das cópias."""
    prob, avis = [], []
    if paises.get("rodada") != idiomas.get("rodada"):
        prob.append(f'a "rodada" do paises.json ({paises.get("rodada")}) não é a das buscas atuais ({idiomas.get("rodada")}): '
                    "decida de novo com os resultados atuais")
    motor = {a["codigo"]: a for a in alvos_do_motor()}
    conhecidos = {nome_pais(a["pais"]) for a in motor.values()} | {NENHUM}
    grupos: dict = {}
    for x in idiomas["linguas"]:
        grupos.setdefault(lingua_base(x["codigo"]), []).append(x)
    linhas, linguas = [], {}
    for l, xs in grupos.items():
        d = paises.get(l)
        if not isinstance(d, dict):
            prob.append(f"{l}: falta no paises.json")
            continue
        if d.get("estado") is not None and d["estado"] not in ESTADOS:
            prob.append(f'{l}: estado "{d["estado"]}" não existe (quem diz livre ou tomado é o código; tire o "estado")')
            continue
        res = juntar(xs)
        copias = [c for c in (d.get("copias") or []) if isinstance(c, dict)]
        desc = [c for c in (d.get("descartados") or []) if isinstance(c, dict)]
        for c in copias + desc:
            if c.get("id") not in res:
                prob.append(f"{l}: o vídeo {c.get('id')} não está nos resultados das buscas desta língua; cite o id que a lista mostra")
        for c in desc:
            if len((c.get("motivo") or "").strip()) < 8:
                prob.append(f"{l}: o descarte de {c.get('id')} não diz o motivo (o título dele e por que é outro)")
        for i in {c.get("id") for c in copias} & {c.get("id") for c in desc}:
            prob.append(f"{l}: o vídeo {i} está em copias e em descartados")
        for c in copias:
            r = res.get(c.get("id"))
            if r and r["marca"] == "x":
                prob.append(f"{l}: o vídeo {r['id']} não conta nesta língua ({r['obs'] or 'marcado x'}); ele não é cópia")
            ps = paises_da_copia(c)
            if not ps:
                prob.append(f'{l}: a cópia {c.get("id")} não diz o país de que ela fala ("pais": "<país>", ou "nenhum" quando não fala de país)')
            for p in ps:
                if p not in conhecidos:
                    avis.append(f'{l}: a cópia {c.get("id")} fala de "{c["pais"]}", que não está em linguas.json; confira a grafia')
        decididos = {c.get("id") for c in copias + desc}
        for r in res.values():
            if r["marca"] == "≈" and r["id"] not in decididos:
                prob.append(f'{l}: o ≈ {r["id"]} ("{r["titulo"]}") ficou sem decisão; cite em "copias", com o país dele, '
                            'ou em "descartados", com o motivo')
        quando = idiomas.get("data")
        com = lambda cs: [{**{k_: res[c["id"]][k_] for k_ in ("id", "titulo", "views", "canal", "marca")}, "motivo": c.get("motivo", ""),
                           "idade": idade_copia(res[c["id"]], quando), "situacao": situacao_copia(res[c["id"]], quando),
                           **({"pais": c["pais"]} if c.get("pais") else {})} for c in cs if c.get("id") in res]
        medida = next((x for x in xs if x.get("etapa", 2) == 2), None)  # idiomas.json de antes de 17/12/2026: sem etapa, tudo medido
        linguas[l] = {"copias": com(copias), "descartados": com(desc), "nota": d.get("nota") or ""}
        estados = set()
        for x in xs:
            tira = com([c for c in copias if {nome_pais(x["pais"]), NENHUM} & set(paises_da_copia(c))])
            estados.add("tomado" if tira else "livre")  # pela regra antiga, a que o agente pode escrever
            so = lambda s: [c for c in tira if c["situacao"] == s]
            estado = "tomado" if so("pegou") else A_VER if so(A_VER) else "livre"
            m = medida or x
            rpm = x["rpm"] if x.get("rpm") is not None else motor.get(x["codigo"], {}).get("rpm", 0)
            canais = m.get("canais_mil", m["canais"])
            ids_tira = {c["id"] for c in tira}
            linhas.append({**{c: x[c] for c in ("codigo", "nome", "pais", "pos", "traduzido", "buscas")},
                           **{c: m[c] for c in ("nota", "tema", "mil", "maior", "soma", "canais")},
                           "lingua": l, "canais_mil": canais, "rpm": rpm, "etapa": 2 if medida else 1,
                           "pontos": nota_final(rpm, canais) if estado != "tomado" and medida else None, "estado": estado,
                           "procura": m["maior"] >= PROCURA if medida else None,
                           "copias": so("pegou"), "a_ver": so(A_VER), "nao_pegou": so("não pegou"),
                           "outro_pais": com([c for c in copias if c.get("id") not in ids_tira])})
        if d.get("estado") and d["estado"] not in estados and all(paises_da_copia(c) for c in copias):
            prob.append(f'{l}: "{d["estado"]}" não bate com o país das cópias citadas' +
                        ("" if copias else ': cite em "copias" o vídeo com o título traduzido e o país dele'))
    for l in paises:
        if l != "rodada" and l not in grupos:
            if lingua_base(l) in grupos:
                prob.append(f'"{l}" é um país; a decisão é por língua: ponha em "{lingua_base(l)}", com o "pais" em cada cópia')
            else:
                avis.append(f"{l}: fora das línguas desta rodada; ignorado")
    ordem = {"livre": 0, A_VER: 1, "tomado": 2}
    ranking = sorted(linhas, key=lambda x: (ordem[x["estado"]], x["procura"] is not True, -(x["pontos"] or 0), x["pos"]))
    return {"ok": not prob, "problemas": prob, "avisos": avis, "ranking": ranking, "linguas": linguas,
            "livres": sum(x["estado"] == "livre" for x in linhas), "a_ver": sum(x["estado"] == A_VER for x in linhas),
            "nao_medido": NAO_MEDIDO_PAISES}


def link(vid: str) -> str:
    return f"https://www.youtube.com/watch?v={vid}"


def relatorio_paises(hit: dict, idiomas: dict, r: dict, hoje: str) -> str:
    data = hit.get("data") or ""
    data = f"{data[:4]}-{data[4:6]}-{data[6:]}" if len(data) == 8 else data or "?"
    tema = lambda x: f"{x['tema']} vídeo(s) do tema, maior {k(x['maior'])}"
    cita = lambda cs: ", ".join(f"[{c['id']}]({link(c['id'])})" for c in cs)
    nome = lambda c: ", ".join(c["pais"]) if isinstance(c.get("pais"), list) else c.get("pais") or "?"
    cita_outros = lambda cs: "; ".join(f"{p}: {cita([c for c in cs if nome(c) == p])}" for p in dict.fromkeys(map(nome, cs)))
    dias = lambda c: f"em {c['idade']} dia(s)" if c.get("idade") is not None else "sem a data"
    cita_idade = lambda cs: ", ".join(f"[{c['id']}]({link(c['id'])}), {k(c['views'])} views {dias(c)}" for c in cs)
    partes = [f"# Países: {hit['titulo']}", "",
              f"[{hit['titulo']}]({link(hit['id'])}) · {hit.get('canal') or '?'} · {k(hit.get('views'))} views · publicado em {data}"
              f" · áudio: {hit.get('lingua') or '?'}" + (f" · fala de: {hit['pais']}" if hit.get("pais") else ""), "",
              f"Conferido em {hoje}: as buscas são do código (janela: {idiomas['janela']}, {idiomas['top']} resultados por busca), "
              "cada ≈ foi decidido pelo agente `paises`, com o país de que cada cópia fala, e o código conferiu as decisões. "
              f"Conta o país, não só a língua, e só a cópia que pegou tira: 🔴 já fizeram a versão deste país (ou uma que não "
              f"fala de país nenhum) e ela passou de {k(PEGOU)} views; 🟡 a ver: a cópia tem menos que isso e até {CEDO_DIAS} "
              f"dias (ou sem a data), ainda não dá para saber, e o dono decide; 🟡 livre, mas há cópia na língua sobre outro "
              f"país (o dono decide); 🟢 livre. A cópia com menos de {k(PEGOU)} views e mais de {CEDO_DIAS} dias não pegou: "
              "não tira, e vai na linha do país. As views e a data de cada cópia pequena vêm da página do vídeo. O título de "
              "cada país foi buscado; as buscas do tema, uma vez por língua, só onde o país não está tomado. Procura: com "
              f"procura quando a língua tem um vídeo do tema de {k(PROCURA)} views ou mais; sem prova quando não tem (língua "
              "sem concorrente pode ser língua sem público). Livre primeiro, e entre os livres os com procura; depois, a nota: "
              "o RPM dividido pela concorrência, os canais do nicho na língua com vídeo do tema de mil views ou mais (sem "
              "canal, o RPM inteiro; com 3, a metade; com 6, um terço). RPM em US$ por mil views, média de todos os nichos "
              "(`motor/garimpo/linguas.json`, com a fonte).", "",
              "| # | País | Título traduzido | Título | Procura | Canais do nicho | RPM | Nota |", "|---|---|---|---|---|---|---|---|"]
    for i, x in enumerate(r["ranking"], 1):
        estado = (f"🔴 tomado: {cita(x['copias'])}" if x["estado"] == "tomado" else
                  f"🟡 a ver, cópia nova ou sem a data: {cita_idade(x['a_ver'])}" if x["estado"] == A_VER else
                  f"🟡 livre, com cópia sobre outro país ({cita_outros(x['outro_pais'])})" if x["outro_pais"] else "🟢 livre")
        if x["estado"] != "tomado" and x.get("nao_pegou"):
            estado += f" · cópia que não pegou: {cita_idade(x['nao_pegou'])}"
        procura = ("—" if x.get("procura") is None or x["estado"] == "tomado" else
                   f"com procura (maior do tema: {k(x['maior'])})" if x["procura"] else f"sem prova (maior do tema: {k(x['maior'])})")
        canais = f"{x['canais_mil']} ({x['nota']}: {tema(x)})" if x["pontos"] is not None else "—"
        partes.append(f"| {i} | {x['pais']} ({x['codigo']}) | {x['traduzido']} | {estado} | {procura} | {canais} | {us(x['rpm'])} | "
                      f"{us(x['pontos']) if x['pontos'] is not None else '—'} |")
    fala = lambda c: f"fala de: {nome(c)} · " if c.get("pais") else ""
    for titulo, chave in (("Cópias, com o país de cada uma", "copias"), ("Parecidos (≈) que o agente descartou", "descartados")):
        itens = [(l, c) for l, d in r["linguas"].items() for c in d[chave]]
        if itens:
            partes += ["", f"## {titulo}", ""]
            situ = lambda c: ("" if chave != "copias" else "pegou · " if c["situacao"] == "pegou" else f"{c['situacao']} ({dias(c)}) · ")
            partes += [f"- {l}: [{c['titulo']}]({link(c['id'])}) · {k(c['views'])} views · {c['canal'] or '?'} · {fala(c)}{situ(c)}{c['motivo']}"
                       for l, c in itens]
    notas = [(l, d["nota"]) for l, d in r["linguas"].items() if d["nota"]]
    if notas:
        partes += ["", "## Notas do agente", ""] + [f"- {l}: {n}" for l, n in notas]
    buscas = {x["lingua"]: x["buscas"] for x in r["ranking"]}
    partes += ["", "## Buscas feitas", ""] + [f"- {l}: " + " · ".join(f'"{b}"' for b in bs) for l, bs in buscas.items()]
    partes += ["", f"Não medido: {'; '.join(r['nao_medido'])}."]
    return "\n".join(partes) + "\n"


def lista_para_decidir(idiomas: dict, so: list | None = None) -> None:
    """O que o agente decide, por língua: os ≈ (todos precisam de decisão, com a descrição para achar o país) e os + (o
    mesmo título pode vir sem ≈)."""
    grupos: dict = {}
    for x in idiomas["linguas"]:
        grupos.setdefault(lingua_base(x["codigo"]), []).append(x)
    for l, xs in grupos.items():
        if so is not None and l not in so:
            continue
        m = next((x for x in xs if x.get("etapa", 2) == 2), None)
        medida = (f"concorrência {m['nota']} ({m['tema']} do tema, maior {k(m['maior'])})" if m
                  else "buscado só o título (as buscas do tema vêm depois, se algum país ficar livre)")
        print(f"\n{l} · {medida}")
        for x in xs:
            print(f"   {x['pais']}: {x['traduzido']}")
        decidir = [r for r in juntar(xs).values() if r["marca"] in "≈+"]
        if not decidir:
            print("   nenhum vídeo do tema")
        for r in sorted(decidir, key=lambda r: r["marca"] != "≈"):
            obs = f" ({r['obs']})" if r["obs"] else ""
            print(f"   {r['marca']} {r['id']} · {k(r['views'])} views · {r['canal'] or '?'} · {r['titulo']}{obs}")
            if r.get("sobre"):
                print(f"       descrição: {r['sobre']}")
    print(f'\nrodada: {idiomas["rodada"]}  (vai no paises.json: {{"rodada": "{idiomas["rodada"]}", "<língua>": '
          '{"copias": [{"id", "pais", "motivo"}], "descartados": [{"id", "motivo"}]}})')


def paises(args: list[str]) -> None:
    """Os países de um hit, com o agente "paises": cada chamada faz a etapa seguinte e diz o que falta."""
    soltos, ops = opcoes(args, ("--pasta", "--linguas", "--janela", "--top"))
    if not soltos:
        sys.exit("Uso: garimpo.py paises <id ou link do hit> [--pasta <dir>] [--linguas de,fr-CH | todos] [--janela ano] [--top 8]")
    vid = id_video(soltos[0])
    pasta = (Path(ops["--pasta"]).expanduser() if ops.get("--pasta") else PASTA) / "paises" / vid
    pasta.mkdir(parents=True, exist_ok=True)
    ler = lambda nome: json.loads((pasta / nome).read_text(encoding="utf-8"))
    gravar = lambda nome, d: (pasta / nome).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    ordem = alvos_do_motor()
    codigos = [a["codigo"] for a in ordem]

    # 1. o hit (lido uma vez); --linguas troca os países a conferir
    hit = ler("hit.json") if (pasta / "hit.json").exists() else None
    if not hit:
        d = info_video(vid)
        hit = {"id": vid, "titulo": d.get("title") or "", "canal": d.get("channel"), "canal_id": d.get("channel_id"),
               "lingua": lingua_base(d.get("language") or ""), "views": d.get("view_count"), "data": d.get("upload_date")}
        hit["linguas"] = codigos
    if ops.get("--linguas"):
        pedidas = [x.strip().lower() for x in str(ops["--linguas"]).split(",") if x.strip()]
        fora = [x for x in pedidas if x not in [c.lower() for c in codigos] + ["todos"]]
        if fora:
            sys.exit(f"Fora de motor/garimpo/linguas.json: {', '.join(fora)} (há: {', '.join(codigos)})")
        hit["linguas"] = [c for c in codigos if "todos" in pedidas or c.lower() in pedidas]
    gravar("hit.json", hit)
    print(f"Hit: {hit['titulo']}\n{link(vid)} · {hit.get('canal') or '?'} · {k(hit.get('views'))} views · áudio: {hit.get('lingua') or '?'}")
    nomes = {a["codigo"]: a["pais"] for a in ordem}
    grupos = por_lingua(hit["linguas"])
    print("Países a conferir: " + "; ".join(f"{l} = {', '.join(nomes[c] for c in cs)}" for l, cs in grupos.items()))
    if hit.get("lingua") in grupos:
        print(f'O hit é em "{hit["lingua"]}": o país de que ele fala vai em "pais_do_hit" e não se confere.')
    print(f"Pasta: {pasta}")

    # 2. as buscas do agente
    if not (pasta / "buscas.json").exists():
        exemplo = {"pais_do_hit": "<país ou nenhum>",
                   **{l: {"titulo": {nomes[c]: f"<título para {nomes[c]}>" for c in cs} if len(cs) > 1 else "<título traduzido>",
                          "buscas": ["<busca curta>", "<outra>", "<mais uma>"]} for l, cs in list(grupos.items())[:3]}}
        print(f"\nFalta o buscas.json do agente, nesta pasta, com {', '.join(grupos)}:\n{json.dumps(exemplo, ensure_ascii=False)}")
        sys.exit(2)
    try:
        buscas = ler("buscas.json")
    except json.JSONDecodeError as erro:
        print(f"\nO buscas.json não é um JSON válido: {erro}")
        sys.exit(3)
    codigos_hit, prob, avis = alvos_do_hit(hit, buscas)
    hit = {**hit, "linguas": codigos_hit, "pais": buscas.get("pais_do_hit")}  # sem o país do próprio hit; o hit.json não muda
    if not hit["linguas"]:
        print("\nO título já é do país pedido (é o próprio hit, ou ele não fala de país nenhum): tomado.")
        sys.exit(1)
    p2, a2 = validar_buscas(hit, buscas)
    prob, avis = prob + p2, avis + a2
    for a in avis:
        print(f"aviso: {a}")
    if prob:
        print(f"\n{len(prob)} problema(s) no buscas.json (conserte e rode de novo):")
        for p in prob:
            print(f"  - {p}")
        sys.exit(3)

    # 3. a primeira etapa: o título traduzido em cada idioma (de novo só quando o pedido muda; continua de onde parou)
    janela, top = ops.get("--janela", "ano"), int(ops.get("--top", 8))
    rodada = rodada_de(hit, buscas, janela, top)
    idiomas = ler("idiomas.json") if (pasta / "idiomas.json").exists() else None
    if not idiomas or idiomas.get("rodada") != rodada:
        idiomas = {"rodada": rodada, "hit": vid, "janela": janela, "top": top, "data": datetime.now().isoformat(timespec="seconds"), "linguas": []}
    faltam = [c for c in hit["linguas"] if c not in {x["codigo"] for x in idiomas["linguas"]}]
    if faltam:
        print(f"\nBuscando o título de {len(faltam)} país(es) (janela: {janela}); uns 30 s cada.", flush=True)
        medir_paises(hit, buscas, janela, top, ordem, idiomas, gravar)
        print("\nMarcas: ≈ título parecido com o traduzido · + do tema · · fora do tema · x não conta (outra língua ou o original dublado)")
    if not (pasta / "paises.json").exists():
        print("\nPara decidir (todo ≈ precisa de decisão; o mesmo título pode vir como + ou ·):")
        lista_para_decidir(idiomas)
        print("\nFalta o paises.json do agente, nesta pasta.")
        sys.exit(2)

    # 4. a conferência das decisões do agente
    try:
        decisoes = ler("paises.json")
    except json.JSONDecodeError as erro:
        print(f"\nO paises.json não é um JSON válido: {erro}")
        sys.exit(3)
    if ler_copias(idiomas, decisoes):
        gravar("idiomas.json", idiomas)
    r = conferir_paises(idiomas, decisoes)
    if r["ok"]:
        # 5. as buscas completas, uma vez por língua, no país livre de RPM maior: a concorrência do tema (e algum vídeo com
        # o título traduzido que a busca do título não trouxe: ele também precisa de decisão)
        medir: dict = {}
        for x in sorted(r["ranking"], key=lambda x: x["pos"]):
            if x["estado"] != "tomado" and x["etapa"] == 1:
                medir.setdefault(x["lingua"], x["codigo"])
        livres = list(medir)
        if livres:
            print(f"\nBuscas do tema em {len(livres)} língua(s) com país livre ou a ver ({', '.join(livres)}); de 1 a 2 min por língua.", flush=True)
            medir_paises(hit, buscas, janela, top, ordem, idiomas, gravar, list(medir.values()))
            if ler_copias(idiomas, decisoes):
                gravar("idiomas.json", idiomas)
            r = conferir_paises(idiomas, decisoes)
            if not r["ok"]:
                print(f"\nAs buscas do tema trouxeram vídeos para decidir nos livres (a rodada é a mesma, {idiomas['rodada']}): "
                      "decida os ≈ novos no paises.json e rode de novo.")
                for p in r["problemas"]:
                    print(f"  - {p}")
                lista_para_decidir(idiomas, livres)
                sys.exit(3)
    hoje = date.today().isoformat()
    gravar("resultado.json", {"data": hoje, "hit": hit, "rodada": idiomas["rodada"],
                              **{c: r[c] for c in ("ok", "problemas", "avisos", "livres", "a_ver", "linguas", "nao_medido")},
                              "ranking": [{c: v for c, v in x.items() if c != "buscas"} for x in r["ranking"]]})
    for a in r["avisos"]:
        print(f"aviso: {a}")
    if not r["ok"]:
        (pasta / "paises.md").unlink(missing_ok=True)
        print(f"\n{len(r['problemas'])} problema(s) no paises.json (conserte e rode de novo):")
        for p in r["problemas"]:
            print(f"  - {p}")
        lista_para_decidir(idiomas)
        sys.exit(3)
    (pasta / "paises.md").write_text(relatorio_paises(hit, idiomas, r, hoje), encoding="utf-8")
    print("\n # país                        título   procura      canais do nicho   RPM    nota")
    for i, x in enumerate(r["ranking"], 1):
        livre = x["pontos"] is not None
        canais = f"{x['canais_mil']} ({x['nota']})" if livre else "—"
        procura = "—" if x.get("procura") is None or not livre else "com procura" if x["procura"] else "sem prova"
        lista = lambda cs: " ".join(link(c["id"]) for c in cs)
        fim = "; ".join(f"{nome}: {lista(x[c])}" for nome, c in (("cópia", "copias"), ("cópia nova", "a_ver"),
                        ("não pegou", "nao_pegou"), ("cópia sobre outro país", "outro_pais")) if x.get(c))
        print(f"{i:>2} {x['pais'] + ' (' + x['codigo'] + ')':<27} {x['estado']:<8} {procura:<12} {canais:<17} {us(x['rpm']):>5}  "
              f"{us(x['pontos']) if livre else '—':>5}  {fim}")
    print(f"\nConferido: {r['livres']} de {len(r['ranking'])} país(es) livre(s)" + (f" e {r['a_ver']} a ver (cópia nova: o dono decide)"
          if r["a_ver"] else "") + f". Tabela e links: {pasta / 'paises.md'}")
    print(f"Não medido: {'; '.join(r['nao_medido'])}.")
    sys.exit(0 if r["livres"] or r["a_ver"] else 1)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    comandos = {"rodar": rodar, "novos": novos, "checar": checar, "idiomas": idiomas, "canal": ler_canal, "capas": capas, "datas": datas,
                "legenda": legenda, "modelo": modelo, "comentarios": comentarios, "mecanismos": mecanismos, "paises": paises, "vigia": vigia_cmd}
    if len(sys.argv) > 1 and sys.argv[1] in comandos:
        try:
            comandos[sys.argv[1]](sys.argv[2:])
        except YouTubeRecusou as erro:
            print(f"\nO YouTube recusou ({erro}). Insistir agora piora: espere uns 40 minutos, sem outra busca ao YouTube "
                  "nesse meio-tempo, e rode o mesmo comando de novo (o paises continua de onde parou).", file=sys.stderr)
            sys.exit(4)
    else:
        sys.exit(__doc__)

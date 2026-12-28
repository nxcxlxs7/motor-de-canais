"""Mídia de um vídeo: busca em bancos grátis e acervos abertos, folha de candidatos e download com crédito.

Uso:
  midia.py folha <pasta do vídeo> <nome> "<busca em inglês>" [--fonte pexels|pixabay|wikimedia] [--tipo video|foto] [--n 12] [--ia sim]
      busca e monta <vídeo>/gerado/candidatos/<nome>.jpg (miniaturas numeradas) e <nome>.json (os candidatos)
  midia.py baixar <pasta do vídeo> <nome> <número>[,<número>...] [--como <nome do arquivo>]
      baixa os escolhidos da folha para <vídeo>/midia/<como ou nome>-<k>.mp4|jpg e grava o crédito em midia/creditos.json
      (pode rodar em paralelo no mesmo vídeo: o crédito é mesclado com trava; o arquivo só ganha o nome final completo)
      o clipe sai pronto para o render (H.264 sem B-frames, começando em 0, até 1920 px, um quadro inteiro por segundo);
      nome que já é de outra mídia não é trocado: o novo ganha o número livre seguinte, e o comando diz qual

Fontes (a ordem que funcionou: a coisa certa primeiro, banco grátis só para cena genérica):
  pexels     vídeo e foto (Pexels License: uso comercial livre, sem crédito obrigatório)    chave PEXELS_API_KEY
  pixabay    vídeo e foto (Pixabay Content License: uso comercial livre)                    chave PIXABAY_API_KEY
             sem o que o Pixabay marca como feito por IA (num teste de 09/12/2026, 4 de 6 vídeos de baleia);
             --ia sim traz também esses, com "IA" na folha (canal que marca o selo de IA no YouTube)
  wikimedia  foto do Wikimedia Commons (CC BY, CC BY-SA, CC0, domínio público: o crédito é obrigatório nos CC BY)
As chaves ficam em ~/.motor/chaves.env (ou nas variáveis de ambiente).
"""
import io
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

UA = {"User-Agent": "motor-de-canais/0.1 (gerador de videos; uso pessoal)"}
LIVRES = ("cc0", "public domain", "pd", "cc by", "cc-by")  # Commons: só licenças que permitem uso comercial


def licenca_livre(lic: str) -> bool:
    """Licença do Commons que serve num canal monetizado: CC0, domínio público, CC BY e CC BY-SA. Fora: NC (proíbe uso
    comercial) e ND (proíbe alterar, e o vídeo recorta, anima e escreve por cima). Até 09/12/2026 o "CC BY-NC 4.0" e
    o "CC BY-ND" passavam (só o "-nc-" no meio era pego)."""
    lic = lic.lower().strip()
    partes = re.split(r"[-\s/]+", lic)
    return lic.startswith(LIVRES) and "nc" not in partes and "nd" not in partes


def chave(nome: str) -> str:
    v = os.environ.get(nome)
    if not v:
        arq = Path.home() / ".motor" / "chaves.env"
        if arq.exists():
            for linha in arq.read_text(encoding="utf-8").splitlines():
                if linha.strip().startswith(f"{nome}="):
                    v = linha.split("=", 1)[1].strip().strip('"').strip("'")
    if not v:
        sys.exit(f"Falta a chave {nome}: ponha {nome}=... em ~/.motor/chaves.env")
    return v


def abrir(url: str, h: dict | None = None, timeout: int = 60):
    """Pedido com espera quando o servidor diz "devagar" (429/503): respeita o Retry-After, até 4 tentativas."""
    import urllib.error
    for tentativa in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **(h or {})}), timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or tentativa == 3:
                raise
            espera = int(e.headers.get("retry-after") or 0) or 5 * (tentativa + 1)
            print(f"  o servidor pediu calma ({e.code}): esperando {espera} s", flush=True)
            time.sleep(espera)


def get_json(url: str, h: dict | None = None) -> dict:
    return json.load(abrir(url, h))


def commons(url: str) -> dict:
    """Pergunta à API do Commons. Ela recusa com um "error" dentro de uma resposta 200: até a 0.2.33 isso virava uma folha
    com "0 candidatos", como se não houvesse foto do assunto. Agora espera e tenta de novo; se seguir recusando, para."""
    for tentativa in range(4):
        d = get_json(url)
        erro = d.get("error")
        if not erro:
            return d
        if erro.get("code") not in ("ratelimited", "maxlag", "readonly") and not str(erro.get("code")).startswith("internal_api_error"):
            break
        if tentativa < 3:
            espera = 5 * (tentativa + 1)
            print(f"  o Commons pediu calma ({erro.get('code')}): esperando {espera} s", flush=True)
            time.sleep(espera)
    sys.exit(f"o Commons recusou a busca ({erro.get('code')}: {str(erro.get('info'))[:200]}). Não quer dizer que não há foto: repita daqui a alguns minutos.")


def get_bytes(url: str) -> bytes:
    return abrir(url, timeout=120).read()


def buscar(fonte: str, tipo: str, q: str, n: int, ia: bool = False) -> list[dict]:
    """Candidatos com: id, miniatura, url (o arquivo a baixar), dur, largura, autor, pagina, licenca (e ia, no Pixabay).
    Sem ia, o que o Pixabay marca como feito por IA fica de fora: imagem realista de IA pede o selo de IA no YouTube."""
    qs = urllib.parse.quote(q)
    if fonte == "pexels" and tipo == "video":
        d = get_json(f"https://api.pexels.com/videos/search?query={qs}&per_page=30&orientation=landscape", {"Authorization": chave("PEXELS_API_KEY")})
        saida = []
        for v in d.get("videos", []):
            arqs = sorted([f for f in v["video_files"] if f.get("file_type") == "video/mp4" and (f.get("height") or 0) >= 720], key=lambda f: (abs((f.get("height") or 0) - 1080), -(f.get("fps") or 0)))
            if arqs:
                saida.append({"id": v["id"], "miniatura": v["image"], "url": arqs[0]["link"], "dur": v["duration"], "largura": arqs[0].get("width"),
                              "autor": v["user"]["name"], "pagina": v["url"], "licenca": "Pexels License"})
        return saida[:n]
    if fonte == "pexels":
        d = get_json(f"https://api.pexels.com/v1/search?query={qs}&per_page=30&orientation=landscape", {"Authorization": chave("PEXELS_API_KEY")})
        return [{"id": p["id"], "miniatura": p["src"]["medium"], "url": p["src"]["large2x"], "largura": p.get("width"), "autor": p["photographer"],
                 "pagina": p["url"], "licenca": "Pexels License", "alt": p.get("alt", "")} for p in d.get("photos", [])][:n]
    if fonte == "pixabay" and tipo == "video":
        d = get_json(f"https://pixabay.com/api/videos/?key={chave('PIXABAY_API_KEY')}&q={qs}&per_page=30")
        saida = []
        for v in d.get("hits", []):
            if v.get("isAiGenerated") and not ia:
                continue
            f = v["videos"].get("large") or v["videos"].get("medium") or {}
            if not f.get("url"):
                continue
            mini = f.get("thumbnail") or (v["videos"].get("medium") or {}).get("thumbnail") or f"https://i.vimeocdn.com/video/{v.get('picture_id')}_640x360.jpg"
            saida.append({"id": v["id"], "miniatura": mini, "url": f["url"], "dur": v["duration"], "largura": f.get("width"), "autor": v["user"],
                          "pagina": v["pageURL"], "licenca": "Pixabay Content License", "ia": bool(v.get("isAiGenerated"))})
        return saida[:n]
    if fonte == "pixabay":
        d = get_json(f"https://pixabay.com/api/?key={chave('PIXABAY_API_KEY')}&q={qs}&image_type=photo&orientation=horizontal&per_page=30")
        return [{"id": p["id"], "miniatura": p["webformatURL"], "url": p["largeImageURL"], "largura": p.get("imageWidth"), "autor": p["user"],
                 "pagina": p["pageURL"], "licenca": "Pixabay Content License", "ia": bool(p.get("isAiGenerated"))}
                for p in d.get("hits", []) if ia or not p.get("isAiGenerated")][:n]
    if fonte == "wikimedia":
        # miniatura de 640 px para a folha (o Commons gera cada tamanho na hora e limita quem pede muitos grandes);
        # o arquivo de 1920 px só é pedido no download do escolhido
        url = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=24"
               f"&gsrsearch={urllib.parse.quote(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=640")
        d = commons(url)
        saida = []
        for p in (d.get("query", {}).get("pages", {}) or {}).values():
            ii = (p.get("imageinfo") or [{}])[0]
            meta = ii.get("extmetadata", {})
            lic = (meta.get("LicenseShortName", {}).get("value") or "").strip()
            if not licenca_livre(lic):
                continue
            autor = meta.get("Artist", {}).get("value", "")
            autor = re.sub(r"<[^>]+>", "", autor).strip() or "desconhecido"
            # "url" é o original (às vezes com mais de 100 megapixels): o download pede a versão de 1920 px pela API
            saida.append({"id": p["pageid"], "miniatura": ii.get("thumburl") or ii.get("url"), "url": ii.get("url"), "largura": ii.get("width"),
                          "autor": autor, "pagina": ii.get("descriptionurl"), "licenca": lic, "titulo": p.get("title")})
        return saida[:n]
    sys.exit(f"fonte desconhecida: {fonte} (pexels, pixabay ou wikimedia)")


def reduzir(arq: Path, largura: int = 2560) -> None:
    """Foto maior que 2560 px de largura vira 2560 px: imagem gigante pesa na memória do render, quadro a quadro."""
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    with Image.open(arq) as im:
        if im.width <= largura:
            return
        menor = im.convert("RGB").resize((largura, round(im.height * largura / im.width)), Image.LANCZOS)
    menor.save(arq, format="JPEG", quality=90)  # formato explícito: o arquivo ainda pode estar com o nome .part
    print(f"  {arq.name.removesuffix('.part')}: reduzida para {largura} px de largura")


def preparar(arq: Path) -> None:
    """Deixa o clipe de banco pronto para o render: H.264 sem B-frames, começando em 0, com um quadro inteiro por segundo,
    até 1920 px e sem som. Clipe com B-frames, tempo negativo ou quadro inteiro raro já derrubou render ou abriu a cena
    com um quadro preto (aprendizado de um canal, 09/12/2026). O que já está assim fica como veio; se o ffmpeg falhar,
    também fica, com aviso."""
    def sonda(*o: str) -> str:
        return subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", *o, str(arq)], capture_output=True, text=True, check=True).stdout

    nome = arq.name.removesuffix(".part")
    novo = arq.with_name(arq.name + ".pronto.mp4")
    try:
        s = json.loads(sonda("-show_entries", "stream=codec_name,has_b_frames,pix_fmt,start_time,width", "-of", "json"))["streams"][0]
        limpo = s.get("codec_name") == "h264" and not s.get("has_b_frames") and s.get("pix_fmt") == "yuv420p" and abs(float(s.get("start_time") or 0)) < 0.001 and int(s.get("width") or 0) <= 1920
        if limpo:
            chaves = [float(x.split(",")[0]) for x in sonda("-skip_frame", "nokey", "-show_entries", "frame=pts_time", "-of", "csv=p=0").split() if re.match(r"[\d.]+", x)]
            if all(b - a <= 2.1 for a, b in zip(chaves, chaves[1:])) and chaves:
                return
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(arq), "-map", "0:v:0", "-an", "-dn", "-map_metadata", "-1",
                        "-vf", "scale='min(1920,iw)':-2", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-bf", "0",
                        "-force_key_frames", "expr:gte(t,n_forced)", "-pix_fmt", "yuv420p", "-avoid_negative_ts", "make_zero",
                        "-write_tmcd", "0", str(novo)], check=True, capture_output=True, text=True)
        os.replace(novo, arq)
    except (subprocess.CalledProcessError, OSError, KeyError, IndexError, ValueError) as e:
        novo.unlink(missing_ok=True)
        motivo = (getattr(e, "stderr", None) or str(e)).strip().splitlines()[-1:] or ["sem detalhe"]
        print(f"  ATENÇÃO: {nome} ficou como veio do banco, sem preparo para o render ({motivo[0][:160]}): confira a cena na folha de quadros")


def ja_usados(video: Path) -> dict:
    """{página de origem: [vídeos]} do canal, se o vídeo está num: a memória (<canal>/variedade.json, que só recebe o vídeo
    no render) e, desde a 0.2.34, os vídeos ainda em produção nas pastas ao lado. Sem eles, dois vídeos feitos ao mesmo
    tempo escolhiam o mesmo clipe. De quem já tem roteiro, conta só o que o roteiro usa."""
    aqui = video.resolve()
    if aqui.parent.name != "videos":
        return {}

    def ler(arq: Path) -> dict:
        try:
            return json.loads(arq.read_text(encoding="utf-8"))
        except (OSError, ValueError):  # não existe, ou outro chat está gravando agora
            return {}

    usados: dict = {}

    def soma(pagina: str | None, quem: str) -> None:
        if pagina and quem not in usados.setdefault(pagina, []):
            usados[pagina].append(quem)

    for v in ler(aqui.parent.parent / "variedade.json").get("videos", []):
        if v.get("id") != aqui.name:
            for m in v.get("midia") or []:
                soma(m.get("pagina"), v.get("id"))
    for arq in sorted(aqui.parent.glob("*/midia/creditos.json")):
        irmao = arq.parent.parent
        if irmao.name == aqui.name:
            continue
        roteiro = json.dumps(ler(irmao / "roteiro.json"), ensure_ascii=False)
        for nome, c in ler(arq).items():
            if isinstance(c, dict) and (roteiro == "{}" or nome in roteiro):
                soma(c.get("pagina"), irmao.name)
    return usados


def folha(args: list[str]) -> None:
    from PIL import Image, ImageDraw, ImageFont
    video, nome, q = Path(args[0]), args[1], args[2]
    op = dict(zip(args[3::2], args[4::2]))
    fonte, tipo, n = op.get("--fonte", "pexels"), op.get("--tipo", "video"), int(op.get("--n", 12))
    if fonte == "wikimedia":
        tipo = "foto"
    cands = buscar(fonte, tipo, q, n, ia=op.get("--ia") == "sim")
    # o que já saiu em outro vídeo do canal (pela página de origem, na memória do canal: variedade.json; 10/12/2026)
    usados = ja_usados(video)
    for c in cands:
        if c.get("pagina") in usados:
            c["usado_em"] = usados[c["pagina"]]
    pasta = video / "gerado" / "candidatos"
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / f"{nome}.json").write_text(json.dumps({"busca": q, "fonte": fonte, "tipo": tipo, "candidatos": cands}, ensure_ascii=False, indent=1), encoding="utf-8")
    W, H, COL = 384, 216, 4
    lin = max(1, (len(cands) + COL - 1) // COL)
    img = Image.new("RGB", (W * COL, H * lin), "black")
    try:
        f = ImageFont.truetype("arial.ttf", 22)
    except OSError:
        f = ImageFont.load_default()
    for i, c in enumerate(cands):
        try:
            im = Image.open(io.BytesIO(get_bytes(c["miniatura"]))).convert("RGB").resize((W, H))
        except Exception:
            im = Image.new("RGB", (W, H), "#333")
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, W, 30], fill="black")
        extra = f"{c['dur']} s" if c.get("dur") else f"{c.get('largura') or '?'} px"
        d.text((6, 3), f"{i} · {extra} · {'IA · ' if c.get('ia') else ''}{c['licenca'][:18]}", fill="yellow", font=f)
        if c.get("usado_em"):
            d.rectangle([0, H - 30, W, H], fill="#B00020")
            d.text((6, H - 27), f"JÁ USADO: {', '.join(c['usado_em'])[:30]}", fill="white", font=f)
        img.paste(im, ((i % COL) * W, (i // COL) * H))
    img.save(pasta / f"{nome}.jpg", quality=82)
    ja = sum(1 for c in cands if c.get("usado_em"))
    print(f"{nome}: {len(cands)} candidatos de {fonte} ({tipo}) para \"{q}\" -> {pasta / (nome + '.jpg')}"
          + (f" ({ja} já usado(s) em outro vídeo do canal, com a faixa vermelha: escolha outro)" if ja else ""))


def gravar_creditos(arq: Path, novos: dict) -> int:
    """Junta `novos` aos créditos que estão no arquivo agora e grava; devolve quantos ficaram.

    Vários `baixar` podem rodar ao mesmo tempo no mesmo vídeo: cada um relê o arquivo dentro da trava
    (creditos.json.lock, criada com O_EXCL) e grava num temporário que troca de nome (os.replace), então
    ninguém apaga o crédito do outro e o arquivo nunca fica pela metade.
    """
    trava = arq.with_name(arq.name + ".lock")
    fim = time.time() + 60
    while True:
        try:
            os.close(os.open(trava, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
            break
        except FileExistsError:
            try:
                if time.time() - trava.stat().st_mtime > 30:  # sobra de um processo que caiu (a trava dura milissegundos)
                    trava.unlink(missing_ok=True)
                    continue
            except FileNotFoundError:
                continue
            if time.time() > fim:
                sys.exit(f"{trava} está presa há mais de 1 minuto: se nenhum 'midia baixar' estiver rodando, apague esse arquivo e repita")
            time.sleep(0.05)
    try:
        atuais = json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else {}
        atuais.update(novos)
        tmp = arq.with_name(f"{arq.name}.{os.getpid()}.tmp")
        tmp.write_text(json.dumps(atuais, ensure_ascii=False, indent=1), encoding="utf-8")
        for tentativa in range(40):
            try:
                os.replace(tmp, arq)
                break
            except PermissionError:  # Windows: outro programa está com o arquivo aberto nesse instante
                if tentativa == 39:
                    raise
                time.sleep(0.05)
        return len(atuais)
    finally:
        trava.unlink(missing_ok=True)


def baixar(args: list[str]) -> None:
    video, nome, escolha = Path(args[0]), args[1], args[2]
    op = dict(zip(args[3::2], args[4::2]))
    base = op.get("--como", nome)
    dados = json.loads((video / "gerado" / "candidatos" / f"{nome}.json").read_text(encoding="utf-8"))
    midia = video / "midia"
    midia.mkdir(parents=True, exist_ok=True)
    arq_cred = midia / "creditos.json"
    total = None
    for k, i in enumerate(int(x) for x in escolha.split(",")):
        c = dados["candidatos"][i]
        ext = "mp4" if dados["tipo"] == "video" else "jpg"
        destino = midia / f"{base}-{k}.{ext}"
        # o nome já é de um arquivo: se é este mesmo, está baixado; se é de outra mídia, o novo ganha o número livre
        # seguinte. Até a 0.2.33 nada era baixado e o crédito do novo ia por cima do arquivo velho
        dono = (json.loads(arq_cred.read_text(encoding="utf-8")) if arq_cred.exists() else {}).get(destino.name) or {}
        if destino.exists() and dono.get("pagina") == c["pagina"]:
            print(f"{destino.name} já está baixado")
            continue
        if destino.exists():
            ocupado, livre = destino.name, k
            while destino.exists():
                livre += 1
                destino = midia / f"{base}-{livre}.{ext}"
            print(f"  ATENÇÃO: {ocupado} já é de outra mídia; esta vai para {destino.name} (é o nome a usar no roteiro)")
        if not destino.exists():
            print(f"baixando {destino.name} ({c['pagina']})", flush=True)
            url = c["url"]
            if dados["fonte"] == "wikimedia" and (c.get("largura") or 0) > 1920:
                info = commons(f"https://commons.wikimedia.org/w/api.php?action=query&format=json&pageids={c['id']}&prop=imageinfo&iiprop=url&iiurlwidth=1920")
                url = next(iter(info["query"]["pages"].values()))["imageinfo"][0].get("thumburl") or url
            # baixa em <arquivo>.part e só troca o nome no fim: se a conexão cair no meio, não fica arquivo pela metade
            # com o nome certo (que a próxima execução pularia); o .part que sobrar é regravado do zero
            parcial = destino.with_name(destino.name + ".part")
            with abrir(url, timeout=300) as r, parcial.open("wb") as out:
                while bloco := r.read(1 << 20):
                    out.write(bloco)
            if ext == "jpg":
                reduzir(parcial)
            else:
                preparar(parcial)
            os.replace(parcial, destino)
        # o crédito é gravado a cada arquivo, relendo o que outro processo tenha gravado (não só no fim)
        total = gravar_creditos(arq_cred, {destino.name: {"fonte": dados["fonte"], "autor": c["autor"], "pagina": c["pagina"], "licenca": c["licenca"], "busca": dados["busca"], **({"ia": True} if c.get("ia") else {})}})
    if total:
        print(f"{total} arquivos com crédito em {arq_cred}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    cmds = {"folha": folha, "baixar": baixar}
    if len(sys.argv) < 3 or sys.argv[1] not in cmds:
        sys.exit(__doc__)
    cmds[sys.argv[1]](sys.argv[2:])

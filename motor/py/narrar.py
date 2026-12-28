"""Narração do motor: Edge (grátis, para rascunho) ou ElevenLabs (para publicar).

Uso:  python motor/py/narrar.py <pasta do vídeo>      (o bin/motor.mjs chama assim, na etapa narrar)
      python motor/py/narrar.py <pasta do vídeo> --estimar   só diz quantos caracteres a voz geraria (o resto vem
                                                             do cache) e, na ElevenLabs, o saldo da conta; não gera nada

A voz vem do roteiro.json do vídeo ou, sem ela, do canal.json do canal:
  "voz": {"motor": "edge", "id": "pt-BR-AntonioNeural", "velocidade": "-2%"}
  "voz": {"motor": "elevenlabs", "id": "<voice_id>", "modelo": "eleven_v4", "ajustes": {"stability": 0.5}}
Marcadores {id} no texto, logo antes da palavra, viram instantes em "marcas" no gerado/timeline.json.
Mexer só nos marcadores não gera a voz de novo (o cache, em gerado/narracao/cache-<motor>.json, usa o texto limpo).
"aparar": true (no roteiro ou no canal.json) corta o silêncio que a voz sintética deixa nas pontas de cada bloco
(ElevenLabs: ~0,4 s no fim; Edge: ~0,2 s no começo e ~0,9 s no fim, medidos em 07/12/2026); aí a "pausa" de cada
bloco passa a ser o silêncio de verdade entre as falas. Sem ele, nada muda.

Chave da ElevenLabs (nunca vai para o roteiro nem para o repositório): variável ELEVENLABS_API_KEY, uma linha
ELEVENLABS_API_KEY=... em ~/.motor/chaves.env ou, no Windows, a variável do perfil do usuário (registro).
Veio de um projeto anterior (scripts/motor_narrar.py) em 26/11/2026.

Teto do modo automático (08/12/2026): com "autonomia": {"tetoCaracteres": N} no canal.json, a ElevenLabs não gera
nada se a narração pedir mais de N caracteres novos; para antes de gastar. Com o OK do dono, a etapa "narrar sem-teto"
do bin/motor.mjs passa (variável MOTOR_SEM_TETO=1). Canal sem "autonomia" não muda.
"""
import asyncio
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

MARCA = re.compile(r"\{([A-Za-z0-9_\-]+)\}")
FPS = 30  # o mesmo de motor/remotion/kit/tempo.ts: o corte do começo cai num quadro inteiro, como o Remotion corta
API = "https://api.elevenlabs.io/v1/text-to-speech/{voz}/with-timestamps?output_format=mp3_44100_128"


def duracao(arq: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(arq)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def fala(arq: Path) -> list[float]:
    """[início, fim] da fala no arquivo (ffmpeg silencedetect a -45 dB): o silêncio das pontas fica de fora."""
    out = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(arq), "-af", "silencedetect=noise=-45dB:d=0.08", "-f", "null", "-"],
                         capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    dur = duracao(arq)
    comecos = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", out)]
    fins = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    ini = fins[0] if comecos and comecos[0] <= 0.01 and fins else 0.0
    fim = comecos[-1] if comecos and comecos[-1] > ini and (len(fins) < len(comecos) or fins[-1] >= dur - 0.05) else dur
    return [round(ini, 3), round(fim, 3)] if fim - ini > 0.2 else [0.0, round(dur, 3)]


def normaliza(s: str) -> str:
    return re.sub(r"[^\w]", "", s.lower())


def limpar(texto: str):
    """Tira os marcadores. Devolve (texto limpo, tokens, [(marcador, índice do token seguinte)])."""
    tokens, marcas, pendentes = [], [], []
    for bruto in texto.split():
        ids = MARCA.findall(bruto)
        limpo = MARCA.sub("", bruto)
        pendentes += ids
        if limpo:
            marcas += [(m, len(tokens)) for m in pendentes]
            pendentes = []
            tokens.append(limpo)
    marcas += [(m, len(tokens)) for m in pendentes]
    return " ".join(tokens), tokens, marcas


ABRE = set("\"'«“„‘‚‹([{¿¡€$£#+−-–°")  # colado antes da palavra, é dela: a aspa que abre, o "€" de "€50", o "-" de "-5"
SOLTO_ANTES = re.compile(r"(?:^|\s)([«‹„“][\s\u00a0\u202f]+)$")
SOLTO_DEPOIS = re.compile(r"[\s\u00a0\u202f]+(?:[%‰€$£°]|(?:[?!:;.…]+[\s\u00a0\u202f]+)?[»›])[^\w\s]*(?=\s|$)")


def alinhar(limpo: str, palavras: list[dict]) -> list[dict]:
    """Acha cada trecho falado no texto (posição de caractere c0..c1), ignorando maiúsculas e pontuação.

    O Edge às vezes junta várias palavras num trecho só ("21 de abril de 1960", "900 quilômetros");
    por isso a busca é por caractere e não por palavra.

    O sinal colado vai junto com a palavra, dos dois lados. Até 28/12/2026 só o do fim ia: a legenda mostrava a aspa que
    fecha sem a que abre ('dolore"'). E o que o francês escreve solto ("« mot »", "30 %", "50 €") não tem letra nem
    número e sumia: a legenda dizia "30". Agora vai com a palavra ao lado.
    """
    mapa = [i for i, ch in enumerate(limpo) if ch.isalnum()]
    norm = "".join(limpo[i].lower() for i in mapa)
    cursor = 0
    ate = 0  # onde acabou o trecho anterior: o sinal que já é dele não volta no seguinte
    for p in palavras:
        alvo = "".join(ch.lower() for ch in p["texto"] if ch.isalnum())
        k = norm.find(alvo, cursor, cursor + 400) if alvo else -1
        if k < 0:
            pos = mapa[cursor] if cursor < len(mapa) else len(limpo)
            p["c0"] = p["c1"] = pos
            continue
        c0 = mapa[k]
        c1 = mapa[k + len(alvo) - 1] + 1
        while c1 < len(limpo) and not limpo[c1].isspace():
            c1 += 1  # leva a pontuação colada junto
        while c0 > ate and limpo[c0 - 1] in ABRE:
            c0 -= 1
        if solto := SOLTO_ANTES.search(limpo, ate, c0):
            c0 = solto.start(1)
        while solto := SOLTO_DEPOIS.match(limpo, c1):
            c1 = solto.end()
        ate = c1
        p["c0"], p["c1"], p["texto"] = c0, c1, limpo[c0:c1]
        cursor = k + len(alvo)
    return palavras


def instante_marca(off: int, palavras: list[dict], dur: float) -> float:
    """Instante (no bloco) em que a fala chega ao caractere `off`; interpola dentro de trechos longos."""
    for p in palavras:
        if p["c0"] <= off < p["c1"]:
            return p["inicio"] + (p["fim"] - p["inicio"]) * (off - p["c0"]) / max(1, p["c1"] - p["c0"])
    depois = [p for p in palavras if p["c0"] >= off]
    return depois[0]["inicio"] if depois else dur


def chave(nome: str) -> str | None:
    """Uma chave pelo nome: variável de ambiente, ~/.motor/chaves.env ou (Windows) a variável do perfil do usuário."""
    k = os.environ.get(nome)
    if k:
        return k.strip()
    arq = Path.home() / ".motor" / "chaves.env"
    if arq.exists():
        for linha in arq.read_text(encoding="utf-8").splitlines():
            if linha.strip().startswith(f"{nome}="):
                v = linha.split("=", 1)[1].strip().strip('"').strip("'")
                if v:
                    return v
    if sys.platform == "win32":
        try:
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as h:
                k, _ = winreg.QueryValueEx(h, nome)
                if k:
                    return str(k).strip()
        except OSError:
            pass
    return None


async def edge(texto: str, voz: dict, destino: Path) -> list[dict]:
    import edge_tts
    com = edge_tts.Communicate(texto, voz["id"], rate=voz.get("velocidade", "+0%"), boundary="WordBoundary")
    palavras = []
    with destino.open("wb") as f:
        async for parte in com.stream():
            if parte["type"] == "audio":
                f.write(parte["data"])
            elif parte["type"] == "WordBoundary":
                ini = parte["offset"] / 1e7
                palavras.append({"texto": parte["text"], "inicio": round(ini, 3), "fim": round(ini + parte["duration"] / 1e7, 3)})
    return palavras


def elevenlabs(texto: str, voz: dict, destino: Path, antes: str, depois: str, chave: str) -> list[dict]:
    # "ajustes" no roteiro = voice_settings exatos (o mesmo da prévia aprovada); sem ele, o padrão abaixo
    if isinstance(voz.get("ajustes"), dict):
        ajustes = dict(voz["ajustes"])
    else:
        ajustes = {"stability": voz.get("estabilidade", 0.45), "similarity_boost": voz.get("semelhanca", 0.8), "style": voz.get("estilo", 0.25), "use_speaker_boost": True}
    if isinstance(voz.get("velocidade"), (int, float)):
        ajustes["speed"] = voz["velocidade"]
    corpo = {"text": texto, "model_id": voz.get("modelo", "eleven_multilingual_v2"), "voice_settings": ajustes}
    if antes:
        corpo["previous_text"] = antes
    if depois:
        corpo["next_text"] = depois
    req = urllib.request.Request(
        API.format(voz=voz["id"]),
        data=json.dumps(corpo).encode(),
        headers={"xi-api-key": chave, "Content-Type": "application/json", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            dados = json.loads(resp.read())
    except urllib.error.HTTPError as e:
        msg = e.read().decode("utf-8", "replace")[:400]
        sys.exit(f"ElevenLabs recusou ({e.code}): {msg}")
    destino.write_bytes(base64.b64decode(dados["audio_base64"]))
    al = dados["alignment"]
    palavras, atual, ini, fim = [], "", 0.0, 0.0
    for ch, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if ch.isspace():
            if atual:
                palavras.append({"texto": atual, "inicio": round(ini, 3), "fim": round(fim, 3)})
                atual = ""
            continue
        if not atual:
            ini = s
        atual += ch
        fim = e
    if atual:
        palavras.append({"texto": atual, "inicio": round(ini, 3), "fim": round(fim, 3)})
    return [p for p in palavras if normaliza(p["texto"])]


def saldo_elevenlabs() -> dict | None:
    """Caracteres usados e o limite do mês na conta da ElevenLabs; None se a chave não deixa ler (fica "não medido")."""
    k = chave("ELEVENLABS_API_KEY")
    if not k:
        return None
    req = urllib.request.Request("https://api.elevenlabs.io/v1/user/subscription", headers={"xi-api-key": k, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            d = json.loads(r.read())
        return {"usados": d["character_count"], "limite": d["character_limit"], "restam": d["character_limit"] - d["character_count"],
                "renova": d.get("next_character_count_reset_unix")}
    except Exception:  # noqa: BLE001 — sem permissão de leitura na chave, sem rede: não medido
        return None


def main() -> None:
    for fluxo in (sys.stdout, sys.stderr):
        fluxo.reconfigure(encoding="utf-8")
    if len(sys.argv) < 2:
        sys.exit("Uso: python motor/py/narrar.py <pasta do vídeo>")
    video = Path(sys.argv[1]).resolve()
    rot = json.loads((video / "roteiro.json").read_text(encoding="utf-8"))
    canal_json = video.parent.parent / "canal.json"
    canal = json.loads(canal_json.read_text(encoding="utf-8")) if video.parent.name == "videos" and canal_json.exists() else {}
    voz = rot.get("voz") or canal.get("voz")
    if not voz:
        sys.exit('Falta a voz: "voz" no roteiro.json do vídeo ou no canal.json do canal.')
    textos = {b["id"]: b["texto"] for b in rot["beats"]}
    if isinstance(voz, str):
        voz = {"motor": "edge", "id": voz, "velocidade": rot.get("velocidade", "+0%")}
    motor = voz.get("motor", "edge")
    if motor == "elevenlabs" and not voz.get("id"):
        sys.exit("Falta o id da voz da ElevenLabs em \"voz\": {\"id\": ...}.")
    chave_el = None  # só é procurada quando algum bloco precisa de voz nova (com tudo no cache, não precisa de chave)
    aparar = bool(rot.get("aparar", canal.get("aparar", False)))

    pasta_audio = video / "gerado" / "narracao"
    pasta_audio.mkdir(parents=True, exist_ok=True)
    arq_cache = pasta_audio / f"cache-{motor}.json"
    cache = json.loads(arq_cache.read_text(encoding="utf-8")) if arq_cache.exists() else {}
    saida = video / "gerado" / "timeline.json"

    limpos = [limpar(textos[b["id"]]) for b in rot["beats"]]
    # o mesmo texto com a mesma voz noutra posição (bloco inserido no meio, ou movido) reaproveita o áudio pelo hash,
    # sem gerar de novo: o nome do arquivo leva o número do bloco, que muda quando se insere um bloco antes (28/11/2026)
    por_hash = {v.get("hash"): k for k, v in cache.items() if v.get("hash") and (pasta_audio / k).exists()}

    def hash_de(limpo: str) -> str:
        return hashlib.sha1(json.dumps([motor, voz.get("id"), voz.get("velocidade"), voz.get("modelo"), voz.get("estabilidade"), voz.get("estilo"), json.dumps(voz.get("ajustes"), sort_keys=True), limpo]).encode()).hexdigest()

    def arquivo_de(i: int, b: dict) -> Path:
        return pasta_audio / f"{i:02d}-{b['id']}{'-el' if motor == 'elevenlabs' else ''}.mp3"

    # o que a voz vai gerar agora (o resto vem do cache): --estimar só mostra; o teto do modo automático para antes
    previstos = []
    for i, (b, (limpo, _, _)) in enumerate(zip(rot["beats"], limpos), 1):
        arq, h = arquivo_de(i, b), hash_de(limpo)
        if not ((cache.get(arq.name, {}).get("hash") == h and arq.exists()) or h in por_hash):
            previstos.append((b["id"], len(limpo)))
    a_gerar = sum(n for _, n in previstos)
    if "--estimar" in sys.argv:
        saldo = saldo_elevenlabs() if motor == "elevenlabs" and a_gerar else None
        print(json.dumps({"motor": motor, "voz": voz.get("id"), "blocos": len(limpos), "caracteres": sum(len(l[0]) for l in limpos),
                          "aGerar": a_gerar, "blocosNovos": [bid for bid, _ in previstos], "saldo": saldo}))
        return
    teto = (canal.get("autonomia") or {}).get("tetoCaracteres")
    if motor == "elevenlabs" and teto and a_gerar > teto and os.environ.get("MOTOR_SEM_TETO") != "1":
        sys.exit(f"Teto do modo automático: a voz geraria {a_gerar} caracteres novos ({len(previstos)} blocos) e o "
                 f"canal.json › autonomia.tetoCaracteres é {teto}. Nada foi gerado. Com o OK do dono: etapa \"narrar sem-teto\".")
    t = rot.get("inicio", 1.0)
    beats, marcas, novos, chars, aparado = [], {}, 0, 0, 0.0
    for i, (b, (limpo, tokens, mks)) in enumerate(zip(rot["beats"], limpos), 1):
        arq = arquivo_de(i, b)
        h = hash_de(limpo)
        chars += len(limpo)
        if cache.get(arq.name, {}).get("hash") == h and arq.exists():
            palavras = cache[arq.name]["palavras"]
        elif h in por_hash and (pasta_audio / por_hash[h]).exists():
            origem = pasta_audio / por_hash[h]
            if arq.exists() and arq != origem:
                # o arquivo com este nome pode ser a origem de outro bloco: guarda antes de sobrescrever
                antigo = cache.get(arq.name, {}).get("hash")
                if antigo and por_hash.get(antigo) == arq.name:
                    guarda = arq.with_name(f"{arq.stem}.{antigo[:8]}.mp3")
                    shutil.copyfile(arq, guarda)
                    cache[guarda.name] = cache[arq.name]
                    por_hash[antigo] = guarda.name
            if arq != origem:
                shutil.copyfile(origem, arq)
            palavras = cache[origem.name]["palavras"]
            cache[arq.name] = {"hash": h, "palavras": palavras}
            arq_cache.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        else:
            print(f"gerando voz {arq.name} ({len(limpo)} caracteres)...", flush=True)
            novos += len(limpo)
            if motor == "elevenlabs":
                chave_el = chave_el or chave("ELEVENLABS_API_KEY")
                if not chave_el:
                    sys.exit("Não achei a chave da ElevenLabs: ponha ELEVENLABS_API_KEY=... em ~/.motor/chaves.env "
                             "(ou use a voz grátis: \"voz\": {\"motor\": \"edge\", \"id\": \"pt-BR-AntonioNeural\"}).")
                antes = limpos[i - 2][0][-300:] if i > 1 else ""
                depois = limpos[i][0][:300] if i < len(limpos) else ""
                palavras = elevenlabs(limpo, voz, arq, antes, depois, chave_el)
            else:
                palavras = asyncio.run(edge(limpo, voz, arq))
            cache[arq.name] = {"hash": h, "palavras": palavras}
            arq_cache.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        dur = duracao(arq)
        corte = 0.0
        if aparar:
            if "fala" not in cache[arq.name]:  # medido uma vez por áudio (some com o áudio quando o texto muda)
                cache[arq.name]["fala"] = fala(arq)
                arq_cache.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
            ini, fim = cache[arq.name]["fala"]
            corte = int(max(0.0, ini - 0.03) * FPS) / FPS  # 30 ms de folga antes da 1ª sílaba
            novo = round(min(dur, fim + 0.1) - corte, 3)  # 100 ms depois da última, para não comer o fim da palavra
            aparado += dur - novo
            dur = novo
            palavras = [{**p, "inicio": round(min(dur, max(0.0, p["inicio"] - corte)), 3), "fim": round(min(dur, max(0.0, p["fim"] - corte)), 3)} for p in palavras]
        palavras = alinhar(limpo, [dict(p) for p in palavras])
        inicios, pos = [], 0
        for tk in tokens:
            inicios.append(pos)
            pos += len(tk) + 1
        for m, ti in mks:
            if m in marcas:
                sys.exit(f"Marcador repetido: {{{m}}} (bloco {b['id']})")
            off = inicios[ti] if ti < len(tokens) else len(limpo)
            marcas[m] = round(t + instante_marca(off, palavras, dur), 3)
        beats.append({
            "id": b["id"],
            "texto": limpo,
            "arquivo": f"narracao/{arq.name}",
            "inicio": round(t, 3),
            "duracao": round(dur, 3),
            **({"corte": round(corte, 3)} if corte else {}),
            "palavras": [{"texto": p["texto"], "inicio": round(t + p["inicio"], 3), "fim": round(t + p["fim"], 3)} for p in palavras],
        })
        t += dur + b.get("pausa", 0.35)

    total = round(t + rot.get("cauda", 3.0), 3)
    # tela final (canal.json › cta.telaFinal, em segundos; o roteiro troca com "cta": {...} ou desliga com "cta": false):
    # ela começa no bloco "telaFinal": true e o vídeo vai até o fim dela, mesmo com o fechamento do narrador mais curto
    cta_rot = rot.get("cta")
    if cta_rot is not False:
        cta = {**(canal.get("cta") or {}), **(cta_rot if isinstance(cta_rot, dict) else {})}
        seg = float(cta.get("telaFinal") or 0)
        fechamento = next((nb for nb, rb in zip(beats, rot["beats"]) if rb.get("telaFinal")), None)
        if seg > 0 and fechamento:
            total = max(total, round(max(0.0, fechamento["inicio"] - 0.3) + seg, 3))
    saida.write_text(
        json.dumps({"voz": f"{motor}:{voz.get('id')}", "total": total, "beats": beats, "marcas": marcas}, ensure_ascii=False, indent=1),
        encoding="utf-8",
    )
    print(f"{len(beats)} blocos, {total:.1f} s ({total / 60:.1f} min), {len(marcas)} marcadores -> {saida}")
    print(f"caracteres: {chars} no roteiro, {novos} gerados agora ({motor})")
    if aparar:
        print(f"aparar: {aparado:.1f} s de silêncio tirados das pontas dos blocos")


if __name__ == "__main__":
    main()

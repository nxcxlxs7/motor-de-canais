"""As músicas do motor (0.2.14): cada canal toca a sua. Tudo sintetizado aqui, sem gravação de ninguém.

A tabela é motor/assets/musicas.json; o canal escolhe em canal.json › musica (docs/CARA.md). Sem a chave, o vídeo leva
a "documentario", feita pelo motor/py/trilha.py, igual byte a byte à de sempre. As outras saem daqui: cama (acorde
longo), baixo, voz (o instrumento que se reconhece) e bateria leve, com o trecho tenso (pulso e tambores) no andamento
da música. A harmonia, o andamento e os timbres são do canal; a melodia muda de um vídeo para o outro (semente = nome
do vídeo), para dois vídeos do mesmo canal não terem a mesma trilha nota por nota.
Desde a 0.2.29, a música também pode ser um arquivo pronto do criador ({"arquivo": …}; tocar_prontas).
"""
import json
import subprocess
import zlib
from pathlib import Path

import numpy as np

import calma

SR = 44100
TRECHO = SR * 10
TABELA = Path(__file__).resolve().parent.parent / "assets" / "musicas.json"
#: O volume da "documentario" medido em dois vídeos (−14,5 e −16,0 LUFS): as outras saem no mesmo, para o volMusica do
#: canal (0,045) continuar valendo.
ALVO_LUFS = -15.0

TIPOS = {
    "maior": [0, 4, 7], "menor": [0, 3, 7], "maior7": [0, 4, 7, 11], "menor7": [0, 3, 7, 10], "menor9": [0, 3, 10, 14],
    "setima": [0, 4, 7, 10], "sexta": [0, 4, 7, 9], "nona": [0, 4, 7, 14], "segunda": [0, 2, 7], "quarta": [0, 5, 7],
    "quinta": [0, 7, 12],
}
NOTAS = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8,
         "A": 9, "A#": 10, "Bb": 10, "B": 11}
PADRAO = "documentario"
#: a música pronta toca pelo menos a tantos dB da voz (regra do dono, 27/12/2026: "a trilha sempre tem que ser baixa");
#: motor/lib/volume.mjs tem o mesmo número (um teste confere)
PRONTA_ABAIXO = 30.0
POR_VIDEO = 3  # quantas da lista tocam em cada vídeo (pedido do dono, 27/12/2026)
CRUZA = 4.0  # segundos em que o fim de uma música pronta se mistura com o começo da seguinte (ou dela mesma)


def tabela() -> dict:
    return {k: v for k, v in json.loads(TABELA.read_text(encoding="utf-8")).items() if not k.startswith("_")}


def escolher(pedido) -> dict:
    """"varanda", {"nome", "tom", "andamento"} ou {"arquivo"} -> a música a tocar. Vazio: a de sempre. Erro: ValueError."""
    if not pedido:
        pedido = PADRAO
    if isinstance(pedido, str):
        pedido = {"nome": pedido}
    if pedido.get("arquivo"):
        arqs = pedido["arquivo"] if isinstance(pedido["arquivo"], list) else [pedido["arquivo"]]
        quantas = pedido.get("porVideo", POR_VIDEO)
        if not isinstance(quantas, int) or quantas < 1:
            raise ValueError(f'"porVideo" é quantas músicas tocam em cada vídeo, de 1 para cima (veio {quantas!r})')
        return {"nome": pedido.get("nome") or Path(arqs[0]).stem, "arquivos": arqs, "porVideo": quantas, "credito": pedido.get("credito")}
    todas = tabela()
    nome = pedido.get("nome", PADRAO)
    if nome not in todas:
        raise ValueError(f'não existe a música "{nome}" (as do motor: {", ".join(todas)})')
    m = {"nome": nome, **todas[nome]}
    if m.get("pecas"):  # um conjunto de músicas (calma.py): o canal pode ficar com algumas e mudar quantas tocam por vídeo
        if "tom" in pedido or "andamento" in pedido:
            raise ValueError(f'a música "{nome}" é um conjunto: não muda de tom nem de andamento')
        m["pecas"], tem = pedido.get("pecas", m["pecas"]), m["pecas"]
        errada = next((p for p in m["pecas"] if p not in tem), None)
        if errada or not m["pecas"]:
            raise ValueError(f'"pecas" da "{nome}" são {", ".join(tem)} (veio {errada or "vazio"})')
        m["porVideo"] = pedido.get("porVideo", m["porVideo"])
        if not isinstance(m["porVideo"], int) or m["porVideo"] < 1:
            raise ValueError(f'"porVideo" é quantas músicas tocam em cada vídeo, de 1 para cima (veio {m["porVideo"]!r})')
        return m
    if m.get("antiga"):
        if pedido.get("tom", m["tom"]) != m["tom"] or pedido.get("andamento", m["andamento"]) != m["andamento"]:
            raise ValueError(f'a música "{nome}" é fixa: não muda de tom nem de andamento')
        return m
    if "tom" in pedido:
        if pedido["tom"] not in NOTAS:
            raise ValueError(f'não existe o tom "{pedido["tom"]}" (use {", ".join(NOTAS)})')
        m["tom"] = pedido["tom"]
    if "andamento" in pedido:
        a = float(pedido["andamento"])
        if not 0.75 * m["andamento"] <= a <= 1.25 * m["andamento"]:
            raise ValueError(f'andamento {a:g} longe demais do da música "{nome}" ({m["andamento"]}; vale de 75% a 125%)')
        m["andamento"] = a
    return m


# --------------------------------------------------------------------------------------------------- instrumentos

def _t(dur: float) -> np.ndarray:
    return np.arange(int(SR * dur)) / SR


def _hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def _faixa(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))


def _corda(f: float, dur: float, brilho: float, queda: float, rng) -> np.ndarray:
    """Corda dedilhada (Karplus-Strong), período a período; a afinação é acertada no fim pelo passo de leitura."""
    n = int(round(SR / f))
    total = int(SR * dur * (SR / n) / f) + 2 * n
    buf = rng.uniform(-1, 1, n)
    for _ in range(int(brilho)):  # menos brilho = mais macia
        buf = 0.5 * (buf + np.roll(buf, 1))
    buf -= buf.mean()
    partes = []
    for _ in range(total // n + 1):
        partes.append(buf)
        buf = queda * 0.5 * (buf + np.roll(buf, 1))
    x = np.concatenate(partes)
    passo = f * (n + 0.5) / SR  # a média de cada volta atrasa meia amostra
    i = np.arange(int(SR * dur)) * passo
    return np.interp(i, np.arange(len(x)), x)


def _parciais(f: float, t: np.ndarray, lista) -> np.ndarray:
    """Soma de parciais (múltiplo, ganho, queda em s; queda None = sustenta), sem passar do limite da amostragem."""
    out = np.zeros(len(t))
    for r, a, d in lista:
        if f * r < SR / 2.3:
            out += a * np.sin(2 * np.pi * f * r * t) * (1.0 if d is None else np.exp(-t / d))
    return out


def nota(timbre: str, midi: float, dur: float, rng) -> np.ndarray:
    """Uma nota curta (voz ou baixo), com ataque e fim limpos."""
    f = _hz(midi)
    t = _t(dur)
    if timbre == "violao":
        x = _corda(f, dur, 3, 0.9965, rng) * 1.6
    elif timbre == "pizz":
        x = _corda(f, dur, 5, 0.972, rng) * 2.0
    elif timbre == "dedo":
        x = _faixa(_corda(f, dur, 6, 0.994, rng), 20, 620) * 2.6 + 0.35 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.5)
    elif timbre == "tremolo":
        x = _corda(f, dur, 4, 0.9982, rng) * 1.5 * (0.72 + 0.28 * np.sin(2 * np.pi * 5.2 * t))
    elif timbre == "piano":
        indice = 1.7 * np.exp(-t / 0.35)
        x = np.sin(2 * np.pi * f * t + indice * np.sin(2 * np.pi * f * t)) * np.exp(-t / 1.1) + 0.12 * np.sin(2 * np.pi * min(14 * f, 9000) * t) * np.exp(-t / 0.05)
    elif timbre == "marimba":
        x = _parciais(f, t, [(1, 1, 0.34), (3.93, 0.32, 0.08), (9.2, 0.1, 0.03)])
    elif timbre == "sino":
        x = _parciais(f, t, [(0.5, 0.35, 2.6), (1, 1, 2.2), (2.0, 0.45, 1.5), (2.76, 0.3, 0.9), (5.4, 0.12, 0.4)])
    elif timbre == "sint":
        x = _parciais(f, t, [(h, 1 / h, 0.42 / h ** 0.6) for h in range(1, 9)])
    elif timbre == "cordas":
        x = _parciais(f, t, [(h, 1 / h ** 1.3, None) for h in range(1, 8)]) * np.clip(t / 0.5, 0, 1)
    else:  # seno
        x = _parciais(f, t, [(1, 1, None), (2, 0.25, None)]) * np.clip(t / 0.6, 0, 1)
    return (x * np.clip(t / 0.004, 0, 1) * np.clip((dur - t) / min(0.25, dur / 3), 0, 1)).astype(np.float32)


def acorde(timbre: str, midis, dur: float, rng) -> np.ndarray:
    """A cama: o acorde inteiro, com entrada e saída longas (encosta no seguinte)."""
    t = _t(dur)
    sobe = min(1.8, dur / 3)
    x = np.zeros(len(t))
    for v, m in enumerate(midis):
        f = _hz(m)
        if timbre == "cordas":
            for k, d in enumerate((0.9965, 1.0, 1.0038)):
                x += sum(np.sin(2 * np.pi * f * d * h * t + 1.7 * k + h) / h ** 1.35 for h in range(1, 9) if f * h < 9000) / 3 * (0.88 + 0.12 * np.sin(2 * np.pi * 4.6 * t + v + k))
        elif timbre == "ar":
            sopro = _faixa(rng.uniform(-1, 1, len(t)), f * 0.985, f * 1.015)
            x += 0.75 * np.sin(2 * np.pi * f * t + v) + 0.3 * np.sin(2 * np.pi * f * 1.003 * t) + 5.0 * sopro
        else:  # orgao
            x += (np.sin(2 * np.pi * f * t + v) + 0.4 * np.sin(2 * np.pi * 2 * f * t) + 0.16 * np.sin(2 * np.pi * 3 * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.004 * t)) * (0.86 + 0.14 * np.sin(2 * np.pi * (0.13 + 0.04 * v) * t + v))
    return (x / len(midis) * np.clip(t / sobe, 0, 1) * np.clip((dur - t) / sobe, 0, 1)).astype(np.float32)


def batida(tipo: str, rng) -> np.ndarray:
    if tipo == "bumbo":
        t = _t(0.45)
        x = np.sin(2 * np.pi * np.cumsum(46 + 42 * np.exp(-t / 0.045)) / SR) * np.exp(-t / 0.15) * 2.2
    elif tipo == "vassoura":
        t = _t(0.22)
        x = _faixa(rng.uniform(-1, 1, len(t)), 1800, 8500) * np.exp(-(((t - 0.05) / 0.05) ** 2)) * 1.2
    elif tipo == "chimbal":
        t = _t(0.09)
        x = _faixa(rng.uniform(-1, 1, len(t)), 7000, 14000) * np.exp(-t / 0.022)
    else:  # tique
        t = _t(0.07)
        x = (np.sin(2 * np.pi * 1850 * t) + 0.5 * np.sin(2 * np.pi * 3100 * t)) * np.exp(-t / 0.011)
    return x.astype(np.float32)


# ----------------------------------------------------------------------------------------------------- o arranjo

def vozes(raiz: int, tipo: str, centro: int, quantas: int = 4) -> list[int]:
    """As notas do acorde, da mais grave para a mais aguda, perto de `centro` (número MIDI)."""
    classes = [(raiz + i) % 12 for i in TIPOS[tipo]]
    chao = centro - 7
    base = sorted({chao + (c - chao) % 12 for c in classes})
    k = 0
    while len(base) < quantas:
        base.append(base[k] + 12)
        k += 1
    return sorted(base)[:quantas]


def _curva(pontos, t: np.ndarray) -> np.ndarray:
    xs, ys = zip(*pontos)
    return np.interp(t, np.maximum.accumulate(xs), ys)


def tocar(m: dict, dur: float, marcos: dict, semente: str = "") -> np.ndarray:
    """A música `m` (de escolher()) com `dur` segundos. `marcos` são os do trilha.py (titulo, epilogo, pulso, tambores)."""
    if m.get("pecas"):
        return nivelar(calma.tocar(rodizio(m["pecas"], m["porVideo"], semente, None), dur, semente, lufs))
    rng = np.random.default_rng(zlib.crc32(f"{m['nome']}:{semente}".encode()))
    n = int(SR * dur)
    mix = np.zeros(n, dtype=np.float32)
    passos = m["passos"]
    # o passo é a colcheia (ou a semicolcheia, com 16 por compasso)
    passo = 60 / m["andamento"] / (4 if passos == 16 else 2)
    compasso = passos * passo
    compassos = 1 if compasso > 4.2 else 2  # cada acorde dura de 4 a 8 s
    tom = NOTAS[m["tom"]]

    tit = min(marcos.get("titulo", 30.0), dur * 0.4)
    epi = max(min(marcos.get("epilogo", dur - 36), dur - 8), tit + 1)
    pulso = marcos.get("pulso")
    tambores = marcos.get("tambores")
    entra_voz = min(14.0, dur * 0.2)
    g_cama = [(0, 0.0), (2.5, 0.85), (tit, 0.9), (tit + 0.5, 1.1), (tit + 6, 0.9), (epi, 0.9), (epi + 4, 1.0), (dur - 4, 0.95), (dur, 0.0)]
    g_voz = [(0, 0.0), (entra_voz, 0.0), (entra_voz + 3, 0.9), (tit + 1, 1.0), (epi, 0.95), (epi + 3, 0.7), (dur - 3, 0.55), (dur, 0.0)]
    g_bat = [(0, 0.0), (tit, 0.0), (tit + 4, 1.0), (epi, 1.0), (epi + 2, 0.0), (dur, 0.0)]

    def tenso(t0: float) -> bool:
        return any(j and j[0] <= t0 < j[1] for j in (pulso, tambores))

    def por(x: np.ndarray, t0: float, ganho: float, pontos) -> None:
        i = int(t0 * SR)
        if i >= n:
            return
        m_ = min(len(x), n - i)
        tt = np.arange(i, i + m_, 64) / SR  # a curva muda devagar: um valor a cada 64 amostras basta
        g = np.repeat(_curva(pontos, tt), 64)[:m_].astype(np.float32)
        mix[i : i + m_] += x[:m_] * g * ganho

    feitas: dict = {}

    def guardada(chave, fazer):
        if chave not in feitas:
            feitas[chave] = fazer()
        return feitas[chave]

    cama, baixo, voz, bat = m["cama"], m["baixo"], m["voz"], m.get("bateria", {})
    dur_acorde = compassos * compasso
    desenhos = voz["desenhos"]
    ultimo = -1
    k, t0 = 0, 0.0
    while t0 < dur:
        grau, tipo = m["acordes"][k % len(m["acordes"])]
        raiz = (tom + int(grau)) % 12
        por(guardada(("cama", raiz, tipo), lambda: acorde(cama["timbre"], vozes(raiz, tipo, cama["centro"]), dur_acorde + min(2.4, dur_acorde / 2), rng)), t0, cama["ganho"], g_cama)
        grave = 28 + (raiz - 4) % 12  # de mi 1 a ré sustenido 2
        agudas = vozes(raiz, tipo, voz["centro"])
        ciclo = k // len(m["acordes"])
        # a voz descansa no último acorde de cada dois ciclos: a trilha respira
        descansa = ciclo % 2 == 1 and k % len(m["acordes"]) == len(m["acordes"]) - 1
        for c in range(compassos):
            tc = t0 + c * compasso
            for s, ch in enumerate(baixo["desenho"]):
                if ch == ".":
                    continue
                prox = next((j for j in range(s + 1, passos) if baixo["desenho"][j] != "."), passos)
                d = min(max((prox - s) * passo * 1.15, 0.3), 5.0)
                alvo = grave + (TIPOS[tipo][min(int(ch), len(TIPOS[tipo]) - 1)] if ch != "0" else 0)
                por(guardada(("baixo", alvo, round(d, 2)), lambda: nota(baixo["timbre"], alvo, d, rng)), tc + s * passo, baixo["ganho"], g_cama)
            if not descansa:
                # um desenho por compasso, sorteado pela semente do vídeo, sem repetir o de antes
                i = int(rng.integers(len(desenhos)))
                if i == ultimo:
                    i = (i + 1) % len(desenhos)
                ultimo = i
                dn = {"sino": 4.5, "piano": 2.2, "violao": 2.4, "tremolo": 2.8, "marimba": 0.9, "sint": 0.7, "pizz": 0.9}.get(voz["timbre"], 1.5)
                for s, g in enumerate(desenhos[i]):
                    if g < 0:
                        continue
                    alvo = agudas[g % 10 % len(agudas)] + 12 * (g // 10)
                    forca = (1.0 if s == 0 else 0.8) * (0.55 if tenso(tc) else 1.0) * float(rng.uniform(0.86, 1.0))
                    atraso = float(rng.uniform(0, 0.012)) if voz["timbre"] not in ("sint",) else 0.0
                    por(guardada(("voz", alvo), lambda: nota(voz["timbre"], alvo, dn, rng)), tc + s * passo + atraso, voz["ganho"] * forca, g_voz)
            for peca in ("bumbo", "vassoura", "chimbal", "tique"):
                for s, ch in enumerate(bat.get(peca, "")):
                    if ch == "x":
                        por(guardada(("bat", peca), lambda: batida(peca, rng)), tc + s * passo, bat["ganho"] * (1.6 if peca == "bumbo" else 1.0), g_bat)
        k += 1
        t0 += dur_acorde

    # o trecho tenso (roteiro.json › trilha): pulso grave a cada tempo e tambores a cada dois, no andamento da música
    tempo_ = 60 / m["andamento"]
    sempre = [(0, 1.0), (dur, 1.0)]
    if pulso:
        tb = np.ceil(pulso[0] / tempo_) * tempo_
        bumbo = batida("bumbo", rng)
        i = 0
        while tb < min(pulso[1], dur):
            por(bumbo, tb, (0.34 if i % 2 == 0 else 0.2) * min(1.0, 0.3 + (tb - pulso[0]) / 4), sempre)
            tb += tempo_
            i += 1
    if tambores:
        t = _t(1.2)
        golpe = (np.sin(2 * np.pi * np.cumsum(55 + 30 * np.exp(-t / 0.06)) / SR) * np.exp(-t / 0.35) + 0.4 * _faixa(rng.uniform(-1, 1, len(t)), 80, 900) * np.exp(-t / 0.08)).astype(np.float32)
        tb = np.ceil(tambores[0] / tempo_) * tempo_
        while tb < min(tambores[1] - 1.0, dur):
            por(golpe, tb, 0.8, sempre)
            tb += 2 * tempo_

    # ecos da música: cada um soma a mixagem de antes dele, atrasada; do fim para o começo, no lugar
    for atraso, ganho in m.get("eco", []):
        d = int(atraso * SR)
        fim = n
        while fim > d:
            ini = max(d, fim - TRECHO)
            mix[ini:fim] += mix[ini - d : fim - d].copy() * ganho
            fim = ini
    pontas = np.arange(n) / SR
    mix *= (np.clip(pontas / 1.0, 0, 1) * np.clip((dur - pontas) / 3.0, 0, 1)).astype(np.float32)
    return nivelar(mix)


# ------------------------------------------------------------------------------------------------------- o volume

def lufs(x: np.ndarray, curva=None) -> float:
    """Volume percebido aproximado (BS.1770: filtro K na frequência, blocos de 400 ms, portões de −70 e −10). Com `curva`,
    pontos (Hz, dB) de um corte, o volume que o som terá depois dele."""
    blocos = []
    for a in range(0, len(x), TRECHO):
        y = x[a : a + TRECHO].astype(np.float64)
        if len(y) < SR // 2:
            break
        f = np.fft.rfftfreq(len(y), 1 / SR)
        alta = 1 + 0.585 * (1 / (1 + (1500 / np.maximum(f, 1)) ** 4))  # +4 dB acima de ~1,5 kHz
        baixa = 1 / np.sqrt(1 + (38 / np.maximum(f, 0.1)) ** 4)  # corta abaixo de ~38 Hz
        if curva:
            alta = alta * 10 ** (np.interp(f, *zip(*curva)) / 20)
        y = np.fft.irfft(np.fft.rfft(y) * alta * baixa, len(y))
        j = int(SR * 0.4)
        blocos.append(np.mean(y[: len(y) // j * j].reshape(-1, j) ** 2, axis=1))
    if not blocos:
        return -70.0
    e = np.concatenate(blocos)
    e = e[e > 10 ** ((-70 + 0.691) / 10)]
    if not len(e):
        return -70.0
    e = e[e > e.mean() / 10]
    return float(-0.691 + 10 * np.log10(e.mean()))


def achar(arqs: list[str], bases: list[Path]) -> list[Path]:
    """Os arquivos da música pronta: caminho inteiro, ou relativo a uma das `bases` (o vídeo, depois o canal)."""
    achados = []
    for a in arqs:
        p = next((b / a for b in bases if (b / a).is_file()), None)
        if p is None:
            raise ValueError(f'não achei a música "{a}" (procurei em {", ".join(str(b) for b in bases)})')
        achados.append(p)
    return achados


def _abrir(arq: Path) -> np.ndarray:
    """O som do arquivo, em mono, sem o silêncio das pontas e no volume das músicas do motor."""
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(arq), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True)
    x = np.frombuffer(p.stdout, dtype="<f4").copy()
    if p.returncode or not len(x):
        raise ValueError(f'não consegui abrir a música "{arq.name}": {p.stderr.decode("utf-8", "replace").strip()[-200:] or "sem áudio"}')
    j = SR // 20
    e = np.sqrt(np.mean(x[: len(x) // j * j].reshape(-1, j) ** 2, axis=1))
    soa = np.flatnonzero(e > e.max() * 0.01) if len(e) and e.max() > 0 else []
    x = x[soa[0] * j : (soa[-1] + 1) * j] if len(soa) else x[:0]
    if len(x) < SR * 20:
        raise ValueError(f'a música "{arq.name}" tem só {len(x) / SR:.0f} s de som: repetida, cansa (use uma de 20 s ou mais)')
    return nivelar(x)


def rodizio(arqs: list[str], quantas: int, video: str, livro: Path | None) -> list[str]:
    """As músicas deste vídeo: as menos usadas no canal, sem as do vídeo anterior (se der), na ordem sorteada pelo nome
    do vídeo. O `livro` (trilha/uso.json do canal) guarda o que cada vídeo tocou; refazer a trilha dá as mesmas."""
    quantas = min(quantas, len(arqs))
    uso = json.loads(livro.read_text(encoding="utf-8")) if livro and livro.exists() else {}
    ja = uso.pop(video, None)
    if ja and len(ja) == quantas and set(ja) <= set(arqs):
        return ja
    tocadas = [a for l in uso.values() for a in l]
    ultimas = list(uso.values())[-1] if uso else []
    escolhidas = sorted(arqs, key=lambda a: (tocadas.count(a), a in ultimas, zlib.crc32(f"{video}|{a}".encode("utf-8"))))[:quantas]
    if livro:
        livro.parent.mkdir(parents=True, exist_ok=True)
        livro.write_text(json.dumps({**uso, video: escolhidas}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return escolhidas


def _fatias(tams: list[int], n: int, f: int) -> list[int]:
    """Quanto tocar de cada música para todas entrarem em `n` amostras; se nem inteiras dão, inteiras (e repetem)."""
    falta = n + f * (len(tams) - 1)
    if sum(tams) <= falta:
        return tams
    for i, t in enumerate(sorted(tams)):
        parte = -(-falta // (len(tams) - i))
        if t >= parte:
            return [min(x, parte) for x in tams]
        falta -= t
    return tams


def tocar_prontas(arqs: list[Path], dur: float) -> np.ndarray:
    """Música pronta com `dur` segundos: todas, uma depois da outra, emendadas com fusão, repetindo até o fim."""
    n, f = int(SR * dur), int(SR * CRUZA)
    sobe = np.sin(np.linspace(0, np.pi / 2, f, dtype=np.float32))
    abertas = [_abrir(a) for a in arqs]
    abertas = [x[:t] for x, t in zip(abertas, _fatias([len(x) for x in abertas], n, f))]
    saida = np.zeros(n, dtype=np.float32)
    pos = i = 0
    while True:
        x = abertas[i % len(abertas)]
        ultima = pos + len(x) >= n
        y = x[: n - pos].copy()
        if i:
            k = min(f, len(y))
            y[:k] *= sobe[:k]
        if not ultima:
            y[-f:] *= sobe[::-1]
        saida[pos : pos + len(y)] += y
        if ultima:
            break
        pos += len(y) - f
        i += 1
    entra, sai = min(n, int(SR * 1.5)), min(n, int(SR * 4))
    saida[:entra] *= np.linspace(0, 1, entra, dtype=np.float32)
    saida[-sai:] *= np.linspace(1, 0, sai, dtype=np.float32)
    return saida


def nivelar(x: np.ndarray, alvo: float = ALVO_LUFS, teto: float = 0.9) -> np.ndarray:
    """Leva ao volume da música de sempre; o pico que passar do joelho (0,7) é arredondado, não cortado."""
    for _ in range(2):  # arredondar os picos baixa um pouco o volume: a segunda volta acerta
        x *= np.float32(10 ** ((alvo - lufs(x)) / 20))
        for a in range(0, len(x), TRECHO):
            y = x[a : a + TRECHO]
            alto = np.abs(y) > 0.7
            y[alto] = np.sign(y[alto]) * (0.7 + (teto - 0.7) * np.tanh((np.abs(y[alto]) - 0.7) / (teto - 0.7)))
    return x

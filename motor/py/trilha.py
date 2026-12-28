"""Trilha e efeitos sonoros, 100% sintetizados (sem direitos autorais).

Uso:  python motor/py/trilha.py <pasta do vídeo>     grava <vídeo>/gerado/trilha.wav (o bin/motor.mjs chama assim)
      python motor/py/trilha.py --sons <pasta>       refaz os efeitos (selva, apito, carimbo, boom...) nessa pasta
      python motor/py/trilha.py --amostras <pasta> [música…]   45 s de cada música do motor, para escolher ouvindo
A música é a do canal (canal.json › musica; "trilha": {"musica": …} no roteiro troca num vídeo só), tocada pelo
motor/py/musica.py. Canal sem a chave: a de sempre, feita aqui, igual byte a byte.
"musica": {"arquivo": "trilha/x.mp3"} (ou uma lista, em rodízio: "porVideo") toca a música pronta do criador, sempre a 30 dB ou mais da
voz e fora da faixa da fala, mesmo sem as duas chaves abaixo.
Com "musicaAbaixoDaVoz": N (canal.json ou roteiro; 16/12/2026), mede a voz do vídeo (os blocos do timeline.json) e
grava a trilha para tocar a N dB abaixo dela, já contando a volMusica que o compilar aplica (motor/lib/volume.mjs).
Com "musicaForaDaVoz": true (ou o máximo em %, padrão 15; 17/12/2026), tira da música a faixa de frequência da fala
(250 Hz a 4 kHz) até ela ter no máximo esse tanto da energia: a música fica no grave, embaixo da voz, sem cobrir o narrador.
Lê gerado/timeline.json para saber a duração e onde a música cresce; "trilha": {"pulso": [blocoA, blocoB],
"tambores": [blocoA, blocoB]} no roteiro.json diz onde entra o trecho tenso.
Os efeitos do motor ficam prontos em motor/assets/sons (não mudam de um vídeo para outro).
Veio de um projeto anterior (scripts/trilha_doc.py) em 26/11/2026: mesma música, byte a byte.
"""
import json
import math
import os
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # o motor chama com -I, que tira a pasta do script

# A OpenBLAS do numpy reserva memória para cada núcleo ao carregar (~500 MB nesta máquina, com 16 núcleos), e a trilha
# não usa contas de matriz: com 1 núcleo, o pico de um vídeo de 3:49 caiu de 923 para 449 MB, com o mesmo som (26/11/2026).
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import calma  # noqa: E402
import musica  # noqa: E402
import numpy as np  # noqa: E402 (depois da variável acima, de propósito)

SR = 44100
PASTA = Path(".")  # onde salvar() grava; main() aponta para gerado/ do vídeo (ou para a pasta de --sons)
rng = np.random.default_rng(7)
# A trilha inteira é feita por trechos de 10 s (26/11/2026). Antes, as camadas, as curvas de volume e os ecos ocupavam
# ~3 GB num vídeo de 11 min; agora ficam só as 5 camadas (~1,2 GB). As contas são as mesmas, na mesma ordem: o arquivo
# sai igual byte a byte.
TRECHO = SR * 10


def salvar(nome: str, x: np.ndarray, pico: float | None = 0.9) -> None:
    """Grava em 16 bits, com o maior pico em `pico`; None grava como está (a música do canal já vem no volume certo)."""
    if pico is not None:
        x = np.asarray(x, dtype=np.float64)
    m = 1.0 if pico is None else max((float(np.max(np.abs(x[i : i + TRECHO]))) for i in range(0, len(x), TRECHO)), default=0.0) or 1.0
    with wave.open(str(PASTA / nome), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        for i in range(0, len(x), TRECHO):
            w.writeframes(((x[i : i + TRECHO] / m * (pico or 1.0)) * 32767).astype("<i2").tobytes())


def tempo(dur: float) -> np.ndarray:
    return np.arange(int(SR * dur)) / SR


def env(n: int, ataque: float, queda: float) -> np.ndarray:
    t = np.arange(n) / SR
    return np.clip(t / max(ataque, 1e-4), 0, 1) * np.exp(-np.maximum(t - ataque, 0) / queda)


def banda(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))


def seno(f, t):
    return np.sin(2 * np.pi * f * t)


def ruido(n: int) -> np.ndarray:
    return rng.uniform(-1, 1, n)


def hz(nota: str) -> float:
    """'D3' -> frequência (lá 4 = 440 Hz)."""
    nomes = {"C": -9, "C#": -8, "Db": -8, "D": -7, "D#": -6, "Eb": -6, "E": -5, "F": -4, "F#": -3, "Gb": -3,
             "G": -2, "G#": -1, "Ab": -1, "A": 0, "A#": 1, "Bb": 1, "B": 2}
    nome, oitava = nota[:-1], int(nota[-1])
    return 440.0 * 2 ** ((nomes[nome] + 12 * (oitava - 4)) / 12)


# Ré menor, devagar: cada acorde dura 2 compassos a 64 bpm (7,5 s); o ciclo inteiro dá 60 s.
ACORDES = [
    ("D2", ["D3", "F3", "A3", "D4"]),
    ("Bb1", ["Bb2", "D3", "F3", "Bb3"]),
    ("F2", ["F3", "A3", "C4", "F4"]),
    ("C2", ["C3", "E3", "G3", "C4"]),
    ("D2", ["D3", "F3", "A3", "E4"]),
    ("G1", ["G2", "Bb2", "D3", "G3"]),
    ("Bb1", ["Bb2", "D3", "F3", "A3"]),
    ("A1", ["A2", "C#3", "E3", "A3"]),
]
BATIDA = 60 / 64
DUR_ACORDE = 8 * BATIDA


def curva(t: np.ndarray, pontos: list[tuple[float, float]]) -> np.ndarray:
    xs, ys = zip(*pontos)
    return np.interp(t, xs, ys)


def trilha(dur: float, marcos: dict[str, float]) -> np.ndarray:
    n = int(SR * dur)
    pad = np.zeros(n)
    grave = np.zeros(n)
    harpa = np.zeros(n)
    pulso = np.zeros(n)

    def por(dest: np.ndarray, x: np.ndarray, t0: float, ganho: float = 1.0) -> None:
        i = int(t0 * SR)
        if i >= n or i + len(x) <= 0:
            return
        j = max(0, -i)
        i = max(i, 0)
        m = min(len(x) - j, n - i)
        dest[i : i + m] += x[j : j + m] * ganho

    k, t0 = 0, 0.0
    while t0 < dur:
        raiz, notas = ACORDES[k % len(ACORDES)]
        seg = DUR_ACORDE + 2.5
        ts = tempo(seg)
        contorno = np.clip(ts / 1.8, 0, 1) * np.clip((seg - ts) / 2.2, 0, 1)
        for v, nome in enumerate(notas):
            f = hz(nome)
            voz = seno(f, ts) + 0.6 * seno(f * 1.004, ts + 0.01 * v) + 0.18 * seno(2 * f * 0.998, ts) + 0.06 * seno(3 * f, ts)
            voz *= 0.85 + 0.15 * np.sin(2 * np.pi * (0.17 + 0.05 * v) * ts + v)
            por(pad, voz * contorno, t0, 0.12)
        fr = hz(raiz)
        baixo = seno(fr, ts) + 0.35 * seno(2 * fr, ts) + 0.1 * seno(3 * fr, ts)
        por(grave, baixo * contorno, t0, 0.35)
        # harpa: uma nota do acorde por batida, oitava acima, com pausas
        desenho = [0, 2, 1, 3, 2, 1, 3, -1]
        for b, idx in enumerate(desenho):
            if idx < 0:
                continue
            f = hz(notas[idx]) * 2
            tn = tempo(2.6)
            nota = (seno(f, tn) + 0.35 * seno(2 * f, tn) * np.exp(-tn / 0.4) + 0.12 * seno(3 * f, tn) * np.exp(-tn / 0.2))
            por(harpa, nota * env(len(tn), 0.006, 0.9), t0 + b * BATIDA, 0.16)
        # pulso grave (só aparece onde a curva de tensão deixa)
        for b in range(8):
            tk = tempo(0.5)
            fk = 48 + 40 * np.exp(-tk / 0.05)
            bumbo = np.sin(2 * np.pi * np.cumsum(fk) / SR) * np.exp(-tk / 0.18)
            por(pulso, bumbo, t0 + b * BATIDA, 0.5 if b % 2 == 0 else 0.3)
        k += 1
        t0 += DUR_ACORDE

    rev = marcos.get("revolta", dur * 0.6)
    fim_rev = marcos.get("fim_revolta", rev + 22)
    tit = marcos.get("titulo", 30.0)
    epi = marcos.get("epilogo", dur - 36)
    # trechos de tensão: pulso grave e tambores (padrão: a revolta do Fordlândia)
    p0, p1 = marcos.get("pulso", (rev, fim_rev))
    d0, d1 = marcos.get("tambores", (rev + 6.0, fim_rev))
    # intensidade de cada camada ao longo do vídeo (as curvas são calculadas trecho a trecho, na mixagem)
    pts_pad = [(0, 0.0), (2.5, 0.75), (tit - 3, 0.8), (tit + 0.5, 1.15), (tit + 5, 0.85), (d0 - 3, 0.85), (d0, 1.0), (d1, 1.0), (d1 + 3, 0.8), (max(epi, d1 + 4), 0.8), (max(epi, d1 + 4) + 4, 0.95), (dur - 4, 0.9), (dur, 0.0)]
    pts_harpa = [(0, 0.0), (16, 0.0), (19, 0.8), (tit - 1, 0.8), (tit + 1, 1.0), (d0 - 2, 0.85), (d0 + 1, 0.4), (d1, 0.4), (d1 + 2, 0.85), (max(epi, d1 + 3), 0.85), (max(epi, d1 + 3) + 3, 0.6), (dur - 3, 0.5), (dur, 0.0)]
    pts_pulso = [(0, 0.0), (p0 - 3, 0.0), (p0, 0.7), (d0, 0.9), (p1 - 1, 0.9), (p1 + 2, 0.0), (dur, 0.0)]

    # tambores fortes no trecho mais tenso
    tambor = np.zeros(n)
    t_bat = d0
    while t_bat < d1 - 1.5:
        tb = tempo(1.2)
        f = 55 + 30 * np.exp(-tb / 0.06)
        golpe = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tb / 0.35) + 0.4 * banda(ruido(len(tb)), 80, 900) * np.exp(-tb / 0.08)
        por(tambor, golpe, t_bat, 0.55)
        t_bat += 2 * BATIDA

    # mixagem trecho a trecho, gravada por cima do pad (cada trecho do pad só é lido antes de ser trocado)
    mix = pad
    for a in range(0, n, TRECHO):
        b = min(n, a + TRECHO)
        tt = np.arange(a, b) / SR
        g_pad = curva(tt, pts_pad)
        mix[a:b] = g_pad * pad[a:b] + g_pad * grave[a:b] + curva(tt, pts_harpa) * harpa[a:b] + curva(tt, pts_pulso) * pulso[a:b] + tambor[a:b]
    del grave, harpa, pulso, tambor
    # eco simples para dar espaço: cada eco soma a mixagem de antes dele, atrasada. Feito no lugar, do fim para o
    # começo: o trecho lido (d amostras antes) ainda não foi mexido nesta volta.
    for atraso, ganho in [(0.31, 0.22), (0.53, 0.14), (0.87, 0.08)]:
        d = int(atraso * SR)
        fim = n
        while fim > d:
            ini = max(d, fim - TRECHO)
            mix[ini:fim] += mix[ini - d : fim - d] * ganho
            fim = ini
    for a in range(0, n, TRECHO):
        b = min(n, a + TRECHO)
        tt = np.arange(a, b) / SR
        mix[a:b] = mix[a:b] * np.clip(tt / 1.0, 0, 1) * np.clip((dur - tt) / 3.0, 0, 1)
    return mix


def selva(dur: float = 40.0) -> np.ndarray:
    """Floresta ao entardecer: cigarras, pássaros esparsos e água ao fundo."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    cigarra = banda(ruido(n), 4200, 7800) * (0.55 + 0.45 * np.sin(2 * np.pi * 37 * t) ** 2) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t))
    agua = banda(ruido(n), 90, 500) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.23 * t))
    passaros = np.zeros(n)
    for _ in range(int(dur * 0.9)):
        tb = tempo(rng.uniform(0.08, 0.22))
        f0 = rng.uniform(2200, 4200)
        f = f0 * (1 + rng.uniform(-0.25, 0.35) * tb / tb[-1])
        canto = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tb / tb[-1]) ** 2
        for rep in range(int(rng.integers(1, 4))):
            i = int(rng.uniform(0, dur - 0.6) * SR) if rep == 0 else i + int(rng.uniform(0.12, 0.25) * SR)
            m = min(len(canto), n - i)
            passaros[i : i + m] += canto[:m] * rng.uniform(0.3, 1.0)
    x = 0.18 * cigarra + 0.5 * agua + 0.35 * passaros
    return x * np.clip(t / 1.5, 0, 1) * np.clip((dur - t) / 1.5, 0, 1)


def apito() -> np.ndarray:
    """Apito de navio a vapor: acorde grave com sopro."""
    t = tempo(2.2)
    corpo = sum(a * (seno(f, t) + 0.3 * seno(2 * f, t)) for f, a in [(196.0, 1.0), (246.9, 0.8), (293.7, 0.6)])
    sopro = banda(ruido(len(t)), 300, 2500) * 0.35
    contorno = np.clip(t / 0.15, 0, 1) * np.clip((2.2 - t) / 0.5, 0, 1)
    return (corpo * (0.9 + 0.1 * np.sin(2 * np.pi * 5 * t)) + sopro) * contorno


def carimbo() -> np.ndarray:
    t = tempo(0.45)
    baque = seno(85, t) * np.exp(-t / 0.07)
    tapa = banda(ruido(len(t)), 900, 4500) * np.exp(-t / 0.025)
    return baque + 0.7 * tapa


def boom() -> np.ndarray:
    """Abertura de capítulo: ar subindo e um impacto grave longo."""
    t = tempo(3.0)
    sobe = banda(ruido(len(t)), 400, 5000) * np.clip(t / 0.6, 0, 1) ** 2 * (t < 0.6)
    f = 42 + 25 * np.exp(-np.maximum(t - 0.6, 0) / 0.15)
    impacto = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-np.maximum(t - 0.6, 0) / 0.9) * (t >= 0.6)
    return 0.4 * sobe + impacto


def papel() -> np.ndarray:
    t = tempo(0.7)
    return banda(ruido(len(t)), 700, 6500) * np.exp(-(((t / 0.7) - 0.4) / 0.2) ** 2)


def quebra() -> np.ndarray:
    """Louça e panelas caindo: estilhaços agudos e batidas metálicas."""
    t = tempo(1.4)
    n = len(t)
    out = np.zeros(n)
    for _ in range(26):
        i = int(rng.uniform(0, 0.9) * SR)
        m = min(int(0.25 * SR), n - i)
        tb = np.arange(m) / SR
        cac = banda(ruido(m), 2500, 11000) * np.exp(-tb / rng.uniform(0.01, 0.05))
        out[i : i + m] += cac * rng.uniform(0.3, 1.0)
    for _ in range(5):
        i = int(rng.uniform(0, 0.8) * SR)
        m = min(int(0.6 * SR), n - i)
        tb = np.arange(m) / SR
        f = rng.uniform(600, 1400)
        sino = sum(a * seno(f * r, tb) * np.exp(-tb / d) for r, a, d in [(1, 1, 0.25), (2.76, 0.5, 0.12), (5.4, 0.25, 0.06)])
        out[i : i + m] += sino * 0.5
    baque = seno(70, t) * np.exp(-t / 0.12)
    return out + 0.6 * baque


def moedas() -> np.ndarray:
    t = tempo(1.0)
    n = len(t)
    out = np.zeros(n)
    for _ in range(9):
        i = int(rng.uniform(0, 0.55) * SR)
        m = min(int(0.4 * SR), n - i)
        tb = np.arange(m) / SR
        f = rng.uniform(2800, 4600)
        out[i : i + m] += sum(a * seno(f * r, tb) * np.exp(-tb / d) for r, a, d in [(1, 1, 0.09), (1.51, 0.6, 0.06), (2.33, 0.35, 0.04)])
    return out


def jato() -> np.ndarray:
    """Caça passando: rugido que cresce, passa (efeito Doppler) e some."""
    t = tempo(2.6)
    n = len(t)
    passagem = np.exp(-(((t - 1.1) / 0.45) ** 2))
    rugido = banda(ruido(n), 150, 2500) * (0.25 + passagem)
    f = 900 - 500 * np.tanh((t - 1.1) * 3)
    assobio = 0.25 * np.sin(2 * np.pi * np.cumsum(f) / SR) * passagem
    return (rugido + assobio) * np.clip(t / 0.3, 0, 1) * np.clip((2.6 - t) / 0.6, 0, 1)


def ping() -> np.ndarray:
    """Radar/sonar: bipe agudo com eco."""
    t = tempo(1.2)
    bipe = seno(1320, t) * np.exp(-t / 0.18) * np.clip(t / 0.005, 0, 1)
    eco = np.zeros(len(t))
    d = int(0.32 * SR)
    eco[d:] = bipe[: len(t) - d] * 0.35
    return bipe + eco


def relogio() -> np.ndarray:
    """Tique-taque de relógio de fábrica (4 batidas)."""
    out = np.zeros(int(SR * 2.1))
    for k in range(4):
        tb = tempo(0.06)
        f = 2600 if k % 2 == 0 else 1900
        x = (seno(f, tb) + 0.4 * banda(ruido(len(tb)), 2000, 8000)) * np.exp(-tb / 0.01)
        i = int(k * 0.5 * SR)
        out[i : i + len(x)] += x
    return out


def mar(dur: float = 50.0) -> np.ndarray:
    """Fundo do mar: ronco grave que vai e volta, chiado abafado e bolhas esparsas."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    ronco = banda(ruido(n), 35, 260) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.07 * t) * np.sin(2 * np.pi * 0.031 * t + 1))
    chiado = banda(ruido(n), 300, 1400) * (0.3 + 0.2 * np.sin(2 * np.pi * 0.11 * t + 2))
    bol = np.zeros(n)
    for _ in range(int(dur * 1.2)):
        tb = tempo(rng.uniform(0.03, 0.07))
        f0 = rng.uniform(350, 900)
        f = f0 * (1 + 1.8 * tb / tb[-1])
        b = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tb / tb[-1])
        i = int(rng.uniform(0, dur - 0.2) * SR)
        bol[i : i + len(b)] += b * rng.uniform(0.15, 0.5)
    x = 0.9 * ronco + 0.25 * chiado + 0.35 * bol
    return x * np.clip(t / 2.0, 0, 1) * np.clip((dur - t) / 2.0, 0, 1)


def ondas(dur: float = 20.0) -> np.ndarray:
    """Praia: ondas quebrando a cada ~5 s, com espuma."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    fase = (t % 5.3) / 5.3
    onda = np.exp(-((fase - 0.35) / 0.12) ** 2) + 0.4 * np.exp(-((fase - 0.6) / 0.25) ** 2)
    x = banda(ruido(n), 120, 5000) * (0.15 + onda) + 0.5 * banda(ruido(n), 40, 200) * (0.3 + 0.5 * onda)
    return x * np.clip(t / 1.5, 0, 1) * np.clip((dur - t) / 1.5, 0, 1)


def bolhas() -> np.ndarray:
    """Rajada curta de bolhas subindo."""
    t = tempo(1.6)
    out = np.zeros(len(t))
    for k in range(16):
        tb = tempo(rng.uniform(0.03, 0.06))
        f0 = rng.uniform(400, 1100)
        f = f0 * (1 + 2.2 * tb / tb[-1])
        b = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tb / tb[-1])
        i = int((0.04 * k + rng.uniform(0, 0.4)) * SR)
        m = min(len(b), len(t) - i)
        out[i : i + m] += b[:m] * rng.uniform(0.4, 1.0)
    return out


def chuva(dur: float = 12.0) -> np.ndarray:
    """Chuva: chiado agudo com gotas."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    x = banda(ruido(n), 1500, 9000) * 0.5 + banda(ruido(n), 200, 1200) * 0.25
    for _ in range(int(dur * 25)):
        i = int(rng.uniform(0, dur - 0.05) * SR)
        tb = tempo(0.02)
        x[i : i + len(tb)] += banda(ruido(len(tb)), 2000, 7000) * np.exp(-tb / 0.004) * rng.uniform(0.3, 1.2)
    return x * np.clip(t / 1.5, 0, 1) * np.clip((dur - t) / 1.5, 0, 1)


def efeitos() -> None:
    """Os efeitos sonoros fixos do motor (motor/assets/sons). O sorteio deles depende do que veio antes no rng."""
    salvar("selva.wav", selva(), 0.8)
    salvar("apito.wav", apito(), 0.8)
    salvar("carimbo.wav", carimbo(), 0.8)
    salvar("boom.wav", boom(), 0.85)
    salvar("papel.wav", papel(), 0.6)
    salvar("quebra.wav", quebra(), 0.85)
    salvar("moedas.wav", moedas(), 0.6)
    salvar("relogio.wav", relogio(), 0.6)
    salvar("jato.wav", jato(), 0.7)
    salvar("ping.wav", ping(), 0.6)
    salvar("mar.wav", mar(), 0.7)
    salvar("ondas.wav", ondas(), 0.7)
    salvar("bolhas.wav", bolhas(), 0.6)
    salvar("chuva.wav", chuva(), 0.6)


#: A faixa da fala (Hz). Música com energia nela cobre o narrador. Medido em 17/12/2026 nos vídeos de um canal: a música
#: antiga tinha 10% da energia aqui e nenhuma reclamação; a nova (violão), 66 a 71%, com o mesmo volume em LUFS, e o vídeo
#: que viralizou juntou 16 reclamações da música em 34 comentários.
FAIXA_VOZ = (250.0, 4000.0)


def ler_wav(arq: Path) -> np.ndarray:
    with wave.open(str(arq), "rb") as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768


def espectro(x: np.ndarray, n: int = 400) -> tuple[np.ndarray, np.ndarray]:
    """O espectro médio (potência) de até n janelas de 0,4 s espalhadas pelo som, sem as mudas."""
    j = int(SR * 0.4)
    S = np.zeros(j // 2 + 1)
    jan = np.hanning(j)
    for i in np.linspace(0, max(0, len(x) - j), num=max(1, min(n, len(x) // j)), dtype=int):
        y = np.asarray(x[i : i + j], dtype=np.float64)
        if len(y) == j and np.sqrt(np.mean(y**2)) > 1e-5:
            S += np.abs(np.fft.rfft(y * jan)) ** 2
    return np.fft.rfftfreq(j, 1 / SR), S


def curva_fora_da_voz(corte: float) -> list[tuple[float, float]]:
    """Pontos (Hz, dB) do corte: inteiro de 300 Hz a 3,5 kHz, com rampas até 180 Hz e 5,5 kHz (o grave fica)."""
    return [(0, 0), (180, 0), (300, -corte), (3500, -corte), (5500, 0), (SR / 2, 0)]


def fatia_da_voz(f: np.ndarray, S: np.ndarray, corte: float = 0.0) -> float:
    """% da energia da música (acima de 40 Hz) na faixa da voz, depois de um corte de `corte` dB."""
    hz, db = zip(*curva_fora_da_voz(corte))
    P = S * 10 ** (np.interp(f, hz, db) / 10)
    total = P[f > 40].sum()
    return float(100 * P[(f >= FAIXA_VOZ[0]) & (f < FAIXA_VOZ[1])].sum() / total) if total > 0 else 0.0


def tirar_da_voz(arq: Path, alvo: float) -> str:
    """Corta a faixa da voz da trilha (ffmpeg firequalizer, fase linear) o mínimo para ficar em `alvo`% e confere."""
    f, S = espectro(ler_wav(arq))
    antes = fatia_da_voz(f, S)
    corte = next((c for c in range(0, 40, 3) if fatia_da_voz(f, S, c) <= alvo), 39)
    if corte:
        pontos = ";".join(f"entry({hz:g},{db:g})" for hz, db in curva_fora_da_voz(corte))
        tmp = arq.with_name("trilha-corte.wav")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(arq), "-af", f"firequalizer=gain_entry='{pontos}':delay=0.05:zero_phase=on",
                        "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", str(tmp)], check=True)
        os.replace(tmp, arq)
    depois = fatia_da_voz(*espectro(ler_wav(arq)))
    if depois > alvo + 5:
        sys.exit(f"musicaForaDaVoz: a música ficou com {depois:.0f}% na faixa da voz mesmo com {corte} dB de corte (o máximo é {alvo:g}%)")
    return f"; faixa da voz: {antes:.0f}% → {depois:.0f}% (corte de {corte} dB)"


def lufs_da_voz(gerado: Path, beats: list[dict]) -> float:
    """O volume da narração: os blocos do timeline.json, um depois do outro, medidos como a música (musica.lufs)."""
    arqs = [gerado / b["arquivo"] for b in beats if b.get("arquivo") and (gerado / b["arquivo"]).exists()]
    if not arqs:
        sys.exit("musicaAbaixoDaVoz: não achei a narração dos blocos (rode narrar antes da trilha)")
    with tempfile.TemporaryDirectory() as tmp:
        lista = Path(tmp) / "voz.txt"
        lista.write_text("".join(f"file '{a.as_posix()}'\n" for a in arqs), encoding="utf-8")
        p = subprocess.run(["ffmpeg", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lista), "-ac", "1", "-ar", str(SR),
                            "-f", "f32le", "-"], capture_output=True, check=True)
    return musica.lufs(np.frombuffer(p.stdout, dtype="<f4"))


def main() -> None:
    global PASTA
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")  # a mensagem do sys.exit saía com os acentos quebrados no Windows
    if len(sys.argv) < 2:
        sys.exit("Uso: python motor/py/trilha.py <pasta do vídeo>   |   python motor/py/trilha.py --sons <pasta>")
    if sys.argv[1] == "--sons":
        PASTA = Path(sys.argv[2])
        PASTA.mkdir(parents=True, exist_ok=True)
        efeitos()
        print("efeitos em", PASTA)
        return
    if sys.argv[1] == "--amostras":
        PASTA = Path(sys.argv[2])
        PASTA.mkdir(parents=True, exist_ok=True)
        for pedido in sys.argv[3:] or list(musica.tabela()):
            try:
                m = musica.escolher(json.loads(pedido) if pedido.startswith("{") else pedido)
            except ValueError as e:
                sys.exit(str(e))
            if m.get("arquivos"):
                sys.exit("--amostras é das músicas do motor; a pronta já é um arquivo: abra e ouça")
            if m.get("pecas"):  # um arquivo por peça: quem ouve pode tirar a que não gostar ("pecas" no canal.json)
                for p in m["pecas"]:
                    salvar(f"{m['nome']}-{p}.wav", musica.nivelar(calma.compor(p, 45.0, "amostra"), -20.0), None)
                    print(f"{m['nome']} › {p}: {calma.PECAS[p]['descricao']}")
                continue
            x = trilha(45.0, {"titulo": 12.0}) if m.get("antiga") else musica.tocar(m, 45.0, {"titulo": 12.0}, "amostra")
            salvar(f"{m['nome']}.wav", x, 0.9 if m.get("antiga") else None)
            print(f"{m['nome']}: {m['descricao']} (combina com: {m['combina']})")
        print("amostras em", PASTA)
        return
    video = Path(sys.argv[1]).resolve()
    PASTA = video / "gerado"
    dados = json.loads((PASTA / "timeline.json").read_text(encoding="utf-8"))
    ini = {b["id"]: b["inicio"] for b in dados["beats"]}
    marcos = {"titulo": ini.get("titulo", 30.0), "revolta": ini.get("revolta", dados["total"] * 0.6)}
    ids = [b["id"] for b in dados["beats"]]
    if "revolta" in ids and ids.index("revolta") + 1 < len(ids):
        marcos["fim_revolta"] = ini[ids[ids.index("revolta") + 1]]
    if "hoje" in ini:
        marcos["epilogo"] = ini["hoje"]
    # o roteiro pode dizer onde entram o pulso e os tambores: "trilha": {"pulso": [bloco, bloco], "tambores": [bloco, bloco]}
    rot = json.loads((video / "roteiro.json").read_text(encoding="utf-8"))
    conf = rot.get("trilha", {})
    canal_json = video.parent.parent / "canal.json"
    canal = json.loads(canal_json.read_text(encoding="utf-8")) if video.parent.name == "videos" and canal_json.exists() else {}
    try:
        m = musica.escolher(conf.get("musica") or canal.get("musica"))
        pronta = pecas = None
        livro = video.parent.parent / "trilha" / "uso.json" if canal else None
        if m.get("pecas"):
            pecas = musica.rodizio(m["pecas"], m["porVideo"], video.name, livro)
            m["nome"] = f"{m['nome']}: " + " + ".join(pecas)
            if "pulso" in conf or "tambores" in conf:
                print("o pulso e os tambores do roteiro não entram: as músicas calmas não têm batida")
        if m.get("arquivos"):
            musica.achar(m["arquivos"], [video, video.parent.parent])  # a lista inteira: a que falta aparece já, não no 3º vídeo
            do_video = musica.rodizio(m["arquivos"], m["porVideo"], video.name, livro)
            pronta = musica.achar(do_video, [video, video.parent.parent])
            m["nome"] = " + ".join(p.stem for p in pronta)
    except ValueError as e:
        sys.exit(f"musica: {e}")
    for chave in ("pulso", "tambores"):
        if chave in conf:
            marcos[chave] = (ini[conf[chave][0]], ini[conf[chave][1]])
    if "veredito" in ini:
        marcos["epilogo"] = ini["veredito"]
    abaixo = rot.get("musicaAbaixoDaVoz", canal.get("musicaAbaixoDaVoz"))
    if pronta or pecas:  # a música pronta e as calmas nunca tocam mais alto que isto (o render usa a mesma conta: motor/lib/volume.mjs)
        if abaixo is not None and float(abaixo) < musica.PRONTA_ABAIXO:
            print(f"musicaAbaixoDaVoz {float(abaixo):g} é alto demais para esta música: usei {musica.PRONTA_ABAIXO:g}")
        abaixo = max(musica.PRONTA_ABAIXO, float(abaixo or 0))
        if pronta and not m["credito"]:
            print('ATENÇÃO: a música pronta está sem "credito" (de onde veio e a licença): sem licença, não publique com ela')
    elif abaixo is None or float(abaixo) < musica.PRONTA_ABAIXO:
        print(f'ATENÇÃO: a trilha pode ficar alta; "musicaAbaixoDaVoz": {musica.PRONTA_ABAIXO:g} no canal.json a deixa baixa')
    fora = rot.get("musicaForaDaVoz", canal.get("musicaForaDaVoz", True if pronta or pecas else None))
    nivel = ""
    if abaixo is None and m.get("antiga"):
        salvar("trilha.wav", trilha(dados["total"] + 1.0, marcos), 0.9)
    elif abaixo is None:
        salvar("trilha.wav", musica.tocar(m, dados["total"] + 1.0, marcos, video.name), None)
    else:
        # a mesma volMusica do compilar (o vídeo de mapa não lê a do canal): a trilha toca a N dB da voz no vídeo
        vol = rot.get("volMusica", 0.045 if rot.get("tipo") == "mapa" else canal.get("volMusica", 0.045))
        voz = lufs_da_voz(PASTA, dados["beats"])
        if pronta:
            try:
                x = musica.tocar_prontas(pronta, dados["total"] + 1.0)
            except ValueError as e:
                sys.exit(f"musica: {e}")
        elif pecas:
            corte = curva_fora_da_voz(12) if fora else None  # 12 dB: o corte do meio das nove
            x = calma.tocar(pecas, dados["total"] + 1.0, video.name, lambda y: musica.lufs(y, corte))
        else:
            x = trilha(dados["total"] + 1.0, marcos) if m.get("antiga") else musica.tocar(m, dados["total"] + 1.0, marcos, video.name)
        salvar("trilha.wav", musica.nivelar(np.asarray(x, dtype=np.float32), voz - float(abaixo) - 20 * math.log10(vol)), None)
        nivel = f", {float(abaixo):g} dB abaixo da voz ({voz:.1f} LUFS)"
    if fora:
        nivel += tirar_da_voz(PASTA / "trilha.wav", 15.0 if fora is True else float(fora))
        if abaixo is not None:  # o corte tira energia: a trilha fica ainda mais baixa que o pedido
            nivel += f", a {voz - musica.lufs(ler_wav(PASTA / 'trilha.wav')) - 20 * math.log10(vol):.0f} dB da voz no vídeo"
    como = "pronta" if pronta else "sem batida" if pecas else f"{m['tom']}, {m['andamento']:g} bpm"
    print(f"trilha: {PASTA / 'trilha.wav'} ({dados['total'] / 60:.1f} min, música {m['nome']}, {como}{nivel})")


if __name__ == "__main__":
    main()

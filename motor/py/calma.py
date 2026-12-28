"""As trilhas calmas: poucas notas, instrumentos de madeira e feltro, pausas e uma sala em volta. Tudo sintetizado aqui.

Nasceu em 27/12/2026: o dono de um canal achou as músicas do musica.py "todas irritantes". Medidas, elas tinham de 125 a
303 ataques por minuto, em grade fixa, com batida o tempo todo. Aqui cada peça tem a melodia escrita à mão, a mão que
não cai sempre no mesmo lugar, trechos sem melodia e nenhuma bateria.

Cada peça de PECAS tem duas partes de 8 compassos (A e B): `acordes`, um por compasso, e `melodia`, uma lista de
(compasso, tempo, nota MIDI, duração em tempos). compor(nome, segundos, semente) toca pelo tempo que o vídeo tiver.
"""
import zlib

import numpy as np

SR = 44100
NOTAS = {"C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "Gb": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}
TROCA = 150  # segundos de cada peça antes de passar para a seguinte
#: as notas da mão direita, sem a tônica (quem a toca é o baixo)
TIPOS = {
    "maj9": [4, 7, 11, 14], "maj7": [4, 7, 11], "add9": [4, 7, 14], "69": [4, 7, 9, 14], "m9": [3, 7, 10, 14], "m7": [3, 7, 10],
    "m6": [3, 7, 9], "9sus": [5, 7, 10, 14], "9": [4, 7, 10, 14],
}


# --------------------------------------------------------------------------------------------------- instrumentos

def _hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def _ruido(rng, dur: float, lo: float, hi: float) -> np.ndarray:
    x = rng.standard_normal(int(SR * dur))
    f = np.fft.rfftfreq(len(x), 1 / SR)
    y = np.fft.irfft(np.fft.rfft(x) / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4), len(x))
    return y / (np.abs(y).max() + 1e-9)


def _pontas(x: np.ndarray, ataque: float, solta: float) -> np.ndarray:
    a, s = max(2, int(SR * ataque)), min(len(x) - 1, int(SR * solta))
    x[:a] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    x[-s:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, s))
    return x


def piano(midi: float, forca: float, dur: float, rng) -> np.ndarray:
    """Piano de feltro: duas cordas quase iguais por nota, martelo macio, os agudos somem primeiro."""
    f, t = _hz(midi), np.arange(int(SR * dur)) / SR
    dureza = 10 ** (-4.2 + (midi - 36) * 0.028)
    vida = 3.4 * 2 ** (-(midi - 60) / 20)
    x, forte = np.zeros(len(t)), 0.0
    for k in range(1, 24):
        fk = f * k * np.sqrt(1 + dureza * k * k)
        if fk > 4500:
            break
        g = (0.6 + abs(np.sin(np.pi * k / 8))) * np.exp(-fk / (330 + 480 * forca)) / k ** 0.9
        forte = max(forte, g)
        if g < forte * 0.003:  # 50 dB abaixo da mais forte: não se ouve, e custa o mesmo que as outras
            continue
        v = vida / (1 + (fk / 1100) ** 1.2)
        env = 0.72 * np.exp(-t / (0.3 * v)) + 0.28 * np.exp(-t / v)
        abre = f * k * 0.00022
        x += g * env * (np.sin(2 * np.pi * (fk - abre) * t + rng.uniform(0, 6.28)) + 0.8 * np.sin(2 * np.pi * (fk + abre) * t + rng.uniform(0, 6.28)))
    x /= np.abs(x).max()
    toque = _ruido(rng, 0.09, 50, 260) * np.exp(-np.arange(int(SR * 0.09)) / SR / 0.022)
    x[: len(toque)] += 0.10 * toque
    return _pontas(x, 0.007, min(0.35, dur / 3))


def eletrico(midi: float, forca: float, dur: float, rng) -> np.ndarray:
    """Piano elétrico tocado de leve: quase só o corpo da nota, com o sininho bem no fundo."""
    f, t = _hz(midi), np.arange(int(SR * dur)) / SR
    vida = 2.8 * 2 ** (-(midi - 60) / 24)
    x = np.sin(2 * np.pi * f * t + (0.18 + 0.5 * forca) * np.exp(-t / (0.35 * vida)) * np.sin(2 * np.pi * f * 1.0004 * t))
    x = (x + 0.16 * x * x) * (0.55 * np.exp(-t / (0.35 * vida)) + 0.45 * np.exp(-t / vida))
    x += 0.10 * np.sin(2 * np.pi * f * 2.0015 * t) * np.exp(-t / (0.5 * vida))
    if f * 7.1 < 5000:
        x += 0.022 * forca * np.sin(2 * np.pi * f * 7.1 * t) * np.exp(-t / 0.07)
    x -= x.mean()
    return _pontas(x / np.abs(x).max(), 0.009, min(0.3, dur / 3))


def violao(midi: float, forca: float, dur: float, rng) -> np.ndarray:
    """Violão de náilon tocado com a polpa do dedo, com a ressonância da caixa."""
    f, t = _hz(midi), np.arange(int(SR * dur)) / SR
    x = np.zeros(len(t))
    for k in range(1, 26):
        fk = f * k * np.sqrt(1 + 3e-5 * k * k)
        if fk > 4000:
            break
        caixa = 1 + 1.0 * np.exp(-(((fk - 105) / 28) ** 2)) + 0.7 * np.exp(-(((fk - 210) / 45) ** 2))
        g = abs(np.sin(np.pi * k * 0.23)) / k ** 1.1 * np.exp(-fk / (700 + 700 * forca)) * caixa
        v = 1.9 * 2 ** (-(midi - 52) / 26) / (1 + (fk / 1000) ** 1.1)
        x += g * np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) * (0.6 * np.exp(-t / (0.35 * v)) + 0.4 * np.exp(-t / v))
    x /= np.abs(x).max()
    dedo = _ruido(rng, 0.03, 200, 1300) * np.exp(-np.arange(int(SR * 0.03)) / SR / 0.006)
    x[: len(dedo)] += 0.05 * dedo
    return _pontas(x, 0.005, min(0.3, dur / 3))


def baixo(midi: float, forca: float, dur: float, rng) -> np.ndarray:
    """Contrabaixo acústico no dedo: ataque redondo, a nota escorrega de leve até a afinação."""
    f, t = _hz(midi), np.arange(int(SR * dur)) / SR
    fase = 2 * np.pi * np.cumsum(f * (1 - 0.009 * np.exp(-t / 0.03))) / SR
    x = np.zeros(len(t))
    for k in range(1, 12):
        x += np.exp(-f * k / 330) / k ** 0.7 * np.sin(k * fase + rng.uniform(0, 6.28)) * np.exp(-t / (1.5 / (1 + 0.45 * (k - 1))))
    x /= np.abs(x).max()
    return _pontas(x, 0.014, min(0.25, dur / 3))


def cordas(midi: float, forca: float, dur: float, rng) -> np.ndarray:
    """Naipe de cordas ao longe: entra e sai devagar, sem brilho."""
    f, t = _hz(midi), np.arange(int(SR * dur)) / SR
    x = np.zeros(len(t))
    for d in (-0.0032, -0.0014, 0.0009, 0.0027):
        onda = 1 + 0.0009 * np.sin(2 * np.pi * rng.uniform(0.15, 0.4) * t + rng.uniform(0, 6.28))
        fase = 2 * np.pi * f * (1 + d) * np.cumsum(onda) / SR + rng.uniform(0, 6.28)
        for k in range(1, 9):
            if f * k < 2200:
                x += np.exp(-f * k / 520) / k ** 0.8 * np.sin(k * fase + rng.uniform(0, 6.28))
    return _pontas(x / np.abs(x).max(), min(2.2, dur / 2.5), min(2.6, dur / 2.5))


TOCA = {"piano": piano, "eletrico": eletrico, "violao": violao, "baixo": baixo, "cordas": cordas}


# ----------------------------------------------------------------------------------------------------- as peças

PECAS = {
    "sala": {
        "descricao": "piano de feltro sozinho, com cordas bem ao longe; lembrança, álbum de fotos",
        "tom": "F", "andamento": 62, "tempos": 4, "mao": "piano", "canta": "piano", "sala": 0.30,
        "volumes": {"mao": 0.36, "canta": 0.52, "baixo": 0.95, "cordas": 0.06}, "baixo": "piano", "desenho": "solto",
        "A": {
            "acordes": [("F", "maj9"), ("D", "m9"), ("Bb", "maj9"), ("C", "9sus"), ("A", "m7"), ("D", "m9"), ("G", "m9"), ("C", "9sus")],
            "melodia": [(0, 2, 72, 2), (1, 0, 69, 3), (2, 2, 74, 1), (2, 3, 72, 1), (3, 0, 67, 3), (4, 2, 76, 2), (5, 0, 72, 3), (6, 1, 70, 1), (6, 2, 69, 2), (7, 0, 67, 4)],
        },
        "B": {
            "acordes": [("Bb", "maj9"), ("C", "9"), ("A", "m7"), ("D", "m9"), ("Bb", "maj9"), ("Bb", "m6"), ("F", "maj9"), ("C", "9sus")],
            "melodia": [(0, 1, 74, 3), (1, 1, 76, 1), (1, 2, 74, 2), (2, 0, 72, 4), (4, 1, 77, 2), (4, 3, 76, 1), (5, 0, 73, 3), (6, 0, 72, 4)],
        },
    },
    "carta": {
        "descricao": "valsa lenta no piano de feltro; uma carta antiga relida",
        "tom": "Bb", "andamento": 66, "tempos": 3, "mao": "piano", "canta": "piano", "sala": 0.30,
        "volumes": {"mao": 0.36, "canta": 0.52, "baixo": 0.95, "cordas": 0.06}, "baixo": "piano", "desenho": "solto",
        "A": {
            "acordes": [("Bb", "maj9"), ("G", "m9"), ("Eb", "maj9"), ("F", "9sus"), ("D", "m7"), ("G", "m9"), ("C", "m9"), ("F", "9sus")],
            "melodia": [(0, 0, 74, 2), (0, 2, 72, 1), (1, 0, 70, 3), (2, 0, 70, 2), (2, 2, 74, 1), (3, 0, 72, 3), (4, 0, 74, 2), (4, 2, 77, 1), (5, 0, 74, 3), (6, 0, 75, 2), (6, 2, 74, 1), (7, 0, 72, 3)],
        },
        "B": {
            "acordes": [("Eb", "maj9"), ("F", "9"), ("D", "m7"), ("G", "m9"), ("Eb", "maj9"), ("Eb", "m6"), ("Bb", "maj9"), ("F", "9sus")],
            "melodia": [(0, 0, 74, 2), (0, 2, 75, 1), (1, 0, 77, 3), (2, 0, 77, 2), (2, 2, 74, 1), (3, 0, 70, 3), (4, 0, 74, 2), (4, 2, 72, 1), (5, 0, 72, 3), (6, 0, 74, 3)],
        },
    },
    "janela": {
        "descricao": "piano muito espaçado, quase parado; manhã de inverno na janela",
        "tom": "Ab", "andamento": 56, "tempos": 4, "mao": "piano", "canta": "piano", "sala": 0.30,
        "volumes": {"mao": 0.36, "canta": 0.52, "baixo": 0.95, "cordas": 0.09}, "baixo": "piano", "desenho": "solto",
        "A": {
            "acordes": [("Ab", "maj9"), ("Db", "maj9"), ("Ab", "maj9"), ("Db", "maj9"), ("F", "m9"), ("Bb", "m7"), ("Db", "maj9"), ("Eb", "9sus")],
            "melodia": [(0, 1, 72, 3), (1, 1, 75, 2), (1, 3, 72, 1), (2, 0, 70, 4), (3, 2, 68, 2), (4, 1, 72, 2), (4, 3, 70, 1), (5, 0, 68, 4), (6, 1, 77, 2), (6, 3, 75, 1), (7, 0, 73, 2), (7, 2, 70, 2)],
        },
        "B": {
            "acordes": [("Db", "maj9"), ("Eb", "9sus"), ("C", "m7"), ("F", "m9"), ("Db", "maj9"), ("Db", "m6"), ("Ab", "maj9"), ("Eb", "9sus")],
            "melodia": [(0, 1, 72, 3), (1, 0, 75, 3), (2, 1, 75, 2), (3, 0, 72, 4), (4, 1, 77, 2), (4, 3, 75, 1), (5, 0, 76, 3), (6, 0, 75, 4)],
        },
    },
    "garagem": {
        "descricao": "piano elétrico e contrabaixo, jazz de rádio baixinho; oficina no fim da tarde",
        "tom": "Eb", "andamento": 68, "tempos": 4, "mao": "eletrico", "canta": "eletrico", "sala": 0.20,
        "volumes": {"mao": 0.36, "canta": 0.46, "baixo": 0.62, "cordas": 0.0}, "baixo": "baixo", "desenho": "jazz",
        "A": {
            "acordes": [("Eb", "maj9"), ("C", "m9"), ("F", "m9"), ("Bb", "9sus"), ("G", "m7"), ("C", "m9"), ("Ab", "maj9"), ("Bb", "9sus")],
            "melodia": [(0, 1.5, 70, 1), (0, 3, 72, 2), (2, 1.5, 72, 0.5), (2, 2, 70, 1), (2, 3, 68, 2), (4, 1.5, 74, 1.5), (4, 3, 70, 2), (6, 1, 72, 1), (6, 2.5, 70, 2.5)],
        },
        "B": {
            "acordes": [("Ab", "maj9"), ("G", "m7"), ("F", "m9"), ("Eb", "maj9"), ("Ab", "maj9"), ("Ab", "m6"), ("G", "m7"), ("Bb", "9sus")],
            "melodia": [(0, 1.5, 75, 1.5), (0, 3, 74, 1), (1, 0, 70, 3), (2, 1.5, 72, 1), (2, 3, 70, 1), (3, 0, 67, 3), (5, 1, 71, 2), (6, 0, 70, 3)],
        },
    },
    "radio": {
        "descricao": "piano elétrico e contrabaixo, passo de passeio; rádio ligado na cozinha",
        "tom": "G", "andamento": 72, "tempos": 4, "mao": "eletrico", "canta": "eletrico", "sala": 0.20,
        "volumes": {"mao": 0.36, "canta": 0.46, "baixo": 0.62, "cordas": 0.0}, "baixo": "baixo", "desenho": "jazz",
        "A": {
            "acordes": [("G", "maj9"), ("G", "maj9"), ("C", "maj9"), ("C", "m6"), ("B", "m7"), ("E", "m9"), ("A", "m9"), ("D", "9sus")],
            "melodia": [(0, 1.5, 74, 1.5), (0, 3, 71, 2), (2, 1.5, 71, 1.5), (2, 3, 67, 1), (3, 0, 69, 3), (4, 1.5, 74, 1), (4, 2.5, 69, 2), (6, 1.5, 72, 1), (6, 2.5, 67, 2)],
        },
        "B": {
            "acordes": [("C", "maj9"), ("B", "m7"), ("A", "m9"), ("G", "maj9"), ("C", "maj9"), ("B", "m7"), ("A", "m9"), ("D", "9sus")],
            "melodia": [(0, 1.5, 76, 1.5), (0, 3, 74, 1), (1, 0, 69, 3), (2, 1.5, 72, 1.5), (2, 3, 67, 1), (3, 0, 71, 3), (4, 1.5, 74, 1.5), (4, 3, 71, 1), (5, 0, 74, 3), (6, 1.5, 72, 1.5), (6, 3, 69, 1.5)],
        },
    },
    "vinil": {
        "descricao": "piano elétrico e contrabaixo, lento e saudoso; disco velho no fim da noite",
        "tom": "C", "andamento": 64, "tempos": 4, "mao": "eletrico", "canta": "eletrico", "sala": 0.20,
        "volumes": {"mao": 0.36, "canta": 0.46, "baixo": 0.62, "cordas": 0.05}, "baixo": "baixo", "desenho": "jazz",
        "fim": ("C", "maj9"),
        "A": {
            "acordes": [("D", "m9"), ("G", "9"), ("C", "maj9"), ("A", "m9"), ("D", "m9"), ("G", "9sus"), ("E", "m7"), ("A", "m9")],
            "melodia": [(0, 1.5, 72, 1), (0, 2.5, 69, 2.5), (1, 2, 71, 2), (2, 0, 67, 3), (3, 1.5, 72, 1), (3, 2.5, 76, 2.5), (4, 1.5, 74, 1.5), (4, 3, 72, 1), (5, 0, 69, 4), (6, 1.5, 74, 1.5), (6, 3, 71, 1), (7, 0, 72, 3)],
        },
        "B": {
            "acordes": [("F", "maj9"), ("E", "m7"), ("D", "m9"), ("C", "maj9"), ("F", "maj9"), ("F", "m6"), ("E", "m7"), ("G", "9sus")],
            "melodia": [(0, 1.5, 76, 1.5), (0, 3, 72, 1), (1, 0, 71, 3), (2, 1.5, 72, 1.5), (2, 3, 69, 1), (3, 0, 67, 3), (5, 1, 68, 3), (6, 0, 67, 3), (7, 1, 72, 2)],
        },
    },
    "entardecer": {
        "descricao": "violão de náilon devagar com cordas suaves; estrada vazia, sol baixo",
        "tom": "D", "andamento": 60, "tempos": 4, "mao": "violao", "canta": "violao", "sala": 0.24,
        "volumes": {"mao": 0.40, "canta": 0.56, "baixo": 0.44, "cordas": 0.15}, "baixo": "violao", "desenho": "dedilhado",
        "A": {
            "acordes": [("D", "add9"), ("B", "m7"), ("G", "maj9"), ("A", "9sus"), ("D", "add9"), ("G", "maj9"), ("E", "m9"), ("A", "9sus")],
            "melodia": [(0, 2, 69, 2), (1, 0, 66, 3), (2, 2, 71, 2), (3, 0, 69, 3), (5, 0, 74, 2), (5, 2, 71, 2), (6, 0, 67, 3), (7, 0, 64, 3)],
        },
        "B": {
            "acordes": [("G", "maj9"), ("A", "9sus"), ("B", "m7"), ("B", "m7"), ("G", "maj9"), ("G", "m6"), ("D", "add9"), ("A", "9sus")],
            "melodia": [(0, 0, 71, 3), (1, 0, 71, 2), (1, 2, 69, 2), (2, 0, 74, 4), (4, 0, 71, 2), (4, 2, 69, 2), (5, 0, 67, 4), (6, 0, 66, 4)],
        },
    },
    "lago": {
        "descricao": "violão em valsa lenta com cordas ao fundo; água parada",
        "tom": "A", "andamento": 66, "tempos": 3, "mao": "violao", "canta": "violao", "sala": 0.24,
        "volumes": {"mao": 0.40, "canta": 0.56, "baixo": 0.44, "cordas": 0.15}, "baixo": "violao", "desenho": "dedilhado",
        "A": {
            "acordes": [("A", "add9"), ("D", "maj9"), ("A", "add9"), ("D", "maj9"), ("Gb", "m7"), ("D", "maj9"), ("B", "m7"), ("E", "9sus")],
            "melodia": [(0, 0, 73, 3), (1, 0, 69, 2), (1, 2, 71, 1), (2, 0, 76, 3), (3, 0, 73, 2), (3, 2, 71, 1), (4, 0, 69, 3), (5, 0, 76, 2), (5, 2, 73, 1), (6, 0, 74, 3), (7, 0, 71, 3)],
        },
        "B": {
            "acordes": [("D", "maj9"), ("E", "9sus"), ("Db", "m7"), ("Gb", "m7"), ("D", "maj9"), ("D", "m6"), ("A", "add9"), ("E", "9sus")],
            "melodia": [(0, 0, 76, 2), (0, 2, 73, 1), (1, 0, 74, 3), (2, 0, 76, 3), (3, 0, 73, 2), (3, 2, 69, 1), (4, 0, 73, 3), (5, 0, 77, 2), (5, 2, 74, 1), (6, 0, 73, 3)],
        },
    },
    "serra": {
        "descricao": "violão e contrabaixo, simples como canção antiga; estrada de serra",
        "tom": "C", "andamento": 58, "tempos": 4, "mao": "violao", "canta": "violao", "sala": 0.24,
        "volumes": {"mao": 0.40, "canta": 0.56, "baixo": 0.44, "cordas": 0.12}, "baixo": "baixo", "desenho": "dedilhado",
        "A": {
            "acordes": [("C", "add9"), ("A", "m7"), ("F", "maj9"), ("F", "maj9"), ("C", "add9"), ("E", "m7"), ("F", "maj9"), ("G", "9sus")],
            "melodia": [(0, 2, 76, 2), (1, 0, 72, 3), (2, 2, 69, 2), (3, 0, 67, 3), (4, 2, 74, 2), (5, 0, 71, 3), (6, 0, 72, 2), (6, 2, 69, 2), (7, 0, 74, 3)],
        },
        "B": {
            "acordes": [("A", "m7"), ("F", "maj9"), ("C", "add9"), ("G", "9sus"), ("A", "m7"), ("F", "m6"), ("C", "add9"), ("G", "9sus")],
            "melodia": [(0, 0, 76, 3), (1, 0, 72, 2), (1, 2, 69, 2), (2, 0, 67, 4), (4, 0, 76, 2), (4, 2, 72, 2), (5, 0, 74, 2), (5, 2, 72, 2), (6, 0, 67, 4)],
        },
    },
}


# ----------------------------------------------------------------------------------------------------- o arranjo

def abertura(raiz: int, tipo: str, antes: list[int] | None, canto=(), lo: int = 51, hi: int = 69) -> list[int]:
    """As notas do acorde na região do meio, o mais perto possível do acorde de antes, sem duas notas coladas e sem
    nota a meio tom da melodia do compasso (`canto`): as duas brigam, e quem ouve sente sem saber o quê."""
    livres = {(raiz + i) % 12 for i in TIPOS[tipo]}
    classes = sorted(c for c in livres if all((m - c) % 12 not in (1, 11) for m in canto))
    if len(classes) < 2:
        classes = sorted(livres)
    opcoes = []
    for giro in range(len(classes)):
        ordem = classes[giro:] + classes[:giro]
        for base in range(lo, lo + 12):
            if base % 12 != ordem[0]:
                continue
            v = [base]
            for c in ordem[1:]:
                v.append(v[-1] + ((c - v[-1]) % 12 or 12))
            if v[-1] <= hi:
                coladas = sum(b - a == 1 for a, b in zip(v, v[1:]))
                graves = sum(b - a < 3 for a, b in zip(v[:2], v[1:3]) if a < 55)
                perto = abs(np.mean(v) - (np.mean(antes) if antes else 59))
                opcoes.append((30 * coladas + 2 * graves + perto, v))
    return min(opcoes)[1]


def _sala(x: np.ndarray, quanto: float, rng) -> np.ndarray:
    """A reverberação de uma sala de madeira: os agudos morrem antes dos médios; o grave não entra (embola)."""
    n = int(SR * 2.6)
    t = np.arange(n) / SR
    eco = np.zeros(n)
    for lo, hi, vida in ((180, 500, 0.62), (500, 1400, 0.5), (1400, 3800, 0.27)):
        eco += _ruido(rng, 2.6, lo, hi) * np.exp(-t / vida) * {180: 1.0, 500: 0.75, 1400: 0.35}[lo]
    eco *= np.clip((t - 0.012) / 0.03, 0, 1)
    eco /= np.sqrt(np.sum(eco ** 2))
    J = 2 ** 18
    passo = J - n
    E = np.fft.rfft(eco, J)
    fora = np.zeros(len(x) + J, dtype=np.float32)
    for a in range(0, len(x), passo):
        fora[a : a + J] += np.fft.irfft(np.fft.rfft(x[a : a + passo], J) * E, J).astype(np.float32)
    return x + quanto * fora[: len(x)]


def compor(nome: str, dur: float, semente: str = "", feitas: dict | None = None) -> np.ndarray:
    """A peça `nome` com `dur` segundos, em mono, sem acertar o volume (o musica.nivelar faz isso). `feitas`: as notas já
    sintetizadas da peça, para tocá-la de novo sem refazer."""
    p = PECAS[nome]
    rng = np.random.default_rng(zlib.crc32(f"{nome}:{semente}".encode()))
    tempo, vol = 60 / p["andamento"], p["volumes"]
    compasso = tempo * p["tempos"]
    n = int(SR * dur)
    mix = np.zeros(n + SR * 8, dtype=np.float32)
    feitas = {} if feitas is None else feitas

    def por(inst: str, midi: int, t0: float, d: float, forca: float, ganho: float) -> None:
        if t0 >= dur - 1 or ganho <= 0:
            return
        forca = float(np.clip(forca, 0.15, 1.0))
        degrau = round(forca * 6) / 6  # seis forças por nota: o timbre muda com o toque, como num instrumento
        chave = (inst, midi, degrau, round(d, 1))
        if chave not in feitas:
            feitas[chave] = TOCA[inst](midi, degrau, max(0.4, round(d, 1)), rng).astype(np.float32)
        x = feitas[chave]
        i = max(0, int((t0 + (rng.normal(0, 0.009) if inst != "cordas" else 0)) * SR))
        fim = min(len(x), len(mix) - i)
        mix[i : i + fim] += x[:fim] * ganho * forca ** 1.3

    compassos = max(4, int((dur - 3) / compasso))
    # a forma: entrada só com acordes, A, B, um respiro sem melodia, e de novo; a melodia volta com variações
    forma = [("A", 0, 2, False)]
    while sum(c[2] for c in forma) < compassos:
        forma += [("A", 0, 8, True), ("B", 0, 8, True), ("A", 0, 4, False)]
    antes, c, volta = None, 0, 0
    for parte, ini, quantos, canta in forma:
        volta += canta
        for j in range(ini, ini + quantos):
            if c >= compassos:
                break
            t0 = 0.4 + c * compasso
            ultimo = c == compassos - 1
            nota_, tipo = p[parte]["acordes"][j] if not ultimo else p.get("fim", (p["tom"], p["A"]["acordes"][0][1]))
            raiz = NOTAS[nota_]
            soam = [m for cc, b, m, d in p[parte]["melodia"] if canta and (cc == j or (cc == j - 1 and b + d > p["tempos"]))]
            v = antes = abertura(raiz, tipo, antes, soam)
            grave = 33 + (raiz - 9) % 12  # de lá 1 a sol sustenido 2
            som = compasso * (1.6 if ultimo else 1.08)
            arco = 0.5 + 0.12 * np.sin(np.pi * (j % 8) / 7)  # a frase cresce e recua
            if vol["cordas"]:
                for m in v[:3]:
                    por("cordas", m, max(0, t0 - 0.9), compasso + 2.4, 0.8, vol["cordas"])
            por(p["baixo"], grave, t0, som, arco + 0.05, vol["baixo"])
            if p["desenho"] == "dedilhado" and not ultimo:
                ordem = [(0, 0), (1, 1), (2, 2 % len(v)), (3, 1)][: p["tempos"]]
                for b, qual in ordem:
                    if b and rng.random() < 0.28:  # o dedo pula uma nota de vez em quando
                        continue
                    por(p["mao"], v[qual], t0 + b * tempo, (p["tempos"] - b) * tempo * 1.1, arco - 0.08 * (b > 0) + rng.normal(0, 0.03), vol["mao"])
            else:
                for i, m in enumerate(v):  # o acorde se abre de baixo para cima, como a mão faz
                    por(p["mao"], m, t0 + 0.02 + 0.028 * i, som, arco - 0.06 + rng.normal(0, 0.03), vol["mao"])
                if p["desenho"] == "jazz" and not ultimo:
                    if j % 2 == 1:
                        por(p["baixo"], grave + (7 if grave < 40 else -5), t0 + 2 * tempo, 2 * tempo, arco - 0.08, vol["baixo"])
                    if rng.random() < 0.45:
                        for i, m in enumerate(v[1:]):
                            por(p["mao"], m, t0 + 2.5 * tempo + 0.02 * i, 1.4 * tempo, 0.34 + rng.normal(0, 0.03), vol["mao"])
            if canta and not ultimo:
                for cc, b, m, d in p[parte]["melodia"]:
                    if cc != j or (volta > 2 and rng.random() < 0.2):
                        continue
                    if volta > 2 and rng.random() < 0.15:
                        b += 0.5
                    por(p["canta"], m, t0 + b * tempo + 0.012, d * tempo * 1.25, arco + 0.14 + rng.normal(0, 0.04), vol["canta"])
            c += 1
    mix = _sala(mix[:n], p["sala"], rng)
    f = int(SR * min(4.0, dur / 4))
    mix[-f:] *= np.cos(np.linspace(0, np.pi / 2, f, dtype=np.float32))
    return mix.astype(np.float32)


def tocar(pecas: list[str], dur: float, semente: str, medir) -> np.ndarray:
    """As peças do vídeo, uma depois da outra e de novo, como uma lista de músicas: cada vez dura uns 2 minutos e meio, e
    a mesma peça volta com outras variações. Uma peça inteira por vez na memória (o PC do dono tem 0,8 GB livre).
    `medir` dá o volume (LUFS) como ele fica no vídeo: todas saem no mesmo. Sem isso, o violão tocava 5 a 8 dB abaixo do
    piano depois do corte da faixa da fala."""
    vezes = max(1, round(dur / len(pecas) / TROCA))
    ordem = [p for _ in range(vezes) for p in pecas]
    parte = dur / len(ordem)
    saida = np.zeros(int(SR * dur), dtype=np.float32)
    for p in dict.fromkeys(ordem):
        feitas: dict = {}
        for k, q in enumerate(ordem):
            if q == p:
                x = compor(p, parte, f"{semente}:{k}", feitas)
                x *= np.float32(10 ** ((-20.0 - medir(x)) / 20))
                i = int(k * parte * SR)
                x = x[: len(saida) - i]
                saida[i : i + len(x)] += x
    return saida

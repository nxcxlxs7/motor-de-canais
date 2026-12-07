"""Vozes para o canal: listar por idioma e gerar amostras para escolher ouvindo.

Uso:
  vozes.py listar edge [--lingua fr-FR]                 vozes grátis da Microsoft (rascunho)
  vozes.py listar elevenlabs [--lingua fr] [--busca narrator] [--n 20]
                                                         vozes da biblioteca da ElevenLabs (precisa da chave)
  vozes.py amostra <pasta de saída> <texto.txt> <voz.json> [<voz.json> ...]
      gera uma amostra (mp3) por voz com o mesmo texto. voz.json = o mesmo "voz" do roteiro, com um "nome":
      {"nome": "David", "motor": "elevenlabs", "id": "...", "modelo": "eleven_v4", "ajustes": {"stability": 0.5}}
A amostra usa a mesma função da narração (motor/py/narrar.py): a voz que se ouve é a que vai ao vídeo.
"""
import asyncio
import importlib.util
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

AQUI = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("narrar", AQUI / "narrar.py")
narrar = importlib.util.module_from_spec(spec)
spec.loader.exec_module(narrar)


def opcoes(args):
    soltos, ops, i = [], {}, 0
    while i < len(args):
        if args[i].startswith("--") and i + 1 < len(args):
            ops[args[i]] = args[i + 1]
            i += 2
        else:
            soltos.append(args[i])
            i += 1
    return soltos, ops


def listar(args):
    soltos, ops = opcoes(args)
    motor = soltos[0] if soltos else "edge"
    if motor == "edge":
        import edge_tts
        vozes = asyncio.run(edge_tts.list_voices())
        lingua = ops.get("--lingua", "")
        for v in vozes:
            if v["Locale"].lower().startswith(lingua.lower()):
                print(f"{v['ShortName']:<34} {v['Gender']:<7} {', '.join(v.get('VoiceTag', {}).get('VoicePersonalities', []))}")
        return
    chave = narrar.chave("ELEVENLABS_API_KEY")
    if not chave:
        sys.exit("Falta ELEVENLABS_API_KEY em ~/.motor/chaves.env")
    q = {"page_size": ops.get("--n", "20"), "sort": "usage_character_count_1y"}
    if ops.get("--lingua"):
        q["language"] = ops["--lingua"]
    if ops.get("--busca"):
        q["search"] = ops["--busca"]
    req = urllib.request.Request("https://api.elevenlabs.io/v1/shared-voices?" + urllib.parse.urlencode(q), headers={"xi-api-key": chave})
    d = json.load(urllib.request.urlopen(req, timeout=60))
    for v in d.get("voices", []):
        print(f"{v['voice_id']}  {v.get('name', '')[:40]:<40} {v.get('gender', '')}/{v.get('age', '')} {v.get('accent', '')} · {v.get('use_case', '')} · {(v.get('description') or '')[:60]}")
    print("\nPara usar uma voz da biblioteca, adicione-a à sua conta no site da ElevenLabs (Voice Library > Add).")


def amostra(args):
    pasta, texto_arq, *vozes = args
    saida = Path(pasta)
    saida.mkdir(parents=True, exist_ok=True)
    texto = Path(texto_arq).read_text(encoding="utf-8").strip()
    edge_ok = None
    for arq in vozes:
        voz = json.loads(Path(arq).read_text(encoding="utf-8"))
        nome = voz.get("nome") or voz["id"]
        destino = saida / f"amostra-{nome}.mp3".replace(" ", "_")
        if voz.get("motor") != "elevenlabs":
            # 27/11/2026: o Edge troca em silêncio a voz que não está na lista dele por outra (Conrad, Killian
            # e Florian saíram todas com a voz do Christoph). Só gera amostra de voz que a lista oferece.
            if edge_ok is None:
                import edge_tts
                edge_ok = {v["ShortName"] for v in asyncio.run(edge_tts.list_voices())}
            if voz["id"] not in edge_ok:
                print(f"{nome}: a voz {voz['id']} não está na lista do Edge (sairia com outra voz); pulei. Veja: vozes.py listar edge")
                continue
        if voz.get("motor") == "elevenlabs":
            chave = narrar.chave("ELEVENLABS_API_KEY")
            if not chave:
                sys.exit("Falta ELEVENLABS_API_KEY em ~/.motor/chaves.env")
            narrar.elevenlabs(texto, voz, destino, "", "", chave)
        else:
            asyncio.run(narrar.edge(texto, voz, destino))
        dur = narrar.duracao(destino)
        print(f"{destino.name}: {dur:.1f} s · {len(texto) / dur:.1f} caracteres por segundo")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    cmds = {"listar": listar, "amostra": amostra}
    if len(sys.argv) < 2 or sys.argv[1] not in cmds:
        sys.exit(__doc__)
    cmds[sys.argv[1]](sys.argv[2:])

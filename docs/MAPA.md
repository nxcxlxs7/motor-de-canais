# Vídeo de mapa

Um vídeo de mapa é um `roteiro.json` com `"tipo": "mapa"`: imagem de satélite viva, com a câmera indo de um lugar a
outro no ritmo da narração e efeitos presos ao mapa (contornos, etiquetas, setas, rotas, números). Ele usa a mesma
narração e a mesma trilha do vídeo geral (`docs/ROTEIRO.md`). Muda o que aparece na tela.

Este formato veio do motor de mapa de um canal de geografia (10/12/2026). Por enquanto, só o formato deitado (1920×1080).
O vídeo em pé e as animações de corte vêm nas próximas etapas.

## Etapas

```
node bin/motor.mjs <vídeo>            narrar, geo, compilar, mapas, trilha
node bin/motor.mjs <vídeo> rapido     só compilar (depois de mexer nas cenas)
node bin/motor.mjs <vídeo> contato    folha de quadros
node bin/motor.mjs <vídeo> render
```

- **geo** (`motor/py/mapa_geo.py`): acha os lugares (Nominatim, do OpenStreetMap) e busca os contornos (IBGE,
  Natural Earth, OpenStreetMap). Grava `gerado/geo.json`. Uma forma que não mudou no roteiro não é buscada de novo.
- **compilar** (`motor/remotion/mapa/compilar.ts`): transforma os marcadores da narração em tempos, monta a câmera e
  posiciona os efeitos. Avisa sobre etiqueta encavalada, câmera parada demais e marcador sem uso. Grava
  `gerado/compilado.json` e `gerado/camera.json` (as posições da câmera a cada 0,25 s).
- **mapas** (`motor/py/mapa_imagens.py` + `mapa_sat.py`): pelas posições da câmera, monta só as imagens de satélite que
  a tela vai mostrar. Grava `gerado/mapas.json` e as imagens em `gerado/mapas/`. Depois de mexer nos tempos, só refaz o
  que deixou de caber nas imagens prontas.

Ordem: o `mapas` depende do `compilar`, e o `compilar` depende do `geo` e da narração.

## Disco e rede

- **Cache comum a todos os vídeos:** fica em `~/.motor/cache/mapa/` (a variável `MOTOR_CACHE_MAPA` troca a pasta).
  - `tiles/`: pedaços de 256 px do satélite, do relevo e da água, baixados uma vez só;
  - `geo/`: buscas de lugar e contornos.

  Ele cresce com a área coberta, não com o número de vídeos: o mesmo pedaço de mapa serve para todo vídeo que passa
  por ali. No canal de geografia de onde o motor veio (dezenas de vídeos, quase todos do Brasil), o cache tinha
  730 MB em 12/2026.

  **Limite:** 8 GB de tiles. O valor muda com `"mapa": {"cacheGB": 15}` no `canal.json` ou com a variável
  `MOTOR_CACHE_MAPA_GB`. Passando do limite, a etapa `mapas` tira os tiles usados há mais tempo até o cache ficar em
  80% do limite. O `limpar` mostra o tamanho do cache, mas não o apaga.
- **Por vídeo:** as imagens montadas ficam em `gerado/mapas/`. No vídeo de prova (11:30), foram 38 imagens: 189
  megapixels e 34 MB em JPEG. A montagem levou 11 minutos, baixando os tiles. Elas saem no `apagar-sobras`, junto com o resto do `gerado/`.
- **Educação com os serviços gratuitos:** o Nominatim aceita no máximo uma busca por segundo, e o código espera entre
  uma e outra. As consultas se identificam com um nome genérico de cliente.

## Créditos (obrigatórios na descrição)

Imagem de satélite: Sentinel-2 cloudless **2016** (EOX, CC BY 4.0). Os anos seguintes são CC BY-NC-SA, que não
permite uso comercial: não troque a fonte. Relevo: Terrain Tiles (Mapzen/AWS). Água e lugares: © OpenStreetMap
(ODbL). Contornos: IBGE e Natural Earth. Linha para a descrição:

> Mapas: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0;
> © OpenStreetMap contributors (ODbL); Terrain Tiles (Mapzen/AWS); IBGE; Natural Earth.

## O roteiro

```json
{
  "tipo": "mapa",
  "titulo": "…",
  "voz": {"motor": "edge", "id": "pt-BR-AntonioNeural"},
  "inicio": 1.0, "cauda": 3.5,
  "tema": "canal",
  "deriva": 0.01,
  "mapa": {"pais": "Brasil", "lingua": "pt-BR"},
  "lugares": {
    "poa": {"nome": "Porto Alegre", "lon": -51.23, "lat": -30.03},
    "pelotas": {"nome": "Pelotas"},
    "chui": {"nome": "Chuí", "q": "Chuí, Rio Grande do Sul, Brasil"}
  },
  "formas": {
    "rs": {"ibge": "uf:RS"},
    "uruguai": {"ne": "pais:URY"},
    "rota": {"pts": [[-51.23, -30.03], [-52.34, -31.77]]}
  },
  "beats": [
    {
      "id": "abre",
      "texto": "{rs0}Existe um estado que… {poa0}A capital…",
      "cam": [{"lugar": "poa", "z": 6.4, "em": "inicio", "dur": 1.0}, {"enquadrar": ["rs", "uruguai"], "em": "poa0", "dur": 3}],
      "fx": [
        {"tipo": "forma", "forma": "rs", "em": "inicio", "ate": "fim", "estilo": "branca", "larg": 2},
        {"tipo": "etiqueta", "lugar": "poa", "em": "poa0", "ate": "fim"}
      ]
    }
  ]
}
```

- **`mapa`** (no roteiro ou no `canal.json`; o do roteiro vale por cima):
  - `pais`: completa a busca de um lugar que não tem `q` (com `"pais": "Brasil"`, "Pelotas" vira "Pelotas, Brasil");
  - `lingua`: língua dos nomes que a busca devolve;
  - `aguaReal`: do zoom indicado para cima, rios e lagos ficam com a cor do satélite, sem o azul.
- **Tempos** (`em`, `ate`, `chega`): `inicio`, `fim`, um marcador `{id}` do texto, um bloco (`"b3"`, `"b3.fim"`), com
  deslocamento (`"serra+0.5"`); um número conta em segundos desde o começo do bloco; `"+2"` no `ate` quer dizer 2 s
  depois do `em`.
- **Lugares:** com `lon` e `lat`, valem direto; só com `nome` (ou com `q`, a busca exata), são procurados no Nominatim.
  Nos efeitos e na câmera, um lugar é o id ou `[lon, lat]`.
- **Formas:**

  | origem | exemplo | o que é |
  |---|---|---|
  | `ibge` | `"uf:RS"`, `"pais"`, `"ufs"`, `"regiao:4"`, `"meso:4301"`, `"mun:4314902"` | malhas do IBGE (Brasil) |
  | `ibge` + `lista` | `{"ibge": "muns", "lista": "midia/muns.txt"}` | união de municípios (códigos no roteiro ou num arquivo da pasta do vídeo) |
  | `ne` | `"pais:URY"`, `"dep:URY:Rivera"`, `"rio:Uruguay"`, `"lago:…"`, `"paises"`, `"divisas:BRA,URY"`, `"fronteiras:BRA"` | Natural Earth, o mundo todo (`"escala": 10` = mais fino; `"dentro": [o, s, l, n]` corta pedaços) |
  | `geojson` | `"midia/bioma.geojson"` (+ `"onde": {"campo": valor}`) | um GeoJSON da pasta do vídeo |
  | `mvt` | `{"mvt": "waterway", "nome": "Rio Jacuí", "bbox": […], "z": 10}` | rio ou estrada dos tiles do OpenStreetMap (`"juntar"`, `"fim"`: emendar no sentido do rio) |
  | `osm` | `{"osm": "way[\"railway\"=\"rail\"]", "bbox": […]}` | consulta ao Overpass |
  | `agua` | `{"agua": [lon, lat]}` | realce da água em volta do ponto (lago, baía) |
  | `imagem` | `{"imagem": "midia/x.jpg", "bbox": [o, s, l, n]}` | imagem já em Mercator presa ao mapa |
  | `pts` | `{"pts": [[lon, lat], …], "fechar": true}` | desenhada à mão (linha ou polígono) |

- **Câmera** (`cam` de cada bloco, uma lista de movimentos): `lugar` + `z` (zoom de 3 a 15), ou `enquadrar` (uma forma
  ou uma lista delas, com `margem`); `dz` muda só o zoom. Também aceita `dur`, `e` (`suave` ou `linear`), `desloc`
  `[px, px]` e `deriva` (zoom por segundo enquanto a câmera fica parada; o padrão é o `deriva` do roteiro, 0,01).
  Começa em `em` ou termina em `chega`.
- **Efeitos** (`fx` de cada bloco; todos têm `em`, `ate` e `som`; `som: false` tira o som padrão):

  | tipo | campos principais |
  |---|---|
  | `forma` | `forma`, `estilo` (`branca`, `destaque`, `brilho`, `nenhum`…), `cor`, `preencher`, `opac`, `larg`, `fluxo`, `desenhar` |
  | `foco` | `forma`, `op`: escurece o que está fora da forma |
  | `etiqueta` / `etiquetas` | `lugar` (ou `lugares`, uma lista), `texto`, `sub`, `lado`, `variante`, `intervalo`; sem `texto`, usa o nome do lugar |
  | `ponto` / `pontos` | `lugar` / `lugares`, `cor`, `pulso`, `raio`, `intervalo` |
  | `seta` | `de`, `para`, `curv`, `cor`, `larg` |
  | `rota` | `pts` (lugares), `estilo`, `fluxo`, `icone`, `desenhar` |
  | `regua` | `de`, `para`: mede a distância em km |
  | `circulo` | `lugar`, `km`, `texto` |
  | `anel` | `lugar`, `raio` |
  | `icone` | `nome`, `lugar` (ou `x`, `y`), `para`, `esc`, `espelho` |
  | `numero` / `nota` | `texto`, `sub`, `lugar` (ou `x`, `y`), `tam` |
  | `legenda` | `texto` (`*palavra*` sai na cor de destaque) |
  | `canto` | `texto`, `sub` |
  | `capitulo` | `num`, `texto` |
  | `cartao` | `titulo`, `sub`, `modo` (`barras`, `lista`, `tempo`), `itens` [{`rotulo`, `valor`, `num`, `em`, `destaque`}] |
  | `veu` | `op`: escurece o mapa inteiro |
  | `carimbo` | `texto`, `selo`, `selo_em`, `x`, `y`, `rot` |
  | `revela` | `forma` ou `formas` (imagens), `dur`, `niveis`, `passos`, `saida` |
  | `desliza` | `forma` (polígono), `quat`: arrasta a forma pelo globo (comparação de tamanho) |
  | `animacao` | `nome`, `itens` [{`rotulo`, `em`}]: animação de tela cheia do registro `motor/remotion/mapa/animacoes.ts` (vazio por enquanto; as peças genéricas entram na etapa 3). Nome que não está no registro: o compilar avisa, e no trecho aparece só o mapa |

O que ainda não foi trazido do motor antigo: a capa feita com o satélite (`miniatura` no roteiro; por enquanto a capa
sai pelo `capa.py`), o formato em pé e as animações de corte de cada episódio, que vão virar peças genéricas.

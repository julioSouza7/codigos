# Postagem no TikTok pelo navegador (@stick.obsessao)

Pedido de 17/12: postar **pelo navegador do computador do usuário**, com a conta já logada. **Não usar o Higgsfield.**

## Onde ficam os vídeos para postar
- Desde 17/12, todo vídeo novo vai para **`videos/novos/curto-<slug>/`** (`.mp4` + `LEGENDA.txt`).
- **Para postar pelo Chrome use `curto-<slug>-tiktok.mp4`** (abaixo de 10 MB). A ferramenta de upload do Claude in Chrome aceita no máximo ~10,4 MB por arquivo, e o `.mp4` cheio passa de 30 MB. O `publicar.sh` gera essa versão sozinho (`tiktok.sh`: 1080x1920, 30 fps, H.264 em 2 passes, ~9,5 MB, áudio AAC 128k).
- O PC do usuário baixa **só** essa pasta, as regras e a skill. Os vídeos antigos (~1 GB) não descem.

### Montar no PC uma vez (Windows, dentro da pasta stick.obsess; precisa do Git para Windows)
```
git clone --filter=blob:none --no-checkout -b claude/vibrant-dijkstra-esjuxo https://github.com/juliosouza7/codigos.git
cd codigos
git sparse-checkout set --no-cone /.claude/ /videos/POSTAGEM.md /videos/REGRAS.md /videos/novos/
git checkout
```

### Antes de cada postagem
- Rode `git pull` dentro de `codigos`. Chegam só os vídeos novos.

## Como postar
- Quem posta é uma sessão do Claude rodando no computador do usuário: o app Claude Desktop aberto na pasta `codigos`, com a extensão **Claude in Chrome** no Chrome em que o TikTok está logado.
- Caminho: TikTok Studio (tiktok.com/tiktokstudio/upload) → "Selecionar vídeo" → o `curto-<slug>-tiktok.mp4` da pasta em `videos/novos/` → colar o texto do `LEGENDA.txt` → conferir a capa (1º quadro) → **Publicar**.
- **Sem hashtags.**
- Privacidade e opções, salvo pedido diferente: Todo mundo (público), comentários permitidos (o vídeo pede comentário), dueto e costura permitidos, conteúdo de marca desligado.
- Horários: 1–3 por dia, de preferência ~12h e ~19h.
- **Antes do clique em "Publicar", sempre pedir o OK do usuário**, a não ser que ele autorize postar direto.
- Se o TikTok pedir captcha ou verificação de login, parar e chamar o usuário.
- Depois de postar, marcar aqui como postado, com a data.

## Fila (`videos/novos/`)
| # | Pasta | Palavra | Status |
|---|---|---|---|
| 1 | `videos/novos/curto-sumo-na-neve/` (sumô na neve, 35 s) | VIRO | não postado |
| 2 | `videos/novos/curto-corda-no-guindaste/` (corda no guindaste, 35 s) | TOPO | não postado |
| 3 | `videos/novos/curto-ponte-levadica/` (ponte levadiça, desafio contra o tempo, 35 s) | PULO | não postado |
| 4 | `videos/novos/curto-cinco-da-manha/` (cinco da manhã, conflito interno no quarto, 35 s) | VOU | não postado |
| 5 | `videos/novos/curto-ladeira/` (a ladeira, histórias em paralelo em tela dividida + corrida, 35 s) | SIGO | não postado |
| 6 | `videos/novos/curto-a-origem/` (a origem, flashback da infância + passagem do tempo + luta, 35 s) | RAIZ | não postado |
| 7 | `videos/novos/curto-folego/` (fôlego, quem respira por último no fundo da piscina, prova de paciência lenta e tensa, 35 s) | FOCO | não postado |
| 8 | `videos/novos/curto-atolado/` (atolado, os 4 tirando um carro da lama com o Ego sabotando, situação do dia a dia cooperativa, 35 s) | BORA | não postado |
| 9 | `videos/novos/curto-danca-das-cadeiras/` (dança das cadeiras na laje, jogo de festa com eliminação; a Obsessão puxa o tapete, 35 s) | MEU | não postado |
| 10 | `videos/novos/curto-lanterna/` (a lanterna, assalto furtivo num museu à noite contra o guarda; a Obsessão usa a lanterna dele, 35 s) | LUZ | não postado |
| 11 | `videos/novos/curto-telhados/` (telhados, perseguição pela medalha de telhado em telhado; a Obsessão desce pelo varal num cabide, 35 s) | VOO | não postado |
| 12 | `videos/novos/curto-sala-de-controle/` (sala de controle, conflito interno dentro da cabeça: os 4 brigam pela alavanca que manda no corpo; a Obsessão acha a foto de criança, 35 s) | SOBE | não postado |
| 13 | `videos/novos/curto-dono-da-barra/` (o dono da barra, um dia inteiro na praça do amanhecer à noite em capítulos; a Obsessão acha o saquinho de magnésio debaixo do poste, 35 s) | MAIS | não postado |
| 14 | `videos/novos/curto-canoa/` (canoa, dupla contra dupla numa corrida de canoa no rio de madrugada; a Obsessão acha o remo da Disciplina boiando, 35 s) | REMO | não postado |
| 15 | `videos/novos/curto-teste-de-forca/` (teste de força, as marteladas na feira abandonada pelo sino; a Obsessão acha a marreta velha encostada nos pneus, 35 s) | BATO | não postado |
| 16 | `videos/novos/curto-ultima-cesta/` (a última cesta, basquete de rua mano a mano no estacionamento do mercado à noite; a Obsessão acha o carrinho de compras nos faróis de um carro, 35 s) | ALTO | não postado |

## Feitos antes de 17/12 (não descem para o PC)
- Formato novo, sem hashtags e com teclado:
  - `videos/curto-queda-de-braco/` (SOU), ainda não postado;
  - `curto-escadaria` (SUBO), `curto-beco` (FICO), `curto-cabo-de-guerra` (EGO).
- Formato antigo (29/11, as legendas ainda têm hashtags):
  - `curto-quem-solta`, `curto-quem-para`, `curto-estadio`, `curto-galpao`, `curto-oficina`, `curto-pier`, `curto-porto`, `curto-praia`, `curto-quadra`, `curto-viaduto`.
- Para postar um desses, baixe o `.mp4` pelo GitHub ou mova a pasta para `videos/novos/`.

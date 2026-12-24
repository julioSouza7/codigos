---
name: stick-obsessao
description: Cria, revisa e publica os vídeos curtos de bonecos palito do canal TikTok @stick.obsessao (Ego, Motivação, Disciplina e Obsessão), feitos em código com o kit HyperFrames de videos/trilha/curto. Use quando o usuário pedir /stick-obsessao, "faça um vídeo", "próximo vídeo", "novo episódio", mudar um vídeo do canal, renderizar, gerar a legenda ou postar no TikTok.
---

# Vídeos do @stick.obsessao

O usuário fala português: responda em português. Os vídeos são curtos verticais (1080x1920, 30 fps), em loop, com quatro bonecos palito: **EGO, MOTIVAÇÃO, DISCIPLINA e OBSESSÃO**. São renderizados por código com o kit de `videos/trilha/curto/` (HyperFrames 0.9.64).

As regras vêm de pedidos do usuário ao longo do tempo. **O pedido mais recente vence o antigo.** Antes de começar, leia sempre estes arquivos, porque eles são atualizados a cada pedido:
- `videos/trilha/curto/README.md`: formato, kit, como criar um episódio. Inclui a seção **"PARA O PRÓXIMO VÍDEO"**, com pedidos anotados para o próximo vídeo; aplique-os.
- `videos/REGRAS.md`: regras gerais do canal (a seção "FORMATO CURTO" é a atual).
- `videos/POSTAGEM.md`: a fila e o passo a passo de postagem.
- `videos/INSIGHTS.md`: regras tiradas dos dados do TikTok, reescritas automaticamente pelo relatório diário das 22h (pedido de 17/12). Aplique em todo vídeo as regras **em teste** e as **fixas**, adaptando ao formato, e nunca as **revertidas**. Ao publicar, registre em `videos/novos/curto-<slug>/MUDANCAS.txt` os ids das regras em teste que o vídeo usou, um por linha.

Quando o usuário pedir uma regra nova "para os próximos" vídeos, anote nesses arquivos (README e REGRAS) e faça commit, sem fazer vídeo novo se ele disser que não é agora.

## Regras em vigor (resumo; os docs têm os detalhes)
- **Variedade acima de tudo** (pedido de 17/12, vence as regras antigas que falam de disputa em todo vídeo): nenhum vídeo repete a estrutura dos anteriores. **Não precisa ser sempre um contra o outro.** A disputa é só um dos formatos. Outros: a história de vida de um deles (como a Disciplina começou, um dia na vida do Ego), a história de cada um em paralelo, a origem da Obsessão, um flashback, um conflito interno, uma situação do dia a dia, um desafio contra o tempo. Antes do roteiro, olhe os últimos 5 episódios ("Episódios feitos" no README e `videos/novos/`) e escolha um formato, uma estrutura, um lugar e um ritmo diferentes deles.
- **Em disputas e comparações, a OBSESSÃO sempre sai por cima no final.** Papéis invertidos desde 16/12: no código, `HERO = 'obs'`, e o vermelho de dor é só dela. O Ego é um rival de verdade: lidera boa parte do vídeo, e a liderança vira 2–3 vezes.
- **O vermelho da Obsessão cresce aos poucos:** ela começa branca e vai ficando vermelha conforme a dor aumenta. Para o loop, o vermelho volta ao branco depois da vitória, durante o teclado.
- **A virada vem de uma "salvação":** quando ela está quase perdendo, acha algo visível na cena (vê, lembra, agarra ou usa) e por isso vence. A virada nunca vem do nada.
- **Os 4 aparecem, e Motivação e Disciplina ganham atenção nas animações.** Cada uma luta do seu jeito e perde para alguém numa disputa de verdade, nunca "para o nada". Depois continuam em cena reagindo. Exemplo: a Motivação explode, comemora antes da hora e apaga; a Disciplina é firme e só perde para a trapaça do Ego.
- **~35 s e dinâmico:** planos de 1–2 s, várias viradas, transições suaves (a câmera desliza, nada de corte seco). **A câmera nunca gira para o outro lado** (`fx: 1` sempre).
- **Os 2 primeiros segundos prendem muito:**
  - o 1º quadro é a capa, o momento mais forte da história (numa disputa, o auge dela), sem frase nenhuma;
  - até 0,3 s vem um impacto (flash, tremor, empurrão de câmera);
  - no 1º segundo acontece algo físico forte;
  - as regras de gancho e de virada que vêm dos dados estão em `videos/INSIGHTS.md`.
- **O único texto é o do final:** "COMENTA" + uma frase curta. Um teclado sobe, digita uma palavra curta (3–4 letras, diferente a cada vídeo, já usadas: EGO, FICO, SUBO, SOU, VIRO, TOPO, PULO, VOU, SIGO, RAIZ, FOCO, BORA, MEU, LUZ, VOO, SOBE, MAIS, REMO, BATO, ALTO), envia, e a palavra voa grande e vermelha. Isso é feito por `teclado.js`. Fora isso, só os nomes em cima dos bonecos e a marca d'água. Sem números e sem frases no começo ou no meio.
- **Loop:** o último quadro é igual ao 1º. Movimentos periódicos completam ciclos inteiros em `DUR`.
- **Histórias que não se repetem:** cada vídeo tem outro formato e outra estrutura (ver "Variedade" acima), outra ação e outro lugar.
- **Paleta mínima:** branco e cinza; vermelho só na Obsessão.
- **Som sem música e baixo:**
  - loudnorm -20 LUFS, impactos com ganho 0,6;
  - ambiente do lugar e efeitos da cena;
  - gemidos pequenos só da Obsessão (`trilha/sons/voz_pensa/`), nunca dois sons de voz ao mesmo tempo.
- **Andar: braços em pêndulo, cotovelo sempre para trás, mão ao alcance** (pedido de 19/12). Na caminhada e na corrida as mãos vêm de `armSwing(...)` (`videos/trilha/curto/pendulo.js`), nunca de um ponto fixo abaixo do quadril; nas fotos de conferência, olhe também uma caminhada (cotovelo não pode inverter entre um quadro e outro).
- **Legenda** (`LEGENDA.txt`): uma frase forte + uma linha pedindo a palavra nos comentários. **Sem hashtags.**

## Fluxo de trabalho (sempre nesta ordem)
1. **Roteiro:** leia `videos/INSIGHTS.md`, olhe os últimos 5 episódios e escolha um formato diferente deles (não precisa ser disputa). Proponha a história em poucas linhas, seguindo as regras acima e as de INSIGHTS, e comece.
2. **Montar o episódio** em `videos/trilha/curto/`:
   - `<ep>_body.js`: copie o episódio mais parecido; o mais recente e completo é `braco_body.js`, com os 4 personagens, fila, andar, trapaça e túnel;
   - `<ep>.html`: copie `braco.html` e troque a palavra e a frase do teclado;
   - `const DUR = 35.0` no corpo.
3. **Fotos para revisão:**
   ```bash
   export TREINO_WORK=<pasta de trabalho, ex.: o scratchpad>/kit_curto
   bash videos/trilha/curto/curto.sh <ep> snap "0,0.6,1.3,..."
   ```
   As fotos saem em `$TREINO_WORK/curto_<ep>/snap/`.
   - Confira cada quadro você mesmo: nomes sem encavalar, ninguém cortado, texto final sem cobrir cabeças, último quadro = capa, e a história legível (a salvação aparece, cada um perde numa disputa de verdade).
4. **Revise você mesmo e renderize direto** (pedido de 17/12: "eu não quero mais aprovar os quadros, renderiza direto"). Corrija o que as fotos mostrarem e tire fotos de novo até ficar certo; depois siga para o som e o render, sem parar para pedir aprovação nem mandar folhas de quadros ao usuário.
5. **Som:** escreva `sfx_<ep>.py`, copiando `sfx_braco.py`. Ele termina com `import sfx_teclado; sfx_teclado.som(S, add, rng, SR)`.
6. **Render** (~10–15 min, rode em segundo plano):
   ```bash
   bash videos/trilha/curto/curto.sh <ep> 8393
   ```
7. **Conferir e publicar na pasta:**
   ```bash
   bash videos/trilha/curto/publicar.sh <ep> curto-<slug>
   ```
   Meta: loop diff baixo (< ~2,5) e cerca de -20 LUFS. O vídeo vai para **`videos/novos/curto-<slug>/`**: vídeos novos ficam sempre nessa pasta, que é a única que o PC do usuário baixa. Depois escreva `videos/novos/curto-<slug>/LEGENDA.txt` e `videos/novos/curto-<slug>/MUDANCAS.txt` (os ids das regras em teste de `videos/INSIGHTS.md` que o vídeo usou, um por linha; arquivo vazio se não usou nenhuma).
   O `publicar.sh` também gera `curto-<slug>-tiktok.mp4` (abaixo de 10 MB, via `tiktok.sh`): é a versão usada para postar pelo Chrome.
8. **Entregar:**
   - commit e push no branch de trabalho;
   - envie o `.mp4` ao usuário;
   - ponha a legenda na resposta;
   - adicione o vídeo à fila de `videos/POSTAGEM.md`.

Não crie vídeos automaticamente nem agende produção sozinho: o usuário pediu para parar com isso. Só faça vídeo quando ele pedir.

## Postagem no TikTok
- **Pelo navegador do computador do usuário, com a conta logada. Não usar o Higgsfield** (pedido de 17/12).
- É preciso uma sessão que rode no computador dele (app Claude Desktop com a extensão Claude in Chrome) ou uma sessão na nuvem ligada ao computador pelo Remote Control.
- Siga `videos/POSTAGEM.md`: TikTok Studio → enviar o `curto-<slug>-tiktok.mp4` (a versão abaixo de 10 MB; o upload pelo Chrome aceita no máximo ~10,4 MB) → colar a legenda → conferir a capa.
- **Antes de clicar em "Publicar", peça o OK do usuário**, a não ser que ele autorize postar direto.
- Se aparecer captcha ou verificação de login, pare e chame o usuário.
- Depois de postar, marque como postado na fila.

# Regras dos vídeos — @stick.obsessao (versão atual)

## ANIMAÇÃO DOS BONECOS (19/12)
- **Andar: braços em pêndulo, cotovelo sempre para trás, mão ao alcance.** O braço balança a partir do ombro, oposto à perna do mesmo lado. A mão nunca fica longe demais para o braço alcançar, senão o cotovelo inverte a cada passo e o boneco parece desajeitado. No kit curto: `armSwing` em `videos/trilha/curto/pendulo.js` (detalhes no README do kit).

## FORMATO TREINO (28/11): DISPUTA FINAL EGO x OBSESSÃO
- Ordem: 1 Motivação, 2 Disciplina, 3 Ego, 4 Obsessão. Zoom na motivação e na disciplina; no fim, o ego e a obsessão lado a lado com o placar dos dois.
- A obsessão sente dor (braços/pernas ficam vermelhos), **para primeiro**, o ego passa na frente; ela volta **muito mais rápida**, passa o ego; sem plateia, o ego para.
- **A obsessão nunca para: depois do clímax ela continua fazendo o exercício até o último frame do vídeo** (o placar dela segue subindo).
- Bonecos finos (membro 22, tronco 25); barra fixa vista de frente.

## PALETA (26/11): MINIMALISTA EM TODOS OS VÍDEOS
- Bonecos brancos/cinza, fundo preto/cinza, objetos em tons neutros e dessaturados (madeira cinza-amarronzada).
- **Uma cor de destaque só**, e de preferência só no momento da virada (ex.: a obsessão fica vermelha quando a árvore cai).
- Legendas e rótulos em branco; nada de uma cor por personagem.

## ESTRATÉGIA ATUAL (24/11): "MESMO X / DIA N" — ver `SERIES.md`
- Layout B clean: rótulos nas pontas, contador "MESMO X / DIA N" no meio, fundo preto, luminária pendurada,
  1 cor de destaque, progresso visível de um lado e estagnação do outro. 4 vídeos de cada tema por vez.

## MÉTODO NOVO (23/11, noite) — minimalista, inspirado no Stick to It (sem copiar cenas)
- **Tela dividida que ocupa a tela toda**: em cima PENSA DEMAIS, embaixo FAZ; só os nomes pequenos na divisória.
- **Fundo preto**, uma luminária inclinada e um cone de luz. Poucos objetos; o objeto da piada em cor forte.
- **Nenhum texto por cima durante o vídeo** (sem título, sem pílulas, sem relógio). A ação começa no frame 1.
- **Piada visual por exagero**: o medo do "pensa demais" aumenta as coisas (plateia vira estádio, prancha vai às
  nuvens, piscina vira balde com tubarão) e ele fica verde de nervoso; o "faz" já resolveu e está curtindo.
- Falas de 1–3 palavras. Final: escurece + **uma frase** curta (realidade × medo) + chamada.
- **Gráfico/índice só quando o tema for dor e ajudar a piada** — nunca em todos.
- 15–18 s. Som: só efeitos (gemidos pequenos, sem sobreposição) + **som em alta do app** colocado na hora de postar.
- Legenda do post: 1 frase de efeito + pergunta; **no máximo 5 hashtags**, sem #fyp.
- Motor: `SCENE.minimal = true` (ver `body_palco.js`, `body_salto.js`).
- **2.0 (24/11): mais interação e animação — obrigatório daqui pra frente:**
  - **Os dois painéis conversam**: o FAZ estica o braço pela divisória (oferece celular, café), manda mensagem que
    vibra no bolso do PENSA, assiste ao drama dele comendo pipoca e rindo (`SCENE.drawGlobal`).
  - **Ação o tempo todo**: algo se mexe em cada segundo (jogar e pegar objeto, andar de um lado pro outro, esconder
    atrás de algo, copo tremendo e derramando, relógio girando, cadeados balançando, olhos piscando).
  - **Terceiros participam**: atendente em balão redondo de ligação, chefe que entrega envelope, plateia que reage.
  - **Golpes de câmera** nos sustos e conquistas, **confete**, risquinhos de impacto, pulo com "esmagada" no pouso.
  - **Medida certa = "O Aumento"** (aprovado). "A Ligação" com relógio + copo + roteiro + confete ao mesmo tempo ficou
    poluída: **no máximo 1 gag extra por vez em cada painel**, cada objeto entra, faz a piada e sai.
  - 20 s (fim da ação aos 16,5 s). Peças prontas em `common_b.js`: `cConfetti`, `cCallInset`, `cArm`, `cPopcorn`,
    `cWallClock`, `cBurst`.
- Ver também `PLANO-CANAL.md` (nome, bio, horários, checklist de postagem).

## Formato atual (a partir de 23/11): TELA ÚNICA + GANCHO, 15–20 s
- **Frame 1 = o pior momento** do "pensa demais" (a fatura, a nota 4, o grito da cera), com legenda de choque.
- Logo depois: **"COMO ELE CHEGOU AQUI?"** + rebobinada rápida (efeito de fita, ⏪, som de rebobinar).
- A história é contada em **cortes alternados em tela cheia** (um personagem por vez, boneco 2× maior,
  plaquinhas 1,4× maiores), com flash curto em cada troca. Nunca os dois painéis ao mesmo tempo.
- Trechos acelerados (1,2–2×) para caber em **15–20 s**. Final: quadro congelado escurecido + **uma frase** + chamada.
- Som: cada efeito é cortado no fim do seu trecho — nada de um personagem vaza no corte do outro.
- Motor: `SCENE.edit` (lista de cortes `{k, a, b, sp, cap}`) em `trilha/tipo-b/tail.js`; render com `finish_v2.sh`.
- Os vídeos antigos de dois painéis continuam valendo como estoque, mas os novos saem neste formato.

## Perfil
- Nome: **Faz × Pensa Demais** · @stick.obsessao · Bio: "Qual dos 2 é você? 👇 Vídeo novo todo dia."
- Fixar no topo os 3 vídeos com mais views. Usar um som em alta do app por cima, em volume baixo.

## Dois tipos de vídeo
### Tipo A — Obsessão × Disciplina × Motivação × Ego (4 personagens)
- Elenco e ordem fixa: **1 · DISCIPLINA, 2 · OBSESSÃO, 3 · MOTIVAÇÃO, 4 · EGO**. A **obsessão sempre vence**.
- História: a motivação sai na frente e apaga primeiro (~5,6 s), o ego desiste quando a plateia vai embora (~10 s),
  a disciplina bate a meta e para (~14 s), a obsessão passa da meta, sofre ("braço tremendo", "sem ar") e chega no clímax (19 s).
- Cenários variados, nunca o mesmo tipo de ação seguido. Impacto (bater/quebrar) foi o que mais rendeu views.
- Placar embaixo com os 4 números; chamada "QUAL DOS 4 É VOCÊ? COMENTA 1, 2, 3 OU 4".

- **Tipo A com câmera por personagem (26/11):** abre largo com os 4, depois dá zoom em um de cada vez na ordem
  em que falham (motivação → ego → disciplina → obsessão), quem está fora de foco fica na sombra e quase sem som,
  e abre de novo no fim. Frase final simples, em branco, sem cor (ex.: "NÃO PARE NA META."). Gerador: `trilha/mk_foco.py`.

### Tipo B — Faz × Pensa demais (2 personagens, tela dividida)
- Dois painéis empilhados: **1 · PENSA DEMAIS** (em cima) e **2 · FAZ** (embaixo), mesmo cenário nos dois.
- **Índice de dor**: monitor vermelho no pé de cada painel, com curva de dor e **DOR TOTAL** somando ao vivo.
  O "faz" tem um pico único e curto; o "pensa demais" tem vários picos e dor de fundo por muito mais tempo.
- Final: sem gráfico — uma frase só comparando os dois (ver "Final do vídeo").
- Falas curtas em balão ("AI!", "VOU CONTAR ATÉ 3...") e chamada "QUAL DOS 2 É VOCÊ? COMENTA 1 OU 2".
- Cenário original a cada vídeo (não copiar vacina/curativo das referências).
- O índice muda conforme o tema: **dor**, **ansiedade**, **cansaço**… (sempre vermelho, com total somando ao vivo).
  O cartão final mostra "N SEGUNDOS NO VERMELHO" para cada um.
- Pode ter um 3º personagem neutro (azul) só como figurante, para dar contexto (ex.: a pessoa do café).

## Mostrar, não contar (o público precisa VER cada ação)
- Toda conquista aparece na tela: beber água (copo esvaziando), correr (rua rolando + contador de KM),
  flexões (contador a cada repetição), café da manhã (comida sumindo do prato), leitura (página virando + contador).
- Cada ação concluída vira uma **pílula com ✓** no canto do painel; os erros do "pensa demais" viram contadores
  (SONECAS: 3, NO CELULAR: 41 MIN). Nada de "5 KM. FEITO." só em balão.
- **Câmera com foco** (`SCENE.cam`): aproxima (1,4–1,75×) em quem está fazendo algo importante e abre quando muda de ação.
- Pode trocar de cenário (casa → rua) com corte e flash rápido.
- Relógio fixo no canto do painel quando o tempo importa.
- Duração: pode passar de 25 s quando a história pede (o despertador detalhado tem **40 s**).

## Animação (nada de boneco robótico)
- Motor do tipo B em `trilha/tipo-b/` (`head.js` + roteiro `body_*.js` + `tail.js`, montado com `build.sh`).
- Todo boneco passa pela camada `alive()`:
  - **caminhada e corrida de verdade**: pernas, braços e quadril calculados pela distância andada, sem deslizar;
  - **respiração** e micro-movimentos o tempo todo, mesmo parado;
  - **atraso** das mãos e da cabeça em relação ao corpo, para dar sensação de peso;
  - **gesto ao falar**: a cabeça acompanha o ritmo e a mão da frente gesticula.
- Transições entre poses passam um pouco do ponto e assentam (`backE`).
- Antecipação antes de cada ação grande (agachar antes de correr), virar de lado ao mudar de direção.
- Câmera de mão leve em cada painel.
- Efeitos sonoros automáticos (`sfx_fp.py`): passos sincronizados com a caminhada, "bips" de fala, toques, impacto no resultado.

## Visual (paleta das referências MindSet / Stick to It)
- Palco **sépia quente**: fundo marrom-escuro (#1a120c → #33251b), parede de madeira, **holofote âmbar** (#FFD6A0).
- Bonecos brancos com contorno preto grosso e brilho na cor do personagem; rótulos em **pílulas com contorno colorido**.
- Cores: vermelho #E5483B (dor / obsessão), laranja #F2A23A (pensa demais / motivação), verde #4FBF6A (faz / dinheiro),
  dourado #E8C547 (ego), azul #2F9BFF (disciplina). Gráficos de crescimento em dourado/laranja; dor sempre em vermelho.
- Texto em **português**, palavras **pulando** na tela (pop), palavra-chave na cor do personagem.

## Final do vídeo (tipo B)
- **Sem gráfico no final.** Os painéis escurecem e aparece **uma frase só**, no centro, comparando os dois
  (ex.: "QUEM FAZ: 1 SEGUNDO DE DOR. / PENSA DEMAIS: 11 SEGUNDOS."), calculada do índice. Depois a chamada.
- O índice continua ao vivo no pé de cada painel durante a história.

## Áudio (tipo B)
- **Só gemidos pequenos** ("ai", "uh", "hm", respiração), nada de grito.
- **Os áudios dos dois nunca se sobrepõem**: um age e geme, termina, e só então o outro começa.
  Conferir com a checagem de sobreposição antes de renderizar.
- Sem "pop" nas palavras da legenda quando houver voz.
- **Foco alternado** (`focusTrack`): a história é dividida em janelas; em cada uma só um painel fica aceso e só ele
  tem som (inclusive passos). O outro escurece. A checagem `check_audio.py` roda antes do render e trava se houver
  sobreposição.


## FORMATO CURTO (29/11) — o estilo atual
- **Este é o estilo dos vídeos daqui para a frente** (o usuário pediu "quero que os vídeos sejam nesse estilo"). O kit está em `trilha/curto/` e o README explica como criar um episódio.
- 25 s em **loop**: o último quadro é igual ao primeiro, num momento de suspense da obsessão. O fim chega lá com uma aproximação lenta.
- **Transições suaves e trocas de ângulo**: a câmera desliza entre planos. **Não gira para o outro lado** (o usuário não gostou). A variação de ângulo vem de inclinação, câmera baixa perto do chão, aproximação e afastamento, com um borrão leve só nos movimentos rápidos. Nada de cortes secos.
- **Sem frase no começo e sem frases no meio** (nem gancho escrito, nem "SÓ SOBROU...", nem "QUAL DELES É VOCÊ?", nem "RODADA x"). Só os nomes em cima de cada um e a marca d'água. Sem números.
- **Fim pedindo um comentário com teclado** (16/12): aparece "COMENTA" e uma frase curta. Um teclado sobe, a palavra é digitada letra por letra e enviada, e ela voa para cima grande e vermelha. Some antes do último quadro para o loop emendar. Palavra curta e diferente em cada vídeo.
- **Sem aprovação de quadros** (17/12): quem faz o vídeo confere as fotos sozinho, corrige e renderiza direto.
- **Histórias que não se repetem**: cada vídeo com outra estrutura (1 contra 3, duelo de dois, ele passando pelos que pararam...), não só "os 4 falham em sequência".
- Cada episódio tem **outro exercício e outro lugar**.
- Os 4 fazem o exercício e cada um falha visivelmente, na ordem Motivação, Disciplina e Obsessão. **O mais forte era o EGO** (pedido em 29/11): ele fica vermelho de dor (o vermelho é só dele), desaba, volta e não para até o último quadro.
- **Variedade acima de tudo (pedido de 17/12, vence o que vem abaixo sobre disputa):** nenhum vídeo repete a estrutura dos anteriores e não precisa ser sempre um contra o outro. A disputa é só um dos formatos. Outros: a história de vida de um deles, a história de cada um em paralelo, a origem da Obsessão, um flashback, um conflito interno, uma situação do dia a dia, um desafio contra o tempo. Antes do roteiro, olhe os últimos 5 episódios e escolha formato, estrutura, lugar e ritmo diferentes. Em disputas e comparações, a Obsessão continua saindo por cima.
- **A partir de 16/12 os papéis se invertem.** O próximo vídeo é uma **competição grande entre EGO e OBSESSÃO**, e **a OBSESSÃO sempre sai por cima no final** (o vermelho de dor passa a ser só dela; o Ego é o grande rival e lidera boa parte do vídeo). Regras:
  - cerca de **35 s**;
  - **mais dinâmico** (planos de 1–2 s, várias viradas);
  - **os 2 primeiros segundos prendem muito** (o 1º quadro é o auge da disputa e tem impacto até 0,3 s);
  - **Próximo vídeo, quando pedido (17/12):** os braços da Obsessão começam brancos e ficam vermelhos aos poucos (do branco ao vermelho, conforme a dor cresce), e na parte em que ela está quase perdendo ela acha uma "salvação" visível na cena e por isso vence. Detalhes em `trilha/curto/README.md`;
  - **Motivação e Disciplina sempre aparecem e ganham atenção nas animações** (17/12): cada uma luta do seu jeito e perde para alguém numa disputa de verdade, nunca "para o nada";
  - **regras tiradas dos dados do TikTok** (17/12): ficam em `videos/INSIGHTS.md`, reescrito sozinho pelo relatório diário das 22h. Aplique as em teste e as fixas em todo vídeo e registre em `MUDANCAS.txt` quais usou;
  - **o único texto é o do final** (o pedido de comentário com teclado). Detalhes em `trilha/curto/README.md`, seção "PRÓXIMO VÍDEO".

## Formato e som
- 9:16 (1080×1920), 30 fps, **25 s** (até ~40 s se a história tiver mais ações), sem narração, texto entre y=168 e y=1330 e **fora da coluna de botões** (x>950).
- Gancho nos 3 primeiros segundos com impacto (flash + tremor). Motivação sempre: frase de superação no meio e 2 frases finais próprias.
- Nunca usar "a obsessão vence" como frase final.
- **Sons realistas (tipo B)**: vozes e ruídos são **gravações reais CC0** em `trilha/sons/` (ver `LICENCAS.md`):
  gemidos de dor (`voz_pensa/`, `voz_faz/`, uma voz por personagem; usar só os curtos), velcro/papel para coisas arrancando,
  tecido nos movimentos, coração gravado acelerando. Sintetizado só o que é eletrônico (bipe do monitor) e respiração.
  Sem "bips" de desenho animado nas falas quando houver voz real. Trilha mais baixa (~0,42) para os efeitos aparecerem.
- Trilha por código: `trilha/energia.py` (tipo A, enérgica) ou `trilha/grave.py` (tipo B, tensão) + efeitos sincronizados.
- O 1º quadro é a capa (a cena mais forte, sem frase). Legenda do post em `LEGENDA.txt` de cada pasta, **sem hashtags** (pedido de 16/12): uma frase forte + uma linha pedindo a palavra nos comentários. Postar 1–3 por dia (ideal 2, ~12h e ~19h).
- Som do formato curto **baixo** (pedido de 16/12): loudnorm -20 LUFS e impactos com ganho 0,6.

## Referências estudadas
- moneyinmono, Stick to It (corrida, same pay, overthinker × doer, curativo com PAIN), Degrau Mental (GPS),
  Jotaa.ino (salário), Itski (chefe), MindSet (escritório sépia com EGO/MOTIVATION/OBSESSION).

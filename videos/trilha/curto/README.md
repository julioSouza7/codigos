# Kit CURTO — episódios de 25 s em loop (@stick.obsessao)

Formato aprovado pelo usuário em 29/11, a partir do "Quem solta por último" (`videos/curto-quem-solta`).

## Regras do formato
- **25 s, 1080x1920, em loop**: o fim é uma aproximação lenta que termina **exatamente no 1º quadro**. O 1º quadro é o Ego num momento de suspense (tremendo, com dor, prestes a falhar), sem frase nenhuma. Quem chega ao fim cai de novo no começo sem perceber o corte.
- **Sem frases na tela** (pedido do usuário em 29/11): sem gancho escrito e sem textos no meio. Só os nomes em cima de cada um. O gancho é visual: o 1º quadro já é o mais forte em suspense, tremendo e vermelho de dor. A pergunta vai só na legenda do post.
- **Sem cortes secos**: a câmera **desliza** de um plano para outro (easeInOut, 0,4–0,75 s). **Não gira para o outro lado** (`fx` sempre 1; o usuário não gostou). Os ângulos variam com inclinação (`r`), câmera baixa perto do chão, close, plano aberto e lateral. O borrão é leve e só aparece nos movimentos rápidos.
- **Sem números, sem textos de meta, sem "QUAL DELES É VOCÊ?", sem "RODADA x · EXERCÍCIO" em cima.**
- Os 4 (MOTIVAÇÃO, EGO, DISCIPLINA, OBSESSÃO) **fazem o exercício** e cada um **falha visivelmente** (tenta, treme e desaba) antes de parar. Os nomes ficam em cima de cada um.
- **O mais forte é o EGO** (pedido do usuário em 29/11; no código, `HERO = 'ego'`). Os outros falham nesta ordem: Motivação, Disciplina e Obsessão. O Ego:
  - fica com os braços/pernas vermelhos de dor;
  - luta, desaba (silêncio) e **volta** (flash e impacto);
  - acelera e **não para até o último quadro**.
- **Paleta minimalista**: branco/cinza, vermelho só no Ego. **Cada episódio é num lugar diferente** (academia, telhado na chuva, rua, praia à noite...).
- Som sem música: ambiente do lugar em loop, vento nos movimentos de câmera, esforço a cada repetição, batimento e relógio de tensão, quase silêncio antes da volta e um impacto/trovão quando ele volta. Gemidos pequenos só do Ego e nunca dois sons de voz juntos.

## Como gerar
```bash
bash videos/trilha/curto/curto.sh <episódio> snap "0.2,2,9,14.5,18.4,19.1,24,24.9"   # fotos
bash videos/trilha/curto/curto.sh <episódio> 8391                                   # som + render (~10 min)
```
Saída: `$TREINO_WORK/curto_<ep>/curto_<ep>.mp4`. Copie mp4 + index.html + assets/curto_<ep>.js para `videos/curto-<slug>/` e escreva o `LEGENDA.txt`.

## Como criar um episódio novo
1. Copie o episódio mais parecido (`flexao_body.js` para exercícios no chão, `quadra_body.js` ou `paralelas_body.js` para exercícios em pé) para `<ep>_body.js`, `flexao.html` para `<ep>.html` e `sfx_flexao.py` para `sfx_<ep>.py`.
2. No `<ep>_body.js`, troque:
   - as poses do exercício;
   - a linha do tempo (`CYC`: início, período, repetições até falhar, duração da falha, altura máxima da falha);
   - o cenário (`drawBG`/`drawRoof`);
   - os planos `SH`. Cada plano é `[t, {cx, cy, s, r, fx: 1}, duração da transição]`, sempre com `fx: 1`. O último plano é `[END0, F0, DUR - END0]`, igual ao primeiro.
3. O `<ep>.html` fica sem frases (só a marca d'água).
4. Confira:
   - o 1º e o último quadro iguais (0,0 s e 24,95 s);
   - cada um falhando antes de parar;
   - o Ego se mexendo até o fim.

## Episódios feitos
- `barra` — "QUEM SOLTA POR ÚLTIMO?" (academia escura; cortes secos, versão antiga) → `videos/curto-quem-solta`
- `flexao` — flexões num telhado à noite, na chuva; o Ego é o mais forte e há um trovão quando ele levanta → `videos/curto-quem-para`
- `praia` — agachamento com saco de areia na praia, de madrugada; uma onda quebra quando o Ego levanta → `videos/curto-praia`
- `naval` — corda naval num galpão velho com goteira; as lâmpadas balançam quando o Ego volta batendo a corda → `videos/curto-galpao`
- `pier` — prancha com toque no ombro num píer com neblina e farol; a buzina do farol toca quando o Ego levanta → `videos/curto-pier`
- `quadra` — pular corda numa quadra de rua com alambrado; a corda prende no pé, o poste do Ego apaga e acende quando ele volta com pulo duplo → `videos/curto-quadra`
- `paralelas` — paralelas (dips) debaixo de um viaduto; um caminhão passa em cima sacudindo tudo quando o Ego sobe de volta → `videos/curto-viaduto`
- `caixote` — salto no caixote num porto de contêineres; a canela bate na quina, e um contêiner despenca no fundo quando o Ego volta a saltar → `videos/curto-porto`
- `abdominal` — abdominal no gramado de um estádio vazio; os irrigadores do campo ligam quando o Ego sobe de volta (dor na barriga: `part: 'core'`) → `videos/curto-estadio`
- `kettlebell` — kettlebell swing numa oficina mecânica com chuva no zinco; a porta de enrolar sobe de uma vez e o Ego volta balançando acima da cabeça → `videos/curto-oficina`

## Ideias de próximos episódios (exercício + lugar)
- Truque da emenda: se um vizinho aparece no close do 1º quadro, ou você enquadra só o Ego (praia), ou esconde os outros na escuridão no começo e no fim com `visOf` (galpão).
- Corda de pular vista de lado: a corda é um laço fino (duas metades com afastamento) + rastro da ponta; sem isso parece um bastão.
- Corrida na escada de um estádio vazio ("QUEM PARA NO DEGRAU?").
- Agachamento isométrico na parede de um beco com neon branco ("QUEM SENTA POR ÚLTIMO?").
- Pendurado numa ponte, como na barra mas ao ar livre e com vento ("QUEM SOLTA POR ÚLTIMO?").
- Subida de morro com saco nas costas, de madrugada ("QUEM CHEGA NO TOPO?").

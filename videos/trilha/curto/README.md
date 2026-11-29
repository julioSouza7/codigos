# Kit CURTO — episódios de 25 s em loop (@stick.obsessao)

Formato aprovado pelo usuário em 29/11, a partir do "Quem solta por último" (`videos/curto-quem-solta`).

## Regras do formato
- **25 s, 1080x1920, em loop**: o fim é uma aproximação lenta que termina **exatamente no 1º quadro**. O 1º quadro é a obsessão num momento de suspense (tremendo, com dor, prestes a falhar), com o gancho grande em cima. Quem chega ao fim cai de novo no começo sem perceber o corte.
- **Gancho no 1º segundo**: pergunta grande e curta (ex.: "QUEM **PARA** POR ÚLTIMO?") com a pílula "COMENTA ANTES DO FIM ↓".
- **Sem cortes secos**: a câmera **desliza** de um plano para outro (easeInOut, 0,4–0,75 s). Também **troca de ângulo**: gira para o outro lado (espelha) em movimentos rápidos, de 0,45 s, com um borrão leve. São no máximo uns 6 giros por vídeo e nenhum giro lento.
- **Sem textos de meta, sem números, sem "QUAL DELES É VOCÊ?", sem "RODADA x · EXERCÍCIO" em cima.**
- Os 4 (MOTIVAÇÃO, EGO, DISCIPLINA, OBSESSÃO) **fazem o exercício** e cada um **falha visivelmente** (tenta, treme e desaba) antes de parar. Os nomes ficam em cima de cada um.
- A obsessão é a melhor:
  - os braços/pernas dela ficam vermelhos de dor;
  - ela luta, desaba (silêncio) e **volta** (flash e impacto: "ELA LEVANTA." / "ELA NÃO SOLTA.");
  - acelera e **não para até o último quadro**.
- Textos do meio (curtos): "SÓ SOBROU **ELA**.", a volta dela e "ELA **NÃO** PARA.".
- **Paleta minimalista**: branco/cinza, vermelho só na obsessão. **Cada episódio é num lugar diferente** (academia, telhado na chuva, rua, praia à noite...).
- Som sem música: ambiente do lugar em loop, vento nos movimentos de câmera, esforço a cada repetição, batimento e relógio de tensão, quase silêncio antes da volta e um impacto/trovão quando ela volta. Gemidos pequenos só dela e nunca dois sons de voz juntos.

## Como gerar
```bash
bash videos/trilha/curto/curto.sh <episódio> snap "0.2,2,9,14.5,18.4,19.1,24,24.9"   # fotos
bash videos/trilha/curto/curto.sh <episódio> 8391                                   # som + render (~10 min)
```
Saída: `$TREINO_WORK/curto_<ep>/curto_<ep>.mp4`. Copie mp4 + index.html + assets/curto_<ep>.js para `videos/curto-<slug>/` e escreva o `LEGENDA.txt`.

## Como criar um episódio novo
1. Copie `flexao_body.js` para `<ep>_body.js`, `flexao.html` para `<ep>.html` e `sfx_flexao.py` para `sfx_<ep>.py`.
2. No `<ep>_body.js`, troque:
   - as poses do exercício;
   - a linha do tempo (`CYC`: início, período, repetições até falhar, duração da falha, altura máxima da falha);
   - o cenário (`drawBG`/`drawRoof`);
   - os planos `SH`. Cada plano é `[t, {cx, cy, s, r, fx}, duração da transição]`. Com `fx: -1` a câmera gira para o outro lado. O último plano é `[END0, F0, DUR - END0]`, igual ao primeiro.
3. No `<ep>.html`, troque o gancho e os textos `c0`/`c1`/`c2`.
4. Confira:
   - o 1º e o último quadro iguais (0,0 s e 24,95 s);
   - os textos sem cobrir os nomes;
   - cada um falhando antes de parar;
   - ela se mexendo até o fim.

## Episódios feitos
- `barra` — "QUEM SOLTA POR ÚLTIMO?" (academia escura; cortes secos, versão antiga) → `videos/curto-quem-solta`
- `flexao` — "QUEM PARA POR ÚLTIMO?" (flexões num telhado à noite, na chuva; trovão quando ela levanta) → `videos/curto-quem-para`

## Ideias de próximos episódios (exercício + lugar)
- Prancha na praia à noite, com ondas ("QUEM CAI POR ÚLTIMO?").
- Corrida na escada de um estádio vazio ("QUEM PARA NO DEGRAU?").
- Agachamento isométrico na parede de um beco com neon branco ("QUEM SENTA POR ÚLTIMO?").
- Corda naval num galpão com goteira ("QUEM LARGA PRIMEIRO?").
- Pendurado numa ponte, como na barra mas ao ar livre e com vento ("QUEM SOLTA POR ÚLTIMO?").
- Subida de morro com saco nas costas, de madrugada ("QUEM CHEGA NO TOPO?").

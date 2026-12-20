# Kit CURTO — episódios de 25 s em loop (@stick.obsessao)

Formato aprovado pelo usuário em 29/11, a partir do "Quem solta por último" (`videos/curto-quem-solta`).

## Regras do formato
- **25 s, 1080x1920, em loop**: o fim é uma aproximação lenta que termina **exatamente no 1º quadro**. O 1º quadro é a capa: o Ego num momento de suspense (tremendo, com dor, prestes a falhar), sem frase nenhuma. Quem chega ao fim cai de novo no começo sem perceber o corte.
- **Sem frase no começo e sem textos no meio** (pedidos de 29/11 e 16/12). Só os nomes em cima de cada um. O gancho é visual: o 1º quadro já é o mais forte em suspense, tremendo e vermelho de dor.
- **Fim com teclado pedindo um comentário** (pedido de 16/12), feito por `teclado.js` (comum a todos):
  - 21,6 s: aparece "COMENTA" e uma frase curta embaixo (ex.: "SE VOCÊ TAMBÉM NÃO PARA");
  - o teclado sobe, a palavra é digitada letra por letra (balão da tecla e toque), ele toca em enviar e a palavra voa para cima, grande e vermelha;
  - tudo some até 24,8 s, então o último quadro volta a ser só a cena e emenda no 1º;
  - enquanto o teclado está na tela (21,7–23,8 s), um plano deixa os personagens inteiros entre o texto (até y≈560) e o teclado (a partir de y≈1006).
  - Uma palavra curta (3–4 letras) e diferente em cada vídeo: EGO, FICO, SUBO, SOU, VIRO, TOPO, PULO, VOU, SIGO, RAIZ, FOCO, BORA (já usadas; não repetir)
- **Histórias que não se repetem**: cada episódio tem uma estrutura diferente, e não só "os 4 falham um por um". Exemplos: um contra três no cabo de guerra, duelo de dois, o Ego passando pelos que pararam.
- **Legenda do post sem hashtags**: uma frase forte + uma linha pedindo a palavra nos comentários.
- **Sem cortes secos**: a câmera **desliza** de um plano para outro (easeInOut, 0,4–0,75 s). **Não gira para o outro lado** (`fx` sempre 1; o usuário não gostou). Os ângulos variam com inclinação (`r`), câmera baixa perto do chão, close, plano aberto e lateral. O borrão é leve e só aparece nos movimentos rápidos.
- **Sem números, sem textos de meta, sem "QUAL DELES É VOCÊ?", sem "RODADA x · EXERCÍCIO" em cima.**
- Os 4 (MOTIVAÇÃO, EGO, DISCIPLINA, OBSESSÃO) **fazem o exercício** e cada um **falha visivelmente** (tenta, treme e desaba) antes de parar. Os nomes ficam em cima de cada um.
- **O mais forte era o EGO** (pedido de 29/11; `HERO = 'ego'`). **A partir de 16/12 os papéis se invertem: a OBSESSÃO sempre sai por cima no final** (ver "PRÓXIMO VÍDEO" abaixo). Os outros falham nesta ordem: Motivação, Disciplina e Obsessão. O Ego:
  - fica com os braços/pernas vermelhos de dor;
  - luta, desaba (silêncio) e **volta** (flash e impacto);
  - acelera e **não para até o último quadro**.
- **Paleta minimalista**: branco/cinza, vermelho só no Ego. **Cada episódio é num lugar diferente** (academia, telhado na chuva, rua, praia à noite...).
- Som sem música e **baixo** (loudnorm -20 LUFS, impactos com ganho 0,6): ambiente do lugar em loop, vento nos movimentos de câmera, esforço a cada repetição, batimento e relógio de tensão, quase silêncio antes da volta e um impacto/trovão quando ele volta. Gemidos pequenos só do Ego e nunca dois sons de voz juntos.

## PRÓXIMO VÍDEO (pedido de 16/12): duelo maior entre EGO e OBSESSÃO, ~35 s
> Desde 17/12 o duelo é só um dos formatos possíveis: veja "Variedade acima de tudo" em "PARA O PRÓXIMO VÍDEO" abaixo. O resto desta seção (ritmo, gancho, texto só no final, loop) continua valendo para qualquer formato.
- **Papéis invertidos: a OBSESSÃO é a mais forte e sempre sai por cima no final** (no código, `HERO = 'obs'`; o vermelho de dor passa a ser só dela). Isto vale daqui para a frente e substitui o "o mais forte é o EGO" de 29/11.
- **Competição grande entre os dois.** O Ego é um rival de verdade: lidera boa parte do vídeo e a liderança troca de lado 2–3 vezes. **Motivação e Disciplina sempre aparecem (pedido de 17/12) e ganham atenção nas animações**: cada uma tem um momento seu, com o próprio jeito de lutar, e **perde para alguém, numa disputa de verdade, nunca "para o nada"** (nada de só parar ou ir embora). Ex. do `braco`: a Motivação explode, quase vence, comemora antes da hora e apaga; a Disciplina é firme e empurra sem pressa, e o Ego só ganha dela usando as duas mãos. Depois elas continuam em cena reagindo (a Motivação pula, a Disciplina aplaude quando a Obsessão vence).
- **~35 s** (`const DUR = 35.0` no corpo; `mk_curto.py` lê o DUR, põe no HTML, e o `teclado.js` se ajusta sozinho: o teclado começa em DUR − 3,4 s).
- **Mais dinâmico:** planos mais curtos (1–2 s), mais trocas de ângulo e mais ação por segundo. As transições continuam suaves, sem cortes secos e sem a câmera girar para o outro lado.
- **Os 2 primeiros segundos têm que prender muito.** O 1º quadro já é o auge da disputa (os dois cara a cara no limite, tremendo). Até 0,3 s vem um impacto (flash + tremor + empurrão de câmera) e no 1º segundo acontece algo físico forte. O loop continua: o fim chega exatamente nesse 1º quadro.
- **O único texto é o do final** (o pedido de comentário com teclado). Nada escrito no começo nem no meio. Os nomes em cima dos bonecos continuam, só para identificar quem é quem.
- Roteiro sugerido para 35 s:
  - 0–2 s: gancho (impacto);
  - 2–10 s: o Ego domina e a Obsessão sofre (vermelho);
  - 10–18 s: viradas de um lado para o outro;
  - 18–25 s: a Obsessão desaba, silêncio, e parece que o Ego venceu;
  - 25–31 s: ela volta (flash e impacto), passa o Ego e ele cai ou para;
  - 31,6–34,85 s: teclado com a palavra;
  - fim: emenda no 1º quadro.

## PARA O PRÓXIMO VÍDEO, QUANDO O USUÁRIO PEDIR (anotado em 17/12, depois da queda de braço)
- **O vermelho da Obsessão cresce aos poucos:** ela começa toda branca (braços brancos) e o vermelho vai aparecendo progressivamente, do branco até o vermelho forte, conforme o esforço e a dor aumentam. Nada de começar já vermelha. No código: `pain(t)` sai de 0 no início e sobe ao longo do vídeo, com o pico no momento em que ela está quase perdendo.
  - Atenção ao loop: se o 1º quadro é branco, o fim também precisa voltar ao branco (o vermelho some aos poucos depois da vitória, enquanto o teclado está na tela).
- **A virada vem de uma "salvação":** na parte em que ela está quase perdendo, ela **acha algo que a salva** e por isso ganha. A virada não pode vir do nada: tem que haver um gatilho visível na cena (algo que ela vê, lembra, agarra ou usa), e a partir dele ela vira e vence.
- **Variedade acima de tudo (pedido de 17/12; vence o "duelo" de 16/12 acima):** nenhum vídeo repete a estrutura dos anteriores e **não precisa ser sempre um contra o outro**. A disputa é só um dos formatos. Outros: a história de vida de um deles (como a Disciplina começou, um dia na vida do Ego), a história de cada um em paralelo, a origem da Obsessão, um flashback, um conflito interno, uma situação do dia a dia, um desafio contra o tempo. Antes do roteiro, olhe os últimos 5 episódios (lista "Episódios feitos" abaixo e `videos/novos/`) e escolha formato, estrutura, lugar e ritmo diferentes. Em disputas e comparações, a Obsessão continua saindo por cima no final.
- **Andar e correr: braços em pêndulo, cotovelo sempre para trás, mão ao alcance (pedido de 19/12: "as articulações parecem desajeitadas, os braços ficam meio tortos quando eles andam").** O braço balança a partir do ombro, oposto à perna do mesmo lado; o cotovelo dobra sempre para trás, com o antebraço um pouco à frente; a mão nunca vai além de ~95% do alcance do braço (60 + 56 px). Senão o IK estica o braço e o cotovelo inverte a cada passada. Use `armSwing(x, hipY, lean, ph, { swing, bend, lift })` de `pendulo.js` (entra sozinho quando o corpo do episódio usa `armSwing`): andando, use o padrão (`swing` 0,42, `bend` 0,6); correndo, `swing` ~0,8 e `bend` ~1,4. Nunca ponha as mãos num ponto fixo abaixo do quadril (`hipY + 60`) nem some deslocamento fixo que não espelha. O `walkSt` do `braco_body.js` e o `runSt` da `ladeira`/`origem`/`quarto`/`ponte` já fazem isso: copie deles.
- **Regras que vêm dos dados do TikTok:** leia `videos/INSIGHTS.md` antes de cada vídeo. O relatório diário das 22h reescreve esse arquivo sozinho. Aplique as regras **em teste** e as **fixas**, adaptadas ao formato, e nunca as **revertidas**. Ao publicar, escreva `videos/novos/curto-<slug>/MUDANCAS.txt` com os ids das regras em teste que o vídeo usou (um por linha), para o relatório medir só esses vídeos.
- Continua valendo tudo o que está acima: 4 personagens com atenção (Motivação e Disciplina perdem lutando), a Obsessão vence no final, ~35 s, dinâmico, gancho nos 2 primeiros segundos, o único texto é o do fim com teclado, sem hashtags, som baixo e loop.

## Como gerar
- **Desde 17/12 o usuário não aprova mais os quadros:** confira você mesmo as fotos (nomes sem encavalar, ninguém cortado, texto final sem cobrir cabeças, último quadro = capa), corrija e renderize direto.
```bash
bash videos/trilha/curto/curto.sh <episódio> snap "0.2,2,9,14.5,18.4,19.1,24,24.9"   # fotos
bash videos/trilha/curto/curto.sh <episódio> 8391                                   # som + render (~10 min)
```
Saída: `$TREINO_WORK/curto_<ep>/curto_<ep>.mp4`. Depois `bash videos/trilha/curto/publicar.sh <ep> curto-<slug>` confere (loop, LUFS) e copia mp4 + index.html + assets para **`videos/novos/curto-<slug>/`** (desde 17/12 os vídeos novos ficam em `videos/novos/`, a única pasta de vídeos que o PC do usuário baixa); escreva o `LEGENDA.txt`.

## Como criar um episódio novo
1. Copie o episódio mais parecido (`flexao_body.js` para exercícios no chão, `quadra_body.js` ou `paralelas_body.js` para exercícios em pé) para `<ep>_body.js`, `flexao.html` para `<ep>.html` e `sfx_flexao.py` para `sfx_<ep>.py`.
2. No `<ep>_body.js`, troque:
   - as poses do exercício;
   - a linha do tempo (`CYC`: início, período, repetições até falhar, duração da falha, altura máxima da falha);
   - o cenário (`drawBG`/`drawRoof`);
   - os planos `SH`. Cada plano é `[t, {cx, cy, s, r, fx: 1}, duração da transição]`, sempre com `fx: 1`. O último plano é `[END0, F0, DUR - END0]`, igual ao primeiro.
3. O `<ep>.html` (copie `escada.html`) não tem frase no começo. Tem a marca d'água, `#ctaA` (COMENTA), `#ctaB` (a palavra entre aspas), `#ctaC` (a frase) e `<div id="kb" data-word="PALAVRA"></div>`. No corpo:
   - `function renderText(t) { kbRender(t); }`;
   - a faixa escura do texto usa `kbDark(t)`;
   - a agenda de sons leva `...kbSched()`.
   No `sfx_<ep>.py`, chame `import sfx_teclado; sfx_teclado.som(S, add, rng, SR)`.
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
- `cabo` — cabo de guerra, um contra três, num deserto de sal com lua cheia. Os três caem um por um; o Ego é arrastado até a linha, cai de joelhos e volta com uma rajada de sal. Fim com teclado: "EGO". → `videos/curto-cabo-de-guerra`
- `beco` — duelo de agachamento na parede, Ego × Obsessão, num beco com neon. O neon do Ego apaga quando ele desaba e acende com o tapa na parede. Fim com teclado: "FICO". → `videos/curto-beco`
- `escada` — escadaria sem fim de madrugada. Os outros param um por um e o Ego passa por eles. Ele desaba, os postes apagam e depois acendem morro acima. Fim com teclado: "SUBO". → `videos/curto-escadaria`
- `braco` — queda de braço num vagão de carga à noite: o Ego é o dono da mesa e os 4 tentam derrubá-lo (a Motivação explode e apaga, a Disciplina perde para a trapaça das duas mãos, a Obsessão perde no começo, volta e vence depois do túnel). 35 s. Fim com teclado: "SOU". → `videos/curto-queda-de-braco`

- `sumo` — sumô na neve, numa clareira de pinheiros à noite. Começa no meio da final (Ego × Obsessão) e a fita rebobina até o começo do torneio: a Motivação perde para o Ego depois de comemorar antes da hora; a Disciplina perde para a Obsessão. Na final o Ego joga neve na cara dela e a leva até a beira; a salvação é o calcanhar dela achar o tronco da borda. 35 s. Fim com teclado: "VIRO". → `videos/novos/curto-sumo-na-neve`

- `corda` — corrida de subida na corda num canteiro de obras à noite; as 4 cordas descem do braço do guindaste e quem toca o sino vence. O Ego chuta a Obsessão lá de cima no começo; a Motivação comemora antes da hora e escorrega; a Disciplina leva um coice do Ego; na final ele puxa o tornozelo dela e a salvação é a mão dela parar no nó da corda. 35 s. Fim com teclado: "TOPO". → `videos/novos/curto-corda-no-guindaste`

- `ponte` — **formato desafio contra o tempo (não é disputa)**: uma ponte levadiça sobre o rio, de madrugada, começa a subir quando a sirene toca, e os 4 correm contra ela. A Motivação comemora antes da hora e a cancela desce na cara dela; o Ego chega na ponta com o vão pequeno, para para se exibir, a ponte dá um tranco e ele não tem coragem de pular; a Disciplina sobe firme e escorrega no 2º tranco. A Obsessão (derrubada pela ombrada do Ego no 2º segundo) sobe engatinhando, pula o vão, fica pendurada por uma mão, e a salvação é o pé achar o degrau de manutenção embaixo da ponte (câmera lenta + close no degrau e no rosto). No fim a ponte baixa e ela volta correndo para a largada (o loop). 35 s. Fim com teclado: "PULO". → `videos/novos/curto-ponte-levadica`

- `quarto` — **formato conflito interno / dia a dia (não é corrida nem disputa de força)**: cinco da manhã num quarto escuro com chuva na janela. O despertador fica longe, num banquinho; o Ego segura a Obsessão na cama. A Motivação entra com a porta abrindo com tudo, puxa a Obsessão pela mão até quase de pé, comemora antes da hora, é empurrada da cama pelo Ego e dorme sentada no chão; a Disciplina entra calma com o tênis, puxa pelos tornozelos até pô-la de pé, o Ego apaga a luz puxando a cordinha e ela escorrega no tênis no escuro. A Obsessão rola para o chão e engatinha até a luz da porta, o Ego a carrega de volta e senta em cima do cobertor. Salvação: um relâmpago mostra o tênis embaixo da cama (câmera lenta + close no cadarço e no rosto); ela agarra o cadarço, explode, o Ego voa embrulhado no cobertor, ela acende a luz e sai pela porta. No fim o quarto apaga e volta à madrugada (o loop). 35 s. Fim com teclado: "VOU". → `videos/novos/curto-cinco-da-manha`

- `ladeira` — **formato histórias em paralelo (tela dividida em 4) que viram uma corrida**: na mesma noite de chuva, cada um treina sozinho no seu quadro. A Motivação acelera demais a esteira da academia, é arremessada, volta, comemora antes da hora e é arremessada de novo; a Disciplina corre na pista de atletismo sempre no mesmo passo; o Ego para numa vitrine da rua para se admirar; a Obsessão cai duas vezes na ladeira e se levanta puxando-se pelo poste. Aos 11,4 s a câmera entra no quadro dela e, com um raio, é o dia da prova na mesma ladeira: a Motivação dispara, comemora antes da hora e leva uma cotovelada do Ego; a Disciplina passa o Ego no seu passo e ele a puxa pela camiseta; o Ego empurra a Obsessão, ela cai ao lado de um poste e ele se vira para se exibir. Salvação: o poste (câmera lenta + close na mão e no rosto), agarrado como no treino; ela se puxa, passa o Ego e cruza a chegada no alto. No fim apaga e a tela volta a se dividir (o loop). 35 s. Fim com teclado: "SIGO". Loop diff 2,71 (igual à diferença natural entre dois quadros seguidos, 2,65), -20,6 LUFS. → `videos/novos/curto-ladeira`
  - Truque do formato: cada quadro é desenhado com a sua própria câmera e recorte (`PAN`, `panelCam`); a ladeira é chão reto com a câmera girada (`SLOPE`) e postes/casas girados de volta (`upright`).

- `origem` — **formato origem / flashback com passagem do tempo (não é corrida, nem tela dividida, nem conflito no quarto)**: um terreno baldio com uma árvore velha e um saco de pancada no galho; no tronco, marcas de altura riscadas desde criança. Começa de noite com a Obsessão adulta socando o saco; aos 1,9 s o Ego empurra o saco de volta na cara dela e tudo fica branco. Flashback (dia claro, granulado, todos crianças em escala 0,62): o saquinho volta e a derruba, o Ego ri; a Motivação chega, solta uma rajada de socos, comemora antes da hora e o Ego joga o saco nela; a Obsessão acerta o saco na cara do Ego, ele a derruba de novo e ela risca a 1ª marca no tronco. Passagem do tempo (dias e noites correndo, outono, neve, flor, verão): ela cresce batendo no saco que a Disciplina segura, e novas marcas aparecem. Já jovens, a Disciplina luta com o Ego no seu ritmo de sempre, ele lê o ritmo, desvia e a derruba com um gancho. Agora: Ego × Obsessão de luvas; a liderança vira e ele a joga no tronco com um uppercut. Salvação: um farol de carro mostra as marcas; câmera lenta + close na marca da criança e no rosto, o fantasma dela criança aparece riscando, ela agarra o tronco na marca, levanta e derruba o Ego (jab, direto, uppercut). No fim ela volta para o saco (o loop). 35 s. Fim com teclado: "RAIZ". Loop diff 0,72, -20,6 LUFS. → `videos/novos/curto-a-origem`
  - Truque do formato: `st.sc` encolhe o boneco em torno do pé (crianças); `toL`/`toW` convertem alvos do mundo para o local escalado. As épocas trocam sob um flash branco (`FLASH`), e o saco é um pêndulo com impulsos (`BAGHITS`).

- `piscina` — **formato prova de paciência, lenta e tensa, toda debaixo d'água (não é corrida, nem luta, nem tela dividida, nem flashback)**: quem respira por último, no fundo de uma piscina pública à noite. Capa: Ego e Obsessão ajoelhados no fundo, cara a cara. 0,3 s: a Motivação cai de bomba entre os dois; 1,75 s: o Ego dá uma ombrada na Obsessão e ela rola soltando ar. A Motivação gasta o ar em cambalhotas, o Ego finge que está subindo, ela comemora antes da hora e ele faz cócegas na barriga dela: ela ri, solta todo o ar e sobe. A Disciplina medita imóvel, ignora a careta do Ego e ele a vira de cabeça para baixo (trapaça). Ego × Obsessão: ele vaza ar e sobe (ela lidera), volta e aperta a barriga dela, ela o empurra, e ele a joga para cima; ela boia mole, toda vermelha, a tela escurece. Salvação: a luz queimada pisca e acende em cima de um tijolo de mergulho no fundo (câmera lenta + close na mão no tijolo e no rosto); ela mergulha, bate no fundo ancorada, o Ego tenta puxá-la, gasta o último ar e dispara para cima. Ela sobe com o tijolo acima da cabeça; as duas comemoram nas bordas; ele pede revanche e os dois mergulham de novo (o loop). 35 s. Fim com teclado: "FOCO". → `videos/novos/curto-folego`
  - Truque do formato: `rot` gira o boneco inteiro em volta do quadril (nadar, cambalhota, mergulho) e `handsW` converte alvos do mundo já com a rotação; a água é um véu desenhado por cima de tudo abaixo de `surfY`, e as bolhas saem da cabeça em instantes passados (`headW` com cache). O som é abafado (passa-baixa) fora dos planos de cima (`air`).

- `atolado` — **formato situação do dia a dia, cooperativo (todos contra um problema, não um contra o outro; não é corrida, luta, tela dividida, flashback nem prova de fôlego)**: um carro velho atolado numa estrada de terra, de noite, na chuva forte, com a roda de trás num buraco de lama. O Ego, sentado no teto, sabota. Capa: a Obsessão sozinha empurrando, tremendo. 0,3 s: o carro balança e a lama espirra nela; 1,9 s: o Ego pula e pisa no teto, o carro afunda, volta e a derruba (2º golpe). A Motivação chega correndo, explode no empurrão, o carro quase sai, ela comemora antes da hora e o Ego pisa de novo: o carro volta e a joga na lama. A Disciplina empurra no ritmo e o carro avança; o Ego desce pela frente e empurra contra, empata, pega lama e joga por cima do carro na cara dela (trapaça). Obsessão × Ego: a liderança vira três vezes, ele dá um tranco e ela cai de cara na lama; ele volta para o teto. Salvação: um relâmpago mostra uma tábua meio enterrada ao lado da mão dela (câmera lenta + close na mão na tábua e no rosto); ela enfia a tábua embaixo da roda, empurra, o carro sai da lama e o Ego cai do teto dentro do buraco. Ela fica de pé em cima dele; as outras comemoram. No fim escurece e volta ao começo (o loop). 35 s. Fim com teclado: "BORA". Loop diff 1,01, -20,9 LUFS. → `videos/novos/curto-atolado`
  - Truque do formato: o carro é um objeto rígido (`carF`, `carTh`, `carPt`) e quem empurra segue o para-choque (`pushAt`/`pushFront`); a borda de lama (`drawLip`) é desenhada por cima do buraco e esconde o fundo da roda e as pernas do Ego quando ele cai lá dentro.

## Ideias de próximos episódios (exercício + lugar)
- Truque da emenda: se um vizinho aparece no close do 1º quadro, ou você enquadra só o Ego (praia), ou esconde os outros na escuridão no começo e no fim com `visOf` (galpão).
- Corda de pular vista de lado: a corda é um laço fino (duas metades com afastamento) + rastro da ponta; sem isso parece um bastão.
- Pendurado numa ponte, como na barra mas ao ar livre e com vento ("QUEM SOLTA POR ÚLTIMO?").
- Subida de morro com saco nas costas, de madrugada ("QUEM CHEGA NO TOPO?").

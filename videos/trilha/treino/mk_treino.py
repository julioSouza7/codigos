"""Tipo A 'treino v3' — 4 temas: agach | corda | halter | saco.
4 personagens, zoom em cada um, disputa final EGO x OBSESSÃO (ela para primeiro por dor, volta mais rápida e passa o ego).
Uso: python3 mk_treino.py agach|corda|halter|saco"""
import sys, os, shutil, re
KIT = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get('TREINO_WORK', '/tmp/treino_work')
TH = sys.argv[1]
P = TH + '4'
foco = open(KIT + '/base/foco.js').read().split('\n')
L = lambda a, b: '\n'.join(foco[a - 1:b])
assert foco[54].startswith('  function ikP') and foco[90].startswith('  const disc'), (foco[54], foco[90])
assert foco[398].startswith('  const capEl') and foco[421].startswith('  const fmt'), (foco[398], foco[421])

CFG = {
    'agach': dict(head='MESMA CARGA', hook1='QUATRO AGACHAMENTOS.', hook2=' SALTA.', part='AS PERNAS DELA', quit='O EGO LARGA.', final='TREMEU? LEVANTA.'),
    'corda': dict(head='MESMA CORDA', hook1='QUATRO CORDAS.', hook2=' ACELERA.', part='AS PERNAS DELA', quit='O EGO PARA.', final='TROPEÇOU? CONTINUA.'),
    'halter': dict(head='MESMO PESO', hook1='QUATRO PESOS.', hook2=' CHEGA AO TOPO.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='PESOU? LEVANTA.'),
    'saco': dict(head='MESMO SACO', hook1='QUATRO SACOS.', hook2=' DERRUBA O SACO.', part='OS BRAÇOS DELA', quit='O EGO PARA.', final='DOEU? BATE DE NOVO.'),
    'remo': dict(head='MESMO REMO', hook1='QUATRO REMOS.', hook2=' BATE O RECORDE.', part='AS PERNAS DELA', quit='O EGO PARA.', final='DOEU? REMA MAIS.'),
    'bike': dict(head='MESMA BIKE', hook1='QUATRO BIKES.', hook2=' NÃO TIRA O PÉ.', part='AS PERNAS DELA', quit='O EGO PARA.', final='QUEIMOU? PEDALA.'),
    'kb': dict(head='MESMO KETTLEBELL', hook1='QUATRO KETTLEBELLS.', hook2=' LEVA ATÉ O TOPO.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='PESOU? CONTINUA.'),
    'naval': dict(head='MESMA ONDA', hook1='QUATRO CORDAS NAVAIS.', hook2=' FAZ A ONDA CHEGAR.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='ARDEU? BATE MAIS.'),
    'run': dict(head='MESMA ESTEIRA', hook1='QUATRO ESTEIRAS.', hook2=' CHEGA AO MÁXIMO.', part='AS PERNAS DELA', quit='O EGO PARA.', final='CAIU? CORRE MAIS.'),
    'box': dict(head='MESMA CAIXA', hook1='QUATRO CAIXAS.', hook2=' SALTA MAIS ALTO.', part='AS PERNAS DELA', quit='O EGO PARA.', final='ERROU? SALTA MAIS.'),
    'terra': dict(head='MESMA ANILHA', hook1='QUATRO LEVANTAMENTOS.', hook2=' TIRA MAIS DO CHÃO.', part='AS PERNAS DELA', quit='O EGO LARGA.', final='PESOU? PUXA MAIS.'),
    'poli': dict(head='MESMO RITMO', hook1='QUATRO POLICHINELOS.', hook2=' PULA ATÉ O FIM.', part='AS PERNAS DELA', quit='O EGO PARA.', final='CANSOU? PULA MAIS.'),
    'dips': dict(head='MESMAS PARALELAS', hook1='QUATRO PARALELAS.', hook2=' NÃO DESCE.', part='OS BRAÇOS DELA', quit='O EGO DESCE.', final='TREMEU? EMPURRA.'),
    'wall': dict(head='MESMO ALVO', hook1='QUATRO BOLAS.', hook2=' ACERTA O ALVO.', part='AS PERNAS DELA', quit='O EGO LARGA.', final='ERROU? ARREMESSA.'),
    'rosca': dict(head='MESMA BARRA', hook1='QUATRO ROSCAS.', hook2=' SOBE MAIS PESO.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='QUEIMOU? SOBE.'),
    'lateral': dict(head='MESMO HALTER', hook1='QUATRO ELEVAÇÕES.', hook2=' SEGURA ATÉ O FIM.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='ARDEU? SOBE.'),
    'salto': dict(head='MESMO CONE', hook1='QUATRO SALTOS.', hook2=' VOA MAIS ALTO.', part='AS PERNAS DELA', quit='O EGO PARA.', final='TROPEÇOU? PULA.'),
    'abdo': dict(head='MESMO CHÃO', hook1='QUATRO ABDOMINAIS.', hook2=' NÃO DEITA.', part='O ABDÔMEN DELA', doem='QUEIMA.', quit='O EGO DEITA.', final='QUEIMA? LEVANTA.'),
    'afundo': dict(head='MESMO PASSO', hook1='QUATRO AFUNDOS.', hook2=' NÃO AJOELHA.', part='AS PERNAS DELA', quit='O EGO PARA.', final='DOEU? MAIS UM PASSO.'),
    'remada': dict(head='MESMA BARRA', hook1='QUATRO REMADAS.', hook2=' PUXA ATÉ O FIM.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='PESOU? PUXA.'),
    'marreta': dict(head='MESMO PNEU', hook1='QUATRO MARRETAS.', hook2=' FAZ O PNEU PULAR.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='TREMEU? BATE MAIS.'),
    'burpee': dict(head='MESMO CHÃO', hook1='QUATRO BURPEES.', hook2=' SALTA ATÉ O FIM.', part='AS PERNAS DELA', quit='O EGO PARA.', final='CAIU? LEVANTA.'),
    'desenv': dict(head='MESMA BARRA', hook1='QUATRO DESENVOLVIMENTOS.', hook2=' ERGUE MAIS PESO.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='PESOU? EMPURRA.'),
    'puxada': dict(head='MESMO PULLEY', hook1='QUATRO PUXADAS.', hook2=' NÃO SOLTA A BARRA.', part='OS BRAÇOS DELA', quit='O EGO SOLTA.', final='ARDEU? PUXA.'),
    'escalador': dict(head='MESMA PRANCHA', hook1='QUATRO ESCALADORES.', hook2=' NÃO SAI DA PRANCHA.', part='AS PERNAS DELA', quit='O EGO DEITA.', final='CANSOU? ACELERA.'),
    'sprint': dict(head='MESMO PARAQUEDAS', hook1='QUATRO SPRINTS.', hook2=' ARRASTA ATÉ O FIM.', part='AS PERNAS DELA', quit='O EGO PARA.', final='PESOU? CORRE MAIS.'),
    'step': dict(head='MESMO BANCO', hook1='QUATRO SUBIDAS.', hook2=' SOBE MAIS ALTO.', part='AS PERNAS DELA', quit='O EGO DESCE.', final='TREMEU? SOBE.'),
    'bulgaro': dict(head='MESMO BANCO', hook1='QUATRO BÚLGAROS.', hook2=' DESCE ATÉ O FIM.', part='AS PERNAS DELA', quit='O EGO PARA.', final='TREMEU? DESCE.'),
    'hipthrust': dict(head='MESMA BARRA', hook1='QUATRO ELEVAÇÕES.', hook2=' SOBE O QUADRIL.', part='AS PERNAS DELA', quit='O EGO DEITA.', final='PESOU? SOBE.'),
    'cordainf': dict(head='MESMA CORDA', hook1='QUATRO CORDAS SEM FIM.', hook2=' NÃO SOLTA.', part='OS BRAÇOS DELA', quit='O EGO SOLTA.', final='ARDEU? PUXA MAIS.'),
    'extensora': dict(head='MESMA CADEIRA', hook1='QUATRO EXTENSORAS.', hook2=' ESTICA ATÉ O FIM.', part='AS PERNAS DELA', quit='O EGO LARGA.', final='QUEIMOU? ESTICA.'),
    'flexora': dict(head='MESMA MESA', hook1='QUATRO FLEXORAS.', hook2=' DOBRA ATÉ O FIM.', part='AS PERNAS DELA', quit='O EGO LARGA.', final='QUEIMOU? DOBRA MAIS.'),
    'trx': dict(head='MESMA FITA', hook1='QUATRO REMADAS NO TRX.', hook2=' NÃO SOLTA A FITA.', part='OS BRAÇOS DELA', quit='O EGO SOLTA.', final='TREMEU? PUXA MAIS.'),
    'sumo': dict(head='MESMO KETTLEBELL', hook1='QUATRO SUMÔS.', hook2=' DESCE MAIS FUNDO.', part='AS PERNAS DELA', quit='O EGO LARGA.', final='DOEU? DESCE MAIS.'),
    'pendurada': dict(head='MESMA BARRA', hook1='QUATRO PENDURADOS.', hook2=' LEVA O PÉ NA BARRA.', part='O ABDÔMEN DELA', doem='QUEIMA.', quit='O EGO SOLTA.', final='QUEIMA? SEGURA.'),
    'arranco': dict(head='MESMA BARRA', hook1='QUATRO ARRANCOS.', hook2=' LEVA ATÉ O ALTO.', part='AS PERNAS DELA', quit='O EGO LARGA.', final='CAIU? ARRANCA DE NOVO.'),
    'remcabo': dict(head='MESMO CABO', hook1='QUATRO REMADAS NO CABO.', hook2=' BATE O PESO NO TOPO.', part='OS BRAÇOS DELA', quit='O EGO SOLTA.', final='ARDEU? PUXA MAIS.'),
    'pranchalat': dict(head='MESMO CHÃO', hook1='QUATRO PRANCHAS LATERAIS.', hook2=' NÃO ENCOSTA.', part='O ABDÔMEN DELA', doem='QUEIMA.', quit='O EGO DEITA.', final='QUEIMA? SOBE O QUADRIL.'),
    'farmer': dict(head='MESMO PESO', hook1='QUATRO CAMINHADAS.', hook2=' NÃO LARGA O PESO.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='PESOU? ANDA MAIS.'),
    'supino': dict(head='MESMO BANCO', hook1='QUATRO SUPINOS.', hook2=' EMPURRA ATÉ O FIM.', part='OS BRAÇOS DELA', quit='O EGO LARGA.', final='TRAVOU? EMPURRA.'),
}[TH]
CAPS = f"""
    {{ s: -1, e: 2.85, lines: [[-1, [['{CFG['hook1']}']]], [0.3, [['SÓ '], ['UM', 'obs'], ['{CFG['hook2']}']]]] }},
    {{ s: 3.0, e: 5.5, lines: [[3.0, [['A MOTIVAÇÃO']]], [3.35, [['COMEÇA A MIL.']]]] }},
    {{ s: 5.6, e: 6.5, lines: [[5.6, [['E PARA NO']]], [5.85, [['PRIMEIRO CANSAÇO.']]]] }},
    {{ s: 6.8, e: 9.9, lines: [[6.8, [['A DISCIPLINA']]], [7.15, [['FAZ NO RITMO.']]]] }},
    {{ s: 10.0, e: 10.75, lines: [[10.0, [['BATE A META']]], [10.25, [['E PARA.']]]] }},
    {{ s: 10.9, e: 12.3, lines: [[10.9, [['O EGO E A OBSESSÃO']]], [11.4, [['PASSAM DA META.']]]] }},
    {{ s: 12.4, e: 13.72, lines: [[12.4, [['{CFG['part']}']]], [12.8, [['{CFG.get('doem', 'DOEM.')}', 'obs']]]] }},
    {{ s: 13.8, e: 14.6, lines: [[13.8, [['ELA PARA']]], [14.0, [['PRIMEIRO.']]]] }},
    {{ s: 14.65, e: REGRAB_T - 0.1, lines: [[14.65, [['O EGO PASSA']]], [14.9, [['NA FRENTE.']]]] }},
    {{ s: REGRAB_T - 0.05, e: PASS_T - 0.1, lines: [[REGRAB_T - 0.05, [['MAS ELA VOLTA']]], [REGRAB_T + 0.3, [['MAIS RÁPIDO.']]]] }},
    {{ s: PASS_T - 0.05, e: 17.2, lines: [[PASS_T - 0.05, [['E PASSA']]], [PASS_T + 0.2, [['O EGO.']]]] }},
    {{ s: 17.3, e: 18.2, lines: [[17.3, [['SEM PLATEIA,']]], [17.6, [['{CFG['quit']}']]]] }},
    {{ s: 18.25, e: 18.95, lines: [[18.25, [['ELA NÃO PARA.']]]] }},
    {{ s: 21.0, e: 99, big: true, lines: [[21.0, [['{CFG['final']}']]]] }},"""

consts = f"""  // ---------- boneco ----------
  const THEME = '{TH}';
  const D = {{ headR: 30, limb: 22, torsoW: 25, ol: 5, torso: 100, uArm: 60, fArm: 56, thigh: 82, shin: 78, foot: 20 }};
  const OUT = '#0e0e10';
  const WHITE = [247, 247, 245], BACK = [196, 196, 200], DARK = [88, 88, 94], DARKB = [62, 62, 68];
  const NEU = [214, 212, 206], ACC = [214, 80, 66], ACCB = [168, 62, 52];
  const COL = {{ disc: NEU, obs: NEU, motiv: NEU, ego: NEU }};
  const KS = ['disc', 'obs', 'motiv', 'ego'];
"""
rig = L(55, 91)
caps = "  // ---------- texto ----------\n  const CAPS = [" + CAPS + "\n  ];\n" + L(399, 422)
js = ("// Treino (" + TH + "): Motivação x Disciplina x Ego x Obsessão — 2D vetorial, função pura do tempo.\n"
      "// Disputa final EGO x OBSESSÃO: ela para primeiro (dor), o ego passa na frente, ela volta mais rápida e passa o ego. Paleta minimalista; 25 s.\n"
      + L(3, 42) + '\n' + consts + rig + '\n' + open(KIT + '/treino_body.js').read() + caps + '\n' + open(KIT + '/treino_tail.js').read())

OUT = os.path.join(WORK, P)
if os.path.exists(OUT): shutil.rmtree(OUT)
os.makedirs(OUT + '/assets'); shutil.copytree(KIT + '/base/vendor', OUT + '/assets/vendor'); shutil.copy(KIT + '/base/hyperframes.json', OUT + '/')
open(OUT + '/meta.json', 'w').write('{"id":"%s","name":"%s","createdAt":"2026-11-28T00:00:00.000Z"}' % (P, P))
open(OUT + '/assets/' + P + '.js', 'w').write(js)
h = open(KIT + '/base/index.html').read()
h = h.replace('MESMA ÁRVORE', CFG['head']).replace('QUATRO MACHADOS.', CFG['hook1']).replace('assets/foco.js', 'assets/%s.js' % P)
LAB = {   # (centro da câmera aberta, escala, posição x de cada personagem no mundo = CX)
    'saco': (650, 0.82, {'motiv': 165, 'disc': 460, 'ego': 755, 'obs': 1050}),
    'remo': (690, 0.7, {'motiv': 110, 'disc': 490, 'ego': 870, 'obs': 1250}),
    'bike': (690, 0.88, {'motiv': 230, 'disc': 530, 'ego': 830, 'obs': 1130}),
    'kb': (650, 0.9, {'motiv': 190, 'disc': 490, 'ego': 790, 'obs': 1090}),
    'naval': (655, 0.73, {'motiv': 115, 'disc': 475, 'ego': 835, 'obs': 1195}),
    'run': (665, 0.88, {'motiv': 210, 'disc': 510, 'ego': 810, 'obs': 1110}),
    'box': (645, 0.92, {'motiv': 210, 'disc': 500, 'ego': 790, 'obs': 1080}),
    'terra': (615, 0.95, {'motiv': 195, 'disc': 475, 'ego': 755, 'obs': 1035}),
    'supino': (620, 0.9, {'motiv': 170, 'disc': 470, 'ego': 770, 'obs': 1070}),
    'remada': (635, 0.92, {'motiv': 200, 'disc': 490, 'ego': 780, 'obs': 1070}),
    'escalador': (590, 0.86, {'motiv': 155, 'disc': 445, 'ego': 735, 'obs': 1025}),
    'sprint': (645, 0.86, {'motiv': 210, 'disc': 500, 'ego': 790, 'obs': 1080}),
    'step': (645, 0.9, {'motiv': 200, 'disc': 495, 'ego': 790, 'obs': 1085}),
    'bulgaro': (605, 0.9, {'motiv': 170, 'disc': 460, 'ego': 750, 'obs': 1040}),
    'hipthrust': (610, 0.9, {'motiv': 175, 'disc': 465, 'ego': 755, 'obs': 1045}),
    'extensora': (655, 0.88, {'motiv': 220, 'disc': 510, 'ego': 800, 'obs': 1090}),
    'flexora': (635, 0.82, {'motiv': 150, 'disc': 470, 'ego': 790, 'obs': 1110}),
    'trx': (610, 0.9, {'motiv': 175, 'disc': 465, 'ego': 755, 'obs': 1045}),
    'pendurada': (650, 0.9, {'motiv': 210, 'disc': 505, 'ego': 800, 'obs': 1095}),
    'remcabo': (635, 0.9, {'motiv': 200, 'disc': 490, 'ego': 780, 'obs': 1070}),
    'pranchalat': (590, 0.86, {'motiv': 165, 'disc': 455, 'ego': 745, 'obs': 1035}),
    'farmer': (625, 0.92, {'motiv': 190, 'disc': 480, 'ego': 770, 'obs': 1060}),
    'abdo': (625, 0.9, {'motiv': 175, 'disc': 475, 'ego': 775, 'obs': 1075}),
    'afundo': (645, 0.9, {'motiv': 195, 'disc': 495, 'ego': 795, 'obs': 1095}),
}
wcx, ws, xs = LAB.get(TH, (660, 0.88, {'motiv': 210, 'disc': 510, 'ego': 810, 'obs': 1110}))
for k, x in xs.items():
    lx = round(540 + (x - wcx) * ws)
    h, n = re.subn(r'(<div id="lab-%s" class="lab" style="left: )\d+px' % k, lambda m: m.group(1) + '%dpx' % lx, h); assert n == 1
h = h.replace('n">0 M<', 'n">0<')
h = h.replace('    </style>', '      .lab .n { display: none !important; }   /* sem números embaixo */\n    </style>', 1)
for a_, b_ in [('1 · DISCIPLINA', '2 · DISCIPLINA'), ('2 · OBSESSÃO', '4 · OBSESSÃO'), ('3 · MOTIVAÇÃO', '1 · MOTIVAÇÃO'), ('4 · EGO', '3 · EGO')]:
    assert h.count('>' + a_ + '<') == 1, a_; h = h.replace('>' + a_ + '<', '>' + b_ + '<')
open(OUT + '/index.html', 'w').write(h)
print('ok', OUT)

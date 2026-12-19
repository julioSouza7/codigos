"""Formato CURTO (12 s, loop): 'QUEM SOLTA POR ÚLTIMO?' — 4 na mesma barra, cortes rápidos em close, gancho no 1º segundo,
sem números embaixo, final = começo. Uso: python3 mk_curto.py [rodada]"""
import sys, os, shutil
KIT = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.join(KIT, '..', 'treino', 'base')
WORK = os.environ.get('TREINO_WORK', '/tmp/treino_work')
EP = sys.argv[1] if len(sys.argv) > 1 else 'barra'   # episódio: barra (o 1º) | flexao | ...
P = 'curto_' + EP
RODADA = sys.argv[2] if len(sys.argv) > 2 else '1'
foco = open(BASE + '/foco.js').read().split('\n'); L = lambda a, b: '\n'.join(foco[a - 1:b])
assert foco[54].startswith('  function ikP') and foco[90].startswith('  const disc')
consts = """  const D = { headR: 30, limb: 22, torsoW: 25, ol: 5, torso: 100, uArm: 60, fArm: 56, thigh: 82, shin: 78, foot: 20 };
  const OUT = '#0e0e10';
  const WHITE = [247, 247, 245], BACK = [196, 196, 200], DARK = [88, 88, 94], DARKB = [62, 62, 68];
  const ACC = [214, 80, 66];
"""
text = """
  // ---------- textos (HTML) ----------
  const $ = (id) => document.getElementById(id);
  const pop = (t, t0) => (t < t0 ? 0 : 1 + 0.35 * Math.exp(-(t - t0) * 14) * Math.cos((t - t0) * 30));
  function show(el, vis, sc) { if (!el) return; el.style.opacity = String(clamp(vis)); el.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`; }
  function renderText(t) {
    const win = (a, b) => (t >= a && t < b ? smooth(seg(t, a, a + 0.06)) * (1 - smooth(seg(t, b - 0.1, b))) : 0);
    const hookOn = t < 2.05 ? 1 - smooth(seg(t, 1.9, 2.05)) : smooth(seg(t, 23.4, 23.47));
    const hookSc = t < 2.05 ? 1 : pop(t, 23.4);
    show($('hook'), hookOn, hookSc || 1); show($('sub'), hookOn, 1);
    const c0 = win(14.0, 15.65), c1 = win(18.9, 20.85), c2 = win(20.9, 23.3);
    show($('c0'), c0, pop(t, 14.0) || 1); show($('c1'), c1, pop(t, 18.9) || 1); show($('c2'), c2, pop(t, 20.9) || 1); show($('c2s'), c2, 1);
  }
"""
tail = """
  const CUTS = SHOTS.map((s) => s[0]).filter((x) => x > 0);
  window.__schedule = { dur: DUR, cuts: CUTS, drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, slip: SLIP_T, regrab: REGRAB, pulls: PULLS, pull1: PULL1, hookPop: 23.4, c0: 14.0, c1: 18.9, c2: 20.9, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [15.3, STRUG0 + 0.4, SLIP_T + 0.02, 20.3, 22.1] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
"""
if EP == 'barra':
    js = ("// Formato curto (loop de 25 s): 4 na mesma barra — quem solta por último? Sem números; gancho no 1º segundo.\n"
          + L(3, 42) + '\n' + consts + L(55, 91) + '\n' + open(KIT + '/curto_body.js').read() + text + tail)
else:   # episódios novos: o corpo já traz textos, câmera e agenda de sons
    js = ("// Formato curto (" + EP + "): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.\n"
          + L(3, 42) + '\n' + consts + L(55, 91) + '\n' + (lambda b: (open(KIT + '/pendulo.js').read() if 'armSwing' in b else '') + (open(KIT + '/teclado.js').read() if 'kbRender' in b else '') + b)(open(KIT + '/' + EP + '_body.js').read()))
OUT = os.path.join(WORK, P)
if os.path.exists(OUT): shutil.rmtree(OUT)
os.makedirs(OUT + '/assets'); shutil.copytree(BASE + '/vendor', OUT + '/assets/vendor'); shutil.copy(BASE + '/hyperframes.json', OUT + '/')
open(OUT + '/meta.json', 'w').write('{"id":"%s","name":"%s","createdAt":"2026-11-28T00:00:00.000Z"}' % (P, P))
open(OUT + '/assets/' + P + '.js', 'w').write(js)
import re; _d = re.search(r'const DUR = ([0-9.]+)', js); DURS = ('%g' % float(_d.group(1))) if _d else '25'   # 25 s ou mais (ex.: 35)
html = open(KIT + ('/index.html' if EP == 'barra' else '/' + EP + '.html')).read().replace('@@DUR@@', DURS).replace('@@RODADA@@', RODADA).replace('@@SCRIPT@@', 'assets/%s.js' % P)
open(OUT + '/index.html', 'w').write(html)
print('ok', OUT)

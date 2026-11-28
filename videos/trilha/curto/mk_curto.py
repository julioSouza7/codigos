"""Formato CURTO (12 s, loop): 'QUEM SOLTA POR ÚLTIMO?' — 4 na mesma barra, cortes rápidos em close, gancho no 1º segundo,
sem números embaixo, final = começo. Uso: python3 mk_curto.py [rodada]"""
import sys, os, shutil
KIT = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.join(KIT, '..', 'treino', 'base')
WORK = os.environ.get('TREINO_WORK', '/tmp/treino_work'); P = 'curto_barra'
RODADA = sys.argv[1] if len(sys.argv) > 1 else '1'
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
    const hookOn = t < 1.65 ? 1 - smooth(seg(t, 1.5, 1.65)) : smooth(seg(t, 10.55, 10.62));
    const hookSc = t < 1.65 ? 1 : pop(t, 10.55);
    show($('hook'), hookOn, hookSc || 1); show($('sub'), hookOn, 1);
    const c1 = t >= 7.3 && t < 8.85 ? smooth(seg(t, 7.3, 7.36)) * (1 - smooth(seg(t, 8.75, 8.85))) : 0;
    const c2 = t >= 8.9 && t < 10.5 ? smooth(seg(t, 8.9, 8.96)) * (1 - smooth(seg(t, 10.4, 10.5))) : 0;
    show($('c1'), c1, pop(t, 7.3) || 1); show($('c2'), c2, pop(t, 8.9) || 1); show($('c2s'), c2, 1);
  }
"""
tail = """
  const CUTS = SHOTS.map((s) => s[0]).filter((x) => x > 0);
  window.__schedule = { dur: DUR, cuts: CUTS, drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, slip: SLIP_T, regrab: REGRAB, pulls: PULLS, pull1: PULL1, hookPop: 10.55, c1: 7.3, c2: 8.9 };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
"""
js = ("// Formato curto (loop de 12 s): 4 na mesma barra — quem solta por último? Sem números; gancho no 1º segundo.\n"
      + L(3, 42) + '\n' + consts + L(55, 91) + '\n' + open(KIT + '/curto_body.js').read() + text + tail)
OUT = os.path.join(WORK, P)
if os.path.exists(OUT): shutil.rmtree(OUT)
os.makedirs(OUT + '/assets'); shutil.copytree(BASE + '/vendor', OUT + '/assets/vendor'); shutil.copy(BASE + '/hyperframes.json', OUT + '/')
open(OUT + '/meta.json', 'w').write('{"id":"%s","name":"%s","createdAt":"2026-11-28T00:00:00.000Z"}' % (P, P))
open(OUT + '/assets/' + P + '.js', 'w').write(js)
html = open(KIT + '/index.html').read().replace('@@RODADA@@', RODADA).replace('@@SCRIPT@@', 'assets/%s.js' % P)
open(OUT + '/index.html', 'w').write(html)
print('ok', OUT)

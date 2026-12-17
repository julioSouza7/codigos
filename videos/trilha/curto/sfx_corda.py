"""Som do curto 'subida na corda no guindaste' (sem música): vento lá no alto e a cidade ao fundo em loop, o braço do guindaste rangendo,
as cordas rangendo a cada puxada, os chutes, a corda queimando nas mãos de quem escorrega, quedas no chão de terra, o nó (a salvação),
o sino lá em cima, passos, pulinhos da Motivação, palmas da Disciplina, coração no escuro e gemidos pequenos só da Obsessão. Tudo baixo."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(91)
SONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sons')
def tt(d): return np.arange(int(SR * d)) / SR
def add(sig, t0, g=1.0, pan=0.0, wrap=True):
    i = int(round(t0 * SR)); s = sig * g; idx = np.arange(len(s)) + i
    if wrap: idx %= N
    m = (idx >= 0) & (idx < N); idx = idx[m]; s = s[m]
    np.add.at(L, idx, s * min(1, 1 - pan)); np.add.at(R, idx, s * min(1, 1 + pan))
def band(x, lo, hi):   # filtro circular (o loop fecha sem emenda)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / hi) ** 4); X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4); return np.fft.irfft(X, len(x))
def thump(f0, f1, d, dec):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 25); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec)
def noise(d): return rng.standard_normal(int(SR * d))
def whoosh(d=0.3):
    t = tt(d); n = noise(d); env = np.sin(np.pi * t / d) ** 2
    return (band(n, 300, 900) * (1 - t / d) + band(n, 1500, 6000) * (t / d)) * env
def exhale(d=0.22):
    t = tt(d); return band(noise(d), 200, 2400) * np.minimum(1, t / 0.02) * np.exp(-t * 11)
def wood(d=0.35, k=1.0):   # mão batendo no caixote: grave + estalo de madeira
    t = tt(d); return 0.9 * thump(140, 60, d, 14) + 0.5 * k * band(noise(d), 350, 2600) * np.exp(-t * 32) + 0.25 * k * band(noise(d), 2600, 8000) * np.exp(-t * 80)
def crash():   # a batida final: madeira lascando
    t = tt(0.9); s = wood(0.9, 1.6) + 0.5 * thump(70, 30, 0.9, 5)
    for i in range(7): add_at = int(SR * (0.03 + 0.05 * i + 0.02 * rng.random())); s[add_at:add_at + 2400] += 0.35 * band(noise(0.05), 1800, 9000) * np.exp(-tt(0.05) * 70)
    return s
def slap():   # mãos se agarrando
    t = tt(0.18); return band(noise(0.18), 900, 8000) * np.exp(-t * 55) + 0.5 * thump(180, 100, 0.18, 30)
def step():   # pé no assoalho do vagão
    t = tt(0.14); return 0.8 * thump(110, 65, 0.14, 36) + 0.25 * band(noise(0.14), 1500, 6000) * np.exp(-t * 60)
def fall():   # corpo caindo sentado no assoalho
    t = tt(0.55); s = 0.9 * thump(80, 38, 0.55, 8); return s + 0.25 * band(noise(0.55), 400, 4000) * np.exp(-t * 14)
def clap():
    t = tt(0.12); return band(noise(0.12), 700, 7000) * np.exp(-t * 60)
def clack():   # junta do trilho: duas rodas
    a = 0.6 * thump(95, 55, 0.12, 30) + 0.3 * band(noise(0.12), 900, 4000) * np.exp(-tt(0.12) * 70)
    s = np.zeros(int(SR * 0.2)); s[:len(a)] += a; s[int(SR * 0.075):int(SR * 0.075) + len(a)] += 0.8 * a; return s
def spark():   # lampião falhando
    t = tt(0.08); return band(noise(0.08), 2500, 9000) * np.exp(-t * 60)
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
tN = np.arange(N) / SR
def crunch(d=0.16):   # passo no chão de terra
    t = tt(d); return band(noise(d), 400, 4000) * np.exp(-t * 26) + 0.4 * thump(110, 65, d, 36)
def burn(d):   # corda queimando na mão (chiado que some no fim)
    t = tt(d); return band(noise(d), 1800, 7500) * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.08) * (1 + 0.3 * np.sin(2 * np.pi * 31 * t))
def creak(d=0.35):   # corda/aço rangendo
    t = tt(d); f = 180 + 60 * np.sin(2 * np.pi * 3 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * band(noise(d), 200, 1500) * np.sin(np.pi * t / d) ** 2
def groundfall():
    t = tt(0.6); return 0.9 * thump(75, 35, 0.6, 9) + 0.5 * band(noise(0.6), 250, 2500) * np.exp(-t * 12)
def bell(d=4.0):   # sino de metal: parciais inarmônicas que somem devagar
    t = tt(d); s = np.zeros(len(t))
    for f, a, k in [(523, 1.0, 1.1), (1047, 0.5, 1.6), (1251, 0.45, 1.9), (1568, 0.3, 2.4), (2090, 0.2, 3.2), (262, 0.35, 0.9)]: s += a * np.sin(2 * np.pi * f * t) * np.exp(-t * k)
    return s * np.minimum(1, t / 0.003) + 0.3 * band(noise(d), 2000, 8000) * np.exp(-t * 60)
def knot():   # a mão batendo no nó: baque abafado de corda
    t = tt(0.4); return 0.9 * thump(140, 70, 0.4, 18) + 0.4 * band(noise(0.4), 300, 2000) * np.exp(-t * 30)
def clap():
    t = tt(0.12); return band(noise(0.12), 700, 7000) * np.exp(-t * 60)
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
# vento lá no alto (rajadas em ciclos inteiros) e a cidade ao fundo (ronco grave)
gust = 1 + 0.6 * np.sin(2 * np.pi * 3 * tN / DUR) + 0.3 * np.sin(2 * np.pi * 7 * tN / DUR + 1)
wind = band(rng.standard_normal(N), 180, 1400) * 0.09 * gust; city = band(rng.standard_normal(N), 40, 220) * 0.12
L += wind + city; R += np.roll(wind, 2600) + np.roll(city, 4000)
for k in range(7): add(creak(0.6), (2.5 + k * 5.0) % DUR, 0.05, rng.uniform(-0.5, 0.5))   # o guindaste rangendo
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0, 0.06, rng.uniform(-0.3, 0.3))
# trancos e chutes (ganho 0,6)
for ti, a in S['impacts']:
    if abs(ti - S['bell']) < 0.02 or abs(ti - S['save']) < 0.02: continue
    add(thump(90, 45, 0.4, 10) + 0.3 * band(noise(0.4), 300, 1800) * np.exp(-tt(0.4) * 25), ti, 0.6 * 0.5 * a, 0.0)
for k in S['kicks']: add(whoosh(0.22), k - 0.15, 0.14); add(thump(120, 60, 0.3, 18), k, 0.6 * 0.6)
for a, b in S['slides']: add(burn(b - a), a, 0.22, 0.2)
add(creak(0.3), S['catch'], 0.12); add(creak(0.3), S['grab'], 0.1)
for x in S['lands']: add(groundfall(), x, 0.5, rng.uniform(-0.4, 0.4))
# a luz falha, silêncio, o nó, a explosão
for i in range(6): add(band(noise(0.06), 2500, 9000) * np.exp(-tt(0.06) * 60), S['lampOff'] + 0.0667 * i, 0.2 * (1 if i % 2 == 0 else 0.4))
quiet = 1 - 0.6 * np.clip((tN - 22.9) / 0.4, 0, 1) * np.clip((S['boom'] - tN) / 0.1, 0, 1)
L *= quiet; R *= quiet
for t0 in np.arange(22.6, S['save'] - 0.1, 0.62): add(beat(), t0, 0.4)
add(knot(), S['save'], 0.6 * 0.9, 0.2)
add(thump(70, 30, 1.0, 4) + 0.5 * band(noise(1.0), 200, 2000) * np.exp(-tt(1.0) * 6), S['boom'], 0.6 * 1.1)
# subida rápida dela: rangidos curtos a cada puxada
for x in np.arange(S['boom'] + 0.2, S['bell'] - 0.2, 0.36): add(creak(0.18), x, 0.05, 0.2)
add(bell(), S['bell'], 0.6 * 0.5, 0.0)
# passos, pulinhos da Motivação, palmas da Disciplina
h0, h1 = S['cheerHop']; P = DUR / 78
for x in np.arange(np.ceil(h0 / P) * P, h1, P): add(crunch(0.12), x, 0.1, 0.5)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.18, -0.5)
# esforço do Ego (só ar) e gemidos pequenos só da Obsessão, nunca dois juntos
for t0 in S['egoGrunts']: add(exhale(0.25), t0, 0.14, -0.25)
gem = ['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_15', 'voz_pensa/dor_06']
last = -9
for i, m in enumerate(sorted(S['moans'])):
    if m < last + 0.15: continue
    clip = wclip(gem[i % len(gem)]); add(clip, m, 0.26, 0.2); last = m + len(clip) / SR
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)   # fim com teclado
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])

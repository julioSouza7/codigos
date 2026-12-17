"""Som do curto 'a ponte levadiça' (sem música): rio e vento da madrugada em loop, a cidade ao fundo, o sino de aviso da ponte tocando
enquanto ela se mexe, o motor rangendo, os trancos de aço, a cancela, passos no asfalto, a queda rolando, o degrau (a salvação, com a
câmera lenta), coração no escuro, palmas da Disciplina, pulinhos da Motivação e gemidos pequenos só da Obsessão. Tudo baixo."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(57)
SONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sons')
def tt(d): return np.arange(int(SR * d)) / SR
def add(sig, t0, g=1.0, pan=0.0, wrap=True):
    i = int(round(t0 * SR)); s = sig * g; idx = np.arange(len(s)) + i
    if wrap: idx %= N
    m = (idx >= 0) & (idx < N); idx = idx[m]; s = s[m]
    np.add.at(L, idx, s * min(1, 1 - pan)); np.add.at(R, idx, s * min(1, 1 + pan))
def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / hi) ** 4); X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4); return np.fft.irfft(X, len(x))
def thump(f0, f1, d, dec):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 25); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec)
def noise(d): return rng.standard_normal(int(SR * d))
def whoosh(d=0.3):
    t = tt(d); n = noise(d); env = np.sin(np.pi * t / d) ** 2
    return (band(n, 300, 900) * (1 - t / d) + band(n, 1500, 6000) * (t / d)) * env
def exhale(d=0.22):
    t = tt(d); return band(noise(d), 200, 2400) * np.minimum(1, t / 0.02) * np.exp(-t * 11)
def step():   # passo no asfalto
    t = tt(0.12); return 0.6 * thump(120, 70, 0.12, 40) + 0.35 * band(noise(0.12), 1200, 6000) * np.exp(-t * 55)
def fall():
    t = tt(0.6); return 0.9 * thump(75, 35, 0.6, 9) + 0.5 * band(noise(0.6), 250, 2500) * np.exp(-t * 12)
def scrape(d):   # corpo arrastando no asfalto / no aço
    t = tt(d); return band(noise(d), 600, 5000) * np.minimum(1, t / 0.04) * np.minimum(1, (d - t) / 0.1)
def clang(f=310, d=1.2):   # aço batendo (tranco da ponte, cancela, degrau)
    t = tt(d); s = np.zeros(len(t))
    for k, a, dk in [(1, 1, 3), (2.76, 0.5, 5), (5.4, 0.3, 8), (0.5, 0.6, 2.5)]: s += a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * dk)
    return s * np.minimum(1, t / 0.002) + 0.4 * band(noise(d), 1500, 8000) * np.exp(-t * 40)
def ding(d=0.5):   # sino de aviso da ponte
    t = tt(d); return (np.sin(2 * np.pi * 1180 * t) + 0.4 * np.sin(2 * np.pi * 2950 * t)) * np.exp(-t * 9) * np.minimum(1, t / 0.002)
def creak(d=0.35):
    t = tt(d); f = 140 + 50 * np.sin(2 * np.pi * 3 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * band(noise(d), 150, 1200) * np.sin(np.pi * t / d) ** 2
def clap():
    t = tt(0.12); return band(noise(0.12), 700, 7000) * np.exp(-t * 60)
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
tN = np.arange(N) / SR
# rio e vento (ciclos inteiros), a cidade ao fundo
gust = 1 + 0.5 * np.sin(2 * np.pi * 3 * tN / DUR) + 0.3 * np.sin(2 * np.pi * 7 * tN / DUR + 1)
river = band(rng.standard_normal(N), 250, 2200) * 0.05 * (1 + 0.3 * np.sin(2 * np.pi * 11 * tN / DUR))
wind = band(rng.standard_normal(N), 160, 1200) * 0.06 * gust; city = band(rng.standard_normal(N), 40, 220) * 0.1
L += river + wind + city; R += np.roll(river, 3000) + np.roll(wind, 2600) + np.roll(city, 4000)
# motor da ponte (zumbido grave) enquanto ela se mexe
b0, b1 = S['bell']; lo0, lo1 = S['lower']
motor = np.sin(2 * np.pi * 48 * tN) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * tN)) + 0.4 * band(rng.standard_normal(N), 60, 300)
menv = np.clip((tN - b0) / 0.2, 0, 1) * np.clip((b1 - tN) / 0.4, 0, 1)
L += 0.05 * motor * menv; R += 0.05 * motor * menv
for x in np.arange(b0, b1, 0.5): add(ding(), x, 0.05, 0.4)   # sino de aviso
for k in range(6): add(creak(0.7), (3 + k * 4.4) % DUR, 0.05, rng.uniform(-0.5, 0.5))
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0, 0.06, rng.uniform(-0.3, 0.3))
for ti, a in S['impacts']:
    if abs(ti - S['boom']) < 0.02 or abs(ti - S['save']) < 0.02: continue
    add(thump(90, 45, 0.4, 10) + 0.3 * band(noise(0.4), 300, 1800) * np.exp(-tt(0.4) * 25), ti, 0.6 * 0.45 * a, 0.0)
add(clang(240, 1.4), S['go'], 0.6 * 0.35)
for x in S['lurches']: add(clang(200, 1.6), x, 0.6 * 0.5, 0.2)
add(clang(260, 1.6), S['lower'][1], 0.6 * 0.4)
add(clang(520, 0.8), S['barDown'] + 0.33, 0.6 * 0.4, -0.3); add(clang(430, 0.9), S['mhit'], 0.6 * 0.5, -0.3); add(clang(520, 0.6), S['barUp'], 0.6 * 0.2)
for x in np.arange(S['shakeBar'][0], S['shakeBar'][1], 0.22): add(clang(520, 0.25), x, 0.05, -0.3)
# passos
for k, segs in S['runs'].items():
    for a, b, stride in segs:
        for x in np.arange(a + 0.05, b, 0.27 if k != 'dis' else 0.3): add(step(), x, 0.08, rng.uniform(-0.5, 0.5))
# a ombrada, a queda rolando, a cancela, a Disciplina escorregando
add(whoosh(0.2), S['shove'] - 0.15, 0.12); add(thump(130, 70, 0.25, 20), S['shove'], 0.6 * 0.6)
add(fall(), S['ground'], 0.5); add(scrape(0.6), S['ground'] + 0.05, 0.12)
add(scrape(0.6), S['slideBar'], 0.14, -0.2); add(fall(), S['mhit'] + 0.3, 0.4, -0.3)
add(scrape(1.0), S['lurches'][1] + 0.05, 0.14, 0.2); add(fall(), S['dland'], 0.45, 0.2)
add(whoosh(0.5), S['jump'], 0.15); add(clang(380, 1.0), S['catch'], 0.6 * 0.5)
# luz falhando, silêncio, coração, o degrau em câmera lenta, a explosão
for i in range(6): add(band(noise(0.06), 2500, 9000) * np.exp(-tt(0.06) * 60), S['lampOff'] + 0.0667 * i, 0.2 * (1 if i % 2 == 0 else 0.4))
quiet = 1 - 0.6 * np.clip((tN - S['lampOff']) / 0.4, 0, 1) * np.clip((S['boom'] - tN) / 0.1, 0, 1)
L *= quiet; R *= quiet
for t0 in np.arange(S['lampOff'] + 0.2, S['save'] - 0.2, 0.62): add(beat(), t0, 0.4)
sl = clang(330, 2.0); sl = np.interp(np.arange(0, len(sl), 0.55), np.arange(len(sl)), sl)   # degrau, mais grave e longo (câmera lenta)
add(sl, S['save'], 0.6 * 0.7, 0.2); add(whoosh(0.6), S['slow'][0], 0.08)
add(thump(70, 30, 1.0, 4) + 0.5 * band(noise(1.0), 200, 2000) * np.exp(-tt(1.0) * 6), S['boom'], 0.6 * 1.1)
add(thump(110, 60, 0.3, 20), S['ontop'], 0.6 * 0.5)
h0, h1 = S['cheerHop']; P = DUR / 78
for x in np.arange(np.ceil(h0 / P) * P, h1, P): add(step(), x, 0.08, -0.5)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.16, -0.4)
for t0 in S['egoGrunts']: add(exhale(0.25), t0, 0.14, -0.25)
gem = ['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_15', 'voz_pensa/dor_06', 'voz_pensa/dor_03']
last = -9
for i, m in enumerate(sorted(S['moans'])):
    if m < last + 0.15: continue
    clip = wclip(gem[i % len(gem)]); add(clip, m, 0.26, 0.2); last = m + len(clip) / SR
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])

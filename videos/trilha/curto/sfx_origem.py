"""Som do curto 'a origem' (sem música): de noite, vento nas folhas, a cidade ao longe e grilos; no passado (dia), vento leve e
passarinhos; na passagem do tempo, um relógio acelerando e um sopro que sobe. Socos no saco, socos na cara, empurrões, quedas, o tronco,
a unha riscando a casca, o carro passando, coração no silêncio, a salvação em câmera lenta, palmas e pulinhos, gemidos pequenos só da
Obsessão. Tudo baixo."""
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

def bag(heavy=1.0):   # soco no saco de couro
    t = tt(0.3); return heavy * (0.9 * thump(110, 55, 0.3, 16) + 0.45 * band(noise(0.3), 400, 3000) * np.exp(-t * 45))
def punch():   # soco na cara
    t = tt(0.18); return 0.7 * thump(160, 80, 0.18, 30) + 0.6 * band(noise(0.18), 900, 6000) * np.exp(-t * 70)
def swish():
    return whoosh(0.16)
def chirp(f0):
    t = tt(0.09); f = f0 + 1800 * t / 0.09; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.09) ** 2
def cricket():
    t = tt(0.25); return np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 30 * t) > 0.3) * np.sin(np.pi * t / 0.25)
def tick():
    t = tt(0.03); return band(noise(0.03), 2000, 7000) * np.exp(-t * 200)
def car(d=1.6):
    t = tt(d); return band(noise(d), 60, 900) * np.exp(-((t - d * 0.45) / (d * 0.25)) ** 2)
tN = np.arange(N) / SR
e0, e1 = S['eras']; now = ((tN < e0) | (tN >= e1)).astype(float)
sm = np.convolve(now, np.ones(int(SR * 0.08)) / int(SR * 0.08), mode='same'); past = 1 - sm
wind = band(rng.standard_normal(N), 200, 1500) * 0.045 * (1 + 0.4 * np.sin(2 * np.pi * 3 * tN / DUR))
city = band(rng.standard_normal(N), 40, 300) * 0.05
L += wind * (0.6 + 0.4 * sm) + city * sm; R += np.roll(wind, 2500) * (0.6 + 0.4 * sm) + np.roll(city, 1800) * sm
for x in np.arange(0.1, DUR, 0.55):
    if (x < e0 or x >= e1) and rng.random() < 0.7: add(cricket(), x + rng.uniform(0, 0.2), 0.012, rng.uniform(-0.6, 0.6))
for x in np.arange(e0 + 0.2, e1, 0.45):
    if rng.random() < 0.6: add(chirp(rng.uniform(2600, 3600)), x, 0.03, rng.uniform(-0.7, 0.7)); add(chirp(rng.uniform(2800, 3800)), x + 0.12, 0.025, rng.uniform(-0.7, 0.7))
# passagem do tempo: relógio acelerando e sopro subindo
t0, t1 = S['tl']; x = t0; p = 0.3
while x < t1: add(tick(), x, 0.12, 0.2); x += p; p = max(0.07, p * 0.86)
sw = tt(t1 - t0); add(band(noise(t1 - t0), 300, 4000) * (sw / (t1 - t0)) ** 2, t0, 0.1)
for ti in S['eras']: add(whoosh(0.5)[::-1], ti - 0.45, 0.15); add(thump(70, 35, 0.6, 6), ti, 0.6 * 0.5)
for t0_, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0_, 0.04, rng.uniform(-0.3, 0.3))
for ti, a in S['impacts']:
    if abs(ti - S['boom']) < 0.02 or abs(ti - S['save']) < 0.02: continue
    add(thump(90, 45, 0.4, 10), ti, 0.6 * 0.25 * a, 0.0)
heavy = set(round(x, 3) for x in S['bagHeavy'])
for x in S['bagHits']: add(swish(), x - 0.12, 0.05); add(bag(1.0 if round(x, 3) in heavy else 0.6), x, 0.6 * 0.55 * (1.0 if round(x, 3) in heavy else 0.5))
for x in S['faceHits']: add(swish(), x - 0.12, 0.06); add(punch(), x, 0.6 * 0.6)
for x in S['whiffs']: add(whoosh(0.2), x - 0.1, 0.12)
for x in S['shoves']: add(bag(0.8), x, 0.6 * 0.4); add(exhale(0.25), x, 0.12, -0.2)
for x in S['falls']: add(fall(), x, 0.42)
add(fall(), S['trunk'], 0.5); add(thump(60, 35, 0.8, 5), S['trunk'], 0.6 * 0.6)
for i in range(30): add(band(noise(0.03), 1500, 6000) * np.exp(-tt(0.03) * 120), S['trunk'] + 0.1 + rng.uniform(0, 1.2), 0.03)   # folhas
m0, m1 = S['mark']; add(scrape(m1 - m0), m0, 0.1, -0.2)
for x in S['notches']: add(scrape(0.12), x, 0.06, -0.2)
add(car(1.8), S['lit'] - 0.4, 0.6, 0.0)
for k, segs in S['walks'].items():
    for a, b, pp in segs:
        for x in np.arange(a + 0.05, b, pp): add(step(), x, 0.07, rng.uniform(-0.5, 0.5))
# silêncio, coração, a salvação em câmera lenta, a explosão
q0, q1 = S['quiet']
quiet = 1 - 0.55 * np.clip((tN - q0) / 0.5, 0, 1) * np.clip((q1 - tN) / 0.1, 0, 1)
L *= quiet; R *= quiet
for t0_ in np.arange(q0 + 0.3, S['save'] - 0.2, 0.62): add(beat(), t0_, 0.4)
sl = thump(60, 30, 1.2, 3); sl = sl + 0.3 * band(noise(1.2), 100, 1200) * np.exp(-tt(1.2) * 4)
add(sl, S['save'], 0.6 * 0.8); add(whoosh(0.6), S['slow'][0], 0.08); add(scrape(0.3), S['ghost'], 0.08, -0.2)
add(thump(70, 30, 1.0, 4) + 0.5 * band(noise(1.0), 200, 2000) * np.exp(-tt(1.0) * 6), S['boom'], 0.6 * 1.1)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.15, 0.4)
for a, b in S['hops']:
    P = DUR / 78
    for x in np.arange(np.ceil(a / P) * P, b, P): add(step(), x, 0.05, 0.4)
for t0_ in S['egoGrunts']: add(exhale(0.25), t0_, 0.14, -0.25)
gem = ['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_15', 'voz_pensa/dor_06', 'voz_pensa/dor_03']
last = -9
for i, m in enumerate(sorted(S['moans'])):
    if m < last + 0.15: continue
    clip = wclip(gem[i % len(gem)]); add(clip, m, 0.26, 0.1); last = m + len(clip) / SR
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])

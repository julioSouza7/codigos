"""Som do curto 'cinco da manhã' (sem música): chuva na janela em loop, trovões nos relâmpagos, o despertador de sininho tocando até o
travesseiro derrubá-lo, a porta abrindo com tudo, a cama rangendo, o cobertor, passos no piso de madeira, o clique da cordinha da luz,
o escorregão no tênis, coração no silêncio, a salvação em câmera lenta, palmas da Disciplina, pulinhos da Motivação e gemidos pequenos
só da Obsessão. Tudo baixo."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(81)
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

def ring(d):   # sininho do despertador (martelo batendo rápido em dois sinos)
    t = tt(d); s = np.zeros(len(t)); hz = 22
    for k in range(int(d * hz)):
        x = k / hz; m = t >= x; tk = t[m] - x
        f = 2350 if k % 2 else 2620
        s[m] += (np.sin(2 * np.pi * f * tk) + 0.4 * np.sin(2 * np.pi * f * 2.7 * tk)) * np.exp(-tk * 30)
    return s
def thunder(a):
    d = 3.0; t = tt(d); n = noise(d)
    return a * (0.6 * band(n, 30, 160) * np.exp(-t * 1.2) * (1 - np.exp(-t * 20)) + 0.35 * band(n, 200, 1800) * np.exp(-t * 6))
def creakb(d=0.3):   # cama rangendo
    t = tt(d); f = 260 + 120 * np.sin(2 * np.pi * 5 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * band(noise(d), 300, 2500) * np.sin(np.pi * t / d) ** 2
def wood():   # passo no piso de madeira
    t = tt(0.1); return 0.6 * thump(160, 90, 0.1, 45) + 0.25 * band(noise(0.1), 900, 4000) * np.exp(-t * 60)
def click():
    t = tt(0.05); return band(noise(0.05), 1500, 8000) * np.exp(-t * 120) + 0.5 * np.sin(2 * np.pi * 1400 * t) * np.exp(-t * 90)
def squeak(d=0.25):
    t = tt(d); f = 1300 + 900 * t / d; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * 0.6
def cloth(i): return wclip('foley/cloth_0%d' % (1 + i % 7))
tN = np.arange(N) / SR
# chuva na janela (loop), gotas, zumbido do quarto
rain = band(rng.standard_normal(N), 900, 7000) * 0.05 * (1 + 0.2 * np.sin(2 * np.pi * 5 * tN / DUR))
low = band(rng.standard_normal(N), 60, 400) * 0.05
L += rain + low; R += np.roll(rain, 3100) + np.roll(low, 2000)
for i in range(160): add(band(noise(0.03), 2000, 9000) * np.exp(-tt(0.03) * 150), rng.uniform(0, DUR), 0.05, rng.uniform(-0.7, 0.7))
for ti, a in S['lightning']: add(thunder(a), ti + 0.15, 0.6 * 0.6, 0.0)
# despertador
r0, r1 = S['ring']; add(ring(r1 - r0), r0, 0.07, 0.3)
add(whoosh(0.25), S['pillow'], 0.12); add(thump(150, 90, 0.2, 25), S['phit'], 0.6 * 0.5, 0.3); add(clang(900, 0.6), S['phit'] + 0.38, 0.6 * 0.25, 0.3)
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0, 0.05, rng.uniform(-0.3, 0.3))
for ti, a in S['impacts']:
    if abs(ti - S['boom']) < 0.02 or abs(ti - S['save']) < 0.02: continue
    add(thump(90, 45, 0.4, 10) + 0.3 * band(noise(0.4), 300, 1800) * np.exp(-tt(0.4) * 25), ti, 0.6 * 0.4 * a, 0.0)
# porta com tudo, cama, cobertor
add(wclip('foley/porta'), S['door'] - 0.05, 0.5, 0.4); add(thump(80, 40, 0.5, 9), S['door'] + 0.08, 0.6 * 0.6, 0.4)
for x in [S['yank'], S['mland'], S['eyank'], S['oback'], S['oland'], S['boom']]: add(creakb(0.35), x + 0.02, 0.1, -0.1)
for i, x in enumerate(S['cover'] + [S['boom']]): add(cloth(i), x, 0.35)
# passos, engatinhar, arrastar
for k, segs in S['walks'].items():
    for a, b, p in segs:
        for x in np.arange(a + 0.05, b, p): add(wood(), x, 0.08, rng.uniform(-0.5, 0.5))
c0, c1 = S['crawl']
for x in np.arange(c0, c1, 0.3): add(cloth(int(x * 10)), x, 0.18); add(wood(), x + 0.1, 0.05)
d0, d1 = S['drag']; add(scrape(d1 - d0), d0, 0.12)
p0, p1, pp = S['dpull']
for x in np.arange(p0, p1, pp / 2): add(creakb(0.25), x, 0.05, 0.2)
# a Motivação: pulinhos e a queda; a Disciplina: o tênis, o escorregão
for a, b in S['cheerHop']:
    P = DUR / 78
    for x in np.arange(np.ceil(a / P) * P, b, P): add(wood(), x, 0.07, 0.4)
add(fall(), S['mfall'], 0.45, 0.4); add(thump(140, 80, 0.15, 30), S['dset'] + 0.2, 0.1, 0.3)
add(click(), S['cord'], 0.35, -0.1); add(click(), S['lampOn'], 0.35, -0.1)
add(squeak(), S['dslip'], 0.1, 0.3); add(scrape(0.45), S['dslip'] + 0.05, 0.12, 0.0); add(fall(), S['dfall'], 0.5, 0.3)
add(fall(), S['ofloor'], 0.4); add(fall(), S['eland'], 0.5, 0.3)
# silêncio, coração, a salvação em câmera lenta, a explosão
q0, q1 = S['quiet']
quiet = 1 - 0.55 * np.clip((tN - q0) / 0.5, 0, 1) * np.clip((q1 - tN) / 0.1, 0, 1)
L *= quiet; R *= quiet
for t0 in np.arange(q0 + 0.3, S['save'] - 0.2, 0.62): add(beat(), t0, 0.4)
sl = thump(60, 30, 1.2, 3); sl = sl + 0.3 * band(noise(1.2), 100, 1200) * np.exp(-tt(1.2) * 4)
add(sl, S['save'], 0.6 * 0.8); add(whoosh(0.6), S['slow'][0], 0.08)
add(thump(70, 30, 1.0, 4) + 0.5 * band(noise(1.0), 200, 2000) * np.exp(-tt(1.0) * 6), S['boom'], 0.6 * 1.1)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.15, 0.4)
for t0 in S['egoGrunts']: add(exhale(0.25), t0, 0.14, -0.25)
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

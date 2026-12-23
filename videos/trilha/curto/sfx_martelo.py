"""Som do curto 'martelo' (sem música): grilos e vento na feira abandonada, a roda-gigante rangendo, cada martelada no pad (metal + baque),
o disco correndo no trilho, o sino, o martelo no chão, o cabo quebrando, o estalo das luzes, coração no silêncio, a salvação em câmera lenta,
o sino na cabeça do Ego, palmas e gemidos pequenos só da Obsessão. Tudo baixo."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(113)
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
def squelch(d=0.25):   # lama espirrando
    t = tt(d); n = noise(d); f = 300 + 900 * np.exp(-t * 20)
    return (band(n, 200, 2500) * np.exp(-t * 14) + 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30)) * np.minimum(1, t / 0.004)
def mudstep():
    t = tt(0.14); return 0.5 * thump(110, 60, 0.14, 35) + 0.4 * band(noise(0.14), 400, 2500) * np.exp(-t * 30)
def spin(d):   # roda patinando na lama
    t = tt(d); return band(noise(d), 150, 1400) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * np.minimum(1, t / 0.08) * np.minimum(1, (d - t) / 0.1)
def plank():
    t = tt(0.4); return 0.8 * thump(220, 120, 0.4, 18) + 0.5 * band(noise(0.4), 800, 5000) * np.exp(-t * 40)

def mx(*xs):   # soma sinais de comprimentos diferentes
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
# ambiente: feira abandonada à noite (grilos, vento, a roda-gigante rangendo); depois da salvação, o zumbido das luzes
tN = np.arange(N) / SR
lamp = S['lamp']; dk0, dk1 = S['dark']
on = np.clip((tN - lamp) / 0.3, 0, 1) * (1 - np.clip((tN - dk0) / 0.4, 0, 1))
wind = band(rng.standard_normal(N), 80, 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * tN)) * 0.05
crk = np.sin(2 * np.pi * 4300 * tN) * (np.sin(2 * np.pi * 28 * tN) > 0.3) * (np.sin(2 * np.pi * 0.9 * tN) > -0.2) * 0.007
hum = np.sin(2 * np.pi * 120 * tN) * 0.012 * on
L += wind + crk + hum; R += np.roll(wind, 3100) + np.roll(crk, 900) + hum
for x in np.arange(1.0, DUR - 1, 5.0): add(creak(0.6), x, 0.035, 0.6)   # a roda-gigante velha rangendo
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0, 0.05, rng.uniform(-0.3, 0.3))
for ti, a in S['impacts']:
    if abs(ti - S['boom']) < 0.02 or abs(ti - S['save']) < 0.02: continue
    add(thump(90, 45, 0.4, 10) + 0.3 * band(noise(0.4), 300, 1800) * np.exp(-tt(0.4) * 25), ti, 0.6 * 0.35 * a, 0.0)
for x in S['swings']: add(whoosh(0.22), x, 0.09, rng.uniform(-0.3, 0.3))
def zip_(d, up=True):   # o disco correndo no trilho
    t = tt(d); f = (300 + 1400 * t / d) if up else (1700 - 1400 * t / d)
    return (0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) + band(noise(d), 1500, 6000)) * np.sin(np.pi * t / d) ** 0.5
for t0, p, ego, top, fd in S["hits"]:
    pan = 0.25 if ego else -0.25
    add(clang(260, 0.8), t0, 0.6 * 0.18, pan); add(thump(110, 50, 0.4, 12), t0, 0.6 * 0.6, pan)   # o martelo no pad
    add(zip_(top - t0), t0, 0.05 + 0.04 * min(p, 1), 0.0)
    if p < 1: add(zip_(fd, False), top, 0.04, 0.0)
    add(clang(520, 0.25), top + fd, 0.04, 0.0)   # o disco volta lá embaixo
for r in S['rings']: add(mx(clang(880, 2.0), 0.6 * ding(1.2)), r, 0.6 * 0.5, 0.0)   # o sino
add(mx(clang(880, 2.4), 0.8 * ding(1.5)), S['ringBig'], 0.6 * 0.8, 0.0); add(clang(300, 0.8), S['ringBig'] + 0.02, 0.2)
add(mx(thump(70, 30, 0.6, 8), band(noise(0.4), 300, 3000) * np.exp(-tt(0.4) * 12)), S['miss'], 0.6 * 0.9, -0.2)   # o martelo no chão
for x in S['padScrape']: add(scrape(0.12), x, 0.12, 0.3)
for x in S['clatters']: add(mx(clang(420, 0.35), 0.5 * thump(150, 80, 0.2, 25)), x, 0.09, rng.uniform(-0.3, 0.3))
for x in S['picks']: add(cloth(int(x * 10)), x, 0.12, 0.0)
add(plank(), S['snap'], 0.45, 0.1); add(band(noise(0.08), 1500, 7000) * np.exp(-tt(0.08) * 50), S['snap'], 0.3)   # o cabo quebrando
add(cloth(3), S['yank'], 0.2)
for ti, a in S['falls']: add(fall(), ti, 0.45 * a, rng.uniform(-0.3, 0.3))
for k in range(6): add(band(noise(0.04), 1500, 8000) * np.exp(-tt(0.04) * 60), lamp + 0.05 * k, 0.1, 0.5)   # o estalo das luzes
add(thump(80, 40, 0.5, 6), lamp, 0.15)
add(mx(clang(700, 1.0), 0.6 * thump(200, 90, 0.3, 18)), S['bonk'], 0.6 * 0.55, 0.4)   # o sino na cabeça do Ego
add(clang(500, 0.6), S['bellLand'], 0.15, 0.5)
for a, b, p in S['steps']:
    for x in np.arange(a + 0.05, b, p): add(step(), x, 0.1, rng.uniform(-0.5, 0.5))
for a, b in S['cheerHop']:
    P = DUR / 78
    for x in np.arange(np.ceil(a / P) * P, b, P): add(step(), x, 0.06, -0.3)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.13, -0.4)
for x in S['effort']: add(exhale(0.15), x, 0.05, -0.2)
q0, q1 = S['quiet']
quiet = 1 - 0.55 * np.clip((tN - q0) / 0.5, 0, 1) * np.clip((q1 - tN) / 0.1, 0, 1)
L *= quiet; R *= quiet
for t0 in np.arange(q0 + 0.2, S['save'] - 0.2, 0.62): add(beat(), t0, 0.4)
sl = thump(60, 30, 1.2, 3) + 0.3 * band(noise(1.2), 100, 1200) * np.exp(-tt(1.2) * 4)
add(sl, S['save'], 0.6 * 0.8); add(whoosh(0.6), S['slow'][0], 0.08)
add(thump(70, 30, 1.0, 4) + 0.5 * band(noise(1.0), 200, 2000) * np.exp(-tt(1.0) * 6), S['boom'], 0.6 * 1.1)
add(clang(240, 1.4), S['boom'], 0.6 * 0.3); add(whoosh(0.5), S['boom'] + 0.1, 0.1, -0.3)
for t0 in S['egoGrunts']: add(exhale(0.25), t0, 0.14, 0.25)
for t0 in S['laughs']:
    for k in range(4): add(exhale(0.09), t0 + 0.13 * k, 0.08, 0.3)
gem = ['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_15', 'voz_pensa/dor_06', 'voz_pensa/dor_03']
last = -9
for i, m in enumerate(sorted(S['moans'])):
    if m < last + 0.15: continue
    clip = wclip(gem[i % len(gem)]); add(clip, m, 0.26, -0.1); last = m + len(clip) / SR
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])

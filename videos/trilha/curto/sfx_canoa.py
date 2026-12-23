"""Som do curto 'canoa' (sem música): o rio correndo de madrugada, passarinhos antes do sol, cada remada entrando na água,
a água jogada na cara, o remo batendo na madeira da canoa, mergulhos, o remo enganchado e arrancado, o remo quebrando, a canoa
batendo na pedra, o toque do remo boiando no casco, coração no silêncio, a salvação em câmera lenta, a canoa do Ego capotando,
o sino, palmas e gemidos pequenos só da Obsessão. Tudo baixo."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(131)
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
def concrete():   # passo no piso da laje
    t = tt(0.1); return 0.5 * thump(140, 80, 0.1, 45) + 0.3 * band(noise(0.1), 1200, 6000) * np.exp(-t * 70)
def popoff():   # o varal estourando e apagando (estalo + zumbido que corta)
    t = tt(0.25); return band(noise(0.25), 1500, 9000) * np.exp(-t * 60) + 0.5 * thump(200, 90, 0.25, 25)
def popon():   # o varal acendendo (clique + zumbido subindo)
    t = tt(0.3); c = np.zeros(len(t)); k = click(); c[:len(k)] = k; return 0.6 * c + 0.3 * np.sin(2 * np.pi * 120 * t) * np.minimum(1, t / 0.05) * np.exp(-t * 6)
def rocket(): d = 0.6; t = tt(d); return band(noise(d), 2000, 7000) * (t / d) * np.exp(-(d - t) * 2) * 0.5
def burst(a):
    d = 1.6; t = tt(d); s = 0.8 * thump(80, 40, 0.5, 8)[:len(t)] if False else np.zeros(len(t))
    b = thump(70, 35, 0.6, 7); s[:len(b)] += b
    for k in range(int(28 * a)):
        x = rng.uniform(0.15, 1.3); m = t >= x; tk = t[m] - x; s[m] += 0.25 * band(rng.standard_normal(m.sum()), 2500, 9000) * np.exp(-tk * 80)
    return s * a

def squeak(d=0.12):   # tênis no piso encerado
    t = tt(d); f = 1700 + 900 * np.sin(np.pi * t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * 0.5
def tick():
    t = tt(0.04); return band(noise(0.04), 2000, 7000) * np.exp(-t * 150) + 0.4 * np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 120)
def cupclink():
    t = tt(0.9); s = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, a, dk in [(1850, 1, 6), (3120, 0.5, 9), (4700, 0.3, 14)]); return s * np.minimum(1, t / 0.002)
def stonecrash():
    t = tt(1.0); s = 0.9 * thump(90, 40, 1.0, 7) + 0.6 * band(noise(1.0), 400, 4000) * np.exp(-t * 9)
    for k in range(10):
        x = rng.uniform(0.05, 0.6); m = t >= x; tk = t[m] - x; s[m] += 0.25 * band(rng.standard_normal(m.sum()), 1500, 6000) * np.exp(-tk * 60)
    return s
def rattle(d):   # a lanterna rolando no piso
    t = tt(d); r = np.abs(np.sin(2 * np.pi * (14 - 8 * t / d) * t)); return band(noise(d), 800, 5000) * r ** 6 * (1 - t / d) + 0.2 * band(noise(d), 300, 1500) * (1 - t / d)

def splash():
    t = tt(1.2); n = noise(1.2); th = np.pad(thump(90, 40, 0.5, 9), (0, len(t) - int(SR * 0.5))); return 0.7 * th + band(n, 300, 5000) * np.exp(-t * 5) * np.minimum(1, t / 0.01)
def drip(): t = tt(0.08); f = 900 + 1400 * t / 0.08; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 50)
def hclink(): t = tt(0.4); return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, a, dk in [(2900, 1, 14), (4400, 0.5, 18)]) * np.minimum(1, t / 0.002)
def zipwhine(d):
    t = tt(d); f = 700 + 900 * (t / d) ** 1.5; return (0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) + band(noise(d), 1500, 6000)) * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.05) * (0.4 + 0.6 * t / d)

def stroke():   # a pá entrando na água e puxando
    d = 0.32; t = tt(d); n = noise(d)
    return (0.5 * band(n, 300, 2500) * np.exp(-t * 30) + 0.4 * band(n, 150, 900) * np.sin(np.pi * t / d) ** 2) * np.minimum(1, t / 0.005)
def chirp(f0):
    d = 0.09; t = tt(d); f = f0 + 1800 * t / d; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2
def woodknock(f=180):
    t = tt(0.35); return 0.8 * thump(f * 1.6, f, 0.35, 22) + 0.4 * band(noise(0.35), 700, 4000) * np.exp(-t * 45)
def snap():   # o remo quebrando
    t = tt(0.5); s = band(noise(0.5), 1200, 9000) * np.exp(-t * 35)
    for k in range(6): x = rng.uniform(0.0, 0.12); m = t >= x; s[m] += 0.6 * band(rng.standard_normal(m.sum()), 2000, 8000) * np.exp(-(t[m] - x) * 90)
    k = woodknock(260); s[:len(k)] += 0.6 * k; return s
def bigbell():
    t = tt(3.0); s = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, a, dk in [(620, 1, 1.1), (1490, 0.55, 1.8), (2340, 0.3, 2.6), (310, 0.4, 0.9)]); return s * np.minimum(1, t / 0.002)
river = band(rng.standard_normal(N), 150, 1800) * 0.05 + band(rng.standard_normal(N), 2000, 7000) * 0.012 * (1 + 0.5 * np.sin(2 * np.pi * 5 * tN / DUR))
L += river; R += np.roll(river, 2900)
for k in range(46):   # passarinhos antes do sol
    x = rng.uniform(0, DUR); f0 = rng.uniform(2600, 4200)
    for j in range(rng.integers(2, 4)): add(chirp(f0), x + 0.11 * j, 0.012, rng.uniform(-0.8, 0.8))
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0, 0.05, rng.uniform(-0.3, 0.3))
for ti, a in S['impacts']:
    if abs(ti - S['grip']) < 0.02 or abs(ti - S['bell']) < 0.02: continue
    add(thump(90, 45, 0.4, 10) + 0.3 * band(noise(0.4), 300, 1800) * np.exp(-tt(0.4) * 25), ti, 0.6 * 0.35 * a, 0.0)
for a, b, p, g in S['strokes']:
    for x in np.arange(np.ceil(a / p) * p, b, p): add(stroke(), x, g * 1.6, rng.uniform(-0.4, 0.4))
add(splash(), S['flick'], 0.12, 0.1); add(woodknock(160), S['slam'], 0.6 * 0.5, 0.0)
a, b = S['wobble']
for x in np.arange(a, b, 0.35): add(creak(0.3), x, 0.05, 0.2)
add(whoosh(0.35), S['toss'], 0.12); add(woodknock(320), S['hook'], 0.6 * 0.3, 0.0); add(whoosh(0.4), S['yank'], 0.14)
add(woodknock(200), S['shove'], 0.6 * 0.45, 0.0); add(snap(), S['crack'], 0.6 * 0.6, 0.0)
add(woodknock(110), S['rockB'], 0.6 * 0.6, 0.0); add(woodknock(240), S['toc'], 0.6 * 0.35, 0.0)
add(woodknock(100), S['crash'], 0.6 * 0.7, -0.1); add(creak(0.5), S['crash'] + 0.05, 0.12, -0.1)
for x, f in S['splashes']: add(splash(), x, 0.22 * f, rng.uniform(-0.3, 0.3))
add(bigbell(), S['bell'], 0.6 * 0.55, 0.1)
a, b = S['run']
for x in np.arange(a, b, 0.17): add(step(), x, 0.04, -0.4)
for a, b in S['cheerHop']:
    P = DUR / 78
    for x in np.arange(np.ceil(a / P) * P, b, P): add(woodknock(300) * 0.3, x, 0.04, -0.3)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.1, -0.4)
q0, q1 = S['quiet']
quiet = 1 - 0.55 * np.clip((tN - q0) / 0.5, 0, 1) * np.clip((q1 - tN) / 0.1, 0, 1)
L *= quiet; R *= quiet
for t0 in np.arange(q0 + 0.3, S['grip'] - 0.2, 0.62): add(beat(), t0, 0.4)
sl = thump(60, 30, 1.2, 3); sl = sl + 0.3 * band(noise(1.2), 100, 1200) * np.exp(-tt(1.2) * 4)
add(sl, S['grip'], 0.6 * 0.8); add(whoosh(0.6), S['slow'][0], 0.08)
for t0 in S['egoGrunts']: add(exhale(0.25), t0, 0.14, -0.25)
for t0 in S['laughs']:
    for k in range(4): add(exhale(0.09), t0 + 0.13 * k, 0.08, -0.2)
for t0 in S['spit']: add(band(noise(0.25), 800, 5000) * np.exp(-tt(0.25) * 12), t0, 0.08, -0.2)
for k in range(3): add(exhale(0.1), S['motYell'] + 0.15 * k, 0.07, 0.3)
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

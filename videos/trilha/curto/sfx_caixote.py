"""Som do curto 'salto no caixote no porto' (sem música): porto à noite em loop (mar, guindaste, metal ao longe), pés batendo
no caixote oco e no concreto, a canela batendo na quina, corpo caindo, gemidos pequenos só do ego (o mais forte), silêncio,
e um contêiner despencando lá no fundo quando ele levanta e volta saltando."""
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
def lowpass(x, fc): return band(x, 1, fc)
def thump(f0, f1, d, dec):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 25); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec)
def noise(d): return rng.standard_normal(int(SR * d))
def whoosh(d=0.3, hi=True):
    t = tt(d); n = noise(d); env = np.sin(np.pi * t / d) ** 2
    return (band(n, 300, 900) * (1 - t / d) + band(n, 1500, 6000) * (t / d) if hi else band(n, 150, 2200)) * env
def exhale(d=0.2):
    t = tt(d); return lowpass(noise(d), 2400) * np.minimum(1, t / 0.02) * np.exp(-t * 12)
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
def step():   # pés no concreto
    t = tt(0.14); return 0.8 * thump(100, 55, 0.14, 26) + 0.25 * band(noise(0.14), 300, 3000) * np.exp(-t * 45)
def fall():   # joelhos no concreto
    t = tt(0.6); s = 0.95 * thump(80, 40, 0.5, 7); s = np.concatenate([s, np.zeros(len(t) - len(s))])
    return s + 0.35 * band(noise(0.6), 500, 5000) * np.exp(-t * 14)
def wood(g=1.0):   # pés pousando no caixote (oco)
    t = tt(0.25); return (0.7 * np.concatenate([thump(130, 70, 0.12, 30), np.zeros(len(t) - int(SR * 0.12))]) + sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in [(210, 22, 0.4), (330, 30, 0.25), (520, 40, 0.12)])) * g
def shin():   # canela na quina
    t = tt(0.2); return 0.9 * sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in [(260, 30, 0.5), (420, 40, 0.3)]) + 0.6 * band(noise(0.2), 1500, 7000) * np.exp(-t * 60)
def boom():   # contêiner despencando longe: estrondo de metal com cauda
    d = 3.4; t = tt(d); hit = band(noise(d), 30, 400) * np.exp(-t * 2.2) * 2.2
    ring = sum(np.sin(2 * np.pi * f * t + p) * np.exp(-t * dd) * a for f, dd, a, p in [(97, 1.4, 0.5, 0), (143, 1.7, 0.35, 1), (211, 2.2, 0.25, 2), (287, 2.8, 0.15, 3)])
    return lowpass(hit + ring, 2500)
def clank():   # metal ao longe
    t = tt(0.8); return lowpass(sum(np.sin(2 * np.pi * f * t) * np.exp(-t * 5) for f in (180, 263, 391)), 1200) * 0.4
def rattle(d=1.6):   # barras e grade tremendo
    t = tt(d); out = np.zeros(len(t))
    for _ in range(90):
        i = int(rng.integers(0, int(len(t) * 0.8))); L_ = int(SR * rng.uniform(0.004, 0.012)); out[i:i + L_] += band(rng.standard_normal(L_), 1500, 8000) * rng.uniform(0.2, 1)
    return out * np.exp(-t * 1.8)
COLL, REG = S['coll'], S['regrab']; SIL0, SIL1 = COLL + 0.25, REG
tN = np.arange(N) / SR
sea = band(rng.standard_normal(N), 80, 700) * 0.08 * (0.6 + 0.4 * np.sin(2 * np.pi * tN / (DUR / 5)) ** 2) + band(rng.standard_normal(N), 30, 120) * 0.08
motor = np.sin(2 * np.pi * 110 * tN + 3 * np.sin(2 * np.pi * tN / (DUR / 2))) * 0.012 * (0.6 + 0.4 * np.abs(np.cos(2 * np.pi * tN / (DUR / 2))))   # guindaste (fecha o loop)
L += sea + motor; R += np.roll(sea, 2600) + motor
for i in range(6): add(clank(), (i + 0.3) * DUR / 6, 0.25, rng.uniform(-0.7, 0.7))
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9), True), t0, 0.1, rng.uniform(-0.3, 0.3))
X = {'motiv': -0.5, 'disc': -0.15, 'obs': 0.2, 'ego': 0.5}
for k, evs in S['reps'].items():
    P = S['cyc'][k][0]
    for e in evs: g = 0.3 if k == 'ego' else 0.16; add(whoosh(0.18, False), e - 0.3 * P, g * 0.4, X[k]); add(wood(), e, g, X[k]); add(step(), e + 0.54 * P, g * 1.1, X[k]); add(exhale(0.14), e - 0.32 * P, g * 0.7, X[k])
for k, t0 in S['fails'].items(): add(wclip({'motiv': 'voz_pensa/dor_15', 'disc': 'voz_pensa/dor_02', 'obs': 'voz_pensa/dor_14'}[k]), t0 + 0.05, 0.2, X[k])
for k, t0 in S['drops'].items(): add(shin(), t0, 0.5, X[k]); add(wood(0.6), t0 + 0.2, 0.5, X[k])
for k, t0 in S['lands'].items(): add(fall(), t0 + 0.55, 0.45, X[k])
add(shin(), S['hit'], 0.65, 0.3); add(wood(0.8), S['hit'] + 0.2, 0.6, 0.3); add(fall(), S['hit'] + 0.5, 0.6, 0.3)
for n, p in enumerate(S['pushes']): add(exhale(0.18), p - 0.3 * S['pp'], 0.36); add(wood(1.2), p, 0.42); add(step(), p + 0.54 * S['pp'], 0.5)
for i, m in enumerate(S['moans']): add(wclip(['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_10', 'voz_pensa/dor_14'][i % 5]), m, 0.28)
for t0 in list(np.arange(-0.4, S['tease'], 0.55)) + list(np.arange(S['pain0'] + 1.6, SIL0 - 0.2, 0.42)) + list(np.arange(S['end0'] + 0.1, DUR + 0.4, 0.55)):
    add(beat(), t0 % DUR, 0.45)
add(boom(), REG - 0.01, 1.0, -0.2); add(rattle(), REG + 0.05, 0.3, 0.3)
lvl = np.where(tN < S['tease'], 1.0, np.where(tN < S['pain0'], 0.6, np.where(tN < SIL0, 0.6 + 0.4 * (tN - S['pain0']) / (SIL0 - S['pain0']), 1.0)))
drone = lowpass(rng.standard_normal(N), 80) * 4.0 * lvl; L += drone * 0.2; R += drone * 0.2
mix = np.stack([L, R], 1)
i0, i1 = int(SIL0 * SR), int(SIL1 * SR); mix[i0:i1] *= 0.12   # quase silêncio antes de ele levantar
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])

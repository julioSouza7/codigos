"""Som do curto 'corda naval no galpão' (sem música): goteira e zumbido das lâmpadas em loop, vento nas transições de câmera,
corda batendo no concreto, gemidos pequenos só do ego (o mais forte), silêncio antes da volta e a pancada final com metal.
Uso: python3 sfx_naval.py schedule.json saida.wav"""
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
def splash():   # joelhos no concreto + corda caindo
    t = tt(0.6); s = 0.9 * thump(80, 36, 0.5, 8)
    s = np.concatenate([s, np.zeros(len(t) - len(s))]) if len(s) < len(t) else s[:len(t)]
    return s + 0.45 * band(noise(0.6), 300, 3000) * np.exp(-t * 12)
def exhale(d=0.2):
    t = tt(d); return lowpass(noise(d), 2400) * np.minimum(1, t / 0.02) * np.exp(-t * 12)
def slap():   # corda batendo no chão
    t = tt(0.1); return 0.8 * thump(85, 42, 0.16, 24)[:len(t)] + band(noise(0.1), 400, 3000) * np.exp(-t * 45)
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
def thunder():   # pancada final: corda no chão + âncora de metal + eco do galpão
    t = tt(2.6); hit = 1.5 * thump(70, 30, 1.0, 4)
    ring = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in [(420, 0.5, 3), (1160, 0.3, 5), (2270, 0.2, 8)])
    echo = band(noise(2.6), 100, 2000) * np.exp(-t * 2.2) * 0.6
    out = ring * 0.6 + echo; out[:len(hit)] += hit; return out
COLL, REG = S['coll'], S['regrab']; SIL0, SIL1 = COLL + 0.25, REG
# galpão: zumbido das lâmpadas + ar do galpão + goteira (gotas a cada 25/36 s, fecha o loop)
tq = np.arange(N) / SR
hum = (np.sin(2 * np.pi * 120 * tq) + 0.4 * np.sin(2 * np.pi * 240 * tq)) * 0.012
room = band(rng.standard_normal(N), 80, 900) * 0.05
L += hum + room; R += hum + np.roll(room, 2000)
DP = DUR / 36
for j, off in enumerate([0.0, 0.31, 0.62, 0.15, 0.47, 0.78, 0.24]):
    for n in range(36):
        t0 = (n - off) * DP + 0.55 * DP
        drop = band(rng.standard_normal(int(SR * 0.05)), 1500, 7000) * np.exp(-tt(0.05) * 90) + 0.4 * np.sin(2 * np.pi * rng.uniform(900, 1500) * tt(0.05)) * np.exp(-tt(0.05) * 60)
        add(drop, t0 % DUR, 0.05 + 0.03 * (j % 3), -0.6 + 0.2 * j)
for t0, d in S['trans']:   # vento a cada movimento de câmera (mais forte quando gira para o outro lado)
    flip = any(abs(t0 - f) < 1e-3 for f in S['flips'])
    add(whoosh(max(0.25, d * 0.9), True), t0, 0.3 if flip else 0.16, rng.uniform(-0.3, 0.3))
for k, t0 in S['fails'].items():   # esforço de quem falha (um de cada vez)
    add(wclip({'motiv': 'voz_pensa/dor_15', 'disc': 'voz_pensa/dor_02', 'obs': 'voz_pensa/dor_14'}[k]), t0 + 0.4, 0.2)
for k, t0 in S['lands'].items(): add(splash(), t0, 0.7 if k != 'disc' else 0.5)
add(splash(), COLL, 0.85)
for k, evs in S['reps'].items():
    for e in evs: add(exhale(0.16), e - 0.05, 0.16 if k != 'ego' else 0.2); add(slap(), e - 0.3, 0.05)
for p in S['pushes']: add(exhale(0.18), p - 0.05, 0.38); add(slap(), p - 0.25, 0.07)
for i, m in enumerate(S['moans']): add(wclip(['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_10', 'voz_pensa/dor_14'][i % 5]), m, 0.28)
for t0 in list(np.arange(-0.4, S['tease'], 0.55)) + list(np.arange(S['pain0'] + 1.6, SIL0 - 0.2, 0.42)) + list(np.arange(S['end0'] + 0.1, DUR + 0.4, 0.55)):
    add(beat(), t0 % DUR, 0.5)
def tick(hi=True):
    t = tt(0.05); return band(rng.standard_normal(len(t)), 2500 if hi else 1500, 12000) * np.exp(-t * 150) + 0.5 * np.sin(2 * np.pi * (3200 if hi else 2400) * t) * np.exp(-t * 110)
for i in range(int(round(DUR / 0.5))): add(tick(i % 2 == 0), i * 0.5, 0.22)
add(thunder(), S['slam'] - 0.02, 0.9)
t = np.arange(N) / SR   # grave de tensão (não é música)
lvl = np.where(t < S['tease'], 1.0, np.where(t < S['pain0'], 0.6, np.where(t < SIL0, 0.6 + 0.4 * (t - S['pain0']) / (SIL0 - S['pain0']), 1.0)))
drone = lowpass(rng.standard_normal(N), 80) * 4.0 * lvl; L += drone * 0.2; R += drone * 0.2
mix = np.stack([L, R], 1)
i0, i1 = int(SIL0 * SR), int(SIL1 * SR); mix[i0:i1] *= 0.12   # quase silêncio antes de ele voltar (só a goteira longe)
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])

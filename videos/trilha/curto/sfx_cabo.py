"""Som do curto 'cabo de guerra no deserto de sal' (sem música): vento no sal em loop, a corda rangendo a cada puxão dos três,
pés raspando na crosta quando alguém é arrastado, quedas no sal, gemidos pequenos só do Ego (o mais forte), silêncio,
e uma rajada de vento com impacto quando ele volta. Um sopro leve quando o título sai e quando o pedido de comentário entra."""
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
def creak(d=0.32):   # fibras da corda esticando
    t = tt(d); f = 180 + 90 * np.sin(np.pi * t / d); car = np.sin(2 * np.pi * np.cumsum(f) / SR)
    grit = band(noise(d), 600, 3000); return (0.5 * car * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 37 * t))) * 0.6 + 0.5 * grit) * np.sin(np.pi * t / d) ** 2
def crunch(d=0.1):   # pé raspando na crosta de sal
    t = tt(d); return band(noise(d), 1500, 9000) * np.exp(-t * 30) + 0.4 * band(noise(d), 200, 1200) * np.exp(-t * 40)
def fall():   # corpo caindo no sal
    t = tt(0.6); s = 0.95 * thump(80, 40, 0.5, 7); s = np.concatenate([s, np.zeros(len(t) - len(s))])
    return s + 0.45 * band(noise(0.6), 1200, 8000) * np.exp(-t * 12)
def zip_(d=0.16):   # corda correndo pelas mãos
    t = tt(d); return band(noise(d), 2000, 7000) * np.sin(np.pi * t / d) ** 1.5
tN = np.arange(N) / SR
COLL, REG = S['coll'], S['regrab']; SIL0, SIL1 = COLL + 0.25, REG
# vento no deserto (circular): rajadas lentas com períodos que dividem 25 s
wind = band(rng.standard_normal(N), 120, 1400) * (0.05 + 0.03 * np.sin(2 * np.pi * tN / 12.5) + 0.02 * np.sin(2 * np.pi * tN / 5))
hiss = band(rng.standard_normal(N), 3000, 9000) * 0.012
L += wind + hiss; R += np.roll(wind, 3100) + np.roll(hiss, 900)
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9), True), t0, 0.09, rng.uniform(-0.3, 0.3))
for h in S['heaves']: add(creak(), h - 0.16, 0.16, 0.3); add(exhale(0.12), h - 0.05, 0.05, 0.4)   # os três puxando juntos
for h in S['egoHeaves']: add(creak(0.4), h - 0.2, 0.3, -0.3); add(exhale(0.2), h - 0.05, 0.22, -0.3)
def drag(env, pan, gain):   # arrasto: grãos de sal conforme a velocidade
    env = np.array(env); ts = np.arange(len(env)) / 20
    for t0, a in zip(ts, env):
        if a < 0.08 or t0 >= DUR: continue
        for _ in range(int(1 + 3 * min(a, 1.5))): add(crunch(), t0 + rng.uniform(0, 0.05), gain * min(a, 1.5) * rng.uniform(0.5, 1), pan)
drag(S['egoDrag'], -0.35, 0.09); drag(S['teamDrag'], 0.35, 0.07); drag(S['obDrag'], 0.3, 0.12)
X = {'motiv': 0.1, 'disc': 0.3, 'obs': 0.45}
for k, t0 in S['fails'].items(): add(wclip({'motiv': 'voz_pensa/dor_15', 'disc': 'voz_pensa/dor_02', 'obs': 'voz_pensa/dor_14'}[k]), t0 + 0.12, 0.2, X[k])
for k, t0 in S['falls'].items(): add(fall(), t0, 0.5, X[k])
add(fall(), COLL, 0.55, -0.3)
for p in S['pushes']: add(zip_(), p - 0.05, 0.12, -0.3); add(exhale(0.16), p, 0.28, -0.3)
add(creak(0.5), S['regrip'], 0.3, 0.3)
for i, m in enumerate(S['moans']): add(wclip(['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_10', 'voz_pensa/dor_14'][i % 5]), m, 0.28, -0.3)
for t0 in list(np.arange(-0.4, S['tease'], 0.55)) + list(np.arange(S['pain0'] + 1.6, SIL0 - 0.2, 0.42)) + list(np.arange(S['end0'] + 0.1, DUR + 0.4, 0.55)):
    add(beat(), t0 % DUR, 0.45)
# a volta: rajada de vento + impacto
g = tt(1.8); gust = band(noise(1.8), 200, 5000) * np.minimum(1, g / 0.05) * np.exp(-g * 2.0); add(gust, REG - 0.03, 0.55, 0.0)
add(thump(70, 32, 0.9, 4.5), REG, 1.0); add(band(noise(0.3), 1500, 8000) * np.exp(-tt(0.3) * 12), REG, 0.3)
add(whoosh(0.35, True), S['titleOut'], 0.12); add(whoosh(0.3, True), S['cta'] - 0.08, 0.1); add(whoosh(0.4, True), S['titleIn'] - 0.05, 0.08)
lvl = np.where(tN < S['tease'], 1.0, np.where(tN < S['pain0'], 0.6, np.where(tN < SIL0, 0.6 + 0.4 * (tN - S['pain0']) / (SIL0 - S['pain0']), 1.0)))
drone = lowpass(rng.standard_normal(N), 80) * 4.0 * lvl; L += drone * 0.2; R += drone * 0.2
mix = np.stack([L, R], 1)
i0, i1 = int(SIL0 * SR), int(SIL1 * SR); mix[i0:i1] *= 0.12   # quase silêncio antes de ele levantar
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])
